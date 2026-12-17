import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BackpackInventoryItem, User } from '../types';
import { grantVaultAssetToUser } from './userService';
import { makePosterSvgDataUri } from '../utils/freshPlaceholders';
import { upsertBagInventoryItem } from '../utils/bagFlowHelper';

export type EventTemplateType =
  | 'gifting_leaderboard'
  | 'couple_journey'
  | 'luxury_recharge'
  | 'room_party';

export type EventThemePreset =
  | 'royal_purple_gold'
  | 'pastel_couple_gold'
  | 'emerald_luxury_green';

export interface EventRewardPackage {
  coins: number;
  diamonds: number;
  vipDays: number;
  frameId: string;
  frameName: string;
  frameValidityDays: number;
  entryId: string;
  entryName: string;
  entryValidityDays: number;
  badgeTitle?: string;
}

export interface EventMilestoneTier {
  level: 1 | 2 | 3 | 4;
  label: string; // LV1, LV2, LV3, LV4
  title: string;
  requiredPoints: number;
  offerTab: 'weekly' | 'special' | 'both';
  reward: EventRewardPackage;
}

export interface LiveEventCampaign {
  id: string;
  title: string;
  subtitle: string;
  rulesText: string;
  templateType: EventTemplateType;
  themePreset: EventThemePreset;
  bannerImage: string;
  startDateTimeIst: string; // YYYY-MM-DDTHH:mm (GMT+5.5)
  endDateTimeIst: string;   // YYYY-MM-DDTHH:mm (GMT+5.5)
  startTimeMs: number;
  endTimeMs: number;
  isLive: boolean;
  /** Selected gift IDs from the Gift Tray that count as Event Gifts */
  eventGiftIds: string[];
  /** Gifting direction for Gifting Leaderboard */
  giftingTrackMode?: 'sent' | 'received' | 'both';
  /** Point threshold to unlock the Mystery Chest in Couple Journey */
  mysteryChestThreshold: number;
  mysteryChestReward: EventRewardPackage;
  /** 4 custom milestone tiers (LV1 - LV4) for Luxury Recharge Offer & progressive events */
  rechargeMilestones: EventMilestoneTier[];
  /** 1st, 2nd, and 3rd Winner Prizes */
  winnerPrizes: {
    rank1: EventRewardPackage;
    rank2: EventRewardPackage;
    rank3: EventRewardPackage;
  };
  createdByAdminId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EventParticipantScore {
  uid: string;
  uniqueId: string; // 8-digit Chatzo ID (7835xxxx)
  name: string;
  avatar: string;
  vipLevel?: number;
  level?: number;
  avatarFrame?: string;
  points: number;
  secondaryLabel?: string;
  roomId?: string;
  roomTitle?: string;
  partnerUid?: string;
  partnerUniqueId?: string;
  partnerName?: string;
  partnerAvatar?: string;
  updatedAtMs: number;
}

export interface EventCoupleLikeRequest {
  id: string;
  eventId: string;
  fromUid: string;
  fromUniqueId: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toUniqueId: string;
  toName: string;
  toAvatar: string;
  giftId?: string;
  giftName?: string;
  pointsAdded: number;
  status: 'liked' | 'paired';
  createdAtMs: number;
  updatedAtMs: number;
}

export const EVENT_THEME_CONFIGS: Record<
  EventThemePreset,
  {
    name: string;
    badge: string;
    heroBg: string;
    cardBg: string;
    borderClass: string;
    accentText: string;
    buttonGradient: string;
    podiumGlow: string;
    pillBg: string;
  }
> = {
  royal_purple_gold: {
    name: 'Royal Purple-Gold',
    badge: 'ROYAL CARNIVAL',
    heroBg: 'from-[#1F073B] via-[#43127A] to-[#260849]',
    cardBg: 'from-[#2A0B52]/95 via-[#3B1170]/95 to-[#1D063A]/95',
    borderClass: 'border-[#F5C451]',
    accentText: 'text-[#FDE047]',
    buttonGradient: 'from-[#FFF3B0] via-[#F59E0B] to-[#B45309] text-[#2A0845]',
    podiumGlow: 'shadow-[0_0_25px_rgba(245,158,11,0.45)]',
    pillBg: 'bg-purple-950/80 border-amber-400/60 text-amber-200',
  },
  pastel_couple_gold: {
    name: 'Pastel Couple Gold',
    badge: 'COUPLE JOURNEY',
    heroBg: 'from-[#4A0E2E] via-[#831843] to-[#500724]',
    cardBg: 'from-[#5B113B]/95 via-[#701A4B]/95 to-[#3D0926]/95',
    borderClass: 'border-[#F9A8D4]',
    accentText: 'text-[#FBCFE8]',
    buttonGradient: 'from-[#FCE7F3] via-[#F472B6] to-[#DB2777] text-white',
    podiumGlow: 'shadow-[0_0_25px_rgba(244,114,182,0.5)]',
    pillBg: 'bg-rose-950/80 border-pink-300/60 text-pink-100',
  },
  emerald_luxury_green: {
    name: 'Emerald Luxury Green',
    badge: 'LUXURY RECHARGE',
    heroBg: 'from-[#042F2E] via-[#065F46] to-[#022C22]',
    cardBg: 'from-[#064E3B]/95 via-[#047857]/90 to-[#022C22]/95',
    borderClass: 'border-[#FBBF24]',
    accentText: 'text-[#6EE7B7]',
    buttonGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#D97706] text-[#022C22]',
    podiumGlow: 'shadow-[0_0_25px_rgba(16,185,129,0.5)]',
    pillBg: 'bg-emerald-950/80 border-amber-400/60 text-emerald-100',
  },
};

export function parseIstDateTimeToMs(istString: string, fallbackMs: number): number {
  if (!istString || typeof istString !== 'string') return fallbackMs;
  const trimmed = istString.trim();
  // If already has timezone offset, parse directly; otherwise append +05:30 (GMT+5.5)
  const isoWithOffset =
    trimmed.includes('+') || trimmed.endsWith('Z')
      ? trimmed
      : trimmed.length === 10
      ? `${trimmed}T00:00:00+05:30`
      : `${trimmed}:00+05:30`;
  const parsed = Date.parse(isoWithOffset);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

export function formatMsToIstInput(ms: number): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const d = new Date(ms + istOffsetMs);
  return d.toISOString().slice(0, 16);
}

export function isLiveEventActiveNow(evt: LiveEventCampaign, nowMs = Date.now()): boolean {
  if (!evt.isLive) return false;
  if (evt.endTimeMs > 0 && nowMs > evt.endTimeMs) return false;
  return true;
}

const nowInitial = Date.now();
const sevenDaysLater = nowInitial + 14 * 24 * 60 * 60 * 1000;

export const DEFAULT_LIVE_EVENT_CAMPAIGNS: LiveEventCampaign[] = [
  {
    id: 'evt-royal-gifting-championship',
    title: 'Royal Gifting Crown Championship',
    subtitle: 'Send Event Gifts in Voice Rooms to Conquer the Top 3 Crown Podium!',
    rulesText:
      '1. Every 1 Coin/Diamond spent on designated Event Gifts adds +1 Championship Point.\n2. Top 1st, 2nd, and 3rd ranked gifters win Sovereign Avatar Frames, Supercar Entry Effects, VIP Days & Bonus Coins.\n3. Rankings update 100% live across all Chatzo chatrooms.',
    templateType: 'gifting_leaderboard',
    themePreset: 'royal_purple_gold',
    bannerImage: makePosterSvgDataUri('ROYAL GIFTING CROWN', '#3B0764', '#7E22CE', '#F59E0B'),
    startDateTimeIst: formatMsToIstInput(nowInitial - 3600 * 1000),
    endDateTimeIst: formatMsToIstInput(sevenDaysLater),
    startTimeMs: nowInitial - 3600 * 1000,
    endTimeMs: sevenDaysLater,
    isLive: true,
    eventGiftIds: [
      'gift-christmas-merry-45k-diamonds',
      'gift-official-holy-kaaba-150k',
      'gift-official-golden-temple-150k',
      'gift-official-ram-mandir-150k',
      'gift-birthday-angel-cake-100k',
      'gift-airoplain-heart-45k',
      'gift-fire-eagle-30k',
      'gift-golden-lion-20k',
    ],
    giftingTrackMode: 'both',
    mysteryChestThreshold: 50000,
    mysteryChestReward: {
      coins: 25000,
      diamonds: 5000,
      vipDays: 7,
      frameId: 'vault-frame-14',
      frameName: 'Royal Purple Gold Agency No.1',
      frameValidityDays: 7,
      entryId: 'vault-entry-pink-rose-helicopter',
      entryName: 'Pink Rose Helicopter',
      entryValidityDays: 7,
    },
    rechargeMilestones: [
      {
        level: 1,
        label: 'LV1',
        title: 'Bronze Gifter Milestone',
        requiredPoints: 10000,
        offerTab: 'both',
        reward: {
          coins: 5000,
          diamonds: 1000,
          vipDays: 3,
          frameId: 'vault-frame-06',
          frameName: 'Purple Gold Shipping Crown',
          frameValidityDays: 7,
          entryId: '',
          entryName: '',
          entryValidityDays: 7,
        },
      },
      {
        level: 2,
        label: 'LV2',
        title: 'Silver Gifter Milestone',
        requiredPoints: 50000,
        offerTab: 'both',
        reward: {
          coins: 20000,
          diamonds: 4000,
          vipDays: 7,
          frameId: 'vault-frame-12',
          frameName: 'Purple Shield Super Admin',
          frameValidityDays: 15,
          entryId: 'vault-entry-celestial-white-lion',
          entryName: 'Celestial White Lion',
          entryValidityDays: 7,
        },
      },
      {
        level: 3,
        label: 'LV3',
        title: 'Gold Gifter Milestone',
        requiredPoints: 150000,
        offerTab: 'both',
        reward: {
          coins: 75000,
          diamonds: 15000,
          vipDays: 15,
          frameId: 'vault-frame-14',
          frameName: 'Royal Purple Gold Agency No.1',
          frameValidityDays: 30,
          entryId: 'vault-entry-pink-rose-helicopter',
          entryName: 'Pink Rose Helicopter',
          entryValidityDays: 15,
        },
      },
      {
        level: 4,
        label: 'LV4',
        title: 'Supreme Emperor Milestone',
        requiredPoints: 500000,
        offerTab: 'both',
        reward: {
          coins: 250000,
          diamonds: 50000,
          vipDays: 30,
          frameId: 'vault-frame-30',
          frameName: 'Imperial Laurel Supreme Admin',
          frameValidityDays: 30,
          entryId: 'vault-entry-inferno-cheetah-hypercar',
          entryName: 'Inferno Cheetah Hypercar',
          entryValidityDays: 30,
        },
      },
    ],
    winnerPrizes: {
      rank1: {
        coins: 500000,
        diamonds: 100000,
        vipDays: 30,
        frameId: 'vault-frame-14',
        frameName: 'Royal Purple Gold Agency No.1',
        frameValidityDays: 30,
        entryId: 'vault-entry-volcanic-inferno-lion',
        entryName: 'Volcanic Inferno Lion King',
        entryValidityDays: 30,
        badgeTitle: 'TOP 1 SUPREME EMPEROR',
      },
      rank2: {
        coins: 250000,
        diamonds: 50000,
        vipDays: 15,
        frameId: 'vault-frame-10',
        frameName: 'Royal Sapphire BD Lion',
        frameValidityDays: 15,
        entryId: 'vault-entry-pink-rose-helicopter',
        entryName: 'Pink Rose Helicopter',
        entryValidityDays: 15,
        badgeTitle: 'TOP 2 ROYAL DUKE',
      },
      rank3: {
        coins: 100000,
        diamonds: 25000,
        vipDays: 7,
        frameId: 'vault-frame-06',
        frameName: 'Purple Gold Shipping Crown',
        frameValidityDays: 7,
        entryId: 'vault-entry-celestial-white-lion',
        entryName: 'Celestial White Lion',
        entryValidityDays: 7,
        badgeTitle: 'TOP 3 NOBLE LORD',
      },
    },
    createdByAdminId: '78350001',
    createdAtMs: nowInitial - 7200 * 1000,
    updatedAtMs: nowInitial,
  },
  {
    id: 'evt-couple-journey-mystery',
    title: 'Sweet Couple Journey & Mystery Chest',
    subtitle: 'Pair with Your Partner, Send Couple Gifts & Unlock the Grand Mystery Chest!',
    rulesText:
      '1. Tap "+ Find Partner" or check "Likes Me / I Like" to pair up with your favorite Chatzo partner.\n2. Send Couple Event Gifts together to accumulate Sweet Love Points.\n3. Reach the Mystery Chest threshold to unlock instant Coins, Couple Frames & Romantic Entry Effects!',
    templateType: 'couple_journey',
    themePreset: 'pastel_couple_gold',
    bannerImage: makePosterSvgDataUri('COUPLE JOURNEY', '#831843', '#DB2777', '#FDE047'),
    startDateTimeIst: formatMsToIstInput(nowInitial - 3600 * 1000),
    endDateTimeIst: formatMsToIstInput(sevenDaysLater),
    startTimeMs: nowInitial - 3600 * 1000,
    endTimeMs: sevenDaysLater,
    isLive: true,
    eventGiftIds: [
      'gift-christmas-merry-45k-diamonds',
      'gift-cp-candle-love-200k',
      'gift-cp-true-love-150k',
      'gift-airoplain-heart-45k',
      'gift-pack-pink-rose-200',
      'gift-pack-red-rose-400',
      'gift-pack2-arrow-heart-1000',
    ],
    giftingTrackMode: 'both',
    mysteryChestThreshold: 25000,
    mysteryChestReward: {
      coins: 50000,
      diamonds: 10000,
      vipDays: 15,
      frameId: 'vault-frame-38',
      frameName: 'Pink Starlight Wing Halo',
      frameValidityDays: 15,
      entryId: 'vault-entry-blazing-fire-lion',
      entryName: 'Blazing Fire Lion',
      entryValidityDays: 15,
      badgeTitle: 'ETERNAL COUPLE MYSTERY CHEST',
    },
    rechargeMilestones: [
      {
        level: 1,
        label: 'LV1',
        title: 'First Crush Spark',
        requiredPoints: 5000,
        offerTab: 'both',
        reward: {
          coins: 3000,
          diamonds: 500,
          vipDays: 3,
          frameId: 'vault-frame-21',
          frameName: 'Rose Crystal Wing Admin',
          frameValidityDays: 7,
          entryId: '',
          entryName: '',
          entryValidityDays: 7,
        },
      },
      {
        level: 2,
        label: 'LV2',
        title: 'Sweetheart Bond',
        requiredPoints: 15000,
        offerTab: 'both',
        reward: {
          coins: 12000,
          diamonds: 2500,
          vipDays: 7,
          frameId: 'vault-frame-38',
          frameName: 'Pink Starlight Wing Halo',
          frameValidityDays: 15,
          entryId: 'vault-entry-blazing-fire-lion',
          entryName: 'Blazing Fire Lion',
          entryValidityDays: 7,
        },
      },
      {
        level: 3,
        label: 'LV3',
        title: 'Soulmate Promise',
        requiredPoints: 50000,
        offerTab: 'both',
        reward: {
          coins: 45000,
          diamonds: 9000,
          vipDays: 15,
          frameId: 'vault-frame-43',
          frameName: 'Violet Flame Princess Crest',
          frameValidityDays: 30,
          entryId: 'vault-entry-crimson-empress-lion',
          entryName: 'Crimson Empress & Fire Lion',
          entryValidityDays: 15,
        },
      },
      {
        level: 4,
        label: 'LV4',
        title: 'Eternal Dynasty Couple',
        requiredPoints: 150000,
        offerTab: 'both',
        reward: {
          coins: 150000,
          diamonds: 30000,
          vipDays: 30,
          frameId: 'vault-frame-47',
          frameName: 'Neon Kitty Idol Crown',
          frameValidityDays: 30,
          entryId: 'vault-entry-winged-golden-lion',
          entryName: 'Winged Golden Angel Lion',
          entryValidityDays: 30,
        },
      },
    ],
    winnerPrizes: {
      rank1: {
        coins: 400000,
        diamonds: 80000,
        vipDays: 30,
        frameId: 'vault-frame-47',
        frameName: 'Neon Kitty Idol Crown',
        frameValidityDays: 30,
        entryId: 'vault-entry-winged-golden-lion',
        entryName: 'Winged Golden Angel Lion',
        entryValidityDays: 30,
        badgeTitle: 'NO.1 ETERNAL LOVE COUPLE',
      },
      rank2: {
        coins: 200000,
        diamonds: 40000,
        vipDays: 15,
        frameId: 'vault-frame-43',
        frameName: 'Violet Flame Princess Crest',
        frameValidityDays: 15,
        entryId: 'vault-entry-crimson-empress-lion',
        entryName: 'Crimson Empress & Fire Lion',
        entryValidityDays: 15,
        badgeTitle: 'NO.2 ROMANTIC DUO',
      },
      rank3: {
        coins: 100000,
        diamonds: 20000,
        vipDays: 7,
        frameId: 'vault-frame-38',
        frameName: 'Pink Starlight Wing Halo',
        frameValidityDays: 7,
        entryId: 'vault-entry-blazing-fire-lion',
        entryName: 'Blazing Fire Lion',
        entryValidityDays: 7,
        badgeTitle: 'NO.3 SWEETHEART PAIR',
      },
    },
    createdByAdminId: '78350001',
    createdAtMs: nowInitial - 5400 * 1000,
    updatedAtMs: nowInitial,
  },
  {
    id: 'evt-emerald-luxury-recharge',
    title: 'Emerald Luxury Recharge Offer',
    subtitle: 'Unlock Weekly & Special LV0–LV4 Milestones + Top Recharge Crown Podium!',
    rulesText:
      '1. Every coin/diamond recharged during the event period counts toward your LV0–LV4 Milestone Track.\n2. Switch between Weekly Offer and Special Offer tabs to claim exclusive milestone chests.\n3. Top 3 Recharge Leaders win SVIP Emerald Sovereign Frames & Luxury Jet Entries!',
    templateType: 'luxury_recharge',
    themePreset: 'emerald_luxury_green',
    bannerImage: makePosterSvgDataUri('LUXURY RECHARGE LV0-LV4', '#064E3B', '#059669', '#FBBF24'),
    startDateTimeIst: formatMsToIstInput(nowInitial - 3600 * 1000),
    endDateTimeIst: formatMsToIstInput(sevenDaysLater),
    startTimeMs: nowInitial - 3600 * 1000,
    endTimeMs: sevenDaysLater,
    isLive: true,
    eventGiftIds: [],
    giftingTrackMode: 'sent',
    mysteryChestThreshold: 100000,
    mysteryChestReward: {
      coins: 50000,
      diamonds: 10000,
      vipDays: 15,
      frameId: 'vault-frame-23',
      frameName: 'Emerald Crown Super Admin',
      frameValidityDays: 15,
      entryId: 'vault-entry-midnight-phantom-supercar',
      entryName: 'Midnight Phantom Supercar',
      entryValidityDays: 15,
    },
    rechargeMilestones: [
      {
        level: 1,
        label: 'LV1',
        title: 'Weekly Starter Pack',
        requiredPoints: 5000,
        offerTab: 'weekly',
        reward: {
          coins: 2500,
          diamonds: 500,
          vipDays: 3,
          frameId: 'vault-frame-18',
          frameName: 'Emerald Shield Admin',
          frameValidityDays: 7,
          entryId: '',
          entryName: '',
          entryValidityDays: 7,
        },
      },
      {
        level: 2,
        label: 'LV2',
        title: 'Weekly Jade Sovereign',
        requiredPoints: 25000,
        offerTab: 'weekly',
        reward: {
          coins: 15000,
          diamonds: 3000,
          vipDays: 7,
          frameId: 'vault-frame-28',
          frameName: 'Jade Gold Wing Admin',
          frameValidityDays: 15,
          entryId: 'vault-entry-neon-cyber-superbike',
          entryName: 'Neon Cyber Superbike',
          entryValidityDays: 7,
        },
      },
      {
        level: 3,
        label: 'LV3',
        title: 'Special Emerald Tycoon',
        requiredPoints: 100000,
        offerTab: 'special',
        reward: {
          coins: 60000,
          diamonds: 12000,
          vipDays: 15,
          frameId: 'vault-frame-23',
          frameName: 'Emerald Crown Super Admin',
          frameValidityDays: 30,
          entryId: 'vault-entry-midnight-phantom-supercar',
          entryName: 'Midnight Phantom Supercar',
          entryValidityDays: 15,
        },
      },
      {
        level: 4,
        label: 'LV4',
        title: 'Special Imperial Billionaire',
        requiredPoints: 300000,
        offerTab: 'special',
        reward: {
          coins: 200000,
          diamonds: 45000,
          vipDays: 30,
          frameId: 'vault-frame-52',
          frameName: 'Golden Lion $$$ Reseller',
          frameValidityDays: 30,
          entryId: 'vault-entry-crimson-corvette',
          entryName: 'Crimson Corvette Supercar',
          entryValidityDays: 30,
        },
      },
    ],
    winnerPrizes: {
      rank1: {
        coins: 600000,
        diamonds: 120000,
        vipDays: 30,
        frameId: 'vault-frame-52',
        frameName: 'Golden Lion $$$ Reseller',
        frameValidityDays: 30,
        entryId: 'vault-entry-crimson-corvette',
        entryName: 'Crimson Corvette Supercar',
        entryValidityDays: 30,
        badgeTitle: 'TOP 1 RECHARGE TYCOON',
      },
      rank2: {
        coins: 300000,
        diamonds: 60000,
        vipDays: 15,
        frameId: 'vault-frame-23',
        frameName: 'Emerald Crown Super Admin',
        frameValidityDays: 15,
        entryId: 'vault-entry-midnight-phantom-supercar',
        entryName: 'Midnight Phantom Supercar',
        entryValidityDays: 15,
        badgeTitle: 'TOP 2 JADE MAGNATE',
      },
      rank3: {
        coins: 150000,
        diamonds: 30000,
        vipDays: 7,
        frameId: 'vault-frame-28',
        frameName: 'Jade Gold Wing Admin',
        frameValidityDays: 7,
        entryId: 'vault-entry-neon-cyber-superbike',
        entryName: 'Neon Cyber Superbike',
        entryValidityDays: 7,
        badgeTitle: 'TOP 3 EMERALD BARON',
      },
    },
    createdByAdminId: '78350001',
    createdAtMs: nowInitial - 3600 * 1000,
    updatedAtMs: nowInitial,
  },
  {
    id: 'evt-room-party-carnival',
    title: 'Voice Room Party Mega War',
    subtitle: 'Active Chatroom Gifting & Host Activity Leaderboard!',
    rulesText:
      '1. Every gift sent inside an active voice chatroom adds points to both the Room Host and Gifter.\n2. Top 3 Party Rooms & Hosts unlock exclusive SVIP Broadcast Frames, Supercar Entries & Diamond Jackpots!',
    templateType: 'room_party',
    themePreset: 'royal_purple_gold',
    bannerImage: makePosterSvgDataUri('ROOM PARTY WAR', '#311042', '#9333EA', '#FACC15'),
    startDateTimeIst: formatMsToIstInput(nowInitial - 3600 * 1000),
    endDateTimeIst: formatMsToIstInput(sevenDaysLater),
    startTimeMs: nowInitial - 3600 * 1000,
    endTimeMs: sevenDaysLater,
    isLive: true,
    eventGiftIds: [],
    giftingTrackMode: 'both',
    mysteryChestThreshold: 50000,
    mysteryChestReward: {
      coins: 30000,
      diamonds: 8000,
      vipDays: 10,
      frameId: 'vault-frame-46',
      frameName: 'Golden Music Mic Legend',
      frameValidityDays: 15,
      entryId: 'vault-entry-blaze-rider-sportbike',
      entryName: 'Blaze Rider Sportbike',
      entryValidityDays: 10,
    },
    rechargeMilestones: [
      {
        level: 1,
        label: 'LV1',
        title: 'Party Starter Room',
        requiredPoints: 10000,
        offerTab: 'both',
        reward: {
          coins: 5000,
          diamonds: 1500,
          vipDays: 3,
          frameId: 'vault-frame-31',
          frameName: 'Neon DJ Super Voice Idol',
          frameValidityDays: 7,
          entryId: '',
          entryName: '',
          entryValidityDays: 7,
        },
      },
      {
        level: 2,
        label: 'LV2',
        title: 'Super Voice Stage',
        requiredPoints: 40000,
        offerTab: 'both',
        reward: {
          coins: 20000,
          diamonds: 5000,
          vipDays: 7,
          frameId: 'vault-frame-46',
          frameName: 'Golden Music Mic Legend',
          frameValidityDays: 15,
          entryId: 'vault-entry-blaze-rider-sportbike',
          entryName: 'Blaze Rider Sportbike',
          entryValidityDays: 7,
        },
      },
      {
        level: 3,
        label: 'LV3',
        title: 'Royal Broadcaster Arena',
        requiredPoints: 120000,
        offerTab: 'both',
        reward: {
          coins: 65000,
          diamonds: 15000,
          vipDays: 15,
          frameId: 'vault-frame-25',
          frameName: 'Golden Sun Crown',
          frameValidityDays: 30,
          entryId: 'vault-entry-ghost-flame-superbike',
          entryName: 'Ghost Flame Superbike',
          entryValidityDays: 15,
        },
      },
      {
        level: 4,
        label: 'LV4',
        title: 'No.1 National Party Room',
        requiredPoints: 350000,
        offerTab: 'both',
        reward: {
          coins: 180000,
          diamonds: 45000,
          vipDays: 30,
          frameId: 'vault-frame-50',
          frameName: 'Crimson Flame Crown Official',
          frameValidityDays: 30,
          entryId: 'vault-entry-inferno-cheetah-hypercar',
          entryName: 'Inferno Cheetah Hypercar',
          entryValidityDays: 30,
        },
      },
    ],
    winnerPrizes: {
      rank1: {
        coins: 450000,
        diamonds: 90000,
        vipDays: 30,
        frameId: 'vault-frame-50',
        frameName: 'Crimson Flame Crown Official',
        frameValidityDays: 30,
        entryId: 'vault-entry-inferno-cheetah-hypercar',
        entryName: 'Inferno Cheetah Hypercar',
        entryValidityDays: 30,
        badgeTitle: 'NO.1 SUPREME PARTY ROOM',
      },
      rank2: {
        coins: 220000,
        diamonds: 45000,
        vipDays: 15,
        frameId: 'vault-frame-46',
        frameName: 'Golden Music Mic Legend',
        frameValidityDays: 15,
        entryId: 'vault-entry-ghost-flame-superbike',
        entryName: 'Ghost Flame Superbike',
        entryValidityDays: 15,
        badgeTitle: 'NO.2 STARLIGHT STAGE',
      },
      rank3: {
        coins: 110000,
        diamonds: 22000,
        vipDays: 7,
        frameId: 'vault-frame-31',
        frameName: 'Neon DJ Super Voice Idol',
        frameValidityDays: 7,
        entryId: 'vault-entry-blaze-rider-sportbike',
        entryName: 'Blaze Rider Sportbike',
        entryValidityDays: 7,
        badgeTitle: 'NO.3 VIBE ARENA',
      },
    },
    createdByAdminId: '78350001',
    createdAtMs: nowInitial - 1800 * 1000,
    updatedAtMs: nowInitial,
  },
];

const LOCAL_CAMPAIGNS_STORAGE_KEY = 'chatzo_live_event_campaigns_v2';
const LOCAL_CLAIMED_REWARDS_KEY = 'chatzo_claimed_event_rewards_v2';

function readCachedCampaigns(): LiveEventCampaign[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(LOCAL_CAMPAIGNS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    }
  } catch {}
  return [...DEFAULT_LIVE_EVENT_CAMPAIGNS];
}

function writeCachedCampaigns(list: LiveEventCampaign[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCAL_CAMPAIGNS_STORAGE_KEY, JSON.stringify(list));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chatzo-live-campaigns-updated', { detail: list }));
    }
  } catch {}
}

export function getCachedLiveEventCampaigns(): LiveEventCampaign[] {
  return readCachedCampaigns();
}

export function subscribeToLiveEventCampaigns(
  onUpdate: (campaigns: LiveEventCampaign[]) => void
): () => void {
  // Emit cached immediately so UI never flickers
  onUpdate(readCachedCampaigns());

  const q = query(collection(db, 'live_events'), limit(50));
  const unsub = onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        const defaults = readCachedCampaigns();
        onUpdate(defaults);
        return;
      }
      const fromCloud: LiveEventCampaign[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as LiveEventCampaign;
        if (d && d.id && d.title) {
          fromCloud.push(d);
        }
      });
      // Merge any default templates that haven't been explicitly deleted if cloud only had 1 custom event
      const sorted = fromCloud.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      writeCachedCampaigns(sorted);
      onUpdate(sorted);
    },
    () => {
      onUpdate(readCachedCampaigns());
    }
  );

  const handleLocalEvent = () => {
    onUpdate(readCachedCampaigns());
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('chatzo-live-campaigns-updated', handleLocalEvent);
  }

  return () => {
    unsub();
    if (typeof window !== 'undefined') {
      window.removeEventListener('chatzo-live-campaigns-updated', handleLocalEvent);
    }
  };
}

export async function saveLiveEventCampaign(campaign: LiveEventCampaign): Promise<void> {
  const startMs = parseIstDateTimeToMs(campaign.startDateTimeIst, Date.now());
  const endMs = parseIstDateTimeToMs(
    campaign.endDateTimeIst,
    Date.now() + 7 * 24 * 60 * 60 * 1000
  );
  const normalized: LiveEventCampaign = {
    ...campaign,
    startTimeMs: startMs,
    endTimeMs: endMs,
    updatedAtMs: Date.now(),
  };

  const current = readCachedCampaigns();
  const idx = current.findIndex((c) => c.id === normalized.id);
  if (idx >= 0) {
    current[idx] = normalized;
  } else {
    current.unshift(normalized);
  }
  writeCachedCampaigns(current);

  try {
    // Also seed defaults to Firestore if collection wasn't initialized yet
    await setDoc(doc(db, 'live_events', normalized.id), JSON.parse(JSON.stringify(normalized)), {
      merge: true,
    });
  } catch (err) {
    console.warn('Firestore saveLiveEventCampaign note:', err);
  }
}

export async function toggleLiveEventCampaignStatus(
  eventId: string,
  isLive: boolean
): Promise<void> {
  const current = readCachedCampaigns();
  const target = current.find((c) => c.id === eventId);
  if (target) {
    target.isLive = isLive;
    target.updatedAtMs = Date.now();
    writeCachedCampaigns(current);
  }
  try {
    if (target) {
      await setDoc(
        doc(db, 'live_events', eventId),
        JSON.parse(JSON.stringify(target)),
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('toggleLiveEventCampaignStatus note:', err);
  }
}

export async function cloneLiveEventCampaign(
  source: LiveEventCampaign,
  adminUniqueId = '78350001'
): Promise<LiveEventCampaign> {
  const now = Date.now();
  const durationMs = Math.max(
    7 * 24 * 60 * 60 * 1000,
    (source.endTimeMs || now + 7 * 86400000) - (source.startTimeMs || now)
  );
  const cloned: LiveEventCampaign = {
    ...JSON.parse(JSON.stringify(source)),
    id: `evt-${source.templateType.replace(/_/g, '-')}-${now.toString(36)}`,
    title: `${source.title} (Copy)`,
    startDateTimeIst: formatMsToIstInput(now),
    endDateTimeIst: formatMsToIstInput(now + durationMs),
    startTimeMs: now,
    endTimeMs: now + durationMs,
    isLive: true,
    createdByAdminId: adminUniqueId,
    createdAtMs: now,
    updatedAtMs: now,
  };
  await saveLiveEventCampaign(cloned);
  return cloned;
}

export async function deleteLiveEventCampaign(eventId: string): Promise<void> {
  const current = readCachedCampaigns().filter((c) => c.id !== eventId);
  writeCachedCampaigns(current);
  try {
    await deleteDoc(doc(db, 'live_events', eventId));
  } catch (err) {
    console.warn('deleteLiveEventCampaign note:', err);
  }
}

/**
 * Real-time Event Leaderboard Aggregation from Firestore `users`, `giftTransactions`, and `rooms`
 */
export function subscribeToEventRankings(
  campaign: LiveEventCampaign,
  currentUser: User | null,
  onRankings: (rankings: EventParticipantScore[]) => void
): () => void {
  let latestUsers: User[] = [];
  let latestCustomScores: Record<string, EventParticipantScore> = {};

  const computeAndEmit = () => {
    const map = new Map<string, EventParticipantScore>();

    // 1. Custom event participant scores recorded specifically for this event
    Object.values(latestCustomScores).forEach((entry) => {
      if (!entry || !entry.uid) return;
      map.set(entry.uid, { ...entry });
    });

    // 2. Real Firestore users rankings based on template mode
    latestUsers.forEach((u) => {
      if (!u || !u.id) return;
      const uUniqueId =
        u.uniqueId && /^7835\d{4}$/.test(u.uniqueId)
          ? u.uniqueId
          : `7835${String(Math.abs(hashCode(u.id)) % 9000 + 1000)}`;

      let basePoints = 0;
      let secondaryLabel = '';

      if (campaign.templateType === 'gifting_leaderboard') {
        const sent = Number(u.dailyCoinsSent || 0) + Number(u.contribution || 0);
        const received = Number(u.dailyCoinsReceived || 0) + Number(u.charisma || 0);
        basePoints =
          campaign.giftingTrackMode === 'sent'
            ? sent
            : campaign.giftingTrackMode === 'received'
            ? received
            : sent + received;
        secondaryLabel = 'Gifting Pts';
      } else if (campaign.templateType === 'couple_journey') {
        const cpPts =
          Number((u as any).cpPoints || 0) +
          Number(u.dailyCoinsSent || 0) +
          Number(u.charisma || 0);
        basePoints = cpPts;
        secondaryLabel = 'Couple Love Pts';
      } else if (campaign.templateType === 'luxury_recharge') {
        const rechargePts =
          Number(u.totalRechargeInr || 0) * 100 +
          Number(u.totalVipSpendInr || 0) * 100 +
          Number(u.diamonds || 0);
        basePoints = rechargePts;
        secondaryLabel = 'Recharge Pts';
      } else {
        // room_party
        const roomPts =
          Number(u.charisma || 0) +
          Number(u.dailyCoinsReceived || 0) +
          Number(u.dailyCoinsSent || 0);
        basePoints = roomPts;
        secondaryLabel = 'Party Room Pts';
      }

      const existing = map.get(u.id);
      const combinedPoints = Math.max(basePoints, Number(existing?.points || 0));

      if (combinedPoints > 0 || (currentUser && u.id === currentUser.id)) {
        map.set(u.id, {
          uid: u.id,
          uniqueId: uUniqueId,
          name: u.name || 'Chatzo Member',
          avatar: u.avatar || '',
          vipLevel: Number(u.vipLevel || 0),
          level: Number(u.chatzoLevel || u.level || 1),
          avatarFrame: u.activeAvatarFrame || u.avatarFrame || '',
          points: combinedPoints,
          secondaryLabel: existing?.secondaryLabel || secondaryLabel,
          partnerUid: existing?.partnerUid,
          partnerUniqueId: existing?.partnerUniqueId,
          partnerName: existing?.partnerName,
          partnerAvatar: existing?.partnerAvatar,
          updatedAtMs: existing?.updatedAtMs || Date.now(),
        });
      }
    });

    // Ensure currentUser is represented with their live stats
    if (currentUser?.id && !map.has(currentUser.id)) {
      const cUniqueId =
        currentUser.uniqueId && /^7835\d{4}$/.test(currentUser.uniqueId)
          ? currentUser.uniqueId
          : '78350001';
      const fallbackPts =
        campaign.templateType === 'luxury_recharge'
          ? Number(currentUser.totalRechargeInr || 0) * 100 + Number(currentUser.diamonds || 0)
          : Number(currentUser.dailyCoinsSent || 0) +
            Number(currentUser.dailyCoinsReceived || 0) +
            Number(currentUser.charisma || 0);
      map.set(currentUser.id, {
        uid: currentUser.id,
        uniqueId: cUniqueId,
        name: currentUser.name || 'You',
        avatar: currentUser.avatar || '',
        vipLevel: Number(currentUser.vipLevel || 0),
        level: Number(currentUser.chatzoLevel || currentUser.level || 1),
        avatarFrame: currentUser.activeAvatarFrame || currentUser.avatarFrame || '',
        points: fallbackPts,
        updatedAtMs: Date.now(),
      });
    }

    const sorted = Array.from(map.values())
      .sort((a, b) => b.points - a.points)
      .slice(0, 30);
    onRankings(sorted);
  };

  const unsubUsers = onSnapshot(
    query(collection(db, 'users'), limit(40)),
    (snap) => {
      const list: User[] = [];
      snap.forEach((d) => {
        list.push({ ...(d.data() as User), id: d.id });
      });
      latestUsers = list;
      computeAndEmit();
    },
    () => {
      computeAndEmit();
    }
  );

  const unsubParticipants = onSnapshot(
    query(collection(db, 'live_events', campaign.id, 'participants'), limit(40)),
    (snap) => {
      const custom: Record<string, EventParticipantScore> = {};
      snap.forEach((d) => {
        const data = d.data() as EventParticipantScore;
        if (data && data.uid) {
          custom[data.uid] = data;
        }
      });
      latestCustomScores = custom;
      computeAndEmit();
    },
    () => {
      computeAndEmit();
    }
  );

  return () => {
    unsubUsers();
    unsubParticipants();
  };
}

function hashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Subscribe to Couple Journey Likes ("Likes Me" & "I Like") and active couple pairings for an event
 */
export function subscribeToEventCoupleRequests(
  eventId: string,
  currentUid: string,
  onResult: (data: {
    likesMe: EventCoupleLikeRequest[];
    iLike: EventCoupleLikeRequest[];
    activePair: EventCoupleLikeRequest | null;
  }) => void
): () => void {
  if (!eventId || !currentUid) {
    onResult({ likesMe: [], iLike: [], activePair: null });
    return () => {};
  }

  const q = query(collection(db, 'live_events', eventId, 'couple_requests'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const all: EventCoupleLikeRequest[] = [];
      snap.forEach((d) => {
        const item = d.data() as EventCoupleLikeRequest;
        if (item && item.id) all.push(item);
      });
      const likesMe = all
        .filter((r) => r.toUid === currentUid)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      const iLike = all
        .filter((r) => r.fromUid === currentUid)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      const activePair =
        all.find(
          (r) =>
            r.status === 'paired' && (r.fromUid === currentUid || r.toUid === currentUid)
        ) || null;
      onResult({ likesMe, iLike, activePair });
    },
    () => {
      onResult({ likesMe: [], iLike: [], activePair: null });
    }
  );
}

/**
 * Send a Couple Journey Like / Partner Invite (or auto-pair if mutual!)
 */
export async function sendCoupleEventLikeOrPair(params: {
  eventId: string;
  currentUser: User;
  targetUser: { uid: string; uniqueId: string; name: string; avatar: string };
  pointsToAdd?: number;
}): Promise<{ paired: boolean }> {
  const { eventId, currentUser, targetUser, pointsToAdd = 500 } = params;
  const now = Date.now();
  const myUniqueId = currentUser.uniqueId || '78350001';

  // Check if targetUser already liked currentUser
  const reverseDocId = `${targetUser.uid}_${currentUser.id}`;
  const forwardDocId = `${currentUser.id}_${targetUser.uid}`;

  try {
    const reverseRef = doc(db, 'live_events', eventId, 'couple_requests', reverseDocId);
    const reverseSnap = await getDoc(reverseRef);

    if (reverseSnap.exists()) {
      // Mutual Like! Upgrade to 'paired'
      await setDoc(
        reverseRef,
        {
          status: 'paired',
          pointsAdded: increment(pointsToAdd),
          updatedAtMs: now,
        },
        { merge: true }
      );
      await recordEventParticipantPairAndPoints({
        eventId,
        userA: {
          uid: currentUser.id,
          uniqueId: myUniqueId,
          name: currentUser.name,
          avatar: currentUser.avatar,
        },
        userB: targetUser,
        pointsDelta: pointsToAdd,
      });
      return { paired: true };
    }

    const forwardPayload: EventCoupleLikeRequest = {
      id: forwardDocId,
      eventId,
      fromUid: currentUser.id,
      fromUniqueId: myUniqueId,
      fromName: currentUser.name || 'Chatzo User',
      fromAvatar: currentUser.avatar || '',
      toUid: targetUser.uid,
      toUniqueId: targetUser.uniqueId || '78351000',
      toName: targetUser.name || 'Partner',
      toAvatar: targetUser.avatar || '',
      pointsAdded: pointsToAdd,
      status: 'liked',
      createdAtMs: now,
      updatedAtMs: now,
    };
    await setDoc(
      doc(db, 'live_events', eventId, 'couple_requests', forwardDocId),
      forwardPayload,
      { merge: true }
    );
    return { paired: false };
  } catch (err) {
    console.warn('sendCoupleEventLikeOrPair note:', err);
    return { paired: false };
  }
}

export async function acceptCoupleEventRequest(
  eventId: string,
  request: EventCoupleLikeRequest
): Promise<void> {
  const now = Date.now();
  try {
    await setDoc(
      doc(db, 'live_events', eventId, 'couple_requests', request.id),
      {
        status: 'paired',
        updatedAtMs: now,
      },
      { merge: true }
    );
    await recordEventParticipantPairAndPoints({
      eventId,
      userA: {
        uid: request.fromUid,
        uniqueId: request.fromUniqueId,
        name: request.fromName,
        avatar: request.fromAvatar,
      },
      userB: {
        uid: request.toUid,
        uniqueId: request.toUniqueId,
        name: request.toName,
        avatar: request.toAvatar,
      },
      pointsDelta: Math.max(1000, request.pointsAdded || 1000),
    });
  } catch (err) {
    console.warn('acceptCoupleEventRequest note:', err);
  }
}

export async function recordEventParticipantPairAndPoints(params: {
  eventId: string;
  userA: { uid: string; uniqueId: string; name: string; avatar: string };
  userB?: { uid: string; uniqueId: string; name: string; avatar: string };
  pointsDelta: number;
}): Promise<void> {
  const { eventId, userA, userB, pointsDelta } = params;
  const now = Date.now();
  try {
    const refA = doc(db, 'live_events', eventId, 'participants', userA.uid);
    const snapA = await getDoc(refA);
    const prevPtsA = snapA.exists() ? Number((snapA.data() as any)?.points || 0) : 0;

    await setDoc(
      refA,
      {
        uid: userA.uid,
        uniqueId: userA.uniqueId,
        name: userA.name,
        avatar: userA.avatar,
        points: prevPtsA + pointsDelta,
        ...(userB
          ? {
              partnerUid: userB.uid,
              partnerUniqueId: userB.uniqueId,
              partnerName: userB.name,
              partnerAvatar: userB.avatar,
            }
          : {}),
        updatedAtMs: now,
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('recordEventParticipantPairAndPoints note:', err);
  }
}

export function getClaimedEventRewardKeys(uid: string): Set<string> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${LOCAL_CLAIMED_REWARDS_KEY}_${uid}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr);
      }
    }
  } catch {}
  return new Set();
}

function saveClaimedEventRewardKey(uid: string, claimKey: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const set = getClaimedEventRewardKeys(uid);
      set.add(claimKey);
      window.localStorage.setItem(
        `${LOCAL_CLAIMED_REWARDS_KEY}_${uid}`,
        JSON.stringify(Array.from(set))
      );
    }
  } catch {}
}

/**
 * Instant Claim Reward Handler:
 * Credits Coins/Diamonds/VIP Days into user's Firestore wallet and unlocks Avatar Frames & Entry Effects into user's inventory!
 */
export async function claimEventRewardPackage(params: {
  eventId: string;
  rewardKey: string; // e.g., 'rank1', 'milestone_lv1', 'mystery_chest'
  reward: EventRewardPackage;
  user: User;
  updateUserLocal: (updates: Partial<User>) => Promise<void> | void;
}): Promise<{
  success: boolean;
  alreadyClaimed?: boolean;
  summaryText: string;
}> {
  const { eventId, rewardKey, reward, user, updateUserLocal } = params;
  if (!user?.id) {
    return { success: false, summaryText: 'Please sign in to claim rewards.' };
  }

  const claimDocId = `${user.id}_${rewardKey}`;
  const localClaims = getClaimedEventRewardKeys(user.id);
  if (localClaims.has(`${eventId}:${rewardKey}`)) {
    return {
      success: false,
      alreadyClaimed: true,
      summaryText: 'You have already claimed this event reward!',
    };
  }

  const coinsToCredit = Math.max(0, Number(reward.coins || 0));
  const diamondsToCredit = Math.max(0, Number(reward.diamonds || 0));
  const vipDaysToCredit = Math.max(0, Number(reward.vipDays || 0));

  let latestUserSnapshot: User = { ...user };

  // 1. Unlock Avatar Frame in user's profile inventory if configured
  if (reward.frameId && reward.frameId.trim()) {
    try {
      const res = await grantVaultAssetToUser({
        targetUser: latestUserSnapshot,
        assetType: 'avatar-frame',
        assetId: reward.frameId.trim(),
        assetName: reward.frameName || 'Event Winner Frame',
        equipImmediately: true,
        assignedByAdminId: '78350001',
        durationDays: reward.frameValidityDays > 0 ? reward.frameValidityDays : 15,
      });
      latestUserSnapshot = res.user;
    } catch (err) {
      console.warn('Frame unlock during event claim note:', err);
    }
  }

  // 2. Unlock Entry Effect in user's profile inventory if configured
  if (reward.entryId && reward.entryId.trim()) {
    try {
      const res = await grantVaultAssetToUser({
        targetUser: latestUserSnapshot,
        assetType: 'entrance-effect',
        assetId: reward.entryId.trim(),
        assetName: reward.entryName || 'Event Winner Entry',
        equipImmediately: true,
        assignedByAdminId: '78350001',
        durationDays: reward.entryValidityDays > 0 ? reward.entryValidityDays : 15,
      });
      latestUserSnapshot = res.user;
    } catch (err) {
      console.warn('Entry unlock during event claim note:', err);
    }
  }

  // 2b. Record Event Diamond / Coin Bonus in user's Bag
  if (diamondsToCredit > 0 || coinsToCredit > 0) {
    const bonusAmount = diamondsToCredit > 0 ? diamondsToCredit : coinsToCredit;
    const eventBonusBagItem: BackpackInventoryItem = {
      id: `event-bonus-${eventId}-${rewardKey}-${Date.now()}`,
      itemId: `event-bonus-${eventId}-${rewardKey}`,
      name: reward.badgeTitle || 'Event Bonus Reward',
      category: 'bonus',
      bagType: 'bonus',
      icon: '🏆',
      diamondAmount: bonusAmount,
      coinPrice: bonusAmount,
      quantity: 1,
      isSendable: false,
      obtainedAt: Date.now(),
      expiresAt: null,
      status: 'active',
      source: 'Event Bonus',
      senderName: 'Master Admin Event',
    };
    latestUserSnapshot = {
      ...latestUserSnapshot,
      backpackItems: upsertBagInventoryItem(latestUserSnapshot.backpackItems, eventBonusBagItem, {
        stackQuantity: false,
      }),
    };
  }

  // 3. Credit Coins, Diamonds, and VIP Days atomically to user profile
  const nextCoins = Number(user.coins || 0) + coinsToCredit;
  const nextDiamonds = Number(user.diamonds || 0) + diamondsToCredit;
  const nextVipLevel = vipDaysToCredit > 0 ? Math.max(1, Number(user.vipLevel || 0)) : user.vipLevel;
  const nextVipTier =
    vipDaysToCredit > 0 && (!user.vipTier || user.vipTier === 'none')
      ? ('vip' as User['vipTier'])
      : user.vipTier;

  const userUpdates: Partial<User> = {
    coins: nextCoins,
    diamonds: nextDiamonds,
    vipLevel: nextVipLevel,
    vipTier: nextVipTier,
    avatarFrame: latestUserSnapshot.avatarFrame,
    activeAvatarFrame: latestUserSnapshot.activeAvatarFrame,
    entranceEffect: latestUserSnapshot.entranceEffect,
    activeEntryEffect: latestUserSnapshot.activeEntryEffect,
    unlockedFrames: latestUserSnapshot.unlockedFrames,
    unlockedItems: latestUserSnapshot.unlockedItems,
    backpackItems: latestUserSnapshot.backpackItems,
  };

  await updateUserLocal(userUpdates);

  try {
    if (!user.id.startsWith('u-')) {
      await setDoc(
        doc(db, 'users', user.id),
        {
          ...(coinsToCredit > 0 ? { coins: increment(coinsToCredit) } : {}),
          ...(diamondsToCredit > 0 ? { diamonds: increment(diamondsToCredit) } : {}),
          ...(Array.isArray(latestUserSnapshot.backpackItems)
            ? { backpackItems: latestUserSnapshot.backpackItems }
            : {}),
          ...(vipDaysToCredit > 0
            ? {
                vipLevel: nextVipLevel,
                vipTier: nextVipTier,
              }
            : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    await setDoc(
      doc(db, 'live_events', eventId, 'claims', claimDocId),
      {
        uid: user.id,
        uniqueId: user.uniqueId || '78350001',
        rewardKey,
        coins: coinsToCredit,
        diamonds: diamondsToCredit,
        vipDays: vipDaysToCredit,
        frameId: reward.frameId || '',
        entryId: reward.entryId || '',
        claimedAtMs: Date.now(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firestore claim record note:', err);
  }

  saveClaimedEventRewardKey(user.id, `${eventId}:${rewardKey}`);

  const parts: string[] = [];
  if (coinsToCredit > 0) parts.push(`+${coinsToCredit.toLocaleString()} Coins`);
  if (diamondsToCredit > 0) parts.push(`+${diamondsToCredit.toLocaleString()} Diamonds`);
  if (vipDaysToCredit > 0) parts.push(`+${vipDaysToCredit}d VIP`);
  if (reward.frameName) parts.push(`Frame: ${reward.frameName}`);
  if (reward.entryName) parts.push(`Entry: ${reward.entryName}`);

  return {
    success: true,
    summaryText: parts.length > 0 ? `Claimed ${parts.join(' • ')}!` : 'Reward Claimed!',
  };
}

/**
 * Automatically updates live event participant rankings (Gifting Leaderboard, Couple Journey, Room Party)
 * whenever a user sends a gift inside any Chatzo chatroom.
 */
export async function recordGiftActivityToLiveEvents(params: {
  sender: { uid: string; uniqueId: string; name: string; avatar: string; vipLevel?: number; level?: number; avatarFrame?: string };
  receiver: { uid: string; uniqueId: string; name: string; avatar: string };
  giftId: string;
  giftCoinsValue: number;
  roomId?: string;
  roomTitle?: string;
}): Promise<void> {
  const { sender, receiver, giftId, giftCoinsValue, roomId, roomTitle } = params;
  if (!sender?.uid || giftCoinsValue <= 0) return;

  const campaigns = readCachedCampaigns().filter((c) => isLiveEventActiveNow(c));
  const now = Date.now();

  for (const evt of campaigns) {
    if (evt.templateType === 'luxury_recharge') continue;
    // Check if gift is eligible for this event (empty eventGiftIds means all gifts count)
    if (
      Array.isArray(evt.eventGiftIds) &&
      evt.eventGiftIds.length > 0 &&
      !evt.eventGiftIds.includes(giftId)
    ) {
      continue;
    }

    try {
      const senderRef = doc(db, 'live_events', evt.id, 'participants', sender.uid);
      const senderSnap = await getDoc(senderRef);
      const prevPts = senderSnap.exists() ? Number((senderSnap.data() as any)?.points || 0) : 0;

      await setDoc(
        senderRef,
        {
          uid: sender.uid,
          uniqueId: sender.uniqueId || '78350001',
          name: sender.name || 'Chatzo User',
          avatar: sender.avatar || '',
          vipLevel: Number(sender.vipLevel || 0),
          level: Number(sender.level || 1),
          avatarFrame: sender.avatarFrame || '',
          points: prevPts + giftCoinsValue,
          ...(roomId ? { roomId, roomTitle: roomTitle || 'Chatzo Room' } : {}),
          ...(evt.templateType === 'couple_journey' && receiver?.uid && receiver.uid !== sender.uid
            ? {
                partnerUid: receiver.uid,
                partnerUniqueId: receiver.uniqueId || '78351000',
                partnerName: receiver.name || 'Partner',
                partnerAvatar: receiver.avatar || '',
              }
            : {}),
          updatedAtMs: now,
        },
        { merge: true }
      );
    } catch {}
  }
}

