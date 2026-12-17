import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { User } from '../types';
import { DEFAULT_AVATAR_DATA_URI } from '../utils/freshPlaceholders';
import { OFFICIAL_DIAMOND_ADMIN_ID } from './adminDiamondGrantService';
import {
  ensureGameWinControllerSubscribed,
  GAME_WIN_STATS_COLLECTION,
  getLiveWinControlConfig,
  WIN_CONTROL_MODE_META,
  WinControlMode,
} from './gameWinControllerService';
import {
  SHEEP_TIER_SPECS,
  SheepReactionEmoji,
  SheepSide,
  SheepTier,
} from '../components/room/games/SheepFightSprites';

export type SheepFightMode = 'pvp_room' | 'pvp_online' | 'bot';
export type SheepFightStatus = 'waiting' | 'playing' | 'finished';

export const SHEEP_FIGHT_STAKES = [0, 50, 100, 500, 1000] as const;
export type SheepFightStake = (typeof SHEEP_FIGHT_STAKES)[number];

export interface SheepFightPlayerInfo {
  uid: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  isBot?: boolean;
  hp: number;
  joinedAtMs: number;
}

export interface SheepFightSpawnEvent {
  eventId: string;
  side: SheepSide;
  lane: number; // 0..4
  tier: SheepTier;
  actorUid: string;
  atMs: number;
}

export interface SheepFightEmojiEvent {
  eventId: string;
  side: SheepSide | 'spectator';
  emoji: SheepReactionEmoji;
  actorName: string;
  actorUid?: string;
  atMs: number;
}

export interface SheepFightSyncedSheep {
  id: string;
  side: SheepSide;
  lane: number;
  tier: SheepTier;
  y: number; // 0 (top/opponent end) to 100 (bottom/player1 end)
}

export interface SheepFightSyncedBooster {
  id: string;
  lane: number;
  y: number;
  pushedBy?: SheepSide | null;
}

export interface SheepFightLiveMatch {
  gameType: 'sheep_fight';
  isActive: boolean;
  matchId: string;
  scope: 'room' | 'global';
  roomId: string;
  mode: SheepFightMode;
  stake: number;
  status: SheepFightStatus;
  hostUid: string;
  player1Id: string;
  player2Id: string | null;
  player1: SheepFightPlayerInfo; // Always plays from Bottom (White Sheep, pushing UP)
  player2: SheepFightPlayerInfo | null; // Plays from Top (Black Sheep, pushing DOWN)
  lastSpawnP1?: SheepFightSpawnEvent | null;
  lastSpawnP2?: SheepFightSpawnEvent | null;
  recentDeployments?: SheepFightSpawnEvent[];
  lastEmoji?: SheepFightEmojiEvent | null;
  syncedSheep?: SheepFightSyncedSheep[];
  syncedBoosters?: SheepFightSyncedBooster[];
  hp1?: number;
  hp2?: number;
  winnerSide?: SheepSide | null;
  winnerId?: string | null;
  winnerUid?: string | null;
  winnerName?: string | null;
  winnerReward?: number;
  houseMargin?: number;
  settled?: boolean;
  chargedUids?: string[];
  updatedBy: string;
  updatedAtMs: number;
}

export interface SheepFightLeaderboardEntry {
  uid: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  wins: number;
  matches: number;
  diamondsWon: number;
  updatedAtMs: number;
}

export interface BotCalibrationProfile {
  mode: WinControlMode;
  targetRtp: number;
  houseMarginRate: number;
  botCooldownMs: number;
  smartCounterChance: number;
  heavyTierBoost: number;
}

const GLOBAL_LOBBY_DOC_ROOM_ID = 'sheep_fight_global';

let cachedMasterAdminUid: string | null = null;

function isRealFirestoreUid(uid?: string | null): boolean {
  return Boolean(uid && !String(uid).startsWith('u-') && !String(uid).startsWith('bot_'));
}

function getRoomMatchDocRef(roomId: string) {
  return doc(db, 'rooms', roomId, 'activeGames', 'sheepFight');
}

function getRoomMatchDocPath(roomId: string): string {
  return `rooms/${roomId}/activeGames/sheepFight`;
}

function getGlobalQueueDocRef(matchId: string) {
  return doc(db, 'rooms', GLOBAL_LOBBY_DOC_ROOM_ID, 'activeGame', matchId);
}

function getLeaderboardCollectionRef() {
  return collection(db, 'rooms', GLOBAL_LOBBY_DOC_ROOM_ID, 'leaderboard');
}

/**
 * Resolves the Master Admin ID `78350001` Firestore user UID for atomic house-margin routing.
 */
export async function resolveMasterAdmin78350001Uid(): Promise<string | null> {
  if (cachedMasterAdminUid) return cachedMasterAdminUid;
  try {
    const q = query(
      collection(db, 'users'),
      where('uniqueId', '==', OFFICIAL_DIAMOND_ADMIN_ID),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      cachedMasterAdminUid = snap.docs[0].id;
      return cachedMasterAdminUid;
    }
  } catch {
    // Non-blocking fallback
  }
  return null;
}

/**
 * Calibrates the Smart AI Bot & house-margin percentage directly from Master Admin Console
 * Winning Controller (`strict` / `balanced` / `promo`).
 */
export function getSheepFightBotCalibration(): BotCalibrationProfile {
  ensureGameWinControllerSubscribed();
  const cfg = getLiveWinControlConfig();
  const activeMode: WinControlMode = cfg.masterEnabled ? cfg.mode : 'balanced';
  const rtp = WIN_CONTROL_MODE_META[activeMode]?.targetRtp ?? 0.78;

  if (activeMode === 'strict') {
    return {
      mode: 'strict',
      targetRtp: rtp,
      houseMarginRate: 0.15,
      botCooldownMs: 1450,
      smartCounterChance: 0.82,
      heavyTierBoost: 1.45,
    };
  }
  if (activeMode === 'promo') {
    return {
      mode: 'promo',
      targetRtp: rtp,
      houseMarginRate: 0.05,
      botCooldownMs: 2250,
      smartCounterChance: 0.45,
      heavyTierBoost: 0.75,
    };
  }
  return {
    mode: 'balanced',
    targetRtp: rtp,
    houseMarginRate: 0.1,
    botCooldownMs: 1800,
    smartCounterChance: 0.68,
    heavyTierBoost: 1.05,
  };
}

export function sanitizeSheepPlayer(u: Partial<User>, fallbackUid = 'player'): SheepFightPlayerInfo {
  const rawName = String(u.name || 'Player').trim();
  return {
    uid: String(u.id || fallbackUid).slice(0, 128),
    uniqueId: String(u.uniqueId || '').slice(0, 32),
    name: rawName ? rawName.slice(0, 24) : 'Player',
    avatar: String(u.avatar || DEFAULT_AVATAR_DATA_URI).slice(0, 2048),
    isBot: false,
    hp: 100,
    joinedAtMs: Date.now(),
  };
}

export function createSmartBotPlayer(calibration: BotCalibrationProfile): SheepFightPlayerInfo {
  const botNames = ['SrslyGud', 'WoolKing', 'FarmBoss', 'CloverRam', 'BarnHero'];
  const picked = botNames[Math.floor(Math.random() * botNames.length)];
  return {
    uid: `bot_sheep_${Date.now()}`,
    uniqueId: `bot_${calibration.mode}`,
    name: picked,
    avatar: 'bot_girl',
    isBot: true,
    hp: 100,
    joinedAtMs: Date.now(),
  };
}

/**
 * Picks a weighted random tier (`10kg` Mini Lamb most frequent `-7`, `80kg` Boss Ram rarest `-1`).
 */
export function rollWeightedSheepTier(heavyBoost = 1): SheepTier {
  const weights: Record<SheepTier, number> = {
    1: SHEEP_TIER_SPECS[1].spawnWeight,
    2: SHEEP_TIER_SPECS[2].spawnWeight,
    3: SHEEP_TIER_SPECS[3].spawnWeight * Math.max(0.7, heavyBoost * 0.95),
    4: SHEEP_TIER_SPECS[4].spawnWeight * heavyBoost,
    5: SHEEP_TIER_SPECS[5].spawnWeight * heavyBoost,
  };
  const total = weights[1] + weights[2] + weights[3] + weights[4] + weights[5];
  let r = Math.random() * total;
  for (const t of [1, 2, 3, 4, 5] as SheepTier[]) {
    r -= weights[t];
    if (r <= 0) return t;
  }
  return 1;
}

export function buildFreshSheepFightMatch(params: {
  roomId: string;
  hostUser: Partial<User>;
  mode: SheepFightMode;
  stake: number;
  scope?: 'room' | 'global';
  botPlayer?: SheepFightPlayerInfo | null;
}): SheepFightLiveMatch {
  const now = Date.now();
  const cleanStake = Math.max(0, Math.floor(Number(params.stake) || 0));
  const p1 = sanitizeSheepPlayer(params.hostUser, 'host');
  const isBotMode = params.mode === 'bot' && Boolean(params.botPlayer);

  return {
    gameType: 'sheep_fight',
    isActive: true,
    matchId: `sf_${now}_${Math.random().toString(36).slice(2, 7)}`,
    scope: params.scope || 'room',
    roomId: params.roomId || GLOBAL_LOBBY_DOC_ROOM_ID,
    mode: params.mode,
    stake: cleanStake,
    status: isBotMode ? 'playing' : 'waiting',
    hostUid: p1.uid,
    player1Id: p1.uid,
    player2Id: isBotMode ? params.botPlayer?.uid || null : null,
    player1: p1,
    player2: isBotMode ? params.botPlayer || null : null,
    lastSpawnP1: null,
    lastSpawnP2: null,
    recentDeployments: [],
    lastEmoji: null,
    syncedSheep: [],
    syncedBoosters: [],
    hp1: 100,
    hp2: 100,
    winnerSide: null,
    winnerId: null,
    winnerUid: null,
    winnerName: null,
    winnerReward: 0,
    houseMargin: 0,
    settled: false,
    chargedUids: [],
    updatedBy: p1.uid,
    updatedAtMs: now,
  };
}

/**
 * Atomically deducts the diamond entry fee via Firestore transaction before starting/joining a stake match.
 */
export async function deductSheepFightEntryFee(params: {
  userId: string;
  stake: number;
  matchId: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const cleanStake = Math.max(0, Math.floor(Number(params.stake) || 0));
  if (cleanStake <= 0) return { ok: true };
  if (!auth.currentUser || !isRealFirestoreUid(params.userId)) {
    return { ok: true };
  }

  const userRef = doc(db, 'users', params.userId);
  const path = `users/${params.userId}`;
  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User wallet profile not found.');
      }
      const data = userSnap.data() as Record<string, any>;
      const currentDiamonds = Math.max(0, Math.floor(Number(data?.diamonds) || 0));
      if (currentDiamonds < cleanStake) {
        throw new Error(`Insufficient Diamonds! Need ${cleanStake.toLocaleString()} 💎.`);
      }
      tx.update(userRef, {
        diamonds: currentDiamonds - cleanStake,
        totalCoinsSpent: Math.max(0, Math.floor(Number(data?.totalCoinsSpent) || 0)) + cleanStake,
        updatedAt: serverTimestamp(),
      });
    });

    // Non-blocking transaction history entry
    const txRef = doc(collection(db, 'users', params.userId, 'transactions'));
    void setDoc(txRef, {
      id: `sf_entry_${params.matchId}`,
      amount: -cleanStake,
      currency: 'diamonds',
      type: 'game_entry',
      title: `Sheep Fight Entry (${cleanStake.toLocaleString()} 💎)`,
      status: 'completed',
      date: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAt: serverTimestamp(),
    }).catch(() => {});

    return { ok: true };
  } catch (err: any) {
    const msg = String(err?.message || 'Entry fee transaction failed');
    if (msg.toLowerCase().includes('permission')) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // surfaced cleanly
      }
    }
    return { ok: false, reason: msg };
  }
}

/**
 * Refunds an entry fee safely if matchmaking is cancelled before a match starts.
 */
export async function refundSheepFightEntryFee(params: {
  userId: string;
  stake: number;
  matchId: string;
}): Promise<void> {
  const cleanStake = Math.max(0, Math.floor(Number(params.stake) || 0));
  if (cleanStake <= 0 || !auth.currentUser || !isRealFirestoreUid(params.userId)) return;

  const userRef = doc(db, 'users', params.userId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) return;
      const cur = Math.max(0, Math.floor(Number(snap.data()?.diamonds) || 0));
      tx.update(userRef, {
        diamonds: cur + cleanStake,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-blocking refund guard
  }
}

/**
 * Atomically settles the Sheep Fight match outcome:
 * 1. Guards idempotently on `settled === true`.
 * 2. Computes winner payout & Master Admin (`78350001`) house margin per Win Controller mode.
 * 3. Credits winner wallet + Master Admin `78350001` wallet inside a single Firestore transaction.
 * 4. Records Sheep Fight leaderboard stats & global margin telemetry.
 */
export async function settleSheepFightMatchTx(params: {
  match: SheepFightLiveMatch;
  winnerSide: SheepSide;
  currentUserId: string;
}): Promise<{
  settled: boolean;
  winnerUid: string;
  winnerName: string;
  winnerReward: number;
  houseMargin: number;
}> {
  const { match, winnerSide } = params;
  const winnerPlayer = winnerSide === 'white' ? match.player1 : match.player2;
  const winnerUid = winnerPlayer?.uid || '';
  const winnerName = winnerPlayer?.name || (winnerSide === 'white' ? 'Player 1' : 'Opponent');
  const stake = Math.max(0, Math.floor(Number(match.stake) || 0));
  const calibration = getSheepFightBotCalibration();

  let winnerReward = 0;
  let houseMargin = 0;

  if (stake > 0) {
    const isBotOpponent = Boolean(match.player2?.isBot);
    if (isBotOpponent) {
      if (winnerSide === 'white') {
        houseMargin = Math.max(0, Math.floor(stake * calibration.houseMarginRate));
        winnerReward = Math.max(stake, stake * 2 - houseMargin);
      } else {
        // Player lost to Bot: staked diamonds route cleanly as house margin to 78350001
        winnerReward = 0;
        houseMargin = stake;
      }
    } else {
      // Live 1v1 PvP: total pot = stake * 2
      const totalPot = stake * 2;
      houseMargin = Math.max(0, Math.floor(totalPot * calibration.houseMarginRate));
      winnerReward = Math.max(stake, totalPot - houseMargin);
    }
  }

  const docRef =
    match.scope === 'global'
      ? getGlobalQueueDocRef(match.matchId)
      : getRoomMatchDocRef(match.roomId);

  const masterAdminUid = stake > 0 ? await resolveMasterAdmin78350001Uid() : null;

  if (auth.currentUser) {
    try {
      await runTransaction(db, async (tx) => {
        // ALL READS FIRST
        const matchSnap = await tx.get(docRef);
        const existing = matchSnap.exists() ? (matchSnap.data() as Partial<SheepFightLiveMatch>) : null;
        if (existing?.settled && existing.matchId === match.matchId) {
          winnerReward = Number(existing.winnerReward || 0);
          houseMargin = Number(existing.houseMargin || 0);
          return;
        }

        const shouldCreditWinner = winnerReward > 0 && isRealFirestoreUid(winnerUid);
        const shouldCreditAdmin =
          houseMargin > 0 &&
          Boolean(masterAdminUid) &&
          isRealFirestoreUid(masterAdminUid);

        const sameWinnerAsAdmin =
          shouldCreditWinner && shouldCreditAdmin && winnerUid === masterAdminUid;

        const winnerRef = shouldCreditWinner ? doc(db, 'users', winnerUid) : null;
        const adminRef =
          shouldCreditAdmin && !sameWinnerAsAdmin && masterAdminUid
            ? doc(db, 'users', masterAdminUid)
            : null;

        const winnerSnap = winnerRef ? await tx.get(winnerRef) : null;
        const adminSnap = adminRef ? await tx.get(adminRef) : null;

        // ALL WRITES AFTER READS
        tx.set(
          docRef,
          {
            ...match,
            status: 'finished',
            winnerSide,
            winnerId: winnerUid,
            winnerUid,
            winnerName,
            winnerReward,
            houseMargin,
            settled: true,
            updatedBy: params.currentUserId,
            updatedAtMs: Date.now(),
          },
          { merge: true }
        );

        if (sameWinnerAsAdmin && winnerRef && winnerSnap?.exists()) {
          const cur = Math.max(0, Math.floor(Number(winnerSnap.data()?.diamonds) || 0));
          tx.update(winnerRef, {
            diamonds: cur + winnerReward + houseMargin,
            updatedAt: serverTimestamp(),
          });
        } else {
          if (winnerRef && winnerSnap?.exists() && winnerReward > 0) {
            const cur = Math.max(0, Math.floor(Number(winnerSnap.data()?.diamonds) || 0));
            tx.update(winnerRef, {
              diamonds: cur + winnerReward,
              updatedAt: serverTimestamp(),
            });
          }
          if (adminRef && adminSnap?.exists() && houseMargin > 0) {
            const curAdmin = Math.max(0, Math.floor(Number(adminSnap.data()?.diamonds) || 0));
            tx.update(adminRef, {
              diamonds: curAdmin + houseMargin,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });

      // Record winner wallet ledger + leaderboard + global margin telemetry non-blocking
      if (winnerReward > 0 && isRealFirestoreUid(winnerUid)) {
        const winTxRef = doc(collection(db, 'users', winnerUid, 'transactions'));
        void setDoc(winTxRef, {
          id: `sf_win_${match.matchId}`,
          amount: winnerReward,
          currency: 'diamonds',
          type: 'tournament_reward',
          title: `Sheep Fight Victory (+${winnerReward.toLocaleString()} 💎)`,
          status: 'completed',
          date: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }

      if (stake > 0) {
        const totalBet = match.player2?.isBot ? stake : stake * 2;
        const globalStatRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');
        void setDoc(
          globalStatRef,
          {
            gameId: 'global',
            totalBet: increment(totalBet),
            totalPayout: increment(winnerReward),
            netProfit: increment(totalBet - winnerReward),
            roundsPlayed: increment(1),
            updatedAtMs: Date.now(),
          },
          { merge: true }
        ).catch(() => {});
      }

      // Update leaderboard for human players
      const updateLb = async (p: SheepFightPlayerInfo | null, didWin: boolean, reward: number) => {
        if (!p || p.isBot || !isRealFirestoreUid(p.uid)) return;
        const lbRef = doc(getLeaderboardCollectionRef(), p.uid);
        await setDoc(
          lbRef,
          {
            uid: p.uid,
            uniqueId: p.uniqueId || '',
            name: p.name,
            avatar: p.avatar,
            wins: increment(didWin ? 1 : 0),
            matches: increment(1),
            diamondsWon: increment(didWin ? reward : 0),
            updatedAtMs: Date.now(),
          },
          { merge: true }
        ).catch(() => {});
      };
      void updateLb(match.player1, winnerSide === 'white', winnerReward);
      if (match.player2 && !match.player2.isBot) {
        void updateLb(match.player2, winnerSide === 'black', winnerReward);
      }
    } catch (err) {
      console.warn('[SheepFight] Settlement notice:', err);
    }
  }

  return {
    settled: true,
    winnerUid,
    winnerName,
    winnerReward,
    houseMargin,
  };
}

/**
 * Subscribe to the active Sheep Fight session inside a room (`rooms/{roomId}/activeGames/sheepFight`).
 */
export function subscribeRoomSheepFightGame(
  roomId: string,
  onData: (state: SheepFightLiveMatch | null) => void
): Unsubscribe {
  if (!roomId) {
    onData(null);
    return () => {};
  }
  const path = getRoomMatchDocPath(roomId);
  const ref = getRoomMatchDocRef(roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as SheepFightLiveMatch;
      if (!data || data.gameType !== 'sheep_fight') {
        onData(null);
        return;
      }
      onData(data);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Keep arena resilient on transient disconnects
      }
    }
  );
}

/**
 * Creates a live 'waiting' Sheep Fight lobby in `rooms/{roomId}/activeGames/sheepFight`
 * visible to everyone in the voice room without charging diamonds until the match starts.
 */
export async function createRoomSheepFightLobby(
  roomId: string,
  hostUser: Partial<User>,
  stake: number
): Promise<SheepFightLiveMatch> {
  const fresh = buildFreshSheepFightMatch({
    roomId,
    hostUser,
    mode: 'pvp_room',
    stake,
    scope: 'room',
  });
  if (auth.currentUser && roomId) {
    const ref = getRoomMatchDocRef(roomId);
    try {
      await setDoc(ref, fresh);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, getRoomMatchDocPath(roomId));
      } catch {
        // Non-blocking UI fallback
      }
    }
  }
  return fresh;
}

/**
 * Atomically joins an open waiting room lobby:
 * deducts the diamond entry fee from BOTH Player 1 and Player 2 inside one Firestore transaction
 * and flips status to 'playing' simultaneously for both players and all room spectators.
 */
export async function joinRoomSheepFightLobbyAtomic(params: {
  roomId: string;
  challenger: Partial<User>;
  onFallbackSpendChallenger?: (amount: number, reason: string) => boolean;
}): Promise<{ joined: boolean; match?: SheepFightLiveMatch; reason?: string }> {
  const { roomId, challenger, onFallbackSpendChallenger } = params;
  if (!roomId || !challenger?.id) {
    return { joined: false, reason: 'Invalid room or player.' };
  }
  const ref = getRoomMatchDocRef(roomId);
  const path = getRoomMatchDocPath(roomId);

  try {
    const result = await runTransaction(db, async (tx) => {
      // 1. ALL READS FIRST
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { joined: false as const, reason: 'Room lobby no longer exists.' };
      }
      const data = snap.data() as SheepFightLiveMatch;
      if (!data.isActive || data.status !== 'waiting') {
        return { joined: false as const, reason: 'Match already started.' };
      }
      if (data.player1?.uid === challenger.id) {
        return { joined: false as const, reason: 'You are already Player 1.' };
      }
      if (data.player2 && !data.player2.isBot) {
        return { joined: false as const, reason: 'Opponent slot already taken.' };
      }

      const stake = Math.max(0, Math.floor(Number(data.stake) || 0));
      const p1Uid = data.player1?.uid || '';
      const p2Uid = String(challenger.id);
      const p1IsReal = isRealFirestoreUid(p1Uid);
      const p2IsReal = isRealFirestoreUid(p2Uid);

      const p1Ref = stake > 0 && p1IsReal ? doc(db, 'users', p1Uid) : null;
      const p2Ref = stake > 0 && p2IsReal ? doc(db, 'users', p2Uid) : null;

      const p1Snap = p1Ref ? await tx.get(p1Ref) : null;
      const p2Snap = p2Ref ? await tx.get(p2Ref) : null;

      let p1Diamonds = 0;
      let p1Spent = 0;
      if (p1Ref) {
        if (!p1Snap?.exists()) {
          return { joined: false as const, reason: 'Host wallet profile not found.' };
        }
        const d1 = p1Snap.data() as Record<string, any>;
        p1Diamonds = Math.max(0, Math.floor(Number(d1?.diamonds) || 0));
        p1Spent = Math.max(0, Math.floor(Number(d1?.totalCoinsSpent) || 0));
        if (p1Diamonds < stake) {
          return {
            joined: false as const,
            reason: `${data.player1?.name || 'Host'} no longer has ${stake.toLocaleString()} 💎 for this stake.`,
          };
        }
      }

      let p2Diamonds = 0;
      let p2Spent = 0;
      if (p2Ref) {
        if (!p2Snap?.exists()) {
          return { joined: false as const, reason: 'Your wallet profile was not found.' };
        }
        const d2 = p2Snap.data() as Record<string, any>;
        p2Diamonds = Math.max(0, Math.floor(Number(d2?.diamonds) || 0));
        p2Spent = Math.max(0, Math.floor(Number(d2?.totalCoinsSpent) || 0));
        if (p2Diamonds < stake) {
          return {
            joined: false as const,
            reason: `Insufficient Diamonds! Need ${stake.toLocaleString()} 💎 to join.`,
          };
        }
      }

      // 2. ALL WRITES AFTER READS
      if (p1Ref && stake > 0) {
        tx.update(p1Ref, {
          diamonds: p1Diamonds - stake,
          totalCoinsSpent: p1Spent + stake,
          updatedAt: serverTimestamp(),
        });
      }
      if (p2Ref && stake > 0) {
        tx.update(p2Ref, {
          diamonds: p2Diamonds - stake,
          totalCoinsSpent: p2Spent + stake,
          updatedAt: serverTimestamp(),
        });
      }

      const p2 = sanitizeSheepPlayer(challenger, 'p2');
      const next: SheepFightLiveMatch = {
        ...data,
        status: 'playing',
        mode: 'pvp_room',
        player1Id: p1Uid,
        player2Id: p2.uid,
        player2: p2,
        hp1: 100,
        hp2: 100,
        recentDeployments: [],
        lastSpawnP1: null,
        lastSpawnP2: null,
        chargedUids: stake > 0 ? [p1Uid, p2.uid] : [],
        updatedBy: p2.uid,
        updatedAtMs: Date.now(),
      };
      tx.set(ref, next);
      return { joined: true as const, match: next, stake, p1Uid, p2Uid };
    });

    if (result.joined && result.stake && result.stake > 0) {
      if (!isRealFirestoreUid(result.p2Uid) && onFallbackSpendChallenger) {
        onFallbackSpendChallenger(result.stake, `Sheep Fight Entry (${result.stake} 💎)`);
      }
      const dateStr = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      for (const uid of [result.p1Uid, result.p2Uid]) {
        if (uid && isRealFirestoreUid(uid)) {
          const txRef = doc(collection(db, 'users', uid, 'transactions'));
          void setDoc(txRef, {
            id: `sf_entry_${result.match.matchId}_${uid}`,
            amount: -result.stake,
            currency: 'diamonds',
            type: 'game_entry',
            title: `Sheep Fight Entry (${result.stake.toLocaleString()} 💎)`,
            status: 'completed',
            date: dateStr,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    }

    return result.joined ? { joined: true, match: result.match } : { joined: false, reason: result.reason };
  } catch (err: any) {
    const msg = String(err?.message || 'Unable to join match.');
    if (msg.toLowerCase().includes('permission')) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // surfaced cleanly
      }
    }
    return { joined: false, reason: msg };
  }
}

/**
 * Starts an open waiting room lobby immediately against a calibrated Smart AI Bot
 * if no room challenger joined, deducting the host's entry stake atomically.
 */
export async function startWaitingLobbyVsBotAtomic(params: {
  roomId: string;
  hostUser: Partial<User>;
  onFallbackSpend?: (amount: number, reason: string) => boolean;
}): Promise<{ ok: boolean; match?: SheepFightLiveMatch; reason?: string }> {
  const { roomId, hostUser, onFallbackSpend } = params;
  if (!roomId || !hostUser?.id) {
    return { ok: false, reason: 'Invalid room or user.' };
  }
  const ref = getRoomMatchDocRef(roomId);
  const calibration = getSheepFightBotCalibration();
  const bot = createSmartBotPlayer(calibration);

  if (!auth.currentUser) {
    const localMatch = buildFreshSheepFightMatch({
      roomId,
      hostUser,
      mode: 'bot',
      stake: 0,
      scope: 'room',
      botPlayer: bot,
    });
    return { ok: true, match: localMatch };
  }

  try {
    const res = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { ok: false as const, reason: 'Lobby no longer active.' };
      }
      const data = snap.data() as SheepFightLiveMatch;
      if (!data.isActive || data.status !== 'waiting') {
        return { ok: false as const, reason: 'Match already started.' };
      }
      if (data.player1?.uid !== hostUser.id) {
        return { ok: false as const, reason: 'Only the lobby host can start vs Bot.' };
      }

      const stake = Math.max(0, Math.floor(Number(data.stake) || 0));
      const p1Uid = String(hostUser.id);
      const p1IsReal = isRealFirestoreUid(p1Uid);
      const p1Ref = stake > 0 && p1IsReal ? doc(db, 'users', p1Uid) : null;
      const p1Snap = p1Ref ? await tx.get(p1Ref) : null;

      let p1Diamonds = 0;
      let p1Spent = 0;
      if (p1Ref) {
        if (!p1Snap?.exists()) {
          return { ok: false as const, reason: 'Wallet profile not found.' };
        }
        const d1 = p1Snap.data() as Record<string, any>;
        p1Diamonds = Math.max(0, Math.floor(Number(d1?.diamonds) || 0));
        p1Spent = Math.max(0, Math.floor(Number(d1?.totalCoinsSpent) || 0));
        if (p1Diamonds < stake) {
          return { ok: false as const, reason: `Insufficient Diamonds! Need ${stake.toLocaleString()} 💎.` };
        }
      }

      if (p1Ref && stake > 0) {
        tx.update(p1Ref, {
          diamonds: p1Diamonds - stake,
          totalCoinsSpent: p1Spent + stake,
          updatedAt: serverTimestamp(),
        });
      }

      const next: SheepFightLiveMatch = {
        ...data,
        mode: 'bot',
        status: 'playing',
        player1Id: p1Uid,
        player2Id: bot.uid,
        player2: bot,
        hp1: 100,
        hp2: 100,
        recentDeployments: [],
        chargedUids: stake > 0 ? [p1Uid] : [],
        updatedBy: p1Uid,
        updatedAtMs: Date.now(),
      };
      tx.set(ref, next);
      return { ok: true as const, match: next, stake, p1Uid };
    });

    if (res.ok && res.stake && res.stake > 0) {
      if (!isRealFirestoreUid(res.p1Uid) && onFallbackSpend) {
        onFallbackSpend(res.stake, `Sheep Fight vs Bot (${res.stake} 💎)`);
      } else if (isRealFirestoreUid(res.p1Uid)) {
        const txRef = doc(collection(db, 'users', res.p1Uid, 'transactions'));
        void setDoc(txRef, {
          id: `sf_entry_${res.match.matchId}_${res.p1Uid}`,
          amount: -res.stake,
          currency: 'diamonds',
          type: 'game_entry',
          title: `Sheep Fight Entry (${res.stake.toLocaleString()} 💎)`,
          status: 'completed',
          date: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    return res.ok ? { ok: true, match: res.match } : { ok: false, reason: res.reason };
  } catch (err: any) {
    return { ok: false, reason: err?.message || 'Unable to start vs Bot.' };
  }
}

/**
 * Opens an existing active Sheep Fight session in the room or creates a fresh lobby state.
 */
export async function openOrStartRoomSheepFight(
  roomId: string,
  user: Partial<User>,
  defaultStake = 0
): Promise<SheepFightLiveMatch | null> {
  if (!roomId || !user?.id) return null;
  const ref = getRoomMatchDocRef(roomId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as SheepFightLiveMatch;
      if (existing?.isActive && existing.gameType === 'sheep_fight') {
        return existing;
      }
    }
    const fresh = buildFreshSheepFightMatch({
      roomId,
      hostUser: user,
      mode: 'pvp_room',
      stake: defaultStake,
      scope: 'room',
    });
    fresh.isActive = true;
    await setDoc(ref, fresh);
    return fresh;
  } catch (err) {
    console.warn('[SheepFight] openOrStartRoomSheepFight notice:', err);
    return null;
  }
}

export async function startSheepFightRoomMatch(
  roomId: string,
  hostUser: Partial<User>,
  mode: SheepFightMode,
  stake: number
): Promise<SheepFightLiveMatch> {
  const calibration = getSheepFightBotCalibration();
  const botPlayer = mode === 'bot' ? createSmartBotPlayer(calibration) : null;
  const fresh = buildFreshSheepFightMatch({
    roomId,
    hostUser,
    mode,
    stake,
    scope: 'room',
    botPlayer,
  });
  if (auth.currentUser && roomId) {
    await setDoc(getRoomMatchDocRef(roomId), fresh).catch(() => {});
  }
  return fresh;
}

export async function joinRoomSheepFightOpponent(
  roomId: string,
  challenger: Partial<User>
): Promise<{ joined: boolean; match?: SheepFightLiveMatch; reason?: string }> {
  return joinRoomSheepFightLobbyAtomic({ roomId, challenger });
}

/**
 * Finds an open global 1v1 Sheep Fight match or creates a waiting slot for matchmaking.
 */
export async function findOrCreateGlobal1v1Match(
  user: Partial<User>,
  stake: number
): Promise<{ role: 'player1' | 'player2'; match: SheepFightLiveMatch }> {
  const cleanStake = Math.max(0, Math.floor(Number(stake) || 0));
  const now = Date.now();
  const activeCol = collection(db, 'rooms', GLOBAL_LOBBY_DOC_ROOM_ID, 'activeGame');

  if (auth.currentUser) {
    try {
      const q = query(
        activeCol,
        where('status', '==', 'waiting'),
        where('stake', '==', cleanStake),
        limit(8)
      );
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        const candidate = docSnap.data() as SheepFightLiveMatch;
        if (
          candidate?.isActive &&
          candidate.player1?.uid !== user.id &&
          !candidate.player2 &&
          now - Number(candidate.updatedAtMs || 0) < 35000
        ) {
          const joined = await runTransaction(db, async (tx) => {
            const freshSnap = await tx.get(docSnap.ref);
            if (!freshSnap.exists()) return null;
            const d = freshSnap.data() as SheepFightLiveMatch;
            if (d.status !== 'waiting' || d.player2) return null;
            const p2 = sanitizeSheepPlayer(user, 'p2');
            const updated: SheepFightLiveMatch = {
              ...d,
              status: 'playing',
              player2: p2,
              hp1: 100,
              hp2: 100,
              updatedBy: p2.uid,
              updatedAtMs: Date.now(),
            };
            tx.set(docSnap.ref, updated);
            return updated;
          });
          if (joined) {
            return { role: 'player2', match: joined };
          }
        }
      }
    } catch {
      // Fall through to creating a waiting match slot
    }
  }

  const created = buildFreshSheepFightMatch({
    roomId: GLOBAL_LOBBY_DOC_ROOM_ID,
    hostUser: user,
    mode: 'pvp_online',
    stake: cleanStake,
    scope: 'global',
  });
  if (auth.currentUser) {
    await setDoc(getGlobalQueueDocRef(created.matchId), created).catch(() => {});
  }
  return { role: 'player1', match: created };
}

export function subscribeGlobalSheepFightMatch(
  matchId: string,
  onData: (state: SheepFightLiveMatch | null) => void
): Unsubscribe {
  if (!matchId) return () => {};
  return onSnapshot(
    getGlobalQueueDocRef(matchId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as SheepFightLiveMatch);
    },
    () => {}
  );
}

export async function publishSheepSpawnEvent(
  match: SheepFightLiveMatch,
  side: SheepSide,
  lane: number,
  tier: SheepTier,
  actorUid: string
): Promise<void> {
  if (!auth.currentUser || !match?.matchId) return;
  const docRef =
    match.scope === 'global'
      ? getGlobalQueueDocRef(match.matchId)
      : getRoomMatchDocRef(match.roomId);

  const event: SheepFightSpawnEvent = {
    eventId: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    side,
    lane,
    tier,
    actorUid,
    atMs: Date.now(),
  };

  const prevRecent = Array.isArray(match.recentDeployments) ? match.recentDeployments : [];
  const nextRecent = [...prevRecent.slice(-11), event];

  await setDoc(
    docRef,
    {
      ...(side === 'white' ? { lastSpawnP1: event } : { lastSpawnP2: event }),
      recentDeployments: nextRecent,
      updatedBy: actorUid,
      updatedAtMs: Date.now(),
    },
    { merge: true }
  ).catch(() => {});
}

export async function publishSheepEmojiReaction(
  match: SheepFightLiveMatch,
  side: SheepSide | 'spectator',
  emoji: SheepReactionEmoji,
  actorName: string,
  actorUid?: string
): Promise<void> {
  if (!auth.currentUser || !match?.matchId) return;
  const docRef =
    match.scope === 'global'
      ? getGlobalQueueDocRef(match.matchId)
      : getRoomMatchDocRef(match.roomId);

  await setDoc(
    docRef,
    {
      lastEmoji: {
        eventId: `em_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        side,
        emoji,
        actorName,
        actorUid: actorUid || '',
        atMs: Date.now(),
      },
      updatedAtMs: Date.now(),
    },
    { merge: true }
  ).catch(() => {});
}

export async function syncAuthoritativeArenaSnapshot(
  match: SheepFightLiveMatch,
  payload: {
    hp1: number;
    hp2: number;
    syncedSheep: SheepFightSyncedSheep[];
    syncedBoosters: SheepFightSyncedBooster[];
  }
): Promise<void> {
  if (!auth.currentUser || !match?.matchId) return;
  const docRef =
    match.scope === 'global'
      ? getGlobalQueueDocRef(match.matchId)
      : getRoomMatchDocRef(match.roomId);

  await setDoc(
    docRef,
    {
      hp1: Math.max(0, Math.min(100, Math.round(payload.hp1))),
      hp2: Math.max(0, Math.min(100, Math.round(payload.hp2))),
      syncedSheep: payload.syncedSheep.slice(0, 28),
      syncedBoosters: payload.syncedBoosters.slice(0, 4),
      updatedAtMs: Date.now(),
    },
    { merge: true }
  ).catch(() => {});
}

export async function closeRoomSheepFightMatch(roomId: string, actorUid: string): Promise<void> {
  if (!roomId) return;
  try {
    await setDoc(
      getRoomMatchDocRef(roomId),
      {
        isActive: false,
        updatedBy: actorUid || 'host',
        updatedAtMs: Date.now(),
      },
      { merge: true }
    );
    await setDoc(
      doc(db, 'rooms', roomId),
      {
        activeFunGame: null,
        activeFunGameLabel: null,
        lastActivityAtMs: Date.now(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking cleanup
  }
}

export async function fetchSheepFightLeaderboard(): Promise<SheepFightLeaderboardEntry[]> {
  try {
    const q = query(getLeaderboardCollectionRef(), orderBy('wins', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SheepFightLeaderboardEntry);
  } catch {
    return [];
  }
}

export async function fetchOnlineSheepFightPlayerCount(): Promise<number> {
  try {
    const q = query(
      collection(db, 'users'),
      where('isOnline', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    return Math.max(1, snap.size);
  } catch {
    return 4;
  }
}
