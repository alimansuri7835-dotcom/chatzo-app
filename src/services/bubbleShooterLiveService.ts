import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { User } from '../types';
import { DEFAULT_AVATAR_DATA_URI } from '../utils/freshPlaceholders';

export type BubbleShooterMode = 'SINGLE_FREE' | '1V1_FREE' | '1V1_STAKE';
export type BubbleShooterGemColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export interface BubbleShooterGridCell {
  r: number;
  c: number;
  k: BubbleShooterGemColor;
  s?: 1; // 1 = star bonus gem
}

export interface BubbleShooterPlayer {
  uid: string;
  name: string;
  avatar: string;
  score: number;
  shotsLeft: number;
  joinedAtMs: number;
}

export interface BubbleShooterLastShot {
  shotId: string;
  actorUid: string;
  actorName: string;
  angle: number;
  color: BubbleShooterGemColor;
  hitX: number;
  hitY: number;
  gained: number;
  poppedCount: number;
  atMs: number;
}

export interface BubbleShooterLiveState {
  gameType: 'bubble_shooter';
  isActive: boolean;
  matchId: string;
  roomId: string;
  mode: BubbleShooterMode;
  stake: number;
  winTarget: number;
  status: 'waiting' | 'playing' | 'finished';
  hostUid: string;
  hostName: string;
  player1: BubbleShooterPlayer;
  player2: BubbleShooterPlayer | null;
  activeColor: BubbleShooterGemColor;
  nextColor: BubbleShooterGemColor;
  board: BubbleShooterGridCell[];
  lastShot: BubbleShooterLastShot | null;
  winnerUid: string | null;
  winnerName: string | null;
  rewardDiamonds: number;
  updatedBy: string;
  updatedAtMs: number;
}

export const BUBBLE_SHOOTER_COLORS: BubbleShooterGemColor[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
];
export const BUBBLE_SHOOTER_WIN_TARGET = 25000;
export const BUBBLE_SHOOTER_COLS = 9;
export const BUBBLE_SHOOTER_INITIAL_ROWS = 6;

export function pickRandomGemColor(): BubbleShooterGemColor {
  return BUBBLE_SHOOTER_COLORS[Math.floor(Math.random() * BUBBLE_SHOOTER_COLORS.length)];
}

export function generateInitialBubbleBoard(): BubbleShooterGridCell[] {
  const list: BubbleShooterGridCell[] = [];
  for (let r = 0; r < BUBBLE_SHOOTER_INITIAL_ROWS; r++) {
    const rowCols = r % 2 === 1 ? BUBBLE_SHOOTER_COLS - 1 : BUBBLE_SHOOTER_COLS;
    for (let c = 0; c < rowCols; c++) {
      const cell: BubbleShooterGridCell = {
        r,
        c,
        k: pickRandomGemColor(),
      };
      if (Math.random() < 0.14) {
        cell.s = 1;
      }
      list.push(cell);
    }
  }
  return list;
}

function getActiveGameDocPath(roomId: string): string {
  return `rooms/${roomId}/activeGame/bubble_shooter`;
}

function getActiveGameDocRef(roomId: string) {
  return doc(db, 'rooms', roomId, 'activeGame', 'bubble_shooter');
}

function sanitizePlayer(u: Partial<User>, fallbackUid = 'player'): BubbleShooterPlayer {
  const rawName = (u.name || 'Player').trim();
  const displayName = rawName.length > 0 ? rawName.slice(0, 32) : 'Player';
  return {
    uid: String(u.id || fallbackUid).slice(0, 128),
    name: displayName,
    avatar: String(u.avatar || DEFAULT_AVATAR_DATA_URI).slice(0, 2048),
    score: 0,
    shotsLeft: 25,
    joinedAtMs: Date.now(),
  };
}

function sanitizeBoard(board: BubbleShooterGridCell[]): BubbleShooterGridCell[] {
  return board.slice(0, 140).map((cell) => {
    const out: BubbleShooterGridCell = {
      r: Math.max(0, Math.min(20, Math.floor(Number(cell.r) || 0))),
      c: Math.max(0, Math.min(BUBBLE_SHOOTER_COLS - 1, Math.floor(Number(cell.c) || 0))),
      k: BUBBLE_SHOOTER_COLORS.includes(cell.k) ? cell.k : 'red',
    };
    if (cell.s === 1) {
      out.s = 1;
    }
    return out;
  });
}

export function buildFreshBubbleShooterState(
  roomId: string,
  hostUser: Partial<User>,
  mode: BubbleShooterMode = '1V1_FREE',
  stake = 0
): BubbleShooterLiveState {
  const cleanStake = mode === '1V1_STAKE' ? Math.max(0, Math.floor(stake)) : 0;
  const player1 = sanitizePlayer(hostUser, 'host');
  const now = Date.now();
  return {
    gameType: 'bubble_shooter',
    isActive: true,
    matchId: `bs_${now}_${Math.random().toString(36).slice(2, 7)}`,
    roomId,
    mode,
    stake: cleanStake,
    winTarget: BUBBLE_SHOOTER_WIN_TARGET,
    status: mode === 'SINGLE_FREE' ? 'playing' : 'waiting',
    hostUid: player1.uid,
    hostName: player1.name,
    player1,
    player2: null,
    activeColor: pickRandomGemColor(),
    nextColor: pickRandomGemColor(),
    board: generateInitialBubbleBoard(),
    lastShot: null,
    winnerUid: null,
    winnerName: null,
    rewardDiamonds: cleanStake > 0 ? cleanStake * 2 : 0,
    updatedBy: player1.uid,
    updatedAtMs: now,
  };
}

/**
 * Subscribe to the live Bubble Shooter session under `rooms/{roomId}/activeGame/bubble_shooter`.
 * All users currently in the voice chatroom receive real-time board, players, stakes, and scores.
 */
export function subscribeBubbleShooterGame(
  roomId: string,
  onData: (state: BubbleShooterLiveState | null) => void
): Unsubscribe {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as BubbleShooterLiveState;
      if (!data || data.gameType !== 'bubble_shooter') {
        onData(null);
        return;
      }
      onData(data);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Keep room UI resilient on transient offline errors
      }
    }
  );
}

/**
 * Open an existing active Bubble Shooter match in the room, or start a brand new one if none is live.
 */
export async function openOrStartBubbleShooterMatch(
  roomId: string,
  user: Partial<User>,
  defaultMode: BubbleShooterMode = '1V1_FREE',
  defaultStake = 0
): Promise<BubbleShooterLiveState> {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const data = existing.data() as BubbleShooterLiveState;
      if (data?.isActive && data.gameType === 'bubble_shooter') {
        return data;
      }
    }
    const fresh = buildFreshBubbleShooterState(roomId, user, defaultMode, defaultStake);
    await setDoc(ref, fresh);
    return fresh;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Start or reset a Bubble Shooter match with the chosen mode (Solo, 1v1 Free, or 1v1 Stake).
 */
export async function startBubbleShooterMatch(
  roomId: string,
  hostUser: Partial<User>,
  mode: BubbleShooterMode,
  stake = 0
): Promise<BubbleShooterLiveState> {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  const fresh = buildFreshBubbleShooterState(roomId, hostUser, mode, stake);
  try {
    await setDoc(ref, fresh);
    return fresh;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Atomically join the open Player 2 slot of a live 1v1 Bubble Shooter match.
 */
export async function joinBubbleShooterOpponent(
  roomId: string,
  challenger: Partial<User>
): Promise<{ joined: boolean; reason?: string }> {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  const challengerUid = String(challenger.id || '');
  if (!challengerUid) return { joined: false, reason: 'Invalid user' };

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { joined: false, reason: 'No active match' };
      }
      const data = snap.data() as BubbleShooterLiveState;
      if (!data.isActive || data.status === 'finished') {
        return { joined: false, reason: 'Match already ended' };
      }
      if (data.mode === 'SINGLE_FREE') {
        return { joined: false, reason: 'Solo match cannot be joined' };
      }
      if (data.player1?.uid === challengerUid) {
        return { joined: false, reason: 'Already Player 1' };
      }
      if (data.player2?.uid) {
        return {
          joined: data.player2.uid === challengerUid,
          reason: data.player2.uid === challengerUid ? undefined : 'Match already has 2 players',
        };
      }

      const player2 = sanitizePlayer(challenger, challengerUid);
      tx.update(ref, {
        player2,
        status: 'playing',
        updatedBy: challengerUid,
        updatedAtMs: Date.now(),
      });
      return { joined: true };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Sync a completed shot from an active player (Player 1 or Player 2) to Firestore.
 * Spectators are rejected at the transaction boundary so they can never affect players' shots.
 */
export async function syncBubbleShooterShot(params: {
  roomId: string;
  matchId: string;
  actorUid: string;
  actorName: string;
  angle: number;
  shotColor: BubbleShooterGemColor;
  hitX: number;
  hitY: number;
  gained: number;
  poppedCount: number;
  nextBoard: BubbleShooterGridCell[];
  nextActiveColor: BubbleShooterGemColor;
  nextUpcomingColor: BubbleShooterGemColor;
}): Promise<{ wonMatch: boolean; rewardDiamonds: number }> {
  const path = getActiveGameDocPath(params.roomId);
  const ref = getActiveGameDocRef(params.roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { wonMatch: false, rewardDiamonds: 0 };
      const data = snap.data() as BubbleShooterLiveState;
      if (!data.isActive || data.matchId !== params.matchId || data.status === 'finished') {
        return { wonMatch: false, rewardDiamonds: 0 };
      }

      const isP1 = data.player1?.uid === params.actorUid;
      const isP2 = data.player2?.uid === params.actorUid;
      // Strict spectator guard: non-playing room users cannot modify board or scores
      if (!isP1 && !isP2) {
        return { wonMatch: false, rewardDiamonds: 0 };
      }

      const cleanGained = Math.max(0, Math.min(10000, Math.floor(params.gained || 0)));
      const now = Date.now();
      const target = data.winTarget || BUBBLE_SHOOTER_WIN_TARGET;

      const updatedP1 = { ...data.player1 };
      const updatedP2 = data.player2 ? { ...data.player2 } : null;

      let actorNewScore = 0;
      if (isP1) {
        updatedP1.score = Math.min(target, (updatedP1.score || 0) + cleanGained);
        updatedP1.shotsLeft = updatedP1.shotsLeft > 1 ? updatedP1.shotsLeft - 1 : 25;
        actorNewScore = updatedP1.score;
      } else if (isP2 && updatedP2) {
        updatedP2.score = Math.min(target, (updatedP2.score || 0) + cleanGained);
        updatedP2.shotsLeft = updatedP2.shotsLeft > 1 ? updatedP2.shotsLeft - 1 : 25;
        actorNewScore = updatedP2.score;
      }

      const didWin = actorNewScore >= target && !data.winnerUid;
      const reward = didWin && data.mode === '1V1_STAKE' ? data.stake * 2 : 0;

      const boardToSave =
        params.nextBoard.length < 18
          ? generateInitialBubbleBoard()
          : sanitizeBoard(params.nextBoard);

      const lastShot: BubbleShooterLastShot = {
        shotId: `shot_${now}_${Math.random().toString(36).slice(2, 6)}`,
        actorUid: params.actorUid,
        actorName: params.actorName.slice(0, 32),
        angle: Number(params.angle.toFixed(3)),
        color: params.shotColor,
        hitX: Math.round(params.hitX),
        hitY: Math.round(params.hitY),
        gained: cleanGained,
        poppedCount: Math.max(0, Math.floor(params.poppedCount || 0)),
        atMs: now,
      };

      tx.update(ref, {
        player1: updatedP1,
        player2: updatedP2,
        board: boardToSave,
        activeColor: params.nextActiveColor,
        nextColor: params.nextUpcomingColor,
        lastShot,
        status: didWin ? 'finished' : data.mode === 'SINGLE_FREE' || updatedP2 ? 'playing' : 'waiting',
        winnerUid: didWin ? params.actorUid : data.winnerUid,
        winnerName: didWin ? params.actorName.slice(0, 32) : data.winnerName,
        rewardDiamonds: didWin ? reward : data.rewardDiamonds,
        updatedBy: params.actorUid,
        updatedAtMs: now,
      });

      return { wonMatch: didWin, rewardDiamonds: reward };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Sync bubble swap for active players only.
 */
export async function syncBubbleShooterSwap(
  roomId: string,
  matchId: string,
  actorUid: string,
  newActiveColor: BubbleShooterGemColor,
  newNextColor: BubbleShooterGemColor
): Promise<void> {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as BubbleShooterLiveState;
      if (!data.isActive || data.matchId !== matchId || data.status === 'finished') return;
      if (data.player1?.uid !== actorUid && data.player2?.uid !== actorUid) return;
      tx.update(ref, {
        activeColor: newActiveColor,
        nextColor: newNextColor,
        updatedBy: actorUid,
        updatedAtMs: Date.now(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * End the active Bubble Shooter session for everyone in the room.
 */
export async function closeBubbleShooterMatch(roomId: string, actorUid: string): Promise<void> {
  const path = getActiveGameDocPath(roomId);
  const ref = getActiveGameDocRef(roomId);
  try {
    await updateDoc(ref, {
      isActive: false,
      status: 'finished',
      updatedBy: actorUid,
      updatedAtMs: Date.now(),
    });
  } catch {
    // Ignore if doc already removed or does not exist
  }
}
