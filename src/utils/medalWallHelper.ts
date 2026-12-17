import { MedalWallEntry, User } from '../types';

const DEFAULT_MEDAL_GRADIENTS = [
  {
    bg: 'from-amber-400 via-yellow-500 to-amber-700',
    ring: 'border-amber-200',
  },
  {
    bg: 'from-sky-400 via-blue-500 to-indigo-600',
    ring: 'border-sky-200',
  },
  {
    bg: 'from-fuchsia-400 via-purple-500 to-indigo-600',
    ring: 'border-pink-200',
  },
];

/**
 * Append or refresh a genuinely received medal in a user's `medalWall` array.
 * Deduplicates by `id` and keeps the most recently received medals first.
 */
export function appendReceivedMedal(
  existing: MedalWallEntry[] | undefined | null,
  incoming: {
    id: string;
    name: string;
    icon?: string;
    imageUrl?: string;
    source?: string;
    bg?: string;
    ring?: string;
    receivedAt?: number;
    expiresAt?: number | null;
  }
): MedalWallEntry[] {
  const cleanId = String(incoming.id || '').trim();
  const cleanName = String(incoming.name || '').trim();
  if (!cleanId || !cleanName) {
    return Array.isArray(existing) ? existing : [];
  }

  const list = Array.isArray(existing) ? existing.filter((m) => m && m.id) : [];
  const palette = DEFAULT_MEDAL_GRADIENTS[list.length % DEFAULT_MEDAL_GRADIENTS.length];

  const entry: MedalWallEntry = {
    id: cleanId,
    name: cleanName,
    icon: incoming.icon || '🏅',
    ...(incoming.imageUrl ? { imageUrl: incoming.imageUrl } : {}),
    source: incoming.source || 'award',
    bg: incoming.bg || palette.bg,
    ring: incoming.ring || palette.ring,
    receivedAt:
      typeof incoming.receivedAt === 'number' && incoming.receivedAt > 0
        ? incoming.receivedAt
        : Date.now(),
    expiresAt:
      typeof incoming.expiresAt === 'number' && incoming.expiresAt > 0
        ? incoming.expiresAt
        : null,
  };

  const withoutDup = list.filter((m) => m.id !== cleanId);
  return [entry, ...withoutDup].sort(
    (a, b) => Number(b.receivedAt || 0) - Number(a.receivedAt || 0)
  );
}

/**
 * Returns ONLY real received medals for a user's Medal Wall.
 * Never fabricates synthetic role/VIP/gift/CP/tournament medals and never
 * includes legacy default/mock strings.
 */
export function getRealReceivedMedals(
  user: Partial<User> | null | undefined
): MedalWallEntry[] {
  if (!user) return [];

  const now = Date.now();
  const byId = new Map<string, MedalWallEntry>();

  // 1. Explicit real-time received medals stored in Firestore `user.medalWall`
  if (Array.isArray(user.medalWall)) {
    user.medalWall.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const id = String(raw.id || '').trim();
      const name = String(raw.name || '').trim();
      if (!id || !name) return;
      if (typeof raw.expiresAt === 'number' && raw.expiresAt > 0 && now > raw.expiresAt) {
        return;
      }
      const palette = DEFAULT_MEDAL_GRADIENTS[idx % DEFAULT_MEDAL_GRADIENTS.length];
      byId.set(id, {
        id,
        name,
        icon: raw.icon || '🏅',
        ...(raw.imageUrl ? { imageUrl: raw.imageUrl } : {}),
        source: raw.source || 'award',
        bg: raw.bg || palette.bg,
        ring: raw.ring || palette.ring,
        receivedAt: Number(raw.receivedAt || 0),
        expiresAt:
          typeof raw.expiresAt === 'number' && raw.expiresAt > 0 ? raw.expiresAt : null,
      });
    });
  }

  // 2. Active received `medal-wear` items from `user.backpackItems`
  if (Array.isArray(user.backpackItems)) {
    user.backpackItems.forEach((b, idx) => {
      if (!b || b.category !== 'medal-wear' || b.status !== 'active') return;
      if (typeof b.expiresAt === 'number' && b.expiresAt > 0 && now > b.expiresAt) {
        return;
      }
      const id = String(b.itemId || b.id || '').trim();
      const name = String(b.name || '').trim();
      if (!id || !name || byId.has(id)) return;
      const palette = DEFAULT_MEDAL_GRADIENTS[idx % DEFAULT_MEDAL_GRADIENTS.length];
      byId.set(id, {
        id,
        name,
        icon: b.icon || '🏅',
        source: b.source || 'bag',
        bg: palette.bg,
        ring: palette.ring,
        receivedAt: Number(b.obtainedAt || 0),
        expiresAt:
          typeof b.expiresAt === 'number' && b.expiresAt > 0 ? b.expiresAt : null,
      });
    });
  }

  return Array.from(byId.values()).sort(
    (a, b) => Number(b.receivedAt || 0) - Number(a.receivedAt || 0)
  );
}
