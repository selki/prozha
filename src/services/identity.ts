import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeString } from '../lib/format';
import {
  validateIranianMobile,
  validateIranianNationalId,
} from '../lib/iranIdentity';
import type {
  IdentityVerificationItem,
  ShahkarProviderMode,
} from '../types';

export interface ShahkarApiResponse {
  matched: boolean;
  status: 'verified' | 'rejected';
  trackingCode: string;
  providerMode: ShahkarProviderMode;
  responseCode: string;
  responseMessage: string;
  operatorName: string;
  maskedMobile: string;
  maskedNationalId: string;
  nationalIdHash: string;
  checkedAtIso: string;
}

export interface ShahkarProviderInfo {
  providerMode: ShahkarProviderMode;
  serviceName: string;
}

export async function fetchShahkarProviderInfo(): Promise<ShahkarProviderInfo> {
  try {
    const resp = await fetch('/api/kyc/shahkar/info');
    if (!resp.ok) {
      return {
        providerMode: 'mock_shahkar',
        serviceName: 'سامانه احراز هویت شاهکار (تطابق موبایل و کد ملی)',
      };
    }
    return (await resp.json()) as ShahkarProviderInfo;
  } catch {
    return {
      providerMode: 'mock_shahkar',
      serviceName: 'سامانه احراز هویت شاهکار (تطابق موبایل و کد ملی)',
    };
  }
}

export async function verifyIdentityWithShahkar(
  user: User,
  input: {
    nationalId: string;
    mobileNumber: string;
  },
): Promise<ShahkarApiResponse> {
  const nidCheck = validateIranianNationalId(input.nationalId);
  if (!nidCheck.valid) {
    throw new Error(nidCheck.error || 'کد ملی نامعتبر است.');
  }

  const mobileCheck = validateIranianMobile(input.mobileNumber);
  if (!mobileCheck.valid) {
    throw new Error(mobileCheck.error || 'شماره موبایل نامعتبر است.');
  }

  const idToken = await user.getIdToken();

  const response = await fetch('/api/kyc/shahkar/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      nationalId: nidCheck.normalized,
      mobileNumber: mobileCheck.normalized,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as Partial<ShahkarApiResponse> & {
    error?: string;
  };

  if (!response.ok || !payload.trackingCode || !payload.status || !payload.nationalIdHash) {
    throw new Error(
      payload.error || 'استعلام از سرویس شاهکار با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
    );
  }

  const result: ShahkarApiResponse = {
    matched: Boolean(payload.matched),
    status: payload.status === 'verified' ? 'verified' : 'rejected',
    trackingCode: sanitizeString(payload.trackingCode, 64),
    providerMode: payload.providerMode === 'live_shahkar' ? 'live_shahkar' : 'mock_shahkar',
    responseCode: sanitizeString(payload.responseCode || 'SHAHKAR_RESULT', 40),
    responseMessage: sanitizeString(payload.responseMessage || 'نتیجه استعلام ثبت شد.', 300),
    operatorName: sanitizeString(payload.operatorName || mobileCheck.operatorName, 40),
    maskedMobile: sanitizeString(payload.maskedMobile || '', 20),
    maskedNationalId: sanitizeString(payload.maskedNationalId || '', 20),
    nationalIdHash: payload.nationalIdHash,
    checkedAtIso: payload.checkedAtIso || new Date().toISOString(),
  };

  const auditPath = `users/${user.uid}/identityVerifications/${result.trackingCode}`;
  try {
    const batch = writeBatch(db);

    // 1. Immutable Shahkar audit record (PII masked + hashed)
    batch.set(
      doc(db, 'users', user.uid, 'identityVerifications', result.trackingCode),
      {
        userId: user.uid,
        trackingCode: result.trackingCode,
        maskedMobile: result.maskedMobile,
        maskedNationalId: result.maskedNationalId,
        nationalIdHash: result.nationalIdHash,
        operatorName: result.operatorName,
        providerMode: result.providerMode,
        status: result.status,
        responseCode: result.responseCode,
        responseMessage: result.responseMessage,
        createdAt: serverTimestamp(),
      },
    );

    // 2. Private user profile status update (atomically tied to the audit record in rules)
    batch.update(doc(db, 'users', user.uid), {
      identityStatus: result.status,
      identityTrackingCode: result.trackingCode,
      maskedMobile: result.maskedMobile,
      maskedNationalId: result.maskedNationalId,
      identityVerifiedAt: result.status === 'verified' ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });

    // 3. Public PII-free profile status sync
    batch.update(doc(db, 'publicProfiles', user.uid), {
      identityStatus: result.status,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, auditPath);
  }
}

export function subscribeUserIdentityVerifications(
  uid: string,
  onUpdate: (items: IdentityVerificationItem[]) => void,
): () => void {
  const path = `users/${uid}/identityVerifications`;
  const q = query(
    collection(db, 'users', uid, 'identityVerifications'),
    where('userId', '==', uid),
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<IdentityVerificationItem, 'id'>),
        }))
        .sort((a, b) => {
          const aMs =
            a.createdAt && typeof a.createdAt.toMillis === 'function'
              ? a.createdAt.toMillis()
              : 0;
          const bMs =
            b.createdAt && typeof b.createdAt.toMillis === 'function'
              ? b.createdAt.toMillis()
              : 0;
          return bMs - aMs;
        });
      onUpdate(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}
