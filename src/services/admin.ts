import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeId, sanitizeString } from '../lib/format';
import { emitUserNotification } from './notifications';
import type {
  EscrowContractItem,
  IdentityVerificationItem,
  ShopOrderItem,
  UserProfile,
  UserSystemRole,
  WalletTransactionItem,
} from '../types';

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export async function adminFetchAllEscrows(): Promise<EscrowContractItem[]> {
  try {
    const snap = await getDocs(collection(db, 'escrowContracts'));
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EscrowContractItem, 'id'>),
    }));
    return sortByCreatedDesc(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'escrowContracts');
  }
}

export async function adminFetchAllShopOrders(): Promise<ShopOrderItem[]> {
  try {
    const snap = await getDocs(collection(db, 'shopOrders'));
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ShopOrderItem, 'id'>),
    }));
    return sortByCreatedDesc(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shopOrders');
  }
}

export async function adminFetchAllWalletTransactions(): Promise<WalletTransactionItem[]> {
  try {
    const snap = await getDocs(collection(db, 'walletTransactions'));
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WalletTransactionItem, 'id'>),
    }));
    return sortByCreatedDesc(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'walletTransactions');
  }
}

export async function adminFetchUserIdentityLogs(
  userId: string,
): Promise<IdentityVerificationItem[]> {
  const path = `users/${userId}/identityVerifications`;
  try {
    const snap = await getDocs(collection(db, 'users', userId, 'identityVerifications'));
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<IdentityVerificationItem, 'id'>),
    }));
    return sortByCreatedDesc(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserRole(
  targetUserId: string,
  role: UserSystemRole,
): Promise<void> {
  const path = `users/${targetUserId}`;
  try {
    await updateDoc(doc(db, 'users', targetUserId), {
      role,
      updatedAt: serverTimestamp(),
    });
    void emitUserNotification({
      recipientId: targetUserId,
      senderName: 'مدیریت پروژه‌لینکس',
      category: 'admin_announcement',
      title: 'تغییر سطح دسترسی حساب کاربری',
      body:
        role === 'admin'
          ? 'سطح دسترسی حساب کاربری شما توسط مدیریت به «مدیر سامانه (Admin)» ارتقا یافت.'
          : 'سطح دسترسی حساب کاربری شما به «کاربر عادی» تغییر یافت.',
      refId: targetUserId,
      targetView: 'workspace',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type DisputeResolutionAction = 'release_to_payee' | 'refund_to_payer';

export async function adminResolveDispute(
  escrow: EscrowContractItem,
  resolution: DisputeResolutionAction,
  arbitrationNote: string,
): Promise<void> {
  if (escrow.status === 'released' || escrow.status === 'refunded') {
    throw new Error('این قرارداد پرداخت امن قبلاً به صورت نهایی تعیین تکلیف شده است.');
  }

  const path = `escrowContracts/${escrow.id}`;
  try {
    const linkedCollection = escrow.refType === 'project' ? 'projects' : 'shopOrders';
    const [payerSnap, payeeSnap, linkedSnap] = await Promise.all([
      getDoc(doc(db, 'users', escrow.payerId)),
      getDoc(doc(db, 'users', escrow.payeeId)),
      getDoc(doc(db, linkedCollection, escrow.refId)),
    ]);

    const cleanNote = sanitizeString(arbitrationNote, 500);
    const verdictLabel =
      resolution === 'release_to_payee'
        ? 'رای داوری مدیریت: آزادسازی وجه به نفع مجری'
        : 'رای داوری مدیریت: بازگشت وجه به کیف پول پرداخت‌کننده';
    const combinedDeliveryNote = sanitizeString(
      [escrow.deliveryNote, `${verdictLabel}${cleanNote ? ` — ${cleanNote}` : ''}`]
        .filter(Boolean)
        .join('\n\n'),
      1500,
    );

    const batch = writeBatch(db);

    if (resolution === 'release_to_payee') {
      const netPayout = Math.max(0, escrow.amount - escrow.platformFee);

      batch.update(doc(db, 'escrowContracts', escrow.id), {
        status: 'released',
        deliveryNote: combinedDeliveryNote,
        updatedAt: serverTimestamp(),
      });

      if (linkedSnap.exists()) {
        batch.update(doc(db, linkedCollection, escrow.refId), {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      }

      if (payerSnap.exists()) {
        const payer = payerSnap.data() as UserProfile;
        batch.update(doc(db, 'users', escrow.payerId), {
          escrowBalance: Math.max(0, (payer.escrowBalance || 0) - escrow.amount),
          completedProjects: (payer.completedProjects || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      let payeeBalanceAfter = netPayout;
      if (payeeSnap.exists()) {
        const payee = payeeSnap.data() as UserProfile;
        payeeBalanceAfter = (payee.walletBalance || 0) + netPayout;
        batch.update(doc(db, 'users', escrow.payeeId), {
          walletBalance: payeeBalanceAfter,
          completedProjects: (payee.completedProjects || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      if (netPayout >= 1000) {
        const txId = generateSafeId('tx');
        batch.set(doc(db, 'walletTransactions', txId), {
          userId: escrow.payeeId,
          type: 'escrow_release',
          amount: netPayout,
          balanceAfter: payeeBalanceAfter,
          description: sanitizeString(
            `آزادسازی با رای داوری مدیریت (کسر کارمزد): ${escrow.title}`,
            240,
          ),
          refId: escrow.id,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(doc(db, 'escrowContracts', escrow.id), {
        status: 'refunded',
        deliveryNote: combinedDeliveryNote,
        updatedAt: serverTimestamp(),
      });

      if (linkedSnap.exists()) {
        batch.update(doc(db, linkedCollection, escrow.refId), {
          status: escrow.refType === 'project' ? 'cancelled' : 'refunded',
          updatedAt: serverTimestamp(),
        });
      }

      let payerWalletAfter = escrow.amount;
      if (payerSnap.exists()) {
        const payer = payerSnap.data() as UserProfile;
        payerWalletAfter = (payer.walletBalance || 0) + escrow.amount;
        batch.update(doc(db, 'users', escrow.payerId), {
          escrowBalance: Math.max(0, (payer.escrowBalance || 0) - escrow.amount),
          walletBalance: payerWalletAfter,
          updatedAt: serverTimestamp(),
        });
      }

      if (escrow.amount >= 1000) {
        const txId = generateSafeId('tx');
        batch.set(doc(db, 'walletTransactions', txId), {
          userId: escrow.payerId,
          type: 'refund',
          amount: escrow.amount,
          balanceAfter: payerWalletAfter,
          description: sanitizeString(
            `بازگشت وجه با رای داوری مدیریت: ${escrow.title}`,
            240,
          ),
          refId: escrow.id,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    const verdictBody = `${verdictLabel}${cleanNote ? ` — ${cleanNote}` : ''}`;
    const notifPayload = {
      senderName: 'هیات داوری پروژه‌لینکس',
      category: 'project_status' as const,
      title: `صدور رای داوری برای «${escrow.title}»`,
      body: verdictBody,
      refId: escrow.id,
      targetView: 'escrow' as const,
    };
    void emitUserNotification({ recipientId: escrow.payerId, ...notifPayload });
    void emitUserNotification({ recipientId: escrow.payeeId, ...notifPayload });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
