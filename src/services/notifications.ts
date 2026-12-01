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
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeId, sanitizeString } from '../lib/format';
import type {
  AdminAnnouncementItem,
  AnnouncementAudience,
  AnnouncementPriority,
  InterviewMessageItem,
  InterviewRoomItem,
  NotificationCategory,
  UserNotificationItem,
  UserProfile,
} from '../types';

function toMillis(ts?: { toMillis?: () => number } | null): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

function sortDesc<T extends { createdAt?: { toMillis?: () => number } | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

function sortAsc<T extends { createdAt?: { toMillis?: () => number } | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
}

// ============================================================================
// 1. Per-User Real-Time Notifications (/users/{userId}/notifications)
// ============================================================================

export function subscribeUserNotifications(
  userId: string,
  onUpdate: (items: UserNotificationItem[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'users', userId, 'notifications'),
    where('recipientId', '==', userId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<UserNotificationItem, 'id'>),
      }));
      onUpdate(sortDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${userId}/notifications`);
    },
  );
}

export interface SendUserNotificationInput {
  recipientId: string;
  senderName?: string;
  category: NotificationCategory;
  title: string;
  body: string;
  refId?: string;
  targetView?: 'projects' | 'workspace' | 'escrow' | 'admin' | 'home';
  targetTab?: string;
}

/**
 * Best-effort real-time notification emitter.
 * Silently skips if the recipient is the current user or is a seeded preview account
 * that has no /users/{uid} document in Firestore.
 */
export async function emitUserNotification(input: SendUserNotificationInput): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const recipientId = input.recipientId.trim();
  if (!recipientId || recipientId === currentUser.uid) return;
  if (recipientId.startsWith('seed_') || recipientId.startsWith('showcase_')) return;

  const notificationId = generateSafeId('ntf');
  const title = sanitizeString(input.title, 120);
  const body = sanitizeString(input.body, 500);
  if (title.length < 3 || body.length < 3) return;

  try {
    await setDoc(doc(db, 'users', recipientId, 'notifications', notificationId), {
      recipientId,
      senderId: currentUser.uid,
      senderName: sanitizeString(
        input.senderName || currentUser.displayName || 'کاربر پروژه‌لینکس',
        80,
      ),
      category: input.category,
      title,
      body,
      refId: sanitizeString(input.refId || '', 128),
      targetView: input.targetView || 'workspace',
      targetTab: sanitizeString(input.targetTab || '', 40),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking: never break primary business transaction if recipient doc doesn't exist
  }
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
  isRead = true,
): Promise<void> {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notifications', notificationId), {
      isRead,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  userId: string,
  unreadNotificationIds: string[],
): Promise<void> {
  if (unreadNotificationIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of unreadNotificationIds.slice(0, 100)) {
      batch.update(doc(db, 'users', userId, 'notifications', id), { isRead: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}/notifications`);
  }
}

export async function deleteUserNotification(
  userId: string,
  notificationId: string,
): Promise<void> {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notifications', notificationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ============================================================================
// 2. Platform-Wide Real-Time Admin Announcements (/announcements)
// ============================================================================

export function subscribeActiveAnnouncements(
  onUpdate: (items: AdminAnnouncementItem[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'announcements'), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminAnnouncementItem, 'id'>),
      }));
      onUpdate(sortDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'announcements');
    },
  );
}

export function subscribeAllAnnouncementsForAdmin(
  onUpdate: (items: AdminAnnouncementItem[]) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'announcements'),
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminAnnouncementItem, 'id'>),
      }));
      onUpdate(sortDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'announcements');
    },
  );
}

export interface PublishAnnouncementInput {
  title: string;
  body: string;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementAudience;
}

export async function adminPublishAnnouncement(
  user: User,
  profile: UserProfile,
  input: PublishAnnouncementInput,
): Promise<string> {
  const title = sanitizeString(input.title, 140);
  const body = sanitizeString(input.body, 1200);
  if (title.length < 3) {
    throw new Error('عنوان اطلاعیه مدیریت باید حداقل ۳ کاراکتر باشد.');
  }
  if (body.length < 5) {
    throw new Error('متن اطلاعیه باید حداقل ۵ کاراکتر باشد.');
  }
  const announcementId = generateSafeId('ann');
  try {
    await setDoc(doc(db, 'announcements', announcementId), {
      title,
      body,
      priority: input.priority,
      targetAudience: input.targetAudience,
      authorId: user.uid,
      authorName: sanitizeString(profile.displayName || 'مدیریت پروژه‌لینکس', 80),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return announcementId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `announcements/${announcementId}`);
  }
}

export async function adminToggleAnnouncementActive(
  announcementId: string,
  isActive: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'announcements', announcementId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `announcements/${announcementId}`);
  }
}

export async function adminDeleteAnnouncement(announcementId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `announcements/${announcementId}`);
  }
}

// ============================================================================
// 3. Real-Time Conference Room Messages (/interviewRooms/{roomId}/messages)
// ============================================================================

export function subscribeInterviewRoomMessages(
  room: InterviewRoomItem,
  user: User,
  isAdmin: boolean,
  onUpdate: (messages: InterviewMessageItem[]) => void,
): Unsubscribe {
  const colRef = collection(db, 'interviewRooms', room.id, 'messages');
  let q;
  if (room.clientId === user.uid) {
    q = query(colRef, where('clientId', '==', user.uid));
  } else if (room.freelancerId === user.uid) {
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
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<InterviewMessageItem, 'id'>),
      }));
      onUpdate(sortAsc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `interviewRooms/${room.id}/messages`);
    },
  );
}

export async function sendInterviewRoomMessage(
  user: User,
  profile: UserProfile,
  room: InterviewRoomItem,
  body: string,
): Promise<string> {
  const cleanBody = sanitizeString(body, 1500);
  if (!cleanBody) {
    throw new Error('متن پیام اتاق کنفرانس نمی‌تواند خالی باشد.');
  }
  const messageId = generateSafeId('imsg');
  const senderName = sanitizeString(profile.displayName || 'کاربر پروژه‌لینکس', 80);

  try {
    await setDoc(doc(db, 'interviewRooms', room.id, 'messages', messageId), {
      roomId: room.id,
      clientId: room.clientId,
      freelancerId: room.freelancerId,
      senderId: user.uid,
      senderName,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });

    const recipientId = room.clientId === user.uid ? room.freelancerId : room.clientId;
    void emitUserNotification({
      recipientId,
      senderName,
      category: 'conference_message',
      title: `پیام جدید در اتاق کنفرانس: ${room.projectTitle}`,
      body: `${senderName}: ${cleanBody.slice(0, 180)}`,
      refId: room.id,
      targetView: 'workspace',
      targetTab: 'interviews',
    });

    return messageId;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `interviewRooms/${room.id}/messages/${messageId}`,
    );
  }
}
