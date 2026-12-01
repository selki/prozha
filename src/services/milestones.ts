import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calculatePlatformFee,
  generateSafeId,
  sanitizeString,
} from '../lib/format';
import {
  ADMIN_EMAIL,
  type ProjectItem,
  type ProjectMilestoneItem,
  type UserProfile,
} from '../types';

function getMillis(ts?: { toMillis?: () => number } | null): number {
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  return 0;
}

export function subscribeProjectMilestones(
  project: ProjectItem,
  user: User,
  onUpdate: (milestones: ProjectMilestoneItem[]) => void,
): Unsubscribe {
  const path = `projects/${project.id}/milestones`;
  const isAdmin = Boolean(user.emailVerified && user.email === ADMIN_EMAIL);
  const colRef = collection(db, 'projects', project.id, 'milestones');

  let q;
  if (project.clientId === user.uid) {
    q = query(colRef, where('clientId', '==', user.uid));
  } else if (project.selectedFreelancerId === user.uid) {
    q = query(colRef, where('freelancerId', '==', user.uid));
  } else if (isAdmin) {
    q = query(colRef);
  } else {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProjectMilestoneItem, 'id'>),
        }))
        .sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
      onUpdate(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function createProjectMilestone(
  user: User,
  project: ProjectItem,
  input: {
    title: string;
    description: string;
    amount: number;
    dueDays: number;
  },
): Promise<string> {
  const milestoneId = generateSafeId('ms');
  const path = `projects/${project.id}/milestones/${milestoneId}`;
  const title = sanitizeString(input.title, 140);
  const description = sanitizeString(input.description, 1000);
  const amount = Math.round(input.amount);
  const dueDays = Math.min(365, Math.max(1, Math.round(input.dueDays)));

  if (title.length < 3) {
    throw new Error('عنوان مرحله باید حداقل ۳ کاراکتر باشد.');
  }
  if (amount < 50000) {
    throw new Error('مبلغ مرحله باید حداقل ۵۰,۰۰۰ تومان باشد.');
  }

  try {
    await setDoc(doc(db, 'projects', project.id, 'milestones', milestoneId), {
      projectId: project.id,
      clientId: project.clientId || user.uid,
      freelancerId: project.selectedFreelancerId || '',
      title,
      description,
      amount,
      dueDays,
      progress: 0,
      status: 'planned',
      escrowId: '',
      deliveryNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return milestoneId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePlannedMilestone(
  projectId: string,
  milestoneId: string,
): Promise<void> {
  const path = `projects/${projectId}/milestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'milestones', milestoneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fundMilestoneIntoEscrow(
  user: User,
  profile: UserProfile,
  project: ProjectItem,
  milestone: ProjectMilestoneItem,
): Promise<string> {
  if (!project.selectedFreelancerId) {
    throw new Error('ابتدا باید یک فریلنسر برای این پروژه انتخاب شود.');
  }
  if (profile.walletBalance < milestone.amount) {
    throw new Error('موجودی کیف پول برای گروگذاری این مرحله کافی نیست. ابتدا کیف پول را شارژ کنید.');
  }

  const escrowId = generateSafeId('esc');
  const txId = generateSafeId('tx');
  const platformFee = calculatePlatformFee(milestone.amount);
  const newWallet = profile.walletBalance - milestone.amount;
  const newEscrow = profile.escrowBalance + milestone.amount;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'escrowContracts', escrowId), {
      refType: 'project',
      refId: project.id,
      title: sanitizeString(`مرحله: ${milestone.title} (${project.title})`, 160),
      payerId: user.uid,
      payerName: sanitizeString(profile.displayName, 80),
      payeeId: project.selectedFreelancerId,
      payeeName: sanitizeString(project.selectedFreelancerName || 'فریلنسر پروژه', 80),
      amount: milestone.amount,
      platformFee,
      status: 'funded',
      deliveryNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', project.id, 'milestones', milestone.id), {
      status: 'funded',
      freelancerId: project.selectedFreelancerId,
      escrowId,
      progress: Math.max(milestone.progress, 10),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      walletBalance: newWallet,
      escrowBalance: newEscrow,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'escrow_lock',
      amount: milestone.amount,
      balanceAfter: newWallet,
      description: sanitizeString(`گروگذاری پرداخت امن مرحله: ${milestone.title}`, 240),
      refId: escrowId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return escrowId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `escrowContracts/${escrowId}`);
  }
}

export async function updateMilestoneProgress(
  projectId: string,
  milestone: ProjectMilestoneItem,
  nextProgress: number,
): Promise<void> {
  const clamped = Math.min(100, Math.max(0, Math.round(nextProgress)));
  const path = `projects/${projectId}/milestones/${milestone.id}`;
  const nextStatus =
    milestone.status === 'planned'
      ? 'planned'
      : clamped > 0
        ? 'in_progress'
        : 'funded';

  try {
    await updateDoc(doc(db, 'projects', projectId, 'milestones', milestone.id), {
      progress: clamped,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deliverMilestoneWork(
  projectId: string,
  milestone: ProjectMilestoneItem,
  deliveryNote: string,
): Promise<void> {
  const cleanNote = sanitizeString(deliveryNote, 1500);
  if (cleanNote.length < 5) {
    throw new Error('لطفاً توضیح تحویل یا لینک خروجی مرحله را وارد کنید.');
  }
  const path = `projects/${projectId}/milestones/${milestone.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'projects', projectId, 'milestones', milestone.id), {
      status: 'delivered',
      progress: 100,
      deliveryNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    if (milestone.escrowId) {
      batch.update(doc(db, 'escrowContracts', milestone.escrowId), {
        status: 'delivered',
        deliveryNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function releaseMilestoneEscrow(
  user: User,
  profile: UserProfile,
  project: ProjectItem,
  milestone: ProjectMilestoneItem,
): Promise<void> {
  if (!milestone.escrowId) {
    throw new Error('این مرحله هنوز در پرداخت امن گروگذاری نشده است.');
  }
  const txId = generateSafeId('tx');
  const nextEscrowBalance = Math.max(0, profile.escrowBalance - milestone.amount);
  const path = `projects/${project.id}/milestones/${milestone.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'escrowContracts', milestone.escrowId), {
      status: 'released',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', project.id, 'milestones', milestone.id), {
      status: 'released',
      progress: 100,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      escrowBalance: nextEscrowBalance,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'escrow_release',
      amount: milestone.amount,
      balanceAfter: profile.walletBalance,
      description: sanitizeString(
        `آزادسازی پرداخت امن مرحله «${milestone.title}» (${project.title})`,
        240,
      ),
      refId: milestone.escrowId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
