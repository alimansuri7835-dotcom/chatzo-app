import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { User } from '../types';
import { DEFAULT_AVATAR_DATA_URI, PRESET_AVATAR_DATA_URIS } from '../utils/freshPlaceholders';
import { OFFICIAL_DIAMOND_ADMIN_ID } from './adminDiamondGrantService';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';
export type TurnStep = 'roll' | 'move' | 'animating';
export type LudoMatchStatus = 'lobby' | 'playing' | 'finished';
export type LudoGameMode = 'free' | 'diamond';
export type LudoMatchFormat = '1v1' | '2v2' | '4p';
export type LudoTokenVariant = 'classic' | 'quick';
export type LudoTierOption = 'free' | 'elementary' | 'intermediate' | 'advanced';
export type LudoTeam = 'A' | 'B';

export const LUDO_TURN_ORDER: LudoColor[] = ['blue', 'yellow', 'red', 'green'];
export const LUDO_1V1_COLORS: LudoColor[] = ['blue', 'red'];
export const LUDO_2V2_TEAM_A: LudoColor[] = ['red', 'blue']; // Top-left + Bottom-right (opposite)
export const LUDO_2V2_TEAM_B: LudoColor[] = ['green', 'yellow']; // Top-right + Bottom-left (opposite)
export const LUDO_DIAMOND_STAKES = [100, 500, 1000, 2000, 5000, 10000, 100000] as const;

export function getLudoTeam(color: LudoColor): LudoTeam {
  return color === 'red' || color === 'blue' ? 'A' : 'B';
}

export function getLudoTeammate(color: LudoColor): LudoColor {
  if (color === 'red') return 'blue';
  if (color === 'blue') return 'red';
  if (color === 'green') return 'yellow';
  return 'green';
}

export function getTeamColors(team: LudoTeam): LudoColor[] {
  return team === 'A' ? LUDO_2V2_TEAM_A : LUDO_2V2_TEAM_B;
}

export function getAllowedColorsForFormat(format: LudoMatchFormat): LudoColor[] {
  return format === '1v1' ? LUDO_1V1_COLORS : LUDO_TURN_ORDER;
}

export function getExpectedPlayerCount(format: LudoMatchFormat): number {
  return format === '1v1' ? 2 : 4;
}

export function sanitizeLudoStake(gameMode: LudoGameMode, rawStake: number): number {
  if (gameMode === 'free') return 0;
  const num = Number(rawStake);
  if ((LUDO_DIAMOND_STAKES as readonly number[]).includes(num)) {
    return num;
  }
  return 1000;
}

export function calculateLudoPrizePot(
  gameMode: LudoGameMode,
  matchFormat: LudoMatchFormat,
  stake: number
): number {
  if (gameMode === 'free') return 0;
  const cleanStake = sanitizeLudoStake('diamond', stake);
  return cleanStake * getExpectedPlayerCount(matchFormat);
}

export function formatLudoStakeShort(amount: number): string {
  if (!amount || amount <= 0) return '0';
  if (amount >= 1000) {
    const k = amount / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return `${amount}`;
}

export interface LudoSeatSlot {
  color: LudoColor;
  team: LudoTeam;
  occupantType: 'empty' | 'human' | 'bot';
  userId: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  vipLevel: number;
  bet: number;
  isMuted: boolean;
  pawns: number[];
}

export interface LudoLastMoveInfo {
  moveId: string;
  color: LudoColor;
  pawnIdx: number;
  fromStep: number;
  toStep: number;
  rollVal: number;
  actorUid: string;
  actorName?: string;
  capturedName?: string | null;
  reachedHome?: boolean;
}

export interface LudoDiceEvent {
  eventId: string;
  color: LudoColor;
  playerName: string;
  playerAvatar?: string;
  rollVal: number;
  actorUid: string;
  atMs: number;
}

export interface LudoBroadcastEvent {
  id: string;
  kind: 'joined' | 'started' | 'dice' | 'move' | 'capture' | 'winner';
  text: string;
  actorName: string;
  actorAvatar: string;
  atMs: number;
}

export interface LudoBoardToken {
  id: string;
  color: LudoColor;
  index: number;
  progress: number; // -1 = in yard, 0..50 = outer track, 51..55 = home stretch, 56 = finished
}

export interface LudoRankingEntry {
  color: LudoColor;
  name: string;
  avatar: string;
  rank: number;
  finishedCount: number;
  stepsTraveled: number;
  isBot: boolean;
  team?: LudoTeam;
}

export interface RoyalLudoLiveSession {
  isActive: boolean;
  sessionId: string;
  matchId: string;
  roomId: string;
  hostUid: string;
  hostName: string;
  status: LudoMatchStatus;
  gameMode: LudoGameMode;
  matchFormat: LudoMatchFormat;
  tokenVariant?: LudoTokenVariant;
  tierId?: LudoTierOption;
  stake: number;
  prizePot: number;
  activeTurn: LudoColor;
  turnStep: TurnStep;
  hasRolled?: boolean;
  isRolling?: boolean;
  rollingByColor?: LudoColor | null;
  rollingStartedAtMs?: number | null;
  diceValue: number;
  consecutiveSixes?: number;
  rollsWithoutSixByColor?: Record<LudoColor, number>;
  turnSeq: number;
  statusNote?: string;
  winnerColor: LudoColor | null;
  winnerTeam: LudoTeam | null;
  seats: Record<LudoColor, LudoSeatSlot>;
  boardTokens?: LudoBoardToken[] | null;
  rankings?: LudoRankingEntry[] | null;
  stakeChargedUids: string[];
  payoutCreditedUids: string[];
  houseMarginCredited?: boolean;
  lastMove?: LudoLastMoveInfo | null;
  lastDiceEvent?: LudoDiceEvent | null;
  lastBroadcast?: LudoBroadcastEvent | null;
  updatedBy: string;
  updatedAtMs: number;
}

const BOT_PROFILES: Record<LudoColor, { name: string; avatar: string; vipLevel: number }> = {
  red: { name: 'Aman_Bot', avatar: PRESET_AVATAR_DATA_URIS[1], vipLevel: 5 },
  green: { name: 'Pooja_Bot', avatar: PRESET_AVATAR_DATA_URIS[0], vipLevel: 4 },
  yellow: { name: 'Vikram_Bot', avatar: PRESET_AVATAR_DATA_URIS[3], vipLevel: 3 },
  blue: { name: 'Rahul_Bot', avatar: PRESET_AVATAR_DATA_URIS[2], vipLevel: 6 },
};

export function createEmptySeat(color: LudoColor, stake = 0): LudoSeatSlot {
  return {
    color,
    team: getLudoTeam(color),
    occupantType: 'empty',
    userId: '',
    uniqueId: '',
    name: 'Open Seat',
    avatar: '',
    vipLevel: 1,
    bet: stake,
    isMuted: false,
    pawns: [0, 0, 0, 0],
  };
}

export function createBotSeat(color: LudoColor, stake = 0): LudoSeatSlot {
  const bot = BOT_PROFILES[color];
  return {
    color,
    team: getLudoTeam(color),
    occupantType: 'bot',
    userId: `bot_${color}`,
    uniqueId: `bot_${color}`,
    name: bot.name,
    avatar: bot.avatar,
    vipLevel: bot.vipLevel,
    bet: stake,
    isMuted: color === 'yellow',
    pawns: [0, 0, 0, 0],
  };
}

export function createHumanSeat(color: LudoColor, u: Partial<User>, stake = 0): LudoSeatSlot {
  const displayName = u.name?.trim() ? u.name.trim().split(' ')[0] : 'Player';
  return {
    color,
    team: getLudoTeam(color),
    occupantType: 'human',
    userId: u.id || `user_${Date.now()}`,
    uniqueId: u.uniqueId || '',
    name: displayName,
    avatar: u.avatar || DEFAULT_AVATAR_DATA_URI,
    vipLevel: Math.max(1, Number(u.vipLevel || 1)),
    bet: stake,
    isMuted: false,
    pawns: [0, 0, 0, 0],
  };
}

function getLudoDocPath(roomId: string): string {
  return `rooms/${roomId}/activeGames/ludo`;
}

function getLudoDocRef(roomId: string) {
  return doc(db, 'rooms', roomId, 'activeGames', 'ludo');
}

function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return val;
}

function normalizeLiveSession(raw: Partial<RoyalLudoLiveSession>, roomId: string): RoyalLudoLiveSession {
  const gameMode: LudoGameMode = raw.gameMode === 'diamond' ? 'diamond' : 'free';
  const matchFormat: LudoMatchFormat =
    raw.matchFormat === '1v1' ? '1v1' : raw.matchFormat === '4p' ? '4p' : '2v2';
  const tokenVariant: LudoTokenVariant = raw.tokenVariant === 'quick' ? 'quick' : 'classic';
  const tierId: LudoTierOption =
    raw.tierId === 'free' ||
    raw.tierId === 'elementary' ||
    raw.tierId === 'intermediate' ||
    raw.tierId === 'advanced'
      ? raw.tierId
      : gameMode === 'free'
      ? 'free'
      : 'elementary';
  const stake = sanitizeLudoStake(gameMode, Number(raw.stake ?? 0));
  const prizePot = calculateLudoPrizePot(gameMode, matchFormat, stake);
  const rawSeats = (raw.seats || {}) as Partial<Record<LudoColor, LudoSeatSlot>>;

  const normalizeSeat = (c: LudoColor): LudoSeatSlot => {
    const s = rawSeats[c];
    if (!s) return createEmptySeat(c, stake);
    return {
      ...s,
      color: c,
      team: getLudoTeam(c),
      bet: stake,
      pawns: Array.isArray(s.pawns) && s.pawns.length === 4 ? s.pawns : [0, 0, 0, 0],
    };
  };

  const defaultRollsWithoutSix: Record<LudoColor, number> = {
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  };
  const rawRolls = raw.rollsWithoutSixByColor;

  return {
    isActive: Boolean(raw.isActive),
    sessionId: raw.sessionId || `ludo_${Date.now()}`,
    matchId: raw.matchId || raw.sessionId || `match_${Date.now()}`,
    roomId: raw.roomId || roomId,
    hostUid: raw.hostUid || 'host',
    hostName: raw.hostName || 'Host',
    status: raw.status || 'lobby',
    gameMode,
    matchFormat,
    tokenVariant,
    tierId,
    stake,
    prizePot,
    activeTurn: raw.activeTurn || 'blue',
    turnStep: raw.turnStep || 'roll',
    hasRolled: Boolean(raw.hasRolled),
    isRolling: Boolean(raw.isRolling),
    rollingByColor: raw.rollingByColor || null,
    rollingStartedAtMs:
      typeof raw.rollingStartedAtMs === 'number' ? raw.rollingStartedAtMs : null,
    diceValue: typeof raw.diceValue === 'number' ? raw.diceValue : 6,
    consecutiveSixes: typeof raw.consecutiveSixes === 'number' ? raw.consecutiveSixes : 0,
    rollsWithoutSixByColor: rawRolls
      ? {
          red: Number(rawRolls.red || 0),
          green: Number(rawRolls.green || 0),
          yellow: Number(rawRolls.yellow || 0),
          blue: Number(rawRolls.blue || 0),
        }
      : defaultRollsWithoutSix,
    turnSeq: typeof raw.turnSeq === 'number' ? raw.turnSeq : 1,
    statusNote: raw.statusNote || undefined,
    winnerColor: raw.winnerColor || null,
    winnerTeam: raw.winnerTeam || null,
    seats: {
      red: normalizeSeat('red'),
      green: normalizeSeat('green'),
      yellow: normalizeSeat('yellow'),
      blue: normalizeSeat('blue'),
    },
    boardTokens: Array.isArray(raw.boardTokens) ? raw.boardTokens : null,
    rankings: Array.isArray(raw.rankings) ? raw.rankings : null,
    stakeChargedUids: Array.isArray(raw.stakeChargedUids) ? raw.stakeChargedUids : [],
    payoutCreditedUids: Array.isArray(raw.payoutCreditedUids) ? raw.payoutCreditedUids : [],
    houseMarginCredited: Boolean(raw.houseMarginCredited),
    lastMove: raw.lastMove || null,
    lastDiceEvent: raw.lastDiceEvent || null,
    lastBroadcast: raw.lastBroadcast || null,
    updatedBy: raw.updatedBy || 'host',
    updatedAtMs: raw.updatedAtMs || Date.now(),
  };
}

export function buildFreshLudoSession(
  roomId: string,
  hostUser: Partial<User>,
  options?: {
    gameMode?: LudoGameMode;
    matchFormat?: LudoMatchFormat;
    stake?: number;
  }
): RoyalLudoLiveSession {
  const gameMode: LudoGameMode = options?.gameMode || 'free';
  const matchFormat: LudoMatchFormat = options?.matchFormat || '2v2';
  const stake = sanitizeLudoStake(gameMode, options?.stake ?? (gameMode === 'diamond' ? 1000 : 0));
  const prizePot = calculateLudoPrizePot(gameMode, matchFormat, stake);
  const now = Date.now();
  const sid = `ludo_${now}_${Math.random().toString(36).slice(2, 6)}`;

  return {
    isActive: true,
    sessionId: sid,
    matchId: `match_${now}_${Math.random().toString(36).slice(2, 6)}`,
    roomId,
    hostUid: hostUser.id || 'host',
    hostName: hostUser.name || 'Host',
    status: 'lobby',
    gameMode,
    matchFormat,
    stake,
    prizePot,
    activeTurn: 'blue',
    turnStep: 'roll',
    diceValue: 6,
    turnSeq: 1,
    winnerColor: null,
    winnerTeam: null,
    seats: {
      red: createEmptySeat('red', stake),
      green: createEmptySeat('green', stake),
      yellow: createEmptySeat('yellow', stake),
      blue: createHumanSeat('blue', hostUser, stake),
    },
    stakeChargedUids: [],
    payoutCreditedUids: [],
    lastMove: null,
    lastDiceEvent: null,
    lastBroadcast: null,
    updatedBy: hostUser.id || 'host',
    updatedAtMs: now,
  };
}

export function subscribeRoomLudoSession(
  roomId: string,
  onData: (session: RoyalLudoLiveSession | null) => void
): Unsubscribe {
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Partial<RoyalLudoLiveSession>;
      onData(data ? normalizeLiveSession(data, roomId) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (logged) {
        console.warn('[RoyalLudo] Live subscription notice:', logged);
      }
    }
  );
}

/**
 * Opens Royal Ludo for the entire chatroom at rooms/{roomId}/activeGames/ludo.
 * If a live session is already active, returns it untouched so players & spectators join live.
 */
export async function openOrJoinRoomLudoSession(
  roomId: string,
  actorUser: Partial<User>,
  options?: {
    gameMode?: LudoGameMode;
    matchFormat?: LudoMatchFormat;
    stake?: number;
  }
): Promise<RoyalLudoLiveSession | null> {
  if (!roomId || !actorUser?.id) return null;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);
      if (existing.isActive) {
        setDoc(
          doc(db, 'rooms', roomId),
          {
            activeFunGame: 'ludo',
            activeFunGameLabel: 'Royal Ludo',
            lastActivityAtMs: Date.now(),
          },
          { merge: true }
        ).catch(() => {});
        return existing;
      }
    }
    const fresh = buildFreshLudoSession(roomId, actorUser, options);
    await setDoc(ref, stripUndefined(fresh));
    setDoc(
      doc(db, 'rooms', roomId),
      {
        activeFunGame: 'ludo',
        activeFunGameLabel: 'Royal Ludo',
        lastActivityAtMs: Date.now(),
      },
      { merge: true }
    ).catch(() => {});
    return fresh;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] openOrJoinRoomLudoSession error:', logged);
    }
    return null;
  }
}

/**
 * Updates Lobby Mode (Free / Diamond), Format (1v1 / 2v2), and Diamond Stake (500 / 1K / 2K / 5K).
 * Only permitted while status === 'lobby'. Syncs immediately to all chatroom users.
 */
export async function updateLudoLobbyConfig(
  roomId: string,
  actorUser: Partial<User>,
  config: {
    gameMode?: LudoGameMode;
    matchFormat?: LudoMatchFormat;
    stake?: number;
  }
): Promise<{ ok: boolean; reason?: string }> {
  if (!roomId || !actorUser?.id) return { ok: false, reason: 'Invalid room or user' };
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId)
        : buildFreshLudoSession(roomId, actorUser, config);

      if (base.status === 'playing') {
        return { ok: false, reason: 'Finish or reset the match before changing mode or stakes' };
      }

      const nextMode: LudoGameMode = config.gameMode ?? base.gameMode;
      const nextFormat: LudoMatchFormat = config.matchFormat ?? base.matchFormat;
      const rawStake =
        config.stake !== undefined
          ? config.stake
          : nextMode === 'diamond'
          ? base.stake > 0
            ? base.stake
            : 1000
          : 0;
      const nextStake = sanitizeLudoStake(nextMode, rawStake);
      const nextPot = calculateLudoPrizePot(nextMode, nextFormat, nextStake);
      const allowedColors = getAllowedColorsForFormat(nextFormat);

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        red: { ...base.seats.red, bet: nextStake, pawns: [0, 0, 0, 0] },
        green: { ...base.seats.green, bet: nextStake, pawns: [0, 0, 0, 0] },
        yellow: { ...base.seats.yellow, bet: nextStake, pawns: [0, 0, 0, 0] },
        blue: { ...base.seats.blue, bet: nextStake, pawns: [0, 0, 0, 0] },
      };

      // In 1v1 mode, keep only opposite corners (Blue & Red); vacate Green & Yellow cleanly
      if (nextFormat === '1v1') {
        for (const removedColor of ['green', 'yellow'] as LudoColor[]) {
          const occupant = nextSeats[removedColor];
          if (occupant.occupantType === 'human') {
            const openAllowed = allowedColors.find((c) => nextSeats[c].occupantType === 'empty');
            if (openAllowed) {
              nextSeats[openAllowed] = {
                ...occupant,
                color: openAllowed,
                team: getLudoTeam(openAllowed),
                bet: nextStake,
                pawns: [0, 0, 0, 0],
              };
            }
          }
          nextSeats[removedColor] = createEmptySeat(removedColor, nextStake);
        }
      }

      tx.set(
        ref,
        stripUndefined({
          ...base,
          isActive: true,
          status: 'lobby',
          gameMode: nextMode,
          matchFormat: nextFormat,
          stake: nextStake,
          prizePot: nextPot,
          winnerColor: null,
          winnerTeam: null,
          stakeChargedUids: [],
          payoutCreditedUids: [],
          seats: nextSeats,
          activeTurn: allowedColors[0] || 'blue',
          turnStep: 'roll',
          turnSeq: (base.turnSeq || 0) + 1,
          updatedBy: actorUser.id,
          updatedAtMs: Date.now(),
        })
      );
      return { ok: true };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] updateLudoLobbyConfig error:', logged);
    }
    return { ok: false, reason: 'Could not update match settings right now' };
  }
}

/**
 * Joins an open seat (1v1: Blue/Red; 2v2: Team A Red/Blue or Team B Green/Yellow).
 * Automatically starts the match inside the same Firestore transaction once all required seats are filled!
 */
export async function joinLudoPlayerSeat(
  roomId: string,
  color: LudoColor,
  actorUser: Partial<User>
): Promise<{ ok: boolean; autoStarted?: boolean; assignedColor?: LudoColor; reason?: string }> {
  if (!roomId || !actorUser?.id) return { ok: false, reason: 'Invalid room or user' };
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId)
        : buildFreshLudoSession(roomId, actorUser);

      const allowedColors = getAllowedColorsForFormat(base.matchFormat);
      if (!allowedColors.includes(color)) {
        return {
          ok: false,
          reason: '1v1 mode uses Blue vs Red seats. Switch to 2v2 for 4 seats.',
        };
      }

      const targetSeat = base.seats?.[color];
      if (!targetSeat) return { ok: false, reason: 'Seat unavailable' };

      if (
        targetSeat.occupantType === 'human' &&
        targetSeat.userId &&
        targetSeat.userId !== actorUser.id
      ) {
        return { ok: false, reason: 'Seat already taken by another player' };
      }

      if (base.status === 'playing' && targetSeat.occupantType !== 'empty') {
        return { ok: false, reason: 'Match already in progress on this seat' };
      }

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        red: { ...base.seats.red },
        green: { ...base.seats.green },
        yellow: { ...base.seats.yellow },
        blue: { ...base.seats.blue },
      };

      // Vacate any other seat currently held by this user in the same table
      for (const c of LUDO_TURN_ORDER) {
        if (nextSeats[c].occupantType === 'human' && nextSeats[c].userId === actorUser.id) {
          nextSeats[c] = createEmptySeat(c, base.stake);
        }
      }

      nextSeats[color] = createHumanSeat(color, actorUser, base.stake);

      const pot = calculateLudoPrizePot(base.gameMode, base.matchFormat, base.stake);
      const now = Date.now();
      const allRequiredFilled =
        base.status === 'lobby' &&
        allowedColors.every((c) => nextSeats[c].occupantType !== 'empty');

      const actorFirstName = actorUser.name?.trim()?.split(' ')[0] || 'Player';
      const actorAvatar = actorUser.avatar || DEFAULT_AVATAR_DATA_URI;

      if (allRequiredFilled) {
        // Reset all pawns and auto-start the match atomically!
        for (const c of LUDO_TURN_ORDER) {
          nextSeats[c] = { ...nextSeats[c], pawns: [0, 0, 0, 0], bet: base.stake };
        }
        const matchId = `match_${now}_${Math.random().toString(36).slice(2, 6)}`;
        const modeText =
          base.gameMode === 'diamond'
            ? `Diamond ${base.matchFormat.toUpperCase()} (${pot.toLocaleString()} 💎 Pot)`
            : `Free ${base.matchFormat.toUpperCase()} (0 💎)`;

        tx.set(
          ref,
          stripUndefined({
            ...base,
            isActive: true,
            matchId,
            status: 'playing',
            seats: nextSeats,
            prizePot: pot,
            activeTurn: allowedColors[0] || 'blue',
            turnStep: 'roll',
            diceValue: 6,
            turnSeq: (base.turnSeq || 0) + 1,
            winnerColor: null,
            winnerTeam: null,
            stakeChargedUids: [],
            payoutCreditedUids: [],
            lastMove: null,
            lastDiceEvent: null,
            lastBroadcast: {
              id: `bc_${now}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'started',
              text: `All seats filled! ${modeText} auto-started! 🎲`,
              actorName: actorFirstName,
              actorAvatar,
              atMs: now,
            },
            updatedBy: actorUser.id,
            updatedAtMs: now,
          })
        );
        return { ok: true, autoStarted: true, assignedColor: color };
      }

      const teamSuffix = base.matchFormat === '2v2' ? ` (Team ${getLudoTeam(color)})` : '';
      tx.set(
        ref,
        stripUndefined({
          ...base,
          isActive: true,
          seats: nextSeats,
          prizePot: pot,
          lastBroadcast: {
            id: `bc_${now}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'joined',
            text: `joined ${color.toUpperCase()} seat${teamSuffix}!`,
            actorName: actorFirstName,
            actorAvatar,
            atMs: now,
          },
          updatedBy: actorUser.id,
          updatedAtMs: now,
        })
      );
      return { ok: true, autoStarted: false, assignedColor: color };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] joinLudoPlayerSeat error:', logged);
    }
    return { ok: false, reason: 'Could not join seat right now' };
  }
}

/**
 * Joins the first open seat in Team A (Red/Blue), Team B (Green/Yellow), or any open 1v1 slot.
 * Auto-starts the match atomically once all required seats are filled!
 */
export async function joinLudoOpenSlot(
  roomId: string,
  actorUser: Partial<User>,
  preferredTeam?: LudoTeam
): Promise<{ ok: boolean; autoStarted?: boolean; assignedColor?: LudoColor; reason?: string }> {
  if (!roomId || !actorUser?.id) return { ok: false, reason: 'Invalid room or user' };
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId)
        : buildFreshLudoSession(roomId, actorUser);

      if (base.status !== 'lobby') {
        return { ok: false, reason: 'Match is already in progress' };
      }

      const allowedColors = getAllowedColorsForFormat(base.matchFormat);
      const candidateColors =
        base.matchFormat === '2v2' && preferredTeam
          ? getTeamColors(preferredTeam)
          : allowedColors;

      // If user is already in one of the candidateColors, keep them there
      const alreadyInGroup = candidateColors.find(
        (c) => base.seats[c].occupantType === 'human' && base.seats[c].userId === actorUser.id
      );
      if (alreadyInGroup) {
        return { ok: true, autoStarted: false, assignedColor: alreadyInGroup };
      }

      const openColor = candidateColors.find((c) => base.seats[c].occupantType === 'empty');
      if (!openColor) {
        return {
          ok: false,
          reason:
            base.matchFormat === '2v2' && preferredTeam
              ? `Team ${preferredTeam} is already full (2/2)`
              : 'All seats are already filled',
        };
      }

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        red: { ...base.seats.red },
        green: { ...base.seats.green },
        yellow: { ...base.seats.yellow },
        blue: { ...base.seats.blue },
      };

      // Vacate any other seat currently held by this user in the same table
      for (const c of LUDO_TURN_ORDER) {
        if (nextSeats[c].occupantType === 'human' && nextSeats[c].userId === actorUser.id) {
          nextSeats[c] = createEmptySeat(c, base.stake);
        }
      }

      nextSeats[openColor] = createHumanSeat(openColor, actorUser, base.stake);

      const pot = calculateLudoPrizePot(base.gameMode, base.matchFormat, base.stake);
      const now = Date.now();
      const allRequiredFilled = allowedColors.every(
        (c) => nextSeats[c].occupantType !== 'empty'
      );

      const actorFirstName = actorUser.name?.trim()?.split(' ')[0] || 'Player';
      const actorAvatar = actorUser.avatar || DEFAULT_AVATAR_DATA_URI;

      if (allRequiredFilled) {
        for (const c of LUDO_TURN_ORDER) {
          nextSeats[c] = { ...nextSeats[c], pawns: [0, 0, 0, 0], bet: base.stake };
        }
        const matchId = `match_${now}_${Math.random().toString(36).slice(2, 6)}`;
        const modeText =
          base.gameMode === 'diamond'
            ? `Diamond ${base.matchFormat.toUpperCase()} (${pot.toLocaleString()} 💎 Pot)`
            : `Free ${base.matchFormat.toUpperCase()} (0 💎)`;

        tx.set(
          ref,
          stripUndefined({
            ...base,
            isActive: true,
            matchId,
            status: 'playing',
            seats: nextSeats,
            prizePot: pot,
            activeTurn: allowedColors[0] || 'blue',
            turnStep: 'roll',
            diceValue: 6,
            turnSeq: (base.turnSeq || 0) + 1,
            winnerColor: null,
            winnerTeam: null,
            stakeChargedUids: [],
            payoutCreditedUids: [],
            lastMove: null,
            lastDiceEvent: null,
            lastBroadcast: {
              id: `bc_${now}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'started',
              text: `All seats filled! ${modeText} auto-started! 🎲`,
              actorName: actorFirstName,
              actorAvatar,
              atMs: now,
            },
            updatedBy: actorUser.id,
            updatedAtMs: now,
          })
        );
        return { ok: true, autoStarted: true, assignedColor: openColor };
      }

      const teamSuffix = base.matchFormat === '2v2' ? ` (Team ${getLudoTeam(openColor)})` : '';
      tx.set(
        ref,
        stripUndefined({
          ...base,
          isActive: true,
          seats: nextSeats,
          prizePot: pot,
          lastBroadcast: {
            id: `bc_${now}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'joined',
            text: `joined ${openColor.toUpperCase()} seat${teamSuffix}!`,
            actorName: actorFirstName,
            actorAvatar,
            atMs: now,
          },
          updatedBy: actorUser.id,
          updatedAtMs: now,
        })
      );
      return { ok: true, autoStarted: false, assignedColor: openColor };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] joinLudoOpenSlot error:', logged);
    }
    return { ok: false, reason: 'Could not join slot right now' };
  }
}

export async function leaveLudoPlayerSeat(
  roomId: string,
  color: LudoColor,
  actorUserId: string
): Promise<boolean> {
  if (!roomId || !actorUserId) return false;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);
      const seat = base.seats?.[color];
      if (!seat || seat.occupantType === 'empty') return false;
      if (
        seat.occupantType === 'human' &&
        seat.userId !== actorUserId &&
        base.hostUid !== actorUserId
      ) {
        return false;
      }

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        ...base.seats,
        [color]: createEmptySeat(color, base.stake),
      };

      const allowedColors = getAllowedColorsForFormat(base.matchFormat);
      const activeColors = allowedColors.filter(
        (c) => nextSeats[c].occupantType !== 'empty'
      );
      const nextTurn = activeColors.includes(base.activeTurn)
        ? base.activeTurn
        : activeColors[0] || 'blue';

      tx.set(
        ref,
        stripUndefined({
          ...base,
          seats: nextSeats,
          activeTurn: nextTurn,
          updatedBy: actorUserId,
          updatedAtMs: Date.now(),
        })
      );
      return true;
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] leaveLudoPlayerSeat error:', logged);
    }
    return false;
  }
}

export async function startLudoMatchInRoom(
  roomId: string,
  actorUser: Partial<User>,
  fillEmptyWithBots: boolean
): Promise<boolean> {
  if (!roomId || !actorUser?.id) return false;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);

      const allowedColors = getAllowedColorsForFormat(base.matchFormat);
      const requiredSeats = getExpectedPlayerCount(base.matchFormat);

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        red: { ...base.seats.red, pawns: [0, 0, 0, 0], bet: base.stake },
        green: { ...base.seats.green, pawns: [0, 0, 0, 0], bet: base.stake },
        yellow: { ...base.seats.yellow, pawns: [0, 0, 0, 0], bet: base.stake },
        blue: { ...base.seats.blue, pawns: [0, 0, 0, 0], bet: base.stake },
      };

      // Strictly clear seats outside the selected format (e.g., Green & Yellow in 1v1)
      for (const c of LUDO_TURN_ORDER) {
        if (!allowedColors.includes(c)) {
          nextSeats[c] = createEmptySeat(c, base.stake);
        }
      }

      const humanCount = allowedColors.filter(
        (c) => nextSeats[c].occupantType === 'human'
      ).length;

      // Fill open format seats with bots when requested or when fewer than required seats are filled
      const shouldFillBots = fillEmptyWithBots || humanCount < requiredSeats;
      if (shouldFillBots) {
        for (const c of allowedColors) {
          if (nextSeats[c].occupantType === 'empty') {
            nextSeats[c] = createBotSeat(c, base.stake);
          }
        }
      }

      const activeColors = allowedColors.filter(
        (c) => nextSeats[c].occupantType !== 'empty'
      );
      const firstTurn = activeColors[0] || 'blue';
      const pot = calculateLudoPrizePot(base.gameMode, base.matchFormat, base.stake);
      const now = Date.now();
      const modeText =
        base.gameMode === 'diamond'
          ? `Diamond ${base.matchFormat.toUpperCase()} (${pot.toLocaleString()} 💎 Pot)`
          : `Free ${base.matchFormat.toUpperCase()} (0 💎)`;

      tx.set(
        ref,
        stripUndefined({
          ...base,
          isActive: true,
          matchId: `match_${now}_${Math.random().toString(36).slice(2, 6)}`,
          hostUid: base.hostUid || actorUser.id,
          status: 'playing',
          seats: nextSeats,
          prizePot: pot,
          activeTurn: firstTurn,
          turnStep: 'roll',
          diceValue: 6,
          turnSeq: (base.turnSeq || 0) + 1,
          winnerColor: null,
          winnerTeam: null,
          stakeChargedUids: [],
          payoutCreditedUids: [],
          lastMove: null,
          lastDiceEvent: null,
          lastBroadcast: {
            id: `bc_${now}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'started',
            text: `started ${modeText} Royal Ludo! 🎲`,
            actorName: actorUser.name?.trim()?.split(' ')[0] || 'Host',
            actorAvatar: actorUser.avatar || DEFAULT_AVATAR_DATA_URI,
            atMs: now,
          },
          updatedBy: actorUser.id,
          updatedAtMs: now,
        })
      );
      return true;
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] startLudoMatchInRoom error:', logged);
    }
    return false;
  }
}

/**
 * Atomically claims a seated human player's Diamond Mode stake lock for the current matchId.
 * Guarantees exact-once deduction across refreshes/reconnects, and strictly 0 deduction in Free Mode.
 */
export async function claimLudoStakeCharge(
  roomId: string,
  matchId: string,
  userId: string
): Promise<{ shouldDeduct: boolean; amount: number; matchFormat: LudoMatchFormat }> {
  if (!roomId || !matchId || !userId) {
    return { shouldDeduct: false, amount: 0, matchFormat: '2v2' };
  }
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { shouldDeduct: false, amount: 0, matchFormat: '2v2' };
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);

      // Strictly 0 deduction in Free Mode or non-playing states
      if (
        base.matchId !== matchId ||
        base.status !== 'playing' ||
        base.gameMode !== 'diamond' ||
        base.stake <= 0
      ) {
        return { shouldDeduct: false, amount: 0, matchFormat: base.matchFormat };
      }

      const allowedColors = getAllowedColorsForFormat(base.matchFormat);
      const isSeatedHuman = allowedColors.some(
        (c) => base.seats[c]?.occupantType === 'human' && base.seats[c]?.userId === userId
      );
      if (!isSeatedHuman) {
        return { shouldDeduct: false, amount: 0, matchFormat: base.matchFormat };
      }

      const charged = Array.isArray(base.stakeChargedUids) ? base.stakeChargedUids : [];
      if (charged.includes(userId)) {
        return { shouldDeduct: false, amount: 0, matchFormat: base.matchFormat };
      }

      tx.update(ref, {
        stakeChargedUids: [...charged, userId],
        updatedAtMs: Date.now(),
      });

      return {
        shouldDeduct: true,
        amount: base.stake,
        matchFormat: base.matchFormat,
      };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] claimLudoStakeCharge error:', logged);
    }
    return { shouldDeduct: false, amount: 0, matchFormat: '2v2' };
  }
}

/**
 * Atomically claims a Diamond Mode victory payout for the current matchId.
 * - Free Mode: strictly 0 payout.
 * - Diamond 1v1: 100% of total pot to the winning player.
 * - Diamond 2v2: 50/50 split between the 2 winning teammates.
 * Persists payoutCreditedUids in Firestore so no player can ever be double-credited.
 */
export async function claimLudoWinPayout(
  roomId: string,
  matchId: string,
  userId: string
): Promise<{
  shouldCredit: boolean;
  amount: number;
  matchFormat: LudoMatchFormat;
  winnerTeam: LudoTeam | null;
}> {
  if (!roomId || !matchId || !userId) {
    return { shouldCredit: false, amount: 0, matchFormat: '2v2', winnerTeam: null };
  }
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { shouldCredit: false, amount: 0, matchFormat: '2v2', winnerTeam: null };
      }
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);

      // Strictly 0 credit in Free Mode or unfinished matches
      if (
        base.matchId !== matchId ||
        base.status !== 'finished' ||
        base.gameMode !== 'diamond' ||
        base.prizePot <= 0
      ) {
        return {
          shouldCredit: false,
          amount: 0,
          matchFormat: base.matchFormat,
          winnerTeam: base.winnerTeam,
        };
      }

      const credited = Array.isArray(base.payoutCreditedUids) ? base.payoutCreditedUids : [];
      if (credited.includes(userId)) {
        return {
          shouldCredit: false,
          amount: 0,
          matchFormat: base.matchFormat,
          winnerTeam: base.winnerTeam,
        };
      }

      let payoutAmount = 0;
      let winTeam: LudoTeam | null = base.winnerTeam;
      const effectiveWinPot = base.tierId
        ? Math.floor(base.prizePot * 0.9)
        : base.prizePot;

      if (base.matchFormat === '2v2') {
        winTeam =
          base.winnerTeam || (base.winnerColor ? getLudoTeam(base.winnerColor) : null);
        if (!winTeam) {
          return { shouldCredit: false, amount: 0, matchFormat: '2v2', winnerTeam: null };
        }
        const teamColors = base.tierId
          ? winTeam === 'A'
            ? (['red', 'yellow'] as LudoColor[])
            : (['green', 'blue'] as LudoColor[])
          : getTeamColors(winTeam);
        const isWinningTeammate = teamColors.some(
          (c) => base.seats[c]?.occupantType === 'human' && base.seats[c]?.userId === userId
        );
        if (!isWinningTeammate) {
          return { shouldCredit: false, amount: 0, matchFormat: '2v2', winnerTeam: winTeam };
        }
        // Exact 50/50 split between the 2 winning teammates
        payoutAmount = Math.floor(effectiveWinPot / 2);
      } else {
        const winnerSlot = base.winnerColor ? base.seats[base.winnerColor] : undefined;
        if (!winnerSlot || winnerSlot.occupantType !== 'human' || winnerSlot.userId !== userId) {
          return { shouldCredit: false, amount: 0, matchFormat: base.matchFormat, winnerTeam: null };
        }
        // 100% of net pot to the 1v1 / 4p winner
        payoutAmount = effectiveWinPot;
      }

      if (payoutAmount <= 0) {
        return { shouldCredit: false, amount: 0, matchFormat: base.matchFormat, winnerTeam: winTeam };
      }

      tx.update(ref, {
        payoutCreditedUids: [...credited, userId],
        updatedAtMs: Date.now(),
      });

      return {
        shouldCredit: true,
        amount: payoutAmount,
        matchFormat: base.matchFormat,
        winnerTeam: winTeam,
      };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] claimLudoWinPayout error:', logged);
    }
    return { shouldCredit: false, amount: 0, matchFormat: '2v2', winnerTeam: null };
  }
}

let cachedLudoAdminUid: string | null = null;

async function resolveLudoMasterAdminUid(): Promise<string | null> {
  if (cachedLudoAdminUid) return cachedLudoAdminUid;
  try {
    const q = query(
      collection(db, 'users'),
      where('uniqueId', '==', OFFICIAL_DIAMOND_ADMIN_ID),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      cachedLudoAdminUid = snap.docs[0].id;
      return cachedLudoAdminUid;
    }
  } catch {
    // Non-blocking fallback
  }
  return null;
}

/**
 * Atomically routes the 10% Diamond Mode house margin for a finished Ludo match
 * to Official Master Admin ID `78350001` exactly once per matchId (all reads before writes).
 */
export async function routeLudoHouseMarginAtomic(
  roomId: string,
  matchId: string
): Promise<boolean> {
  if (!roomId || !matchId) return false;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    const adminUid = await resolveLudoMasterAdminUid();
    if (!adminUid) return false;

    return await runTransaction(db, async (tx) => {
      // ALL READS FIRST
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);

      if (
        base.matchId !== matchId ||
        base.status !== 'finished' ||
        base.gameMode !== 'diamond' ||
        base.prizePot <= 0 ||
        base.houseMarginCredited
      ) {
        return false;
      }

      const houseMargin = Math.max(0, base.prizePot - Math.floor(base.prizePot * 0.9));
      if (houseMargin <= 0) {
        tx.update(ref, { houseMarginCredited: true, updatedAtMs: Date.now() });
        return false;
      }

      const adminRef = doc(db, 'users', adminUid);
      const adminSnap = await tx.get(adminRef);

      // ALL WRITES AFTER READS
      tx.update(ref, {
        houseMarginCredited: true,
        updatedAtMs: Date.now(),
      });

      if (adminSnap.exists()) {
        const curDiamonds = Math.max(0, Math.floor(Number(adminSnap.data()?.diamonds) || 0));
        tx.update(adminRef, {
          diamonds: curDiamonds + houseMargin,
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] routeLudoHouseMarginAtomic error:', logged);
    }
    return false;
  }
}

export async function resetLudoLobbyInRoom(
  roomId: string,
  actorUser: Partial<User>,
  options?: {
    gameMode?: LudoGameMode;
    matchFormat?: LudoMatchFormat;
    stake?: number;
  }
): Promise<boolean> {
  if (!roomId || !actorUser?.id) return false;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId)
        : buildFreshLudoSession(roomId, actorUser, options);

      const nextMode: LudoGameMode = options?.gameMode ?? base.gameMode;
      const nextFormat: LudoMatchFormat = options?.matchFormat ?? base.matchFormat;
      const nextStake = sanitizeLudoStake(
        nextMode,
        options?.stake !== undefined ? options.stake : nextMode === 'diamond' ? base.stake || 1000 : 0
      );
      const nextPot = calculateLudoPrizePot(nextMode, nextFormat, nextStake);
      const allowedColors = getAllowedColorsForFormat(nextFormat);

      const nextSeats: Record<LudoColor, LudoSeatSlot> = {
        red:
          allowedColors.includes('red') && base.seats.red.occupantType === 'human'
            ? { ...base.seats.red, pawns: [0, 0, 0, 0], bet: nextStake }
            : createEmptySeat('red', nextStake),
        green:
          allowedColors.includes('green') && base.seats.green.occupantType === 'human'
            ? { ...base.seats.green, pawns: [0, 0, 0, 0], bet: nextStake }
            : createEmptySeat('green', nextStake),
        yellow:
          allowedColors.includes('yellow') && base.seats.yellow.occupantType === 'human'
            ? { ...base.seats.yellow, pawns: [0, 0, 0, 0], bet: nextStake }
            : createEmptySeat('yellow', nextStake),
        blue:
          base.seats.blue.occupantType === 'human'
            ? { ...base.seats.blue, pawns: [0, 0, 0, 0], bet: nextStake }
            : createHumanSeat('blue', actorUser, nextStake),
      };

      const activeColors = allowedColors.filter(
        (c) => nextSeats[c].occupantType !== 'empty'
      );
      const now = Date.now();

      tx.set(
        ref,
        stripUndefined({
          ...base,
          isActive: true,
          matchId: `match_${now}_${Math.random().toString(36).slice(2, 6)}`,
          status: 'lobby',
          gameMode: nextMode,
          matchFormat: nextFormat,
          stake: nextStake,
          prizePot: nextPot,
          activeTurn: activeColors[0] || 'blue',
          turnStep: 'roll',
          diceValue: 6,
          turnSeq: (base.turnSeq || 0) + 1,
          winnerColor: null,
          winnerTeam: null,
          stakeChargedUids: [],
          payoutCreditedUids: [],
          seats: nextSeats,
          lastMove: null,
          lastDiceEvent: null,
          lastBroadcast: null,
          updatedBy: actorUser.id,
          updatedAtMs: now,
        })
      );
      return true;
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] resetLudoLobbyInRoom error:', logged);
    }
    return false;
  }
}

export async function commitLudoTurnTransition(
  roomId: string,
  expectedTurnSeq: number,
  patch: Partial<RoyalLudoLiveSession>
): Promise<boolean> {
  if (!roomId) return false;
  const ref = getLudoDocRef(roomId);
  const path = getLudoDocPath(roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const base = normalizeLiveSession(snap.data() as Partial<RoyalLudoLiveSession>, roomId);
      if (typeof expectedTurnSeq === 'number' && base.turnSeq !== expectedTurnSeq) {
        return false;
      }
      tx.set(
        ref,
        stripUndefined({
          ...base,
          ...patch,
          turnSeq: (base.turnSeq || 0) + 1,
          updatedAtMs: Date.now(),
        })
      );
      return true;
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] commitLudoTurnTransition error:', logged);
    }
    return false;
  }
}

export async function commitLudoStatePatch(
  roomId: string,
  patch: Partial<RoyalLudoLiveSession>
): Promise<void> {
  if (!roomId) return;
  const path = getLudoDocPath(roomId);
  try {
    await setDoc(
      getLudoDocRef(roomId),
      stripUndefined({
        ...patch,
        updatedAtMs: Date.now(),
      }),
      { merge: true }
    );
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] commitLudoStatePatch error:', logged);
    }
  }
}

export async function closeRoomLudoSession(
  roomId: string,
  actorUserId: string
): Promise<void> {
  if (!roomId) return;
  const path = getLudoDocPath(roomId);
  try {
    await setDoc(
      getLudoDocRef(roomId),
      {
        isActive: false,
        updatedBy: actorUserId || 'host',
        updatedAtMs: Date.now(),
      },
      { merge: true }
    );
    setDoc(
      doc(db, 'rooms', roomId),
      {
        activeFunGame: null,
        activeFunGameLabel: null,
        lastActivityAtMs: Date.now(),
      },
      { merge: true }
    ).catch(() => {});
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (logged) {
      console.warn('[RoyalLudo] closeRoomLudoSession error:', logged);
    }
  }
}
