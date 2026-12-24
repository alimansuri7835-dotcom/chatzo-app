import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface FirestoreGiftWallItem {
  giftId: string;
  name: string;
  iconUrl: string;
  count: number;
  totalDiamonds: number;
  lastSentAtMs: number;
}

function normalizeGiftWallDoc(id: string, data: Record<string, any>): FirestoreGiftWallItem {
  const rawUrl = typeof data.iconUrl === 'string' ? data.iconUrl.trim() : '';
  const lastSentAtMs =
    typeof data.lastSentAt?.toMillis === 'function'
      ? data.lastSentAt.toMillis()
      : Number(data.lastSentAtMs || 0);

  return {
    giftId: String(data.giftId || id),
    name: String(data.name || 'Gift'),
    iconUrl: rawUrl.startsWith('https://') ? rawUrl : '',
    count: Math.max(0, Math.floor(Number(data.count || 0))),
    totalDiamonds: Math.max(0, Math.floor(Number(data.totalDiamonds || 0))),
    lastSentAtMs,
  };
}

export function subscribeToRoomGiftWall(
  roomId: string,
  onUpdate: (items: FirestoreGiftWallItem[]) => void,
  onError?: (err: Error) => void,
  maxItems = 60
): () => void {
  const cleanId = String(roomId || '').trim();
  if (!cleanId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'rooms', cleanId, 'giftWall'),
    orderBy('totalDiamonds', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirestoreGiftWallItem[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = normalizeGiftWallDoc(docSnap.id, docSnap.data() || {});
        if (parsed.count > 0) items.push(parsed);
      });
      onUpdate(items);
    },
    (err) => {
      console.warn('[giftWallService] subscribeToRoomGiftWall error:', err);
      onError?.(err);
    }
  );
}

export function subscribeToUserGiftWall(
  userId: string,
  onUpdate: (items: FirestoreGiftWallItem[]) => void,
  onError?: (err: Error) => void,
  maxItems = 60
): () => void {
  const cleanId = String(userId || '').trim();
  if (!cleanId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'users', cleanId, 'giftWall'),
    orderBy('totalDiamonds', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirestoreGiftWallItem[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = normalizeGiftWallDoc(docSnap.id, docSnap.data() || {});
        if (parsed.count > 0) items.push(parsed);
      });
      onUpdate(items);
    },
    (err) => {
      console.warn('[giftWallService] subscribeToUserGiftWall error:', err);
      onError?.(err);
    }
  );
}
