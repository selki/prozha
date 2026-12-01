import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeId, sanitizeString } from '../lib/format';
import {
  ADMIN_EMAIL,
  type ProjectItem,
  type ProjectThreadItem,
  type ThreadMessageItem,
  type ThreadPhase,
  type UserProfile,
} from '../types';

export function buildThreadId(projectId: string, freelancerId: string): string {
  const cleanProj = projectId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const cleanFree = freelancerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  return `thr_${cleanProj}_${cleanFree}`;
}

export function deriveThreadPhase(project: ProjectItem): ThreadPhase {
  return project.status === 'open' ? 'pre_award' : 'active_work';
}

function getTimestampMillis(ts?: { toMillis?: () => number } | null): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return Date.now();
}

export function subscribeUserThreads(
  user: User,
  onUpdate: (threads: ProjectThreadItem[]) => void,
): Unsubscribe {
  const clientMap = new Map<string, ProjectThreadItem>();
  const freelancerMap = new Map<string, ProjectThreadItem>();

  const emitMerged = () => {
    const merged = new Map<string, ProjectThreadItem>();
    for (const [k, v] of clientMap) merged.set(k, v);
    for (const [k, v] of freelancerMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort(
      (a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt),
    );
    onUpdate(list);
  };

  const unsubClient = onSnapshot(
    query(collection(db, 'projectThreads'), where('clientId', '==', user.uid)),
    (snap) => {
      clientMap.clear();
      for (const d of snap.docs) {
        clientMap.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<ProjectThreadItem, 'id'>),
        });
      }
      emitMerged();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'projectThreads'),
  );

  const unsubFreelancer = onSnapshot(
    query(collection(db, 'projectThreads'), where('freelancerId', '==', user.uid)),
    (snap) => {
      freelancerMap.clear();
      for (const d of snap.docs) {
        freelancerMap.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<ProjectThreadItem, 'id'>),
        });
      }
      emitMerged();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'projectThreads'),
  );

  return () => {
    unsubClient();
    unsubFreelancer();
  };
}

export function subscribeThreadMessages(
  threadId: string,
  clientId: string,
  freelancerId: string,
  user: User,
  onUpdate: (messages: ThreadMessageItem[]) => void,
): Unsubscribe {
  const path = `projectThreads/${threadId}/messages`;
  const isAdmin = Boolean(user.emailVerified && user.email === ADMIN_EMAIL);
  const colRef = collection(db, 'projectThreads', threadId, 'messages');

  let q;
  if (clientId === user.uid) {
    q = query(colRef, where('clientId', '==', user.uid));
  } else if (freelancerId === user.uid) {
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
      const list = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ThreadMessageItem, 'id'>),
        }))
        .sort((a, b) => getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt));
      onUpdate(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function sendProjectMessage(params: {
  user: User;
  profile: UserProfile;
  project: ProjectItem;
  freelancerId: string;
  freelancerName: string;
  body: string;
}): Promise<string> {
  const { user, profile, project, freelancerId, freelancerName, body } = params;
  const cleanBody = sanitizeString(body, 2000);
  if (!cleanBody) {
    throw new Error('متن پیام نمی‌تواند خالی باشد.');
  }

  const threadId = buildThreadId(project.id, freelancerId);
  const messageId = generateSafeId('msg');
  const threadRef = doc(db, 'projectThreads', threadId);
  const messageRef = doc(db, 'projectThreads', threadId, 'messages', messageId);

  const senderRole: 'client' | 'freelancer' =
    project.clientId === user.uid ? 'client' : 'freelancer';
  const phase = deriveThreadPhase(project);
  const previewText = sanitizeString(cleanBody, 300);

  try {
    const existingSnap = await getDoc(threadRef);
    const batch = writeBatch(db);

    if (!existingSnap.exists()) {
      batch.set(threadRef, {
        projectId: project.id,
        projectTitle: sanitizeString(project.title, 160),
        clientId: project.clientId,
        clientName: sanitizeString(project.clientName, 80),
        freelancerId,
        freelancerName: sanitizeString(freelancerName, 80),
        phase,
        lastMessageText: previewText,
        lastSenderId: user.uid,
        messagesCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevCount = Number((existingSnap.data() as ProjectThreadItem).messagesCount || 0);
      batch.update(threadRef, {
        lastMessageText: previewText,
        lastSenderId: user.uid,
        messagesCount: prevCount + 1,
        phase,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(messageRef, {
      threadId,
      projectId: project.id,
      clientId: project.clientId,
      freelancerId,
      senderId: user.uid,
      senderName: sanitizeString(profile.displayName, 80),
      senderRole,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projectThreads/${threadId}`);
  }
}
