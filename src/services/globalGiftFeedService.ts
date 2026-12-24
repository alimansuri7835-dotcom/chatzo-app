import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { GiftBannerStyle } from './giftAddStudioService';

export const GLOBAL_GIFT_FEED_COLLECTION = 'globalGiftFeed';

export interface GlobalGiftFeedRecord {
  id?: string;
  giftId: string;
  giftName: string;
  iconUrl: string;
  price: number;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar: string;
  roomId: string;
  roomName: string;
  comboCount: number;
  bannerStyle?: GiftBannerStyle;
  createdAtMs: number;
  createdAt?: any;
}

function safeHttpsUrl(url?: string): string {
  const trimmed = String(url || '').trim();
  return trimmed.startsWith('https://') ? trimmed : '';
}

export async function publishGlobalGiftFeedEvent(
  input: Omit<GlobalGiftFeedRecord, 'id' | 'createdAt' | 'createdAtMs'>
): Promise<string | null> {
  const payload: Omit<GlobalGiftFeedRecord, 'id'> = {
    giftId: String(input.giftId || '').slice(0, 128),
    giftName: String(input.giftName || 'Gift').slice(0, 100),
    iconUrl: safeHttpsUrl(input.iconUrl),
    price: Math.max(0, Math.round(Number(input.price) || 0)),
    senderId: String(input.senderId || '').slice(0, 128),
    senderName: String(input.senderName || 'Member').slice(0, 80),
    senderAvatar: safeHttpsUrl(input.senderAvatar),
    receiverId: String(input.receiverId || '').slice(0, 128),
    receiverName: String(input.receiverName || 'Member').slice(0, 80),
    receiverAvatar: safeHttpsUrl(input.receiverAvatar),
    roomId: String(input.roomId || '').slice(0, 128),
    roomName: String(input.roomName || 'Chatzo Live').slice(0, 100),
    comboCount: Math.max(1, Math.round(Number(input.comboCount) || 1)),
    bannerStyle: input.bannerStyle || 'royal_gold',
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
  };

  if (!payload.giftId || !payload.senderId) return null;

  try {
    const ref = await addDoc(collection(db, GLOBAL_GIFT_FEED_COLLECTION), payload);
    return ref.id;
  } catch (err) {
    console.warn('[globalGiftFeedService] publishGlobalGiftFeedEvent error:', err);
    return null;
  }
}

/**
 * Subscribes to the latest record in `globalGiftFeed` with limit(1).
 * Skips the initial snapshot so historical gifts never replay on mount.
 */
export function subscribeToGlobalGiftFeed(
  onNewEvent: (record: GlobalGiftFeedRecord) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, GLOBAL_GIFT_FEED_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(1)
  );

  let hasInitialSnap = false;
  let lastSeenDocId = '';

  return onSnapshot(
    q,
    (snapshot) => {
      if (!hasInitialSnap) {
        hasInitialSnap = true;
        if (!snapshot.empty) {
          lastSeenDocId = snapshot.docs[0].id;
        }
        return;
      }

      if (snapshot.empty) return;
      const topDoc = snapshot.docs[0];
      if (topDoc.id === lastSeenDocId) return;
      lastSeenDocId = topDoc.id;

      const data = topDoc.data() || {};
      const createdAtMs =
        Number(data.createdAtMs) ||
        (typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now());

      // Ignore stale docs older than 30 seconds
      if (Date.now() - createdAtMs > 30000) return;

      onNewEvent({
        id: topDoc.id,
        giftId: String(data.giftId || ''),
        giftName: String(data.giftName || 'Gift'),
        iconUrl: safeHttpsUrl(data.iconUrl),
        price: Math.max(0, Number(data.price || 0)),
        senderId: String(data.senderId || ''),
        senderName: String(data.senderName || 'Member'),
        senderAvatar: safeHttpsUrl(data.senderAvatar),
        receiverId: String(data.receiverId || ''),
        receiverName: String(data.receiverName || 'Member'),
        receiverAvatar: safeHttpsUrl(data.receiverAvatar),
        roomId: String(data.roomId || ''),
        roomName: String(data.roomName || 'Chatzo Live'),
        comboCount: Math.max(1, Number(data.comboCount || 1)),
        bannerStyle:
          data.bannerStyle === 'cp_neon' || data.bannerStyle === 'vip_crown'
            ? data.bannerStyle
            : 'royal_gold',
        createdAtMs,
        createdAt: data.createdAt,
      });
    },
    (err) => {
      console.warn('[globalGiftFeedService] subscribeToGlobalGiftFeed error:', err);
      onError?.(err);
    }
  );
}
