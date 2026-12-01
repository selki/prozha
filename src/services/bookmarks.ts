import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeString } from '../lib/format';
import type {
  ProjectItem,
  SavedItem,
  SavedItemType,
  ShopPackageItem,
} from '../types';

export function buildSavedItemId(itemType: SavedItemType, itemId: string): string {
  return `${itemType}_${itemId}`;
}

function sortSavedDesc(items: SavedItem[]): SavedItem[] {
  return [...items].sort((a, b) => {
    const aMs =
      a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bMs =
      b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export function subscribeUserSavedItems(
  uid: string,
  onUpdate: (items: SavedItem[]) => void,
): Unsubscribe {
  const path = `users/${uid}/savedItems`;
  const q = query(collection(db, 'users', uid, 'savedItems'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SavedItem, 'id'>),
      }));
      onUpdate(sortSavedDesc(rows));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function saveProjectBookmark(
  user: User,
  project: ProjectItem,
): Promise<string> {
  const savedId = buildSavedItemId('project', project.id);
  const path = `users/${user.uid}/savedItems/${savedId}`;
  const priceMin = Math.max(0, Math.min(5000000000, Math.round(project.budgetMin || 0)));
  const priceMax = Math.max(priceMin, Math.min(5000000000, Math.round(project.budgetMax || priceMin)));

  try {
    await setDoc(doc(db, 'users', user.uid, 'savedItems', savedId), {
      userId: user.uid,
      itemType: 'project',
      itemId: project.id,
      title: sanitizeString(project.title, 160),
      category: project.category,
      ownerName: sanitizeString(project.clientName || 'کارفرما', 80),
      priceMin,
      priceMax,
      coverImage: '',
      createdAt: serverTimestamp(),
    });
    return savedId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePackageBookmark(
  user: User,
  pkg: ShopPackageItem,
): Promise<string> {
  const savedId = buildSavedItemId('shop_package', pkg.id);
  const path = `users/${user.uid}/savedItems/${savedId}`;
  const priceMin = Math.max(0, Math.min(5000000000, Math.round(pkg.basicPrice || 0)));
  const priceMax = Math.max(
    priceMin,
    Math.min(5000000000, Math.round(pkg.premiumPrice || pkg.basicPrice || 0)),
  );

  try {
    await setDoc(doc(db, 'users', user.uid, 'savedItems', savedId), {
      userId: user.uid,
      itemType: 'shop_package',
      itemId: pkg.id,
      title: sanitizeString(pkg.title, 160),
      category: pkg.category,
      ownerName: sanitizeString(pkg.sellerName || 'فریلنسر', 80),
      priceMin,
      priceMax,
      coverImage: sanitizeString(pkg.coverImage || '', 300),
      createdAt: serverTimestamp(),
    });
    return savedId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedBookmark(
  user: User,
  itemType: SavedItemType,
  itemId: string,
): Promise<void> {
  const savedId = buildSavedItemId(itemType, itemId);
  const path = `users/${user.uid}/savedItems/${savedId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'savedItems', savedId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
