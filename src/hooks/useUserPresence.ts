import { useEffect, useState } from 'react';
import { ref as rtdbRef, onValue } from 'firebase/database';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, rtdb } from '../lib/firebase';
import { isRtdbAvailable } from '../services/rtdbRoomService';
import {
  getUserPresence,
  PresenceLike,
  UserPresenceInfo,
} from '../utils/presenceHelper';

/**
 * Subscribes to a user's live presence via Firebase Realtime Database (`presence/{uid}`)
 * when available, or falls back to live Firestore (`users/{uid}`) snapshot so online/offline
 * status, offline duration, and active chatroom ID stay real-time across all users.
 */
export function useUserPresence(
  userId?: string | null,
  initialUser?: PresenceLike | null,
  forceOnline: boolean = false
): UserPresenceInfo {
  const [livePresenceDoc, setLivePresenceDoc] = useState<PresenceLike | null>(
    initialUser || null
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setLivePresenceDoc(initialUser || null);
  }, [
    userId,
    initialUser?.isOnline,
    initialUser?.lastSeenMs,
    initialUser?.lastSeen,
    initialUser?.activeRoomId,
    initialUser?.activeRoomTitle,
  ]);

  useEffect(() => {
    if (forceOnline || !userId || userId.startsWith('u-')) {
      return;
    }

    let unsubRtdb: (() => void) | null = null;
    if (rtdb && isRtdbAvailable()) {
      const presenceRef = rtdbRef(rtdb, `presence/${userId}`);
      unsubRtdb = onValue(
        presenceRef,
        (snap) => {
          if (snap.exists()) {
            const d = snap.val() as PresenceLike;
            setLivePresenceDoc((prev) => ({
              ...(prev || {}),
              isOnline: d.isOnline,
              lastSeenMs: d.lastSeenMs ?? prev?.lastSeenMs ?? null,
              lastSeen: d.lastSeen ?? prev?.lastSeen,
              activeRoomId: d.activeRoomId || null,
              activeRoomTitle: d.activeRoomTitle || null,
            }));
          }
        },
        () => {}
      );
    }

    const userDocRef = doc(db, 'users', userId);
    const unsubFirestore = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as PresenceLike;
          setLivePresenceDoc((prev) => ({
            ...(prev || {}),
            isOnline: prev?.isOnline !== undefined ? prev.isOnline : d.isOnline,
            lastSeenMs: d.lastSeenMs ?? prev?.lastSeenMs ?? null,
            lastSeen: d.lastSeen ?? prev?.lastSeen,
            updatedAt: d.updatedAt ?? prev?.updatedAt,
            lastLoginAt: d.lastLoginAt ?? prev?.lastLoginAt,
            createdAt: d.createdAt ?? prev?.createdAt,
            activeRoomId:
              prev?.activeRoomId !== undefined ? prev.activeRoomId : d.activeRoomId || null,
            activeRoomTitle:
              prev?.activeRoomTitle !== undefined
                ? prev.activeRoomTitle
                : d.activeRoomTitle || null,
          }));
        }
      },
      () => {}
    );

    return () => {
      if (unsubRtdb) unsubRtdb();
      unsubFirestore();
    };
  }, [userId, forceOnline]);

  useEffect(() => {
    if (forceOnline) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, [forceOnline]);

  if (forceOnline) {
    return {
      isOnline: true,
      label: 'Online',
      compactLabel: 'Online',
      relativeOfflineLabel: 'Online',
      lastSeenMs: nowMs,
      activeRoomId: initialUser?.activeRoomId || null,
      activeRoomTitle: initialUser?.activeRoomTitle || null,
    };
  }

  return getUserPresence(livePresenceDoc || initialUser, nowMs);
}

/**
 * Batch presence subscriber via Firebase Realtime Database (`presence/{uid}`).
 */
export function useUsersPresenceMap(
  userIds: string[]
): { presenceMap: Record<string, PresenceLike>; nowMs: number } {
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceLike>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const normalizedKey = Array.from(
    new Set(userIds.filter((id) => Boolean(id) && !id.startsWith('u-')))
  )
    .slice(0, 40)
    .sort()
    .join(',');

  useEffect(() => {
    const dbRtdb = rtdb;
    if (!normalizedKey || !dbRtdb || !isRtdbAvailable()) return;
    const ids = normalizedKey.split(',').filter(Boolean);
    const unsubs: Array<() => void> = [];

    ids.forEach((uid) => {
      const unsub = onValue(
        rtdbRef(dbRtdb, `presence/${uid}`),
        (snap) => {
          if (snap.exists()) {
            const d = snap.val() as PresenceLike;
            const nextRoomId = d.activeRoomId || null;
            const nextRoomTitle = d.activeRoomTitle || null;
            setPresenceMap((prev) => {
              const existing = prev[uid];
              if (
                existing &&
                existing.isOnline === d.isOnline &&
                existing.lastSeenMs === d.lastSeenMs &&
                (existing.activeRoomId || null) === nextRoomId &&
                (existing.activeRoomTitle || null) === nextRoomTitle
              ) {
                return prev;
              }
              return {
                ...prev,
                [uid]: {
                  isOnline: d.isOnline,
                  lastSeenMs: d.lastSeenMs,
                  lastSeen: d.lastSeen,
                  activeRoomId: nextRoomId,
                  activeRoomTitle: nextRoomTitle,
                },
              };
            });
          }
        },
        () => {}
      );
      unsubs.push(unsub);
    });

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [normalizedKey]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  return { presenceMap, nowMs };
}
