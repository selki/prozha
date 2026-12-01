import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeId, sanitizeString } from '../lib/format';
import type { CategoryId } from '../types';

export interface ConsultationRequestItem {
  id: string;
  userId: string;
  fullName: string;
  contactPhone: string;
  category: CategoryId;
  budgetRange: string;
  notes: string;
  status: 'pending' | 'contacted' | 'scheduled';
  createdAt?: Timestamp | null;
}

export const CONSULTATION_STATUS_LABELS: Record<ConsultationRequestItem['status'], string> = {
  pending: 'در انتظار تماس کارشناس',
  contacted: 'تماس گرفته شد',
  scheduled: 'جلسه مشاوره تنظیم شد',
};

export async function createConsultationRequest(
  user: User,
  input: {
    fullName: string;
    contactPhone: string;
    category: CategoryId;
    budgetRange: string;
    notes: string;
  },
): Promise<string> {
  const fullName = sanitizeString(input.fullName, 80);
  if (fullName.length < 2) {
    throw new Error('لطفاً نام و نام خانوادگی خود را وارد کنید.');
  }

  const normalizedPhone = input.contactPhone
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^0-9+\-\s]/g, '')
    .trim()
    .slice(0, 24);
  if (normalizedPhone.length < 7) {
    throw new Error('شماره تماس معتبر وارد کنید (حداقل ۷ رقم).');
  }

  const budgetRange = sanitizeString(input.budgetRange, 80);
  if (budgetRange.length < 3) {
    throw new Error('لطفاً بازه بودجه تقریبی را انتخاب کنید.');
  }

  const notes = sanitizeString(input.notes, 1200);
  if (notes.length < 10) {
    throw new Error('شرح کوتاهی از پروژه یا نیاز خود بنویسید (حداقل ۱۰ کاراکتر).');
  }

  const requestId = generateSafeId('cons');
  const path = `consultationRequests/${requestId}`;

  try {
    await setDoc(doc(db, 'consultationRequests', requestId), {
      userId: user.uid,
      fullName,
      contactPhone: normalizedPhone,
      category: input.category,
      budgetRange,
      notes,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserConsultations(
  uid: string,
  onUpdate: (items: ConsultationRequestItem[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'consultationRequests'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ConsultationRequestItem, 'id'>),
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
    (err) => handleFirestoreError(err, OperationType.LIST, 'consultationRequests'),
  );
}
