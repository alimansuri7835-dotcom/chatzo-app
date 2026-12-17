import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { INITIAL_BAG_ITEMS } from '../../data/bagItems';
import { AvatarWithFrame, isUserSuperAdmin, getUserOfficialRoleFrame } from '../common/AvatarWithFrame';
import { AvatarCustomizationModal } from './AvatarCustomizationModal';
import { EditProfileModal } from './EditProfileModal';
import { GiftWallModal } from './GiftWallModal';
import { TeamDetailModal } from '../tournament/TeamDetailModal';
import {
  TeamCircularDP,
  TournamentTeamTagBadge,
  resolveLiveUserTournamentTeam,
  getTeamBadgeMeta,
} from '../tournament/TeamBadge';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';
import { soundEngine } from '../../utils/soundEffects';
import { collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { GiftWallEntry, RelationshipItem, Room, User } from '../../types';
import { useUserPresence } from '../../hooks/useUserPresence';
import { getUserPresence } from '../../utils/presenceHelper';
import { isSeatMatchingUser } from '../../utils/seatSyncHelper';
import {
  calculateVipProgress,
  getUserVipRechargeExp,
} from '../../utils/vipHelper';
import {
  buildLiveGiftWallCatalog,
  resolveGiftWallCanonicalId,
} from '../../utils/giftWallConfig';
import { isFakeUserId } from '../../services/userService';
import { getRealReceivedMedals } from '../../utils/medalWallHelper';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { RoomLevelEmblem } from '../common/RoomLevelBadge';
import { calculateRoomLevelProgress, clampRoomLevel } from '../../config/roomLevels';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Pencil,
  Trash2,
  Sparkles,
  Users,
  UserCheck,
  UserPlus,
  MessageCircle,
  MoreHorizontal,
  X,
  Loader2,
  Share2,
  Flag,
  Trophy,
  Plus,
  Heart,
} from 'lucide-react';

const BG_PHOTOS_KEY = 'chatzo_profile_bg_photos';
const MAX_STATUS_PHOTOS = 5;

interface TournamentRankCardTheme {
  cardGradient: string;
  borderClass: string;
  cardShadow: string;
  glowOrb: string;
  shimmerAccent: string;
  avatarRing: string;
  nameBanner: string;
  rankPill: string;
  statIconColor: string;
  statTextColor: string;
  pointsColor: string;
  rolePill: string;
  actionButton: string;
}

const TOURNAMENT_CARD_THEMES: Record<number, TournamentRankCardTheme> = {
  1: {
    // 1st Champion: Royal Navy & Gold
    cardGradient: 'bg-gradient-to-r from-[#081538] via-[#132C6B] to-[#0B1C47]',
    borderClass: 'border-2 border-[#F5C451]/85',
    cardShadow: 'shadow-[0_10px_26px_rgba(245,196,81,0.22),inset_0_1px_0_rgba(254,240,138,0.28)]',
    glowOrb: 'bg-[#F5C451]/25',
    shimmerAccent: 'from-[#F5C451]/20 via-transparent to-[#FDE047]/10',
    avatarRing: 'border-[#F5C451] ring-2 ring-[#F5C451]/35',
    nameBanner: 'bg-gradient-to-r from-[#1A3578] via-[#244799] to-[#152B62] border border-[#F5C451]/75 text-[#FFF7D6]',
    rankPill: 'bg-gradient-to-b from-[#3A2807] to-[#1E1403] border border-[#F5C451] text-[#FFE69A]',
    statIconColor: 'text-[#F5C451]',
    statTextColor: 'text-[#D6E4FF]',
    pointsColor: 'text-[#FCD34D]',
    rolePill: 'bg-[#17306E]/90 border border-[#F5C451]/55 text-[#FDE68A]',
    actionButton: 'bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] border border-[#FDE68A]/70',
  },
  2: {
    // 2nd Runner-Up: Deep Blue & Silver
    cardGradient: 'bg-gradient-to-r from-[#0E1E3F] via-[#1B3569] to-[#102247]',
    borderClass: 'border-2 border-[#CBD5E1]/85',
    cardShadow: 'shadow-[0_10px_24px_rgba(203,213,225,0.18),inset_0_1px_0_rgba(241,245,249,0.25)]',
    glowOrb: 'bg-[#CBD5E1]/20',
    shimmerAccent: 'from-[#E2E8F0]/15 via-transparent to-[#93C5FD]/10',
    avatarRing: 'border-[#E2E8F0] ring-2 ring-[#CBD5E1]/35',
    nameBanner: 'bg-gradient-to-r from-[#1E3B72] via-[#294D8F] to-[#18305E] border border-[#CBD5E1]/75 text-[#F8FAFC]',
    rankPill: 'bg-gradient-to-b from-[#2A3954] to-[#141D2E] border border-[#CBD5E1] text-[#F1F5F9]',
    statIconColor: 'text-[#CBD5E1]',
    statTextColor: 'text-[#DCE8FA]',
    pointsColor: 'text-[#E2E8F0]',
    rolePill: 'bg-[#1D3566]/90 border border-[#CBD5E1]/50 text-[#F1F5F9]',
    actionButton: 'bg-gradient-to-r from-[#F1F5F9] to-[#CBD5E1] text-[#0F172A] border border-white/80',
  },
  3: {
    // 3rd Bronze: Dark Espresso & Warm Bronze
    cardGradient: 'bg-gradient-to-r from-[#24130A] via-[#3B1F10] to-[#1B0D06]',
    borderClass: 'border-2 border-[#E7A36C]/85',
    cardShadow: 'shadow-[0_10px_24px_rgba(231,163,108,0.2),inset_0_1px_0_rgba(254,215,170,0.22)]',
    glowOrb: 'bg-[#E7A36C]/22',
    shimmerAccent: 'from-[#E7A36C]/15 via-transparent to-[#B45309]/10',
    avatarRing: 'border-[#E7A36C] ring-2 ring-[#E7A36C]/35',
    nameBanner: 'bg-gradient-to-r from-[#452412] via-[#593019] to-[#361B0D] border border-[#E7A36C]/75 text-[#FFF0DF]',
    rankPill: 'bg-gradient-to-b from-[#452210] to-[#241007] border border-[#E7A36C] text-[#FFE4C4]',
    statIconColor: 'text-[#E7A36C]',
    statTextColor: 'text-[#F5D6BA]',
    pointsColor: 'text-[#FDBA74]',
    rolePill: 'bg-[#3A1E0F]/90 border border-[#E7A36C]/50 text-[#FFE4C4]',
    actionButton: 'bg-gradient-to-r from-[#F3B786] to-[#C8773B] text-[#1E0E05] border border-[#FED7AA]/70',
  },
  4: {
    // 4th Platinum: Slate Navy & Icy Platinum
    cardGradient: 'bg-gradient-to-r from-[#101F36] via-[#1D3557] to-[#0D1A2D]',
    borderClass: 'border-2 border-[#BAE6FD]/80',
    cardShadow: 'shadow-[0_10px_24px_rgba(125,211,252,0.18),inset_0_1px_0_rgba(224,242,254,0.24)]',
    glowOrb: 'bg-[#7DD3FC]/20',
    shimmerAccent: 'from-[#BAE6FD]/15 via-transparent to-[#38BDF8]/10',
    avatarRing: 'border-[#BAE6FD] ring-2 ring-[#7DD3FC]/35',
    nameBanner: 'bg-gradient-to-r from-[#1F3A60] via-[#294A78] to-[#19304F] border border-[#93C5FD]/75 text-[#F0F9FF]',
    rankPill: 'bg-gradient-to-b from-[#1E3B5A] to-[#0F2033] border border-[#BAE6FD] text-[#E0F2FE]',
    statIconColor: 'text-[#7DD3FC]',
    statTextColor: 'text-[#D6ECFF]',
    pointsColor: 'text-[#BAE6FD]',
    rolePill: 'bg-[#193252]/90 border border-[#93C5FD]/50 text-[#E0F2FE]',
    actionButton: 'bg-gradient-to-r from-[#E0F2FE] to-[#7DD3FC] text-[#0C1E33] border border-white/75',
  },
  5: {
    // 5th Master: Deep Crimson-Brown & Rich Gold
    cardGradient: 'bg-gradient-to-r from-[#2C0E12] via-[#48181D] to-[#210A0D]',
    borderClass: 'border-2 border-[#F59E0B]/85',
    cardShadow: 'shadow-[0_10px_24px_rgba(245,158,11,0.2),inset_0_1px_0_rgba(253,230,138,0.22)]',
    glowOrb: 'bg-[#F59E0B]/22',
    shimmerAccent: 'from-[#F59E0B]/15 via-transparent to-[#DC2626]/12',
    avatarRing: 'border-[#FBBF24] ring-2 ring-[#F59E0B]/35',
    nameBanner: 'bg-gradient-to-r from-[#571B22] via-[#6E232C] to-[#431419] border border-[#F59E0B]/75 text-[#FEF3C7]',
    rankPill: 'bg-gradient-to-b from-[#452408] to-[#241104] border border-[#FBBF24] text-[#FDE68A]',
    statIconColor: 'text-[#FBBF24]',
    statTextColor: 'text-[#FAD4D8]',
    pointsColor: 'text-[#FCD34D]',
    rolePill: 'bg-[#45151A]/90 border border-[#F59E0B]/55 text-[#FDE68A]',
    actionButton: 'bg-gradient-to-r from-[#FBBF24] to-[#D97706] text-[#1C0D02] border border-[#FDE68A]/70',
  },
  6: {
    // 6th Veteran: Cool Steel & Pewter Silver
    cardGradient: 'bg-gradient-to-r from-[#1A2230] via-[#2B374B] to-[#141A26]',
    borderClass: 'border-2 border-[#94A3B8]/80',
    cardShadow: 'shadow-[0_10px_22px_rgba(148,163,184,0.18),inset_0_1px_0_rgba(226,232,240,0.22)]',
    glowOrb: 'bg-[#94A3B8]/20',
    shimmerAccent: 'from-[#CBD5E1]/15 via-transparent to-[#64748B]/10',
    avatarRing: 'border-[#CBD5E1] ring-2 ring-[#94A3B8]/35',
    nameBanner: 'bg-gradient-to-r from-[#2E3B52] via-[#3A4A66] to-[#232D3F] border border-[#94A3B8]/75 text-[#F1F5F9]',
    rankPill: 'bg-gradient-to-b from-[#334155] to-[#1E293B] border border-[#CBD5E1] text-[#E2E8F0]',
    statIconColor: 'text-[#CBD5E1]',
    statTextColor: 'text-[#D8E1EE]',
    pointsColor: 'text-[#E2E8F0]',
    rolePill: 'bg-[#263245]/90 border border-[#94A3B8]/55 text-[#E2E8F0]',
    actionButton: 'bg-gradient-to-r from-[#E2E8F0] to-[#94A3B8] text-[#0F172A] border border-white/70',
  },
  7: {
    // 7th Challenger: Burnished Umber & Copper
    cardGradient: 'bg-gradient-to-r from-[#28160C] via-[#402313] to-[#1E1008]',
    borderClass: 'border-2 border-[#D97745]/80',
    cardShadow: 'shadow-[0_10px_22px_rgba(217,119,69,0.2),inset_0_1px_0_rgba(254,215,170,0.2)]',
    glowOrb: 'bg-[#D97745]/22',
    shimmerAccent: 'from-[#EA580C]/15 via-transparent to-[#D97745]/10',
    avatarRing: 'border-[#FB923C] ring-2 ring-[#D97745]/35',
    nameBanner: 'bg-gradient-to-r from-[#4A2916] via-[#5E341D] to-[#381F10] border border-[#D97745]/75 text-[#FFEDD5]',
    rankPill: 'bg-gradient-to-b from-[#45210E] to-[#261107] border border-[#FB923C] text-[#FED7AA]',
    statIconColor: 'text-[#FB923C]',
    statTextColor: 'text-[#F4D5C2]',
    pointsColor: 'text-[#FDBA74]',
    rolePill: 'bg-[#3B2011]/90 border border-[#D97745]/55 text-[#FED7AA]',
    actionButton: 'bg-gradient-to-r from-[#FB923C] to-[#C2592B] text-[#1C0B04] border border-[#FED7AA]/65',
  },
  8: {
    // 8th Elite: Deep Forest & Emerald-Gold
    cardGradient: 'bg-gradient-to-r from-[#072419] via-[#0E3B2A] to-[#061C14]',
    borderClass: 'border-2 border-[#34D399]/80',
    cardShadow: 'shadow-[0_10px_24px_rgba(52,211,153,0.18),inset_0_1px_0_rgba(167,243,208,0.22)]',
    glowOrb: 'bg-[#10B981]/22',
    shimmerAccent: 'from-[#34D399]/15 via-transparent to-[#F5C451]/10',
    avatarRing: 'border-[#34D399] ring-2 ring-[#F5C451]/35',
    nameBanner: 'bg-gradient-to-r from-[#114531] via-[#175940] to-[#0C3324] border border-[#F5C451]/65 text-[#ECFDF5]',
    rankPill: 'bg-gradient-to-b from-[#0E3D2B] to-[#061F15] border border-[#34D399] text-[#A7F3D0]',
    statIconColor: 'text-[#F5C451]',
    statTextColor: 'text-[#C6F6E2]',
    pointsColor: 'text-[#FDE68A]',
    rolePill: 'bg-[#0C3626]/90 border border-[#34D399]/55 text-[#A7F3D0]',
    actionButton: 'bg-gradient-to-r from-[#34D399] to-[#F5C451] text-[#052014] border border-[#A7F3D0]/75',
  },
  9: {
    // 9th Guardian: Royal Sapphire & Silver
    cardGradient: 'bg-gradient-to-r from-[#0B1D4A] via-[#14337A] to-[#08163B]',
    borderClass: 'border-2 border-[#93C5FD]/80',
    cardShadow: 'shadow-[0_10px_24px_rgba(96,165,250,0.2),inset_0_1px_0_rgba(219,234,254,0.24)]',
    glowOrb: 'bg-[#60A5FA]/22',
    shimmerAccent: 'from-[#93C5FD]/15 via-transparent to-[#E2E8F0]/10',
    avatarRing: 'border-[#93C5FD] ring-2 ring-[#E2E8F0]/35',
    nameBanner: 'bg-gradient-to-r from-[#173A8A] via-[#1F4BA8] to-[#122D6E] border border-[#CBD5E1]/70 text-[#EFF6FF]',
    rankPill: 'bg-gradient-to-b from-[#173678] to-[#0B1B42] border border-[#93C5FD] text-[#DBEAFE]',
    statIconColor: 'text-[#93C5FD]',
    statTextColor: 'text-[#D4E6FF]',
    pointsColor: 'text-[#E2E8F0]',
    rolePill: 'bg-[#122E6E]/90 border border-[#93C5FD]/55 text-[#DBEAFE]',
    actionButton: 'bg-gradient-to-r from-[#DBEAFE] to-[#93C5FD] text-[#091738] border border-white/75',
  },
  10: {
    // 10th Warrior: Deep Royal Violet & Amethyst-Silver
    cardGradient: 'bg-gradient-to-r from-[#20103D] via-[#32195E] to-[#160B2B]',
    borderClass: 'border-2 border-[#C084FC]/80',
    cardShadow: 'shadow-[0_10px_24px_rgba(192,132,252,0.22),inset_0_1px_0_rgba(243,232,255,0.22)]',
    glowOrb: 'bg-[#A855F7]/24',
    shimmerAccent: 'from-[#C084FC]/18 via-transparent to-[#E2E8F0]/10',
    avatarRing: 'border-[#C084FC] ring-2 ring-[#E2E8F0]/35',
    nameBanner: 'bg-gradient-to-r from-[#3B1E6E] via-[#4C288C] to-[#2C1554] border border-[#C084FC]/75 text-[#FAF5FF]',
    rankPill: 'bg-gradient-to-b from-[#391B6B] to-[#1D0D3B] border border-[#C084FC] text-[#F3E8FF]',
    statIconColor: 'text-[#D8B4FE]',
    statTextColor: 'text-[#EBD9FF]',
    pointsColor: 'text-[#E9D5FF]',
    rolePill: 'bg-[#2E1657]/90 border border-[#C084FC]/55 text-[#F3E8FF]',
    actionButton: 'bg-gradient-to-r from-[#E9D5FF] to-[#C084FC] text-[#1B0B36] border border-white/75',
  },
};

interface TournamentCardWallpaperConfig {
  imageUrl: string;
  objectPositionClass: string;
  scrimClass: string;
}

const TOURNAMENT_CARD_WALLPAPERS: Record<1 | 2 | 3 | 4, TournamentCardWallpaperConfig> = {
  1: {
    imageUrl: '/assets/aistudio/wallpaper_d71c74af.jpg',
    objectPositionClass: 'object-center',
    scrimClass: 'bg-gradient-to-r from-slate-950/55 via-slate-900/35 to-slate-950/50',
  },
  2: {
    imageUrl: '/assets/aistudio/download__8__74b5fa37.jpg',
    objectPositionClass: 'object-[50%_38%]',
    scrimClass: 'bg-gradient-to-r from-stone-950/60 via-amber-950/38 to-stone-950/52',
  },
  3: {
    imageUrl: '/assets/aistudio/download__7__283a42d6.jpg',
    objectPositionClass: 'object-[50%_84%]',
    scrimClass: 'bg-gradient-to-r from-slate-950/58 via-blue-950/35 to-slate-950/50',
  },
  4: {
    imageUrl: '/assets/aistudio/download__9__24396f57.jpg',
    objectPositionClass: 'object-[50%_76%]',
    scrimClass: 'bg-gradient-to-r from-slate-950/60 via-sky-950/38 to-slate-950/52',
  },
};

function getTournamentCardWallpaper(rank: number): TournamentCardWallpaperConfig {
  const normalized = Number.isFinite(rank) ? Math.floor(rank) : 4;
  if (normalized <= 1) return TOURNAMENT_CARD_WALLPAPERS[1];
  if (normalized === 2) return TOURNAMENT_CARD_WALLPAPERS[2];
  if (normalized === 3) return TOURNAMENT_CARD_WALLPAPERS[3];
  return TOURNAMENT_CARD_WALLPAPERS[4];
}

function getTournamentCardTheme(rank: number): TournamentRankCardTheme {
  const normalized = Number.isFinite(rank) ? Math.floor(rank) : 4;
  return TOURNAMENT_CARD_THEMES[normalized] || TOURNAMENT_CARD_THEMES[4];
}

function compressGalleryPhotoFile(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = String(event.target?.result || '');
      if (!dataUrl) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 760;
          let width = img.width || 600;
          let height = img.height || 600;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
            return;
          }
        } catch {}
        resolve(dataUrl);
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

const LEGACY_FAKE_RELATIONSHIP_IDS = new Set([
  'cp-1',
  'h-1',
  'h-2',
  'h-3',
  'h-4',
  'h-5',
  'h-6',
  'h-7',
  'b-1',
  'b-2',
  's-1',
  's-2',
  'be-1',
]);

const LEGACY_FAKE_NAMES = new Set([
  '❖MR ֎...',
  '꧁༺Diy...',
  '꧁༺Diy...༻꧂',
  'ROWD...',
  'SA/LI...',
  'KAVYA',
  'KABIR',
  'माही',
  'Nain 🍫',
  'ॐ SIM...',
  'M. AHIR',
  'Vikram ⚡',
  'Ananya 🌸',
  'Pooja 💫',
  'Aarav ✨',
  'Dev 👑',
  'Riya 💫',
  'Karan 🎸',
  'Meera 🌸',
  'Arjun 🔥',
  'Natasha ✨',
  'Rohan G',
]);

function isRealRelationshipEntry(item: RelationshipItem | null | undefined): item is RelationshipItem {
  if (!item || typeof item !== 'object') return false;
  const idStr = String(item.id || '').trim();
  const partnerIdStr = String(item.partnerId || '').trim();
  if (!partnerIdStr) return false;
  if (LEGACY_FAKE_RELATIONSHIP_IDS.has(idStr) || idStr.startsWith('cand-')) return false;
  if (isFakeUserId(partnerIdStr) || partnerIdStr.startsWith('cand-')) return false;
  if (LEGACY_FAKE_NAMES.has(String(item.name || '').trim())) return false;
  if (item.partnerName && LEGACY_FAKE_NAMES.has(String(item.partnerName).trim())) return false;
  return true;
}

const getZodiacSymbol = (zodiacName: string): string => {
  const map: Record<string, string> = {
    Aries: '♈',
    Taurus: '♉',
    Gemini: '♊',
    Cancer: '♋',
    Leo: '♌',
    Virgo: '♍',
    Libra: '♎',
    Scorpio: '♏',
    Sagittarius: '♐',
    Capricorn: '♑',
    Aquarius: '♒',
    Pisces: '♓',
  };
  return map[zodiacName] || '✦';
};

function computeZodiacFromDateString(dateStr?: string): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  let month = parsed.getMonth() + 1;
  let day = parsed.getDate();

  if (Number.isNaN(month) || Number.isNaN(day)) {
    const parts = dateStr.split(/[\/\-]/).map((p) => parseInt(p, 10));
    if (parts.length >= 2) {
      if (parts[0] > 12 && parts.length === 3) {
        // YYYY-MM-DD
        month = parts[1];
        day = parts[2];
      } else {
        // MM/DD/YYYY
        month = parts[0];
        day = parts[1];
      }
    }
  }

  if (!month || !day || Number.isNaN(month) || Number.isNaN(day)) return null;
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'Aries';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'Taurus';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return 'Gemini';
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return 'Cancer';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'Leo';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'Virgo';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return 'Libra';
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return 'Scorpio';
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return 'Sagittarius';
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'Capricorn';
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'Aquarius';
  if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return 'Pisces';
  return null;
}

export const ProfileDetailScreen: React.FC = () => {
  const {
    setCurrentScreen,
    navigateBack,
    showToast,
    rooms,
    activeRoom,
    enterRoom,
    enterUserChatroom,
    user,
    updateUser,
    viewingUser,
    openUserProfile,
    startDirectChatWithUser,
    followUser,
    unfollowUser,
    followingIds,
    followersOfUserIds,
    unseenFollowerIds,
    unseenFollowersCount,
    markFollowersAsSeen,
    friendIds,
    followedRoomIds,
    tournamentTeams,
    liveGifts,
    openVipPrivilegeCenter,
  } = useApp();

  const [copied, setCopied] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isGiftWallOpen, setIsGiftWallOpen] = useState(false);
  const [brokenGiftWallIds, setBrokenGiftWallIds] = useState<Record<string, boolean>>({});
  const [isMedalWallOpen, setIsMedalWallOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isScrolledHeader, setIsScrolledHeader] = useState(false);
  const [roomsListModalMode, setRoomsListModalMode] = useState<'joined' | 'followed' | null>(null);
  const [isRelationshipModalOpen, setIsRelationshipModalOpen] = useState(false);
  const [selectedTournamentTeamId, setSelectedTournamentTeamId] = useState<string | null>(null);
  const [relationshipModalTab, setRelationshipModalTab] = useState<
    'all' | 'cp' | 'bestu' | 'sister' | 'brother' | 'homie'
  >('all');

  // Check if viewing own profile or another user's profile
  const isOwnProfile = !viewingUser || viewingUser.id === user.id;
  const baseUser = isOwnProfile ? user : viewingUser;
  const [liveViewedUserDoc, setLiveViewedUserDoc] = useState<Partial<User> | null>(null);

  const displayUser: User = {
    ...baseUser,
    ...(isOwnProfile ? user : {}),
    ...(liveViewedUserDoc || {}),
  };

  const isFollowed = followingIds.includes(displayUser.id);
  const isFriend = friendIds.includes(displayUser.id);
  const [isTargetFollowingMeLive, setIsTargetFollowingMeLive] = useState(false);
  const isTargetFollowingMe =
    !isOwnProfile && (followersOfUserIds.includes(displayUser.id) || isTargetFollowingMeLive);
  const showFollowBackBtn = !isOwnProfile && !isFollowed && isTargetFollowingMe;
  const profilePresence = useUserPresence(displayUser?.id, displayUser, isOwnProfile);

  // Real-time VIP level from cumulative recharge EXP (0 by default unless recharged)
  const profileTotalExp = getUserVipRechargeExp(displayUser);
  const profileVipProg = calculateVipProgress(profileTotalExp);
  const effectiveVipLevel = Math.max(profileVipProg.currentLevel, displayUser.vipLevel || 0);

  // Detect whether this user is currently inside a live chatroom (exact room ID, only when online)
  const liveSeatedRoom =
    !isOwnProfile && profilePresence.isOnline
      ? rooms.find((r) =>
          r.seats?.some((s) => isSeatMatchingUser(s, displayUser.id, displayUser.uniqueId))
        )
      : undefined;
  const userOwnedRoom = rooms.find(
    (r) =>
      r.host?.id === displayUser.id ||
      (displayUser.uniqueId && r.host?.uniqueId === displayUser.uniqueId) ||
      (r as any).hostId === displayUser.id ||
      (displayUser.uniqueId && (r as any).hostId === displayUser.uniqueId) ||
      (r as any).hostUid === displayUser.id ||
      r.id === `room_${displayUser.id}` ||
      (displayUser.uniqueId && r.id === `room_${displayUser.uniqueId}`)
  );
  const targetActiveRoomId = isOwnProfile
    ? activeRoom?.id || null
    : profilePresence.isOnline
    ? profilePresence.activeRoomId || liveSeatedRoom?.id || null
    : null;
  const targetActiveRoomObj = targetActiveRoomId
    ? (activeRoom?.id === targetActiveRoomId ? activeRoom : undefined) ||
      rooms.find((r) => r.id === targetActiveRoomId)
    : undefined;
  const targetActiveRoomTitle = isOwnProfile
    ? activeRoom?.title || null
    : profilePresence.isOnline
    ? profilePresence.activeRoomTitle || targetActiveRoomObj?.title || liveSeatedRoom?.title || null
    : null;
  const isTargetInChatroom = Boolean(profilePresence.isOnline && targetActiveRoomId);

  // Primary room displayed on the Chatroom Banner Card (live room if inside one, otherwise user's owned room)
  const basePrimaryUserRoom: Room | undefined =
    targetActiveRoomObj ||
    (activeRoom &&
    (activeRoom.id === userOwnedRoom?.id ||
      activeRoom.host?.id === displayUser.id ||
      (displayUser.uniqueId && activeRoom.host?.uniqueId === displayUser.uniqueId))
      ? activeRoom
      : undefined) ||
    userOwnedRoom;

  const resolvedPrimaryRoomId =
    basePrimaryUserRoom?.id || (displayUser.id ? `room_${displayUser.id}` : '');
  const [livePrimaryRoomDoc, setLivePrimaryRoomDoc] = useState<Partial<Room> | null>(null);

  useEffect(() => {
    if (!resolvedPrimaryRoomId) {
      setLivePrimaryRoomDoc(null);
      return;
    }
    const unsubRoom = onSnapshot(
      doc(db, 'rooms', resolvedPrimaryRoomId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          setLivePrimaryRoomDoc({
            ...(data as Partial<Room>),
            id: snap.id,
            title: data.name || data.roomName || data.title,
          });
        } else {
          setLivePrimaryRoomDoc(null);
        }
      },
      () => {}
    );
    return () => unsubRoom();
  }, [resolvedPrimaryRoomId]);

  const primaryUserRoom: Room | undefined = useMemo(() => {
    if (!basePrimaryUserRoom && !livePrimaryRoomDoc) return undefined;
    return {
      ...(basePrimaryUserRoom || {}),
      ...(livePrimaryRoomDoc || {}),
      id: livePrimaryRoomDoc?.id || basePrimaryUserRoom?.id || resolvedPrimaryRoomId,
      title:
        livePrimaryRoomDoc?.title ||
        (livePrimaryRoomDoc as any)?.name ||
        basePrimaryUserRoom?.title ||
        `${displayUser.name || 'Chatzo'}'s Party Lounge`,
    } as Room;
  }, [basePrimaryUserRoom, livePrimaryRoomDoc, resolvedPrimaryRoomId, displayUser.name]);

  // Social List Popup States (Owner Only)
  const [isSocialModalOpen, setIsSocialModalOpen] = useState(false);
  const [socialModalTab, setSocialModalTab] = useState<'friends' | 'following' | 'followers'>('friends');
  const [socialUsersList, setSocialUsersList] = useState<User[]>([]);
  const [sessionNewFollowerIds, setSessionNewFollowerIds] = useState<string[]>([]);
  const [isLoadingSocial, setIsLoadingSocial] = useState(false);

  useEffect(() => {
    if (!isSocialModalOpen) {
      setSessionNewFollowerIds([]);
    }
  }, [isSocialModalOpen]);

  // Real-time counts for viewed profile (synced via onSnapshot from Firestore subcollections)
  const [liveViewedCounts, setLiveViewedCounts] = useState<{
    friends: number;
    followers: number;
    following: number;
  }>({
    friends: displayUser.friendsCount ?? 0,
    followers: displayUser.followersCount ?? 0,
    following: displayUser.followingCount ?? 0,
  });

  // Track window scroll to show sticky white header bar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolledHeader(window.scrollY > 130);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Subscribe to target user's live Firestore doc & subcollection counts in real time
  useEffect(() => {
    if (!baseUser?.id) {
      setLiveViewedUserDoc(null);
      return;
    }

    setLiveViewedCounts({
      friends: baseUser.friendsCount ?? 0,
      followers: baseUser.followersCount ?? 0,
      following: baseUser.followingCount ?? 0,
    });

    const unsubUserDoc = onSnapshot(
      doc(db, 'users', baseUser.id),
      (snap) => {
        if (snap.exists()) {
          setLiveViewedUserDoc(snap.data() as Partial<User>);
        }
      },
      () => {}
    );

    const unsubFriends = onSnapshot(
      collection(db, 'users', baseUser.id, 'friends'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, friends: snap.size }));
      },
      () => {}
    );
    const unsubFollowers = onSnapshot(
      collection(db, 'users', baseUser.id, 'followers'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, followers: snap.size }));
      },
      () => {}
    );
    const unsubFollowing = onSnapshot(
      collection(db, 'users', baseUser.id, 'following'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, following: snap.size }));
      },
      () => {}
    );

    return () => {
      unsubUserDoc();
      unsubFriends();
      unsubFollowers();
      unsubFollowing();
    };
  }, [baseUser?.id]);

  // Real-time check whether viewed user is following the current logged-in user (for Follow Back button)
  useEffect(() => {
    if (isOwnProfile || !user?.id || !displayUser?.id) {
      setIsTargetFollowingMeLive(false);
      return;
    }
    const followerDocRef = doc(db, 'users', user.id, 'followers', displayUser.id);
    const unsub = onSnapshot(
      followerDocRef,
      (snap) => {
        setIsTargetFollowingMeLive(snap.exists());
      },
      () => {}
    );
    return () => unsub();
  }, [isOwnProfile, user?.id, displayUser?.id]);

  // Real-time Firestore onSnapshot listener for Social Hub modal (Owner Only)
  useEffect(() => {
    if (!isOwnProfile || !isSocialModalOpen || !displayUser.id) return;

    let isMounted = true;
    setIsLoadingSocial(true);

    let subCollectionName = 'friends';
    if (socialModalTab === 'following') subCollectionName = 'following';
    if (socialModalTab === 'followers') subCollectionName = 'followers';

    const subRef = collection(db, 'users', displayUser.id, subCollectionName);
    const unsubscribe = onSnapshot(
      subRef,
      async (snap) => {
        const loadedEntries: Array<{ user: User; followedAtMs: number; isUnseenDoc: boolean }> = [];

        for (const docSnap of snap.docs) {
          const targetUid = docSnap.id;
          const subData = docSnap.data();
          const followedAtMs =
            typeof subData?.followedAtMs === 'number'
              ? subData.followedAtMs
              : typeof subData?.followedAt?.toMillis === 'function'
              ? subData.followedAt.toMillis()
              : typeof subData?.addedAt?.toMillis === 'function'
              ? subData.addedAt.toMillis()
              : 0;
          const isUnseenDoc = subData?.isSeen === false;
          try {
            const userDoc = await getDoc(doc(db, 'users', targetUid));
            if (userDoc.exists()) {
              const d = userDoc.data() as User;
              loadedEntries.push({
                followedAtMs,
                isUnseenDoc,
                user: {
                  ...d,
                  id: userDoc.id,
                  name: d.name || subData.name || 'Chatzo User',
                  username: d.username || subData.username || `user_${targetUid.slice(0, 5)}`,
                  avatar: d.avatar || subData.avatar || DEFAULT_AVATAR_DATA_URI,
                  uniqueId: d.uniqueId || subData.uniqueId || '100000',
                },
              });
            } else {
              loadedEntries.push({
                followedAtMs,
                isUnseenDoc,
                user: {
                  id: targetUid,
                  name: subData.name || 'Chatzo User',
                  username: subData.username || `user_${targetUid.slice(0, 5)}`,
                  avatar: subData.avatar || DEFAULT_AVATAR_DATA_URI,
                  uniqueId: subData.uniqueId || '100000',
                  level: subData.level || 0,
                  vipTier: subData.vipTier || 'none',
                } as User,
              });
            }
          } catch {
            loadedEntries.push({
              followedAtMs,
              isUnseenDoc,
              user: {
                id: targetUid,
                name: subData.name || 'Chatzo User',
                username: subData.username || `user_${targetUid.slice(0, 5)}`,
                avatar: subData.avatar || DEFAULT_AVATAR_DATA_URI,
                uniqueId: subData.uniqueId || '100000',
                level: subData.level || 0,
                vipTier: subData.vipTier || 'none',
              } as User,
            });
          }
        }

        if (socialModalTab === 'followers') {
          loadedEntries.sort((a, b) => {
            const aNew = a.isUnseenDoc || sessionNewFollowerIds.includes(a.user.id) ? 1 : 0;
            const bNew = b.isUnseenDoc || sessionNewFollowerIds.includes(b.user.id) ? 1 : 0;
            if (bNew !== aNew) return bNew - aNew;
            return b.followedAtMs - a.followedAtMs;
          });
        }

        if (isMounted) {
          setSocialUsersList(loadedEntries.map((entry) => entry.user));
          setIsLoadingSocial(false);
        }
      },
      (err) => {
        console.error(err);
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isOwnProfile, isSocialModalOpen, socialModalTab, displayUser.id]);

  const handleOpenSocialModal = (tab: 'friends' | 'following' | 'followers') => {
    if (!isOwnProfile) return;
    soundEngine.playClick();
    if (tab === 'followers') {
      if (unseenFollowerIds.length > 0) {
        setSessionNewFollowerIds((prev) => Array.from(new Set([...prev, ...unseenFollowerIds])));
      }
      void markFollowersAsSeen();
    }
    setSocialModalTab(tab);
    setIsSocialModalOpen(true);
  };

  // Status / Cover Box Photos (up to 5 photos from gallery, synced in real time via Firestore)
  const [localStatusPhotos, setLocalStatusPhotos] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(BG_PHOTOS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, MAX_STATUS_PHOTOS);
      }
    } catch {}
    return [];
  });
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [statusDragOffsetX, setStatusDragOffsetX] = useState<number>(0);
  const [isStatusDragging, setIsStatusDragging] = useState<boolean>(false);
  const statusSwipeStartXRef = useRef<number | null>(null);
  const statusSwipeStartYRef = useRef<number | null>(null);
  const didSwipeStatusRef = useRef<boolean>(false);
  const [isAvatarCustomizationOpen, setIsAvatarCustomizationOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStatusPhotos = useMemo(() => {
    const docPhotos = Array.isArray(displayUser.statusPhotos)
      ? displayUser.statusPhotos.filter((u) => typeof u === 'string' && u.trim().length > 0)
      : [];
    if (docPhotos.length > 0) return docPhotos.slice(0, MAX_STATUS_PHOTOS);
    if (isOwnProfile && localStatusPhotos.length > 0) {
      return localStatusPhotos.slice(0, MAX_STATUS_PHOTOS);
    }
    return [];
  }, [displayUser.statusPhotos, isOwnProfile, localStatusPhotos]);

  const safePhotoIndex =
    activeStatusPhotos.length > 0
      ? Math.min(activePhotoIndex, activeStatusPhotos.length - 1)
      : 0;

  // Reset photo index when switching viewed profile
  useEffect(() => {
    setActivePhotoIndex(0);
    setStatusDragOffsetX(0);
    setIsStatusDragging(false);
  }, [baseUser?.id]);

  // Automatic status photo sliding carousel when multiple status photos exist
  useEffect(() => {
    if (activeStatusPhotos.length <= 1 || isStatusDragging) return;
    const autoSlideTimer = window.setInterval(() => {
      setActivePhotoIndex((prev) => (prev + 1) % activeStatusPhotos.length);
    }, 3500);
    return () => window.clearInterval(autoSlideTimer);
  }, [activeStatusPhotos.length, isStatusDragging, safePhotoIndex]);

  const handleStatusSwipeStart = (clientX: number, clientY: number) => {
    if (activeStatusPhotos.length <= 1) return;
    statusSwipeStartXRef.current = clientX;
    statusSwipeStartYRef.current = clientY;
    didSwipeStatusRef.current = false;
    setIsStatusDragging(true);
    setStatusDragOffsetX(0);
  };

  const handleStatusSwipeMove = (clientX: number, clientY: number) => {
    if (!isStatusDragging || statusSwipeStartXRef.current === null) return;
    const deltaX = clientX - statusSwipeStartXRef.current;
    const deltaY =
      statusSwipeStartYRef.current !== null ? clientY - statusSwipeStartYRef.current : 0;
    if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
      didSwipeStatusRef.current = true;
    }
    setStatusDragOffsetX(deltaX);
  };

  const handleStatusSwipeEnd = () => {
    if (!isStatusDragging) return;
    const count = activeStatusPhotos.length;
    if (count > 1 && Math.abs(statusDragOffsetX) >= 36) {
      soundEngine.playClick();
      if (statusDragOffsetX < 0) {
        setActivePhotoIndex((prev) => (prev + 1) % count);
      } else {
        setActivePhotoIndex((prev) => (prev - 1 + count) % count);
      }
    }
    statusSwipeStartXRef.current = null;
    statusSwipeStartYRef.current = null;
    setIsStatusDragging(false);
    setStatusDragOffsetX(0);
  };

  const persistStatusPhotosToCloud = async (updatedPhotos: string[]) => {
    const clean = updatedPhotos.slice(0, MAX_STATUS_PHOTOS);
    setLocalStatusPhotos(clean);
    try {
      localStorage.setItem(BG_PHOTOS_KEY, JSON.stringify(clean));
    } catch {}
    if (user?.id) {
      updateUser({ statusPhotos: clean });
      if (!user.id.startsWith('u-')) {
        try {
          await setDoc(
            doc(db, 'users', user.id),
            {
              statusPhotos: clean,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (err) {
          console.warn('Could not sync statusPhotos to Firestore:', err);
        }
      }
    }
  };

  // Equipped decoration items
  const equippedFrame = INITIAL_BAG_ITEMS.find(
    (i) => i.category === 'avatar-frame' && i.id === displayUser.avatarFrame
  );
  const equippedNamePlate = INITIAL_BAG_ITEMS.find(
    (i) => i.category === 'name-plate' && i.id === displayUser.namePlate
  );
  const equippedUniqueId = INITIAL_BAG_ITEMS.find(
    (i) => i.category === 'unique-id' && i.id === displayUser.uniqueId
  );

  const userId =
    equippedUniqueId?.vanityId ||
    displayUser.uniqueId ||
    displayUser.id.replace('user-', '') ||
    '78350001';

  const handleCopyId = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(userId);
    setCopied(true);
    showToast(`ID: ${userId} copied to clipboard!`, 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBack = () => {
    soundEngine.playClick();
    navigateBack();
  };

  const handleOpenRoom = () => {
    soundEngine.playClick();
    if (isOwnProfile && activeRoom) {
      enterRoom(activeRoom);
    } else if (targetActiveRoomId) {
      enterUserChatroom(displayUser, targetActiveRoomId);
    } else if (primaryUserRoom) {
      enterRoom(primaryUserRoom);
    } else {
      enterUserChatroom(displayUser);
    }
  };

  const handleTriggerStatusPhotoUpload = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isOwnProfile) return;
    soundEngine.playClick();
    if (activeStatusPhotos.length >= MAX_STATUS_PHOTOS) {
      showToast('Maximum 5 status photos allowed. Delete a photo to add a new one.', 'info');
      return;
    }
    fileInputRef.current?.click();
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = MAX_STATUS_PHOTOS - activeStatusPhotos.length;
    if (remainingSlots <= 0) {
      showToast('Maximum 5 status photos reached.', 'info');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const filesToLoad = files.slice(0, remainingSlots);
    const compressedUrls = (await Promise.all(filesToLoad.map(compressGalleryPhotoFile))).filter(
      (u) => u.length > 0
    );

    if (compressedUrls.length > 0) {
      const updated = [...activeStatusPhotos, ...compressedUrls].slice(0, MAX_STATUS_PHOTOS);
      await persistStatusPhotosToCloud(updated);
      setActivePhotoIndex(updated.length - 1);
      showToast(`Status photo added (${updated.length}/${MAX_STATUS_PHOTOS})`, 'success');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteStatusPhotoAtIndex = async (indexToDelete: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isOwnProfile) return;
    soundEngine.playClick();
    const updated = activeStatusPhotos.filter((_, idx) => idx !== indexToDelete);
    await persistStatusPhotosToCloud(updated);
    setActivePhotoIndex((prev) => Math.max(0, Math.min(prev, updated.length - 1)));
    showToast(`Status photo removed (${updated.length}/${MAX_STATUS_PHOTOS})`, 'info');
  };

  // =========================================================================
  // 100% REAL-TIME LIVE COUNTS & DATA FLOW (Zero Hardcoded / Fake Values)
  // =========================================================================

  // 1. Social Counts (Followers, Following, Friends)
  const friendsCount = isOwnProfile
    ? Math.max(friendIds.length, liveViewedCounts.friends)
    : Math.max(liveViewedCounts.friends, displayUser.friendsCount ?? 0);
  const followersCount = isOwnProfile
    ? Math.max(followersOfUserIds.length, liveViewedCounts.followers)
    : Math.max(liveViewedCounts.followers, displayUser.followersCount ?? 0);
  const followingCount = isOwnProfile
    ? Math.max(followingIds.length, liveViewedCounts.following)
    : Math.max(liveViewedCounts.following, displayUser.followingCount ?? 0);

  // 2. Real Chatroom Display & Real-Time Room Level (Lv.0 to Lv.20)
  const computeEffectiveRoomLevel = (rm?: Partial<Room> | null): number => {
    if (!rm) return 0;
    if (rm.roomLevelResetV1 === false) return 0;
    const rawPts = Math.max(0, Math.floor(Number(rm.roomPoints ?? rm.exp ?? 0) || 0));
    const ptsLvl = calculateRoomLevelProgress(rawPts).currentLevel;
    const storedLvl = Number(rm.level ?? rm.roomLevel ?? 0) || 0;
    return clampRoomLevel(Math.max(storedLvl, ptsLvl));
  };

  const roomDisplayTitle =
    primaryUserRoom?.title ||
    targetActiveRoomTitle ||
    (isOwnProfile ? 'Tap to Create / Enter Chatroom' : 'No Active Chatroom');
  const roomDisplayLevel = computeEffectiveRoomLevel(primaryUserRoom);
  const roomLiveOnlineCount = useMemo(() => {
    if (!primaryUserRoom) return 0;
    const seatedCount = Array.isArray(primaryUserRoom.seats)
      ? primaryUserRoom.seats.filter((s) => s && s.user !== null).length
      : 0;
    return Math.max(0, Number(primaryUserRoom.onlineCount ?? 0), seatedCount);
  }, [primaryUserRoom]);

  // 4. Real Joined Rooms & Followed Rooms
  const realFollowedRoomIds = useMemo(() => {
    const rawIds = isOwnProfile
      ? Array.from(new Set([...(followedRoomIds || []), ...(displayUser.followedRoomIds || [])]))
      : Array.isArray(displayUser.followedRoomIds)
      ? displayUser.followedRoomIds
      : [];
    return rawIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
  }, [isOwnProfile, followedRoomIds, displayUser.followedRoomIds]);

  const realJoinedRoomIds = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(displayUser.joinedRoomIds)) {
      displayUser.joinedRoomIds.forEach((id) => {
        if (typeof id === 'string' && id.trim()) set.add(id);
      });
    }
    // Include rooms owned by the user or rooms the user has joined via Heart+ / joinedMembers or is currently inside
    rooms.forEach((r) => {
      if (
        r.host?.id === displayUser.id ||
        (displayUser.uniqueId && r.host?.uniqueId === displayUser.uniqueId) ||
        r.seats?.some((s) => isSeatMatchingUser(s, displayUser.id, displayUser.uniqueId)) ||
        r.joinedMembers?.some(
          (m) =>
            m?.id === displayUser.id ||
            (displayUser.uniqueId && m?.uniqueId === displayUser.uniqueId)
        )
      ) {
        set.add(r.id);
      }
    });
    realFollowedRoomIds.forEach((id) => set.add(id));
    if (targetActiveRoomId) set.add(targetActiveRoomId);
    return Array.from(set);
  }, [displayUser.joinedRoomIds, displayUser.id, displayUser.uniqueId, rooms, realFollowedRoomIds, targetActiveRoomId]);

  const joinedRoomsCount = realJoinedRoomIds.length;
  const followedRoomsCount = realFollowedRoomIds.length;

  // 5. Real Tournament Team & Real-Time Live Rank (Strictly shown ONLY when user has joined/created a Tournament team)
  const userTournamentTeamInfo = useMemo(
    () => resolveLiveUserTournamentTeam(tournamentTeams, displayUser),
    [tournamentTeams, displayUser.id, displayUser.teamId]
  );
  const userTournamentTeam = userTournamentTeamInfo?.team || null;
  const userTournamentLiveRank =
    userTournamentTeamInfo?.liveRank || userTournamentTeam?.teamRank || 1;

  const userTeamMemberEntry = useMemo(() => {
    if (!userTournamentTeam || !displayUser?.id) return null;
    return userTournamentTeam.members?.find((m) => m.userId === displayUser.id) || null;
  }, [userTournamentTeam, displayUser.id]);

  // 6. Real Relationships (CP, Sisters, Brothers, Homies, Bestu — strictly filtered against fake IDs)
  const realRelationships = useMemo(() => {
    const rawRel =
      displayUser?.relationships && typeof displayUser.relationships === 'object'
        ? displayUser.relationships
        : {};

    let cpEntry: RelationshipItem | null = isRealRelationshipEntry(rawRel.cp)
      ? rawRel.cp
      : null;

    const cpPartnerIdStr = String(displayUser.cpPartnerId || '').trim();
    if (
      !cpEntry &&
      cpPartnerIdStr &&
      !isFakeUserId(cpPartnerIdStr) &&
      displayUser.cpPartnerName &&
      !LEGACY_FAKE_NAMES.has(String(displayUser.cpPartnerName).trim())
    ) {
      cpEntry = {
        id: `cp-${cpPartnerIdStr}`,
        partnerId: cpPartnerIdStr,
        name: displayUser.name || 'User',
        avatar: displayUser.avatar || DEFAULT_AVATAR_DATA_URI,
        category: 'cp',
        level: Math.max(1, Number(displayUser.cpLevel || 1)),
        intimacy: Math.max(0, Number(displayUser.cpPoints || 0)),
        partnerName: String(displayUser.cpPartnerName),
        partnerAvatar: String(displayUser.cpPartnerAvatar || DEFAULT_AVATAR_DATA_URI),
        title: `Lv. ${Math.max(1, Number(displayUser.cpLevel || 1))} Couple`,
        sinceDate: 'Active',
      };
    }

    const cleanArr = (arr: any): RelationshipItem[] =>
      Array.isArray(arr) ? arr.filter(isRealRelationshipEntry) : [];

    const sisters = cleanArr(rawRel.sisters);
    const brothers = cleanArr(rawRel.brothers);
    const homies = cleanArr(rawRel.homies);
    const bestu = cleanArr(rawRel.bestu);

    // Combine non-CP relationships in priority order for the remaining 3 slots on the profile card
    const otherSlots: Array<{
      item: RelationshipItem | null;
      badgeLabel: string;
      badgeGradient: string;
      emptyLabel: string;
    }> = [];

    const allNonCp: Array<{
      item: RelationshipItem;
      label: string;
      gradient: string;
      listName: string;
    }> = [
      ...bestu.map((item) => ({
        item,
        label: `Lv. ${Math.max(1, Number(item.level || 1))} Bestu`,
        gradient: 'from-[#a855f7] to-[#ec4899]',
        listName: 'Bestu',
      })),
      ...sisters.map((item) => ({
        item,
        label: `Lv. ${Math.max(1, Number(item.level || 1))} Sister`,
        gradient: 'from-[#fb7185] to-[#f59e0b]',
        listName: 'Sister',
      })),
      ...homies.map((item) => ({
        item,
        label: `Lv. ${Math.max(1, Number(item.level || 1))} Friend`,
        gradient: 'from-[#60a5fa] to-[#6366f1]',
        listName: 'Friend / Homie',
      })),
      ...brothers.map((item) => ({
        item,
        label: `Lv. ${Math.max(1, Number(item.level || 1))} Brother`,
        gradient: 'from-[#38bdf8] to-[#2563eb]',
        listName: 'Brother',
      })),
    ];

    const defaultSlotMeta = [
      { emptyLabel: 'Sister', gradient: 'from-[#fb7185] to-[#f59e0b]' },
      { emptyLabel: 'Friend', gradient: 'from-[#60a5fa] to-[#6366f1]' },
      { emptyLabel: 'Sister', gradient: 'from-[#fb7185] to-[#fbbf24]' },
    ];

    for (let i = 0; i < 3; i++) {
      const existing = allNonCp[i];
      if (existing) {
        otherSlots.push({
          item: existing.item,
          badgeLabel: existing.label,
          badgeGradient: existing.gradient,
          emptyLabel: defaultSlotMeta[i].emptyLabel,
        });
      } else {
        otherSlots.push({
          item: null,
          badgeLabel: defaultSlotMeta[i].emptyLabel,
          badgeGradient: defaultSlotMeta[i].gradient,
          emptyLabel: defaultSlotMeta[i].emptyLabel,
        });
      }
    }

    const allMembers: Array<{
      item: RelationshipItem;
      badgeLabel: string;
      badgeGradient: string;
      listName: string;
    }> = [
      ...(cpEntry
        ? [
            {
              item: cpEntry,
              badgeLabel: `Lv. ${Math.max(1, Number(cpEntry.level || 1))} Couple`,
              badgeGradient: 'from-[#8b5cf6] to-[#ec4899]',
              listName: 'Couple (CP)',
            },
          ]
        : []),
      ...allNonCp.map((entry) => ({
        item: entry.item,
        badgeLabel: entry.label,
        badgeGradient: entry.gradient,
        listName: entry.listName,
      })),
    ];

    const totalActiveCount = allMembers.length;

    return {
      cp: cpEntry,
      bestu,
      sisters,
      brothers,
      homies,
      allMembers,
      otherSlots,
      totalActiveCount,
    };
  }, [
    displayUser.relationships,
    displayUser.cpPartnerId,
    displayUser.cpPartnerName,
    displayUser.cpPartnerAvatar,
    displayUser.cpLevel,
    displayUser.cpPoints,
    displayUser.name,
    displayUser.avatar,
  ]);

  // 7. Real Gift Wall Calculation — Shows ONLY live active gifts with valid, non-broken media
  const realGiftWallStats = useMemo(() => {
    const safeWall: GiftWallEntry[] = Array.isArray(displayUser.giftWall)
      ? displayUser.giftWall
      : [];

    const liveCatalog = buildLiveGiftWallCatalog(liveGifts).filter(
      (slot) => !brokenGiftWallIds[slot.id]
    );

    const receivedByCanonicalId = new Map<string, GiftWallEntry & { orderIndex: number }>();
    safeWall.forEach((entry, idx) => {
      if (!entry || Number(entry.count || 0) <= 0) return;
      const canonical = resolveGiftWallCanonicalId({
        id: entry.giftId || entry.id,
        name: entry.name,
        cpOnly: entry.isCpOnly,
      });
      if (!canonical) return;
      const prev = receivedByCanonicalId.get(canonical);
      if (prev) {
        receivedByCanonicalId.set(canonical, {
          ...entry,
          count: Number(prev.count || 0) + Number(entry.count || 0),
          senderName: entry.senderName || prev.senderName,
          senderAvatar: entry.senderAvatar || prev.senderAvatar,
          sentAt: Math.max(Number(prev.sentAt || 0), Number(entry.sentAt || 0)),
          orderIndex: Math.max(prev.orderIndex, idx),
        });
      } else {
        receivedByCanonicalId.set(canonical, {
          ...entry,
          sentAt: Number(entry.sentAt || 0),
          orderIndex: idx,
        });
      }
    });

    const wallSlots = liveCatalog.map((slot) => {
      const received = receivedByCanonicalId.get(slot.id);
      const count = Number(received?.count || 0);
      return {
        ...slot,
        count,
        isLit: count > 0,
        sentAt: Number(received?.sentAt || 0),
        orderIndex: received?.orderIndex ?? -1,
        // Strictly use the LIVE catalog media URLs so stale/broken Firestore URLs never appear
        imageUrl: slot.imageUrl || '',
        videoUrl: slot.videoUrl || '',
      };
    });

    const litSlots = wallSlots.filter((s) => s.isLit);
    const totalReceivedCount = litSlots.reduce((sum, s) => sum + s.count, 0);

    const recentLitGifts = [...litSlots]
      .sort((a, b) => {
        const timeDiff = (b.sentAt || 0) - (a.sentAt || 0);
        if (timeDiff !== 0) return timeDiff;
        return (b.orderIndex || 0) - (a.orderIndex || 0);
      })
      .slice(0, 3);

    return {
      litCount: litSlots.length,
      totalCatalogSlots: liveCatalog.length,
      totalReceivedCount,
      recentLitGifts,
    };
  }, [displayUser.giftWall, liveGifts, brokenGiftWallIds]);

  // 8. Real-Time Received Medals ONLY (Zero fake/default/synthetic medals; auto-updates when a medal is received)
  const realMedalsList = useMemo(
    () => getRealReceivedMedals(displayUser),
    [displayUser.medalWall, displayUser.backpackItems]
  );

  // 9. Real Profile Zodiac & Birthday
  const realBirthdayText = displayUser.birthday || displayUser.dob || '';
  const realZodiacText =
    displayUser.zodiac || computeZodiacFromDateString(realBirthdayText) || '';

  const hasCustomFrame = Boolean(
    getUserOfficialRoleFrame(displayUser) ||
      equippedFrame ||
      displayUser.activeAvatarFrame ||
      displayUser.avatarFrame
  );

  // Modal room list for Joined Rooms / Followed Rooms
  const modalRoomsList = useMemo(() => {
    if (!roomsListModalMode) return [];
    const targetIds =
      roomsListModalMode === 'joined' ? realJoinedRoomIds : realFollowedRoomIds;
    return targetIds
      .map((id) => {
        const existing =
          (activeRoom?.id === id ? activeRoom : null) ||
          rooms.find((r) => r.id === id);
        if (existing) return existing;
        return {
          id,
          title:
            id === targetActiveRoomId && targetActiveRoomTitle
              ? targetActiveRoomTitle
              : `${displayUser.name || 'Chatzo'}'s Chatroom`,
          category: 'Party',
          host: displayUser,
          onlineCount: id === targetActiveRoomId ? 1 : 0,
          roomLevel: 0,
          level: 0,
          seatCapacity: 8,
          seats: [],
        } as Room;
      })
      .filter((r): r is Room => Boolean(r));
  }, [
    roomsListModalMode,
    realJoinedRoomIds,
    realFollowedRoomIds,
    rooms,
    activeRoom,
    targetActiveRoomId,
    targetActiveRoomTitle,
    displayUser,
  ]);

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#0F172A] pb-28 max-w-md mx-auto select-none font-sans overflow-x-hidden relative">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePhotoSelect}
      />

      {/* =================================================================== */}
      {/* STICKY SCROLLED TOP HEADER BAR                                      */}
      {/* =================================================================== */}
      {isScrolledHeader && (
        <div className="fixed top-0 left-0 right-0 max-w-md mx-auto z-50 h-13 px-4 bg-white/95 backdrop-blur-md border-b border-slate-100 flex items-center justify-between shadow-2xs transition-all">
          <button
            type="button"
            onClick={handleBack}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] hover:bg-slate-100 active:scale-90 transition cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.4]" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src={displayUser.avatar || DEFAULT_AVATAR_DATA_URI}
              alt={displayUser.name}
              className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-sm font-extrabold text-[#0F172A] truncate max-w-[190px]">
              {displayUser.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsMoreMenuOpen((prev) => !prev)}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] hover:bg-slate-100 active:scale-90 transition cursor-pointer"
            aria-label="More options"
          >
            <MoreHorizontal className="w-5 h-5 stroke-[2.4]" />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TOP STATUS PHOTO / COVER BANNER BOX (Up to 5 Photos from Gallery)   */}
      {/* =================================================================== */}
      <div
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) handleStatusSwipeStart(touch.clientX, touch.clientY);
        }}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (touch) handleStatusSwipeMove(touch.clientX, touch.clientY);
        }}
        onTouchEnd={handleStatusSwipeEnd}
        onTouchCancel={handleStatusSwipeEnd}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          handleStatusSwipeStart(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (!isStatusDragging) return;
          handleStatusSwipeMove(e.clientX, e.clientY);
        }}
        onMouseUp={handleStatusSwipeEnd}
        onMouseLeave={handleStatusSwipeEnd}
        onClick={() => {
          if (didSwipeStatusRef.current) {
            didSwipeStatusRef.current = false;
            return;
          }
          if (activeStatusPhotos.length > 1) {
            soundEngine.playClick();
            setActivePhotoIndex((prev) => (prev + 1) % activeStatusPhotos.length);
          } else if (isOwnProfile && activeStatusPhotos.length === 0) {
            handleTriggerStatusPhotoUpload();
          }
        }}
        className={`relative h-60 w-full overflow-hidden select-none touch-pan-y ${
          (isOwnProfile && activeStatusPhotos.length < MAX_STATUS_PHOTOS) ||
          activeStatusPhotos.length > 1
            ? 'cursor-pointer'
            : ''
        } bg-gradient-to-br from-[#38bdf8] via-[#a78bfa] to-[#f472b6]`}
      >
        {activeStatusPhotos.length > 0 ? (
          <>
            <div
              className={`flex h-full w-full ${
                isStatusDragging ? '' : 'transition-transform duration-500 ease-out'
              }`}
              style={{
                transform: `translate3d(calc(-${safePhotoIndex * 100}% + ${statusDragOffsetX}px), 0, 0)`,
              }}
            >
              {activeStatusPhotos.map((photoUrl, idx) => (
                <div key={`status-slide-${idx}`} className="relative w-full h-full shrink-0">
                  <img
                    src={photoUrl}
                    alt={`${displayUser.name} status ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full object-cover select-none pointer-events-none"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35 pointer-events-none" />
          </>
        ) : (
          <svg
            viewBox="0 0 440 260"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="skyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3ec6f5" />
                <stop offset="38%" stopColor="#93c5fd" />
                <stop offset="72%" stopColor="#d8b4fe" />
                <stop offset="100%" stopColor="#f0abfc" />
              </linearGradient>
              <linearGradient id="mainPlanetGrad" x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#60a5fa" />
                <stop offset="50%" stopColor="#7c3aed" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
              <linearGradient id="pinkMoonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fbcfe8" />
                <stop offset="55%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#d946ef" />
              </linearGradient>
              <linearGradient id="iceMoonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#7dd3fc" />
              </linearGradient>
            </defs>

            <rect width="440" height="260" fill="url(#skyGrad)" />

            <path
              d="M0 0 L150 0 C130 65, 45 95, 0 110 Z"
              fill="#0ea5e9"
              opacity="0.45"
            />
            <path
              d="M350 0 L440 0 L440 160 C385 135, 395 60, 350 0 Z"
              fill="#f5d0fe"
              opacity="0.55"
            />

            <ellipse
              cx="235"
              cy="115"
              rx="175"
              ry="42"
              fill="none"
              stroke="#ffffff"
              strokeWidth="8"
              opacity="0.45"
              transform="rotate(-14 235 115)"
            />
            <ellipse
              cx="235"
              cy="115"
              rx="145"
              ry="32"
              fill="none"
              stroke="#f5d0fe"
              strokeWidth="4"
              opacity="0.5"
              transform="rotate(-14 235 115)"
            />

            <circle cx="235" cy="110" r="68" fill="url(#mainPlanetGrad)" />
            <path
              d="M172 95 Q235 72 298 92"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="8"
              opacity="0.45"
            />
            <path
              d="M168 122 Q235 100 301 118"
              fill="none"
              stroke="#c084fc"
              strokeWidth="6"
              opacity="0.45"
            />

            <path
              d="M72 154 A175 42 0 0 0 398 76"
              fill="none"
              stroke="#ffffff"
              strokeWidth="9"
              opacity="0.7"
              transform="rotate(-14 235 115)"
            />

            <circle cx="32" cy="128" r="24" fill="url(#iceMoonGrad)" opacity="0.92" />
            <circle cx="102" cy="182" r="44" fill="url(#pinkMoonGrad)" opacity="0.9" />

            <circle cx="358" cy="108" r="11" fill="#f5d0fe" opacity="0.85" />
            <circle cx="364" cy="186" r="18" fill="url(#pinkMoonGrad)" opacity="0.82" />

            <ellipse cx="325" cy="238" rx="135" ry="38" fill="#c084fc" opacity="0.55" />

            <path d="M14 166 L17 174 L25 177 L17 180 L14 188 L11 180 L3 177 L11 174 Z" fill="#ffffff" opacity="0.85" />
            <path d="M372 34 L375 39 L380 42 L375 45 L372 50 L369 45 L364 42 L369 39 Z" fill="#c084fc" opacity="0.75" />
            <circle cx="138" cy="48" r="2" fill="#ffffff" opacity="0.8" />
            <circle cx="296" cy="212" r="3.5" fill="#d946ef" opacity="0.75" />
          </svg>
        )}

        {/* Top Floating Action Buttons (< Back on left, ••• on right) */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-3.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleBack();
            }}
            className="w-8 h-8 rounded-full bg-black/25 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition shadow-xs hover:bg-black/35 cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="flex items-center space-x-2">
            {activeStatusPhotos.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-md text-white text-[10px] font-black tabular-nums border border-white/20">
                {safePhotoIndex + 1}/{MAX_STATUS_PHOTOS}
              </span>
            )}

            {isOwnProfile && activeStatusPhotos.length > 0 && (
              <button
                type="button"
                onClick={(e) => handleDeleteStatusPhotoAtIndex(safePhotoIndex, e)}
                className="w-8 h-8 rounded-full bg-black/35 backdrop-blur-md flex items-center justify-center text-white hover:bg-rose-500/80 active:scale-90 transition cursor-pointer"
                title="Delete current status photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playClick();
                setIsMoreMenuOpen((prev) => !prev);
              }}
              className="w-8 h-8 rounded-full bg-black/25 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition shadow-xs hover:bg-black/35 cursor-pointer"
              aria-label="More options"
            >
              <MoreHorizontal className="w-5 h-5 stroke-[2.4]" />
            </button>
          </div>
        </div>

        {/* 5-Photo Status Strip + Direct Gallery '+' Box above User Name */}
        {(activeStatusPhotos.length > 0 || isOwnProfile) && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-8 right-3.5 z-30 flex items-center gap-1.5 bg-black/30 backdrop-blur-md p-1.5 rounded-2xl border border-white/25 shadow-lg"
          >
            {activeStatusPhotos.map((photoUrl, idx) => {
              const isSelected = idx === safePhotoIndex;
              return (
                <button
                  key={`status-thumb-${idx}`}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActivePhotoIndex(idx);
                  }}
                  className={`relative w-9 h-9 rounded-xl overflow-hidden border-2 transition cursor-pointer shrink-0 ${
                    isSelected
                      ? 'border-[#00e5ff] scale-105 shadow-[0_0_10px_rgba(0,229,255,0.65)]'
                      : 'border-white/70 opacity-85 hover:opacity-100'
                  }`}
                  title={`Status Photo ${idx + 1}`}
                >
                  <img
                    src={photoUrl}
                    alt={`Status ${idx + 1}`}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              );
            })}

            {isOwnProfile && activeStatusPhotos.length < MAX_STATUS_PHOTOS && (
              <button
                type="button"
                onClick={handleTriggerStatusPhotoUpload}
                title={`Add Status Photo from Gallery (${activeStatusPhotos.length}/${MAX_STATUS_PHOTOS})`}
                className="h-9 px-2.5 rounded-xl bg-white/90 hover:bg-white text-[#0F172A] border border-white shadow-sm flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 text-[#6366F1] stroke-[2.8]" />
                <span className="text-[10.5px] font-black text-[#0F172A] tabular-nums">
                  {activeStatusPhotos.length === 0
                    ? 'Status (0/5)'
                    : `${activeStatusPhotos.length}/${MAX_STATUS_PHOTOS}`}
                </span>
              </button>
            )}
          </div>
        )}

        {/* More Options Dropdown Menu */}
        {isMoreMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-13 right-4 z-40 w-44 rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-xl py-1.5 text-xs font-bold text-slate-700"
          >
            <button
              type="button"
              onClick={(e) => {
                handleCopyId(e);
                setIsMoreMenuOpen(false);
              }}
              className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Copy ID ({userId})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMoreMenuOpen(false);
                navigator.clipboard?.writeText(window.location.href);
                showToast('Profile link copied!', 'success');
              }}
              className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Share Profile</span>
            </button>
            {!isOwnProfile && (
              <button
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  showToast('Report submitted to Chatzo Safety Team', 'info');
                }}
                className="w-full px-3.5 py-2.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Report User</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* USER IDENTITY HEADER SECTION                                        */}
      {/* =================================================================== */}
      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#f4f6f9] px-4 pt-2.5 pb-2">
        {/* Top Row: Left Circular DP + Right In-Front User Name (with Edit Pencil at the end) & User ID below Name */}
        <div className="flex items-center gap-3.5">
          <div
            onClick={() => {
              if (isOwnProfile) {
                soundEngine.playClick();
                setIsAvatarCustomizationOpen(true);
              }
            }}
            className={`relative -mt-8 shrink-0 ${isOwnProfile ? 'cursor-pointer group' : ''}`}
          >
            {hasCustomFrame ? (
              <AvatarWithFrame
                avatarUrl={displayUser.avatar || DEFAULT_AVATAR_DATA_URI}
                name={displayUser.name}
                frameItem={equippedFrame}
                frameId={displayUser.activeAvatarFrame || displayUser.avatarFrame}
                officialRole={displayUser.role}
                wornMedals={displayUser.wornMedals}
                showBadge={true}
                size="lg"
                isSuperAdmin={isUserSuperAdmin(displayUser)}
              />
            ) : (
              <div className="w-[84px] h-[84px] rounded-full p-[3px] bg-white shadow-[0_6px_20px_rgba(15,23,42,0.12)] overflow-hidden">
                <img
                  src={displayUser.avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={displayUser.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
            {isOwnProfile && (
              <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white flex items-center space-x-0.5 border border-white shadow-xs z-20 text-[8px] font-black whitespace-nowrap">
                <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                <span>Frames</span>
              </div>
            )}
          </div>

          {/* Right of DP: User Name + Edit Pencil at the end of name row, and User ID directly below name */}
          <div className="flex-1 min-w-0 pt-0.5">
            {/* Row 1: User Name + Edit Pencil at the end */}
            <div className="flex items-center justify-between gap-2">
              <h1
                className={`text-[20px] sm:text-[21px] font-extrabold tracking-tight leading-snug truncate ${
                  equippedNamePlate?.effectTheme || 'text-[#111827]'
                }`}
              >
                {displayUser.name}
              </h1>

              <div className="flex items-center gap-1.5 shrink-0">
                {isTargetInChatroom && (
                  <button
                    type="button"
                    onClick={handleOpenRoom}
                    title={
                      targetActiveRoomTitle
                        ? `Join ${displayUser.name} in ${targetActiveRoomTitle}`
                        : `Join ${displayUser.name}'s current Chatroom`
                    }
                    className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#EC4899] text-white text-[10px] font-black flex items-center space-x-1 shadow-[0_4px_14px_rgba(124,58,237,0.35)] active:scale-95 hover:brightness-110 transition cursor-pointer"
                  >
                    <span>🎙️</span>
                    <span className="flex items-end space-x-[1.5px] h-2.5 mx-0.5">
                      <span className="w-[2px] h-1.5 bg-white rounded-full animate-bounce" />
                      <span className="w-[2px] h-2.5 bg-emerald-200 rounded-full animate-pulse" />
                      <span className="w-[2px] h-2 bg-white rounded-full animate-bounce" />
                    </span>
                    <span>Chatroom ➔</span>
                  </button>
                )}

                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setIsEditModalOpen(true);
                    }}
                    className="w-8 h-8 rounded-full bg-white hover:bg-indigo-50 border border-indigo-200/90 text-[#6366F1] flex items-center justify-center shadow-xs active:scale-90 transition cursor-pointer shrink-0"
                    title="Edit Profile"
                    aria-label="Edit Profile"
                  >
                    <Pencil className="w-3.5 h-3.5 stroke-[2.3]" />
                  </button>
                )}
              </div>
            </div>

            {/* Row 2 (Below Name): User ID + Copy Icon + Online / Offline Time Pill */}
            <div className="mt-1 flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1.5 text-[13px] text-[#4B5563] font-medium hover:text-[#111827] transition cursor-pointer"
                title="Copy ID"
              >
                <span className="tabular-nums">ID:{userId}</span>
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#9CA3AF]" />
                )}
              </button>

              {profilePresence.isOnline ? (
                <span
                  title="Online"
                  className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <span>Online</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.85)]" />
                </span>
              ) : (
                <span
                  title={profilePresence.label}
                  className="px-2.5 py-0.5 rounded-full bg-[#c4c9d4] text-white text-[11px] font-bold inline-flex items-center tabular-nums shadow-2xs"
                >
                  {profilePresence.relativeOfflineLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Country Flag + Gender-Age Pill + Real VIP Badge + Real Title/Tag Badge */}
        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
          {/* Indian Flag Icon */}
          <span
            className="inline-flex items-center justify-center w-6 h-4.5 rounded-[3px] overflow-hidden shadow-2xs border border-slate-200/80 shrink-0"
            title={displayUser.state || 'India'}
          >
            <svg viewBox="0 0 24 16" className="w-full h-full">
              <rect width="24" height="5.33" y="0" fill="#FF9933" />
              <rect width="24" height="5.33" y="5.33" fill="#FFFFFF" />
              <rect width="24" height="5.34" y="10.66" fill="#138808" />
              <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.6" />
              <circle cx="12" cy="8" r="0.5" fill="#000080" />
            </svg>
          </span>

          {/* Gender + Real Age Pill */}
          <span
            className={`${
              displayUser.gender === 'female'
                ? 'bg-[#ff65b3]'
                : displayUser.gender === 'other'
                ? 'bg-purple-500'
                : 'bg-[#38bdf8]'
            } text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded-full inline-flex items-center gap-0.5 shadow-2xs`}
          >
            <span className="text-[11px] leading-none">
              {displayUser.gender === 'female' ? '♀' : displayUser.gender === 'other' ? '⚧' : '♂'}
            </span>
            {typeof displayUser.age === 'number' && displayUser.age > 0 && (
              <span className="tabular-nums">{displayUser.age}</span>
            )}
          </span>

          {/* Real Bronze/Gold VIP.X Badge */}
          <button
            type="button"
            onClick={() => {
              if (isOwnProfile) {
                soundEngine.playClick();
                openVipPrivilegeCenter();
              }
            }}
            className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#d4a373] via-[#f3d5b5] to-[#c68b59] text-[#432818] text-[11px] font-black inline-flex items-center gap-1 border border-[#b07d4f]/60 shadow-2xs cursor-pointer"
          >
            <span className="text-[10px]">💎</span>
            <span className="tracking-tight tabular-nums">VIP.{effectiveVipLevel}</span>
          </button>

          {/* Chatzo Tournament Team Tag + Real-Time Rank Badge (Directly right of VIP.X) */}
          {userTournamentTeam && (
            <TournamentTeamTagBadge
              teamName={userTournamentTeam.name}
              liveRank={userTournamentLiveRank}
              size="md"
              onClick={() => {
                soundEngine.playClick();
                setSelectedTournamentTeamId(userTournamentTeam.id);
              }}
            />
          )}

          {/* Live Real-Time Role Tag (Super Admin / Staff / Agency Owner / Official Host / Host Partner / Official Partner / User) */}
          <OfficialRoleTagBadge
            role={displayUser.role}
            email={displayUser.email}
            uniqueId={displayUser.uniqueId}
            size="md"
            showRegularUser={true}
          />
        </div>

        {/* Row 4: Real Earned/Worn Achievement Medals (shown only when user has medals) */}
        {realMedalsList.length > 0 && (
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {realMedalsList.map((medal) => (
              <div
                key={medal.id}
                title={medal.name}
                className={`w-9 h-9 rounded-xl bg-gradient-to-br ${
                  medal.bg || 'from-amber-400 via-yellow-500 to-amber-700'
                } border-2 ${
                  medal.ring || 'border-amber-200'
                } shadow-xs flex items-center justify-center text-base shrink-0 overflow-hidden`}
              >
                {medal.imageUrl ? (
                  <img
                    src={medal.imageUrl}
                    alt={medal.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{medal.icon}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Row 5: Real-Time Followers, Following, Friends Counts (Visible to ALL users, Clickable ONLY by Account Owner) */}
        <div className="mt-3.5 flex items-center gap-6 text-left">
          <button
            type="button"
            disabled={!isOwnProfile}
            onClick={() => isOwnProfile && handleOpenSocialModal('followers')}
            className={`relative inline-flex items-baseline gap-1.5 ${
              isOwnProfile ? 'cursor-pointer hover:opacity-80 active:scale-95 transition' : 'cursor-default'
            }`}
          >
            <span className="text-[18px] font-extrabold text-[#111827] tabular-nums">
              {followersCount}
            </span>
            <span className="text-xs text-[#6B7280] font-medium">Followers</span>
            {isOwnProfile && unseenFollowersCount > 0 && (
              <span
                title={`${unseenFollowersCount} new follower${unseenFollowersCount > 1 ? 's' : ''}`}
                className="inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-black leading-none shadow-[0_2px_8px_rgba(244,63,94,0.5)] animate-pulse tabular-nums self-center"
              >
                +{unseenFollowersCount > 99 ? '99' : unseenFollowersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!isOwnProfile}
            onClick={() => isOwnProfile && handleOpenSocialModal('following')}
            className={`inline-flex items-baseline gap-1.5 ${
              isOwnProfile ? 'cursor-pointer hover:opacity-80 active:scale-95 transition' : 'cursor-default'
            }`}
          >
            <span className="text-[18px] font-extrabold text-[#111827] tabular-nums">
              {followingCount}
            </span>
            <span className="text-xs text-[#6B7280] font-medium">Following</span>
          </button>

          <button
            type="button"
            disabled={!isOwnProfile}
            onClick={() => isOwnProfile && handleOpenSocialModal('friends')}
            className={`inline-flex items-baseline gap-1.5 ${
              isOwnProfile ? 'cursor-pointer hover:opacity-80 active:scale-95 transition' : 'cursor-default'
            }`}
          >
            <span className="text-[18px] font-extrabold text-[#111827] tabular-nums">
              {friendsCount}
            </span>
            <span className="text-xs text-[#6B7280] font-medium">Friends</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MAIN BODY CARDS STACK (100% REAL-TIME LIVE FLOW)                    */}
      {/* =================================================================== */}
      <div className="px-3.5 space-y-3 pt-2">
        {/* 1. CHATROOM BANNER CARD (Real Active Room or Owned Room) */}
        <div
          onClick={handleOpenRoom}
          className="relative rounded-2xl p-3.5 overflow-hidden bg-gradient-to-r from-[#d8f3ff] via-[#e6f8ff] to-[#caf0ff] border border-sky-200/80 shadow-[0_2px_12px_rgba(14,165,233,0.08)] flex items-center justify-between min-h-[108px] cursor-pointer active:scale-[0.99] transition"
          title="Enter User's Chatroom"
        >
          {/* Decorative Pastel Equalizer Bars Background */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 flex items-end justify-between gap-1.5 px-3 opacity-35">
            {[45, 70, 35, 85, 60, 40, 75, 55, 90, 50, 65, 80, 45, 70, 95, 60, 75, 88].map(
              (h, idx) => (
                <div
                  key={idx}
                  style={{ height: `${h}%` }}
                  className="flex-1 bg-gradient-to-t from-[#38bdf8] to-[#67e8f9] rounded-t-xs"
                />
              )
            )}
          </div>

          <div className="relative z-10 flex flex-col justify-between min-w-0 pr-2">
            {/* Top [Chat] Pill with Aqua Equalizer Bubble */}
            <div className="bg-white/95 border border-[#5eead4] text-[#0F172A] font-extrabold text-xs px-2.5 py-0.5 rounded-full shadow-2xs inline-flex items-center gap-1.5 w-fit">
              <span className="w-4 h-4 rounded-md bg-[#00e5ff] flex items-center justify-center text-[#0F172A] text-[9px] font-black">
                ılı
              </span>
              <span className="text-xs font-extrabold">
                {isTargetInChatroom ? 'Live Chat' : 'Chat'}
              </span>
            </div>

            {/* Real Room Name */}
            <div className="font-extrabold text-[15px] text-[#0F172A] mt-2 truncate">
              {roomDisplayTitle}
            </div>

            {/* Bottom Small Level Emblem & Real Online Count */}
            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-sky-400 p-0.5 shadow-2xs flex items-center justify-center">
                <img
                  src={
                    primaryUserRoom?.host?.avatar ||
                    displayUser.avatar ||
                    DEFAULT_AVATAR_DATA_URI
                  }
                  alt=""
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute -bottom-1 inset-x-0 bg-indigo-600 text-white text-[7px] font-black text-center rounded-full leading-tight tabular-nums">
                  LV{roomDisplayLevel}
                </span>
              </div>
              {primaryUserRoom && (
                <span className="text-[10.5px] font-bold text-sky-800/85 tabular-nums">
                  {roomLiveOnlineCount} online
                </span>
              )}
            </div>
          </div>

          {/* Right Side: Official Real-Time Room Level Badge (Auto-updates Lv.0 to Lv.20) */}
          <div className="relative z-10 shrink-0 flex flex-col items-center justify-center pr-0.5">
            <RoomLevelEmblem
              level={roomDisplayLevel}
              size={82}
              showLabel={true}
              className="drop-shadow-[0_4px_10px_rgba(15,23,42,0.22)] transition-transform duration-300"
            />
          </div>
        </div>

        {/* 2. REAL-TIME JOINED ROOMS & FOLLOWED ROOMS 2-COLUMN GRID */}
        <div className="grid grid-cols-2 gap-3">
          <div
            onClick={() => {
              soundEngine.playClick();
              setRoomsListModalMode('joined');
            }}
            className="bg-white rounded-2xl p-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] border border-slate-100 flex items-center justify-between cursor-pointer active:scale-98 transition"
          >
            <div>
              <div className="text-[20px] font-extrabold text-[#111827] leading-none tabular-nums">
                {joinedRoomsCount}
              </div>
              <div className="text-xs text-[#6B7280] mt-1.5 font-medium">Joined Rooms</div>
            </div>
            <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-9 h-9">
                <path
                  d="M18 3 L33 14 L28 32 L8 32 L3 14 Z"
                  fill="#22d3ee"
                  opacity="0.25"
                />
                <path
                  d="M18 6 L30 15 L26 29 L10 29 L6 15 Z"
                  fill="#00e5ff"
                />
              </svg>
              <Check className="w-4 h-4 text-slate-900 stroke-[3] absolute" />
            </div>
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              setRoomsListModalMode('followed');
            }}
            className="bg-white rounded-2xl p-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] border border-slate-100 flex items-center justify-between cursor-pointer active:scale-98 transition"
          >
            <div>
              <div className="text-[20px] font-extrabold text-[#111827] leading-none tabular-nums">
                {followedRoomsCount}
              </div>
              <div className="text-xs text-[#6B7280] mt-1.5 font-medium">Followed Rooms</div>
            </div>
            <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-9 h-9">
                <path
                  d="M18 3 L33 14 L28 32 L8 32 L3 14 Z"
                  fill="#f472b6"
                  opacity="0.25"
                />
                <path
                  d="M18 6 L30 15 L26 29 L10 29 L6 15 Z"
                  fill="#f472b6"
                />
              </svg>
              <Check className="w-4 h-4 text-slate-900 stroke-[3] absolute" />
            </div>
          </div>
        </div>

        {/* 3. REAL-TIME JOINED TOURNAMENT TEAM CARD (RANK-MATCHED 1ST TO 10TH + RANK WALLPAPERS) */}
        {userTournamentTeam && (() => {
          const safeRank = Math.max(1, Math.floor(userTournamentLiveRank || 1));
          const cardTheme = getTournamentCardTheme(safeRank);
          const cardWallpaper = getTournamentCardWallpaper(safeRank);
          const rankBadgeMeta = getTeamBadgeMeta(safeRank);
          const memberRoleLabel = userTeamMemberEntry?.teamRole
            ? userTeamMemberEntry.teamRole === 'Owner'
              ? 'Leader'
              : userTeamMemberEntry.teamRole === 'Admin'
              ? 'Co-Leader'
              : 'Member'
            : null;

          return (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedTournamentTeamId(userTournamentTeam.id);
              }}
              className={`w-full text-left relative rounded-2xl px-3 py-2.5 overflow-hidden ${cardTheme.cardGradient} ${cardTheme.borderClass} ${cardTheme.cardShadow} text-white flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition`}
              title={isOwnProfile ? 'Open My Team Details' : `View & Join ${userTournamentTeam.name}`}
            >
              {/* Rank-Matched Wallpaper Background (Top 1, Top 2, Top 3, and 4th+ Teams) */}
              <img
                src={cardWallpaper.imageUrl}
                alt=""
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${cardWallpaper.objectPositionClass}`}
                draggable={false}
              />
              <div className={`pointer-events-none absolute inset-0 ${cardWallpaper.scrimClass}`} />

              {/* Subtle Inner Decorative Glow & Diagonal Sheen */}
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${cardTheme.shimmerAccent}`} />
              <div className={`pointer-events-none absolute -right-5 -bottom-7 w-32 h-32 rounded-full ${cardTheme.glowOrb} blur-2xl`} />

              {/* LEFT: Circular Team Avatar Frame */}
              <div className="relative z-10 shrink-0">
                <TeamCircularDP
                  logo={userTournamentTeam.logo}
                  name={userTournamentTeam.name}
                  sizeClass="w-12 h-12 sm:w-13 sm:h-13"
                  ringClass={cardTheme.avatarRing}
                />
              </div>

              {/* CENTER-LEFT: Top Row (Team Name Banner + #Rank Pill) & Bottom Row (Members, Pts, Leader Pill, View / Join) */}
              <div className="flex-1 min-w-0 relative z-10 space-y-1.5">
                {/* Top Row: Team Name Banner + Rank Pill near horizontal center */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-black tracking-wide truncate max-w-[140px] sm:max-w-[180px] shadow-xs ${cardTheme.nameBanner}`}
                  >
                    <span className="truncate">{userTournamentTeam.name}</span>
                  </span>
                  <span
                    className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono text-[10.5px] font-black leading-none tabular-nums shadow-xs shrink-0 ${cardTheme.rankPill}`}
                  >
                    #{safeRank}
                  </span>
                </div>

                {/* Bottom Row: Members + Points + Leader Role Pill + View / Join Button */}
                <div className="flex items-center flex-wrap gap-1.5 text-[10.5px] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                  <span className={`inline-flex items-center gap-1 tabular-nums ${cardTheme.statTextColor}`}>
                    <Users className={`w-3 h-3 ${cardTheme.statIconColor}`} />
                    <span>
                      {userTournamentTeam.members?.length || userTournamentTeam.membersCount || 1}
                    </span>
                  </span>

                  <span className={`font-mono font-extrabold tabular-nums ${cardTheme.pointsColor}`}>
                    {(userTournamentTeam.totalTournamentPoints || 0).toLocaleString()} pts
                  </span>

                  {memberRoleLabel && (
                    <span
                      className={`px-1.5 py-[1px] rounded text-[9px] font-black leading-tight shrink-0 ${cardTheme.rolePill}`}
                    >
                      {memberRoleLabel}
                    </span>
                  )}

                  <span
                    className={`px-2 py-[2px] rounded-lg text-[9.5px] font-black inline-flex items-center gap-1 shadow-xs shrink-0 leading-tight ${cardTheme.actionButton}`}
                  >
                    <Trophy className="w-2.5 h-2.5 shrink-0" />
                    <span>{isOwnProfile ? 'Details' : 'View / Join'}</span>
                  </span>
                </div>
              </div>

              {/* FAR RIGHT: Large Prominent Rank Crest Badge (1st to 10th) */}
              <div className="relative z-10 shrink-0 flex items-center justify-center">
                {rankBadgeMeta.imageUrl ? (
                  <img
                    src={rankBadgeMeta.imageUrl}
                    alt={`Rank #${safeRank} ${rankBadgeMeta.label}`}
                    className={`w-14 h-14 sm:w-16 sm:h-16 object-contain ${rankBadgeMeta.glowClass}`}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                ) : (
                  <div
                    className={`w-13 h-13 rounded-xl border-2 flex flex-col items-center justify-center shadow-md ${rankBadgeMeta.bgClass} ${rankBadgeMeta.borderClass} ${rankBadgeMeta.textClass}`}
                  >
                    <span className="text-[11px] font-black leading-none tabular-nums">#{safeRank}</span>
                    <span className="text-[8px] font-bold uppercase tracking-wider mt-0.5">
                      {rankBadgeMeta.shortLabel}
                    </span>
                  </div>
                )}
              </div>
            </button>
          );
        })()}

        {/* 4. REAL-TIME RELATIONSHIP CARD (Opens Full Relationship Page for ALL Users) */}
        <div
          onClick={() => {
            soundEngine.playClick();
            setCurrentScreen('relationships');
          }}
          className="relative rounded-2xl p-3.5 overflow-hidden bg-gradient-to-r from-[#e0e7ff] via-[#ede9fe] to-[#dbeafe] border border-indigo-200/80 shadow-[0_2px_12px_rgba(99,102,241,0.06)] cursor-pointer active:scale-[0.99] transition"
          title="Open Relationship Page"
        >
          <div className="pointer-events-none absolute inset-0 opacity-20 flex items-end justify-center">
            <div className="w-32 h-24 bg-gradient-to-t from-indigo-400 to-transparent rounded-t-full" />
          </div>

          <div className="relative z-10 flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-extrabold text-[#111827]">Relationship</span>
              <span className="px-2 py-0.5 rounded-full bg-white/80 text-indigo-700 text-[10px] font-extrabold tabular-nums">
                {realRelationships.totalActiveCount} Active
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-[#4B5563]" />
          </div>

          <div className="relative z-10 grid grid-cols-4 gap-2 text-center">
            {/* Slot 1: Real Couple (CP) Slot */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playClick();
                setCurrentScreen('relationships');
              }}
              className="flex flex-col items-center cursor-pointer"
            >
              <div className="flex items-center justify-center -space-x-2">
                <img
                  src={displayUser.avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={displayUser.name}
                  className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-xs z-10"
                  referrerPolicy="no-referrer"
                />
                {realRelationships.cp ? (
                  <img
                    src={realRelationships.cp.partnerAvatar || DEFAULT_AVATAR_DATA_URI}
                    alt={realRelationships.cp.partnerName || 'CP'}
                    className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-xs z-20"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-white/95 border-2 border-indigo-100 shadow-xs flex items-center justify-center text-indigo-400 font-bold text-base z-20">
                    +
                  </div>
                )}
              </div>
              <span className="-mt-1.5 z-30 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#8b5cf6] to-[#a855f7] text-white text-[9.5px] font-extrabold shadow-2xs whitespace-nowrap">
                {realRelationships.cp
                  ? `Lv. ${realRelationships.cp.level || 1} Couple`
                  : 'Couple'}
              </span>
              {realRelationships.cp?.partnerName && (
                <span className="text-[9px] font-bold text-[#374151] truncate max-w-[68px] mt-0.5">
                  {realRelationships.cp.partnerName}
                </span>
              )}
            </div>

            {/* Slots 2, 3, 4: Real Bestu / Sister / Friend / Brother Slots (or empty + placeholder) */}
            {realRelationships.otherSlots.map((slot, idx) => {
              const relItem = slot.item;
              const partnerAvatar = relItem?.partnerAvatar || relItem?.avatar;
              const partnerName = relItem?.partnerName || relItem?.name;
              return (
                <div
                  key={relItem?.id || `empty-rel-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    setCurrentScreen('relationships');
                  }}
                  className="flex flex-col items-center cursor-pointer"
                >
                  {relItem ? (
                    <img
                      src={partnerAvatar || DEFAULT_AVATAR_DATA_URI}
                      alt={partnerName || slot.badgeLabel}
                      className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-white/90 border-2 border-dashed border-indigo-200 shadow-2xs flex items-center justify-center text-indigo-400 font-bold text-base">
                      +
                    </div>
                  )}
                  <span
                    className={`-mt-1.5 z-20 px-2 py-0.5 rounded-full bg-gradient-to-r ${
                      relItem ? slot.badgeGradient : 'from-slate-400 to-slate-500'
                    } text-white text-[9.5px] font-extrabold shadow-2xs whitespace-nowrap`}
                  >
                    {slot.badgeLabel}
                  </span>
                  {relItem && partnerName && (
                    <span className="text-[9px] font-bold text-[#374151] truncate max-w-[68px] mt-0.5">
                      {partnerName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. REAL-TIME GIFT WALL CARD (Shows ONLY the 3 Most Recently Lit-Up Real Gifts) */}
        <div
          onClick={() => {
            soundEngine.playClick();
            setIsGiftWallOpen(true);
          }}
          className="rounded-2xl p-3.5 bg-gradient-to-r from-[#d8f1fd] via-[#e2f5fe] to-[#d0effc] border border-sky-200/80 shadow-[0_2px_10px_rgba(14,165,233,0.05)] flex items-center justify-between cursor-pointer active:scale-[0.99] transition"
        >
          <div>
            <div className="text-[15px] font-extrabold text-[#111827]">Gift Wall</div>
            <div className="text-xs text-[#6B7280] mt-1 font-medium tabular-nums">
              Lit {realGiftWallStats.litCount}/{realGiftWallStats.totalCatalogSlots}
              {realGiftWallStats.totalReceivedCount > 0
                ? ` • Total ${realGiftWallStats.totalReceivedCount.toLocaleString()}`
                : ''}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {realGiftWallStats.recentLitGifts.length > 0 ? (
              realGiftWallStats.recentLitGifts.map((slot) => (
                <div
                  key={slot.id}
                  title={`${slot.name} (x${slot.count})`}
                  className="relative w-12 h-12 rounded-xl border border-amber-300 bg-slate-900/90 shadow-xs flex items-center justify-center overflow-hidden"
                >
                  {slot.imageUrl ? (
                    <img
                      src={slot.imageUrl}
                      alt={slot.name}
                      onError={() =>
                        setBrokenGiftWallIds((prev) =>
                          prev[slot.id] ? prev : { ...prev, [slot.id]: true }
                        )
                      }
                      className="w-10 h-10 object-contain"
                    />
                  ) : slot.videoUrl ? (
                    <video
                      src={slot.videoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="auto"
                      onError={() =>
                        setBrokenGiftWallIds((prev) =>
                          prev[slot.id] ? prev : { ...prev, [slot.id]: true }
                        )
                      }
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : null}
                  <span className="absolute bottom-0 right-0 px-1 rounded-tl-md bg-amber-500 text-white text-[8px] font-black tabular-nums leading-tight">
                    x{slot.count}
                  </span>
                </div>
              ))
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-white/75 border border-sky-200 text-[10.5px] font-bold text-sky-800/80">
                No gifts lit yet
              </span>
            )}
          </div>
        </div>

        {/* 6. REAL-TIME MEDAL WALL CARD */}
        <div
          onClick={() => {
            soundEngine.playClick();
            setIsMedalWallOpen(true);
          }}
          className="rounded-2xl p-3.5 bg-gradient-to-r from-[#fae8d4] via-[#fdf0e1] to-[#f7e2ca] border border-amber-200/80 shadow-[0_2px_10px_rgba(217,119,6,0.05)] flex items-center justify-between cursor-pointer active:scale-[0.99] transition"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-extrabold text-[#111827]">Medal Wall</span>
              <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-800 bg-slate-400/25 border border-slate-400/40 px-2 py-0.5 rounded-full">
                <span>✪</span>
                <span className="tabular-nums">{realMedalsList.length}</span>
              </div>
            </div>
            <div className="text-xs text-[#6B7280] mt-1 font-medium tabular-nums">
              Collected {realMedalsList.length}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {realMedalsList.length > 0 ? (
              realMedalsList.slice(0, 3).map((medal) => (
                <div
                  key={medal.id}
                  title={medal.name}
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${
                    medal.bg || 'from-amber-400 via-yellow-500 to-amber-700'
                  } border-2 ${
                    medal.ring || 'border-amber-200'
                  } shadow-xs flex items-center justify-center text-lg overflow-hidden`}
                >
                  {medal.imageUrl ? (
                    <img
                      src={medal.imageUrl}
                      alt={medal.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{medal.icon}</span>
                  )}
                </div>
              ))
            ) : (
              <span className="text-[11px] font-semibold text-amber-900/60">
                No medals yet
              </span>
            )}
          </div>
        </div>

        {/* 7. REAL-TIME PROFILE INFO CARD (Zodiac, Birthday & Bio from User Profile) */}
        <div
          onClick={() => {
            if (isOwnProfile) {
              soundEngine.playClick();
              setIsEditModalOpen(true);
            }
          }}
          className={`bg-white rounded-2xl p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] border border-slate-100 space-y-3.5 transition ${
            isOwnProfile ? 'cursor-pointer hover:border-pink-200' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-extrabold text-[#111827]">Profile</h2>
            {isOwnProfile && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  setIsEditModalOpen(true);
                }}
                className="text-xs font-bold text-pink-600 hover:text-pink-700 flex items-center space-x-1 px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 transition active:scale-95 cursor-pointer"
              >
                <Pencil className="w-3 h-3 stroke-[2.5]" />
                <span>Edit</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-3 text-[#1F2937]">
            <span className="w-5 h-5 text-[#9CA3AF] shrink-0 flex items-center justify-center text-base font-serif">
              {getZodiacSymbol(realZodiacText)}
            </span>
            <span className="text-sm font-medium">
              {realZodiacText || 'Zodiac not set'}
            </span>
          </div>

          <div className="flex items-center space-x-3 text-[#1F2937]">
            <span className="w-5 h-5 text-[#9CA3AF] shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4.5 h-4.5"
              >
                <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
                <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
                <path d="M2 21h20" />
                <path d="M7 8v3" />
                <path d="M12 8v3" />
                <path d="M17 8v3" />
                <path d="M7 4h.01" />
                <path d="M12 4h.01" />
                <path d="M17 4h.01" />
              </svg>
            </span>
            <span className="text-sm font-medium tabular-nums">
              {realBirthdayText || 'Birthday not set'}
            </span>
          </div>

          {displayUser.bio && (
            <div className="pt-1 border-t border-slate-100 text-xs text-[#4B5563]">
              {displayUser.bio}
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* FIXED BOTTOM ACTION BAR: [Follow User Icon] + [Cyan Chat Pill]      */}
      {/* =================================================================== */}
      {!isOwnProfile && (
        <div className="fixed bottom-0 left-0 right-0 z-50 max-w-md mx-auto px-4 py-2.5 bg-gradient-to-t from-[#f4f6f9] via-[#f4f6f9]/95 to-transparent flex items-center gap-3">
          {showFollowBackBtn ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                followUser(displayUser.id, displayUser);
              }}
              title={`Follow Back ${displayUser.name}`}
              className="h-12 px-4 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-extrabold text-[13.5px] shadow-[0_6px_18px_rgba(99,102,241,0.34)] flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
              <span>Follow Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (isFollowed) {
                  unfollowUser(displayUser.id);
                } else {
                  followUser(displayUser.id, displayUser);
                }
              }}
              title={isFollowed ? (isFriend ? 'Friends' : 'Following') : 'Follow User'}
              className={`w-12 h-12 rounded-full border shadow-md flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer ${
                isFollowed
                  ? 'bg-white border-slate-200 text-[#111827]'
                  : 'bg-white border-cyan-300 text-[#0284c7]'
              }`}
            >
              {isFollowed ? (
                <UserCheck className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <UserPlus className="w-5 h-5 stroke-[2.2]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              startDirectChatWithUser(displayUser);
            }}
            className="flex-1 h-12 rounded-full bg-[#00e5ff] hover:bg-[#00d5ee] text-[#0F172A] font-extrabold text-[15px] shadow-[0_6px_20px_rgba(0,229,255,0.35)] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
          >
            <span className="w-6 h-6 rounded-full border-2 border-[#0F172A] flex items-center justify-center text-[11px] font-black leading-none">
              ❝
            </span>
            <span>Chat</span>
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* JOINED ROOMS / FOLLOWED ROOMS REAL-TIME MODAL                       */}
      {/* =================================================================== */}
      {roomsListModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in"
          onClick={() => setRoomsListModalMode(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-4 shadow-2xl flex flex-col max-h-[75vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="text-sm font-black text-[#0F172A]">
                {roomsListModalMode === 'joined'
                  ? `Joined Rooms (${joinedRoomsCount})`
                  : `Followed Rooms (${followedRoomsCount})`}
              </div>
              <button
                type="button"
                onClick={() => setRoomsListModalMode(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 py-2.5">
              {modalRoomsList.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <Trophy className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">
                    No {roomsListModalMode} rooms yet
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    Rooms appear here in real time when {displayUser.name} joins or follows a chatroom.
                  </p>
                </div>
              ) : (
                modalRoomsList.map((rm) => (
                  <div
                    key={rm.id}
                    onClick={() => {
                      setRoomsListModalMode(null);
                      enterRoom(rm);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-sky-50/70 border border-slate-200/80 cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RoomLevelEmblem
                        level={computeEffectiveRoomLevel(rm)}
                        size={42}
                        showLabel={true}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {rm.title}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold">
                          LV.{computeEffectiveRoomLevel(rm)} • {rm.onlineCount || 0} online
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#00e5ff] text-slate-950 text-[10px] font-black shrink-0">
                      Enter ➔
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* REAL-TIME RELATIONSHIP LISTS MODAL (Accessible to ALL Users)        */}
      {/* =================================================================== */}
      {isRelationshipModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsRelationshipModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-4 shadow-2xl flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="min-w-0 pr-2">
                <div className="text-sm font-black text-[#0F172A] flex items-center gap-1.5 truncate">
                  <Heart className="w-4 h-4 text-rose-500 fill-rose-500 shrink-0" />
                  <span className="truncate">{displayUser.name}&apos;s Relationships</span>
                </div>
                <div className="text-[10.5px] font-bold text-slate-500 mt-0.5 tabular-nums">
                  {realRelationships.totalActiveCount} Active Relationships
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setIsRelationshipModalOpen(false);
                      setCurrentScreen('relationships');
                    }}
                    className="px-2.5 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#EC4899] text-white text-[10px] font-black shadow-xs active:scale-95 transition cursor-pointer"
                  >
                    Manage / + Add
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsRelationshipModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2.5 border-b border-slate-100">
              {(
                [
                  {
                    id: 'all',
                    label: `All (${realRelationships.totalActiveCount})`,
                  },
                  {
                    id: 'cp',
                    label: `Couple (${realRelationships.cp ? 1 : 0}/1)`,
                  },
                  {
                    id: 'bestu',
                    label: `Bestu (${realRelationships.bestu.length}/1)`,
                  },
                  {
                    id: 'sister',
                    label: `Sister (${realRelationships.sisters.length}/5)`,
                  },
                  {
                    id: 'brother',
                    label: `Brother (${realRelationships.brothers.length}/5)`,
                  },
                  {
                    id: 'homie',
                    label: `Friend (${realRelationships.homies.length}/10)`,
                  },
                ] as const
              ).map((tab) => {
                const isActive = relationshipModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRelationshipModalTab(tab.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold whitespace-nowrap transition cursor-pointer tabular-nums ${
                      isActive
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Filtered Relationship Members List */}
            <div className="flex-1 overflow-y-auto space-y-2 py-2.5">
              {(() => {
                const filteredEntries = realRelationships.allMembers.filter((entry) => {
                  if (relationshipModalTab === 'all') return true;
                  return entry.item.category === relationshipModalTab;
                });

                if (filteredEntries.length === 0) {
                  return (
                    <div className="py-10 text-center space-y-2">
                      <Heart className="w-7 h-7 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-700">
                        No members in this relationship list yet
                      </p>
                      <p className="text-[10.5px] text-slate-500 max-w-[230px] mx-auto">
                        Real-time relationships added by {displayUser.name} appear here with their list category.
                      </p>
                      {isOwnProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setIsRelationshipModalOpen(false);
                            setCurrentScreen('relationships');
                          }}
                          className="mt-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#EC4899] text-white text-[11px] font-black shadow-xs cursor-pointer"
                        >
                          + Add Relationship
                        </button>
                      )}
                    </div>
                  );
                }

                return filteredEntries.map((entry) => {
                  const rel = entry.item;
                  const partnerId = rel.partnerId || '';
                  const partnerName =
                    rel.category === 'cp'
                      ? rel.partnerName || rel.name || 'Partner'
                      : rel.name || rel.partnerName || 'Partner';
                  const partnerAvatar =
                    (rel.category === 'cp'
                      ? rel.partnerAvatar || rel.avatar
                      : rel.avatar || rel.partnerAvatar) || DEFAULT_AVATAR_DATA_URI;
                  const partnerUniqueId =
                    rel.uniqueId || partnerId.replace('user-', '').slice(0, 8) || '78350001';

                  return (
                    <div
                      key={`${rel.category}-${rel.id}-${partnerId}`}
                      onClick={() => {
                        if (!partnerId) return;
                        soundEngine.playClick();
                        setIsRelationshipModalOpen(false);
                        openUserProfile({
                          id: partnerId,
                          name: partnerName,
                          username: partnerName,
                          avatar: partnerAvatar,
                          uniqueId: partnerUniqueId,
                          level: rel.level || 1,
                          vipTier: 'none',
                          coins: 0,
                          diamonds: 0,
                          earningsBalance: 0,
                          followersCount: 0,
                          followingCount: 0,
                          friendsCount: 0,
                          charisma: 0,
                          contribution: 0,
                          bio: '',
                          gender: 'female',
                          state: 'India',
                          badges: [],
                        });
                      }}
                      className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 cursor-pointer transition active:scale-98"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <img
                          src={partnerAvatar}
                          alt={partnerName}
                          className="w-11 h-11 rounded-full object-cover border-2 border-indigo-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-slate-900 truncate max-w-[130px]">
                              {partnerName}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full bg-gradient-to-r ${entry.badgeGradient} text-white text-[9px] font-black shadow-2xs`}
                            >
                              {entry.badgeLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] font-semibold text-slate-500">
                            <span className="tabular-nums">ID: {partnerUniqueId}</span>
                            <span>•</span>
                            <span className="text-indigo-600 font-bold">{entry.listName}</span>
                            {typeof rel.intimacy === 'number' && rel.intimacy > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-rose-500 font-bold tabular-nums">
                                  💖 {rel.intimacy.toLocaleString()}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black shrink-0">
                        Visit ➔
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SOCIAL HUB POPUP MODAL (Owner Only)                                 */}
      {/* =================================================================== */}
      {isOwnProfile && isSocialModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in"
          onClick={() => setIsSocialModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-4 shadow-[0_20px_50px_rgba(15,23,42,0.16)] flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <Users className="w-4 h-4 text-[#6366F1]" />
                <span>{displayUser.name}&apos;s Social Hub</span>
              </div>
              <button
                type="button"
                onClick={() => setIsSocialModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 my-3 p-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0]">
              {(
                [
                  { id: 'friends', label: `Friends (${friendsCount})` },
                  { id: 'following', label: `Following (${followingCount})` },
                  { id: 'followers', label: `Followers (${followersCount})` },
                ] as const
              ).map((tab) => {
                const isActive = socialModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      if (tab.id === 'followers') {
                        if (unseenFollowerIds.length > 0) {
                          setSessionNewFollowerIds((prev) =>
                            Array.from(new Set([...prev, ...unseenFollowerIds]))
                          );
                        }
                        void markFollowersAsSeen();
                      }
                      setSocialModalTab(tab.id);
                    }}
                    className={`relative py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer tabular-nums flex items-center justify-center gap-1 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'followers' && unseenFollowersCount > 0 && !isActive && (
                      <span className="inline-flex items-center justify-center min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[8.5px] font-black leading-none">
                        {unseenFollowersCount > 99 ? '99+' : unseenFollowersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {isLoadingSocial ? (
                <div className="py-14 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#6366F1] animate-spin mx-auto" />
                  <p className="text-xs font-bold text-[#64748B]">Syncing live with cloud...</p>
                </div>
              ) : socialUsersList.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Users className="w-8 h-8 text-[#CBD5E1] mx-auto" />
                  <p className="text-xs font-bold text-[#0F172A]">No {socialModalTab} yet</p>
                  <p className="text-[10px] text-[#64748B] max-w-xs mx-auto">
                    Users appear here in real time as soon as someone follows!
                  </p>
                </div>
              ) : (
                socialUsersList.map((targetUser) => {
                  const targetIsSelf = targetUser.id === user.id;
                  const isTargetFollowed = followingIds.includes(targetUser.id);
                  const isTargetFriend = friendIds.includes(targetUser.id);
                  const isNewFollower =
                    socialModalTab === 'followers' &&
                    (sessionNewFollowerIds.includes(targetUser.id) ||
                      unseenFollowerIds.includes(targetUser.id));
                  const targetPresence = targetIsSelf
                    ? { isOnline: true, compactLabel: 'Online' }
                    : getUserPresence(targetUser);
                  return (
                    <div
                      key={targetUser.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setIsSocialModalOpen(false);
                        openUserProfile(targetUser);
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-2xl border transition cursor-pointer active:scale-98 ${
                        isNewFollower
                          ? 'bg-indigo-50/75 hover:bg-indigo-50 border-indigo-300/90 shadow-[0_2px_10px_rgba(99,102,241,0.12)]'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0 pr-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setIsSocialModalOpen(false);
                            openUserProfile(targetUser);
                          }}
                          title={`Open ${targetUser.name}'s profile`}
                          className="relative shrink-0 rounded-full cursor-pointer active:scale-95 transition"
                        >
                          <img
                            src={targetUser.avatar}
                            alt={targetUser.name}
                            className={`w-10 h-10 rounded-full object-cover border-2 shrink-0 ${
                              isNewFollower ? 'border-rose-400' : 'border-[#E2E8F0]'
                            }`}
                            referrerPolicy="no-referrer"
                          />
                          <span
                            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                              targetPresence.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h4 className="text-xs font-bold text-[#0F172A] truncate">
                              {targetUser.name}
                            </h4>
                            {isNewFollower && (
                              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black uppercase tracking-wide shrink-0">
                                NEW
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#6366F1] font-semibold truncate block">
                            {isNewFollower ? 'Followed you • Tap DP to view' : `@${targetUser.username}`}
                          </span>
                          <span
                            className={`text-[9.5px] font-medium truncate block ${
                              targetPresence.isOnline ? 'text-emerald-600' : 'text-[#64748B]'
                            }`}
                          >
                            {targetPresence.compactLabel}
                          </span>
                        </div>
                      </div>

                      <div
                        className="flex items-center space-x-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!targetIsSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                if (isTargetFollowed) unfollowUser(targetUser.id);
                                else followUser(targetUser.id, targetUser);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer transition active:scale-90 ${
                                isTargetFollowed
                                  ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#1E293B]'
                                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                              }`}
                            >
                              {isTargetFollowed
                                ? isTargetFriend
                                  ? 'Friends'
                                  : 'Following'
                                : socialModalTab === 'followers'
                                ? 'Follow Back'
                                : '+ Follow'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsSocialModalOpen(false);
                                startDirectChatWithUser(targetUser);
                              }}
                              className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-600 cursor-pointer transition active:scale-90"
                              title="Message User"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setIsSocialModalOpen(false);
                            openUserProfile(targetUser);
                          }}
                          className="px-2 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-[#6366F1] cursor-pointer transition active:scale-90 flex items-center space-x-0.5"
                        >
                          <span>Visit</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* GIFT WALL MODAL */}
      <GiftWallModal
        isOpen={isGiftWallOpen}
        onClose={() => setIsGiftWallOpen(false)}
        userName={displayUser.name}
        userAvatar={displayUser.avatar}
        giftWall={displayUser.giftWall}
      />

      {/* REAL-TIME MEDAL WALL MODAL */}
      {isMedalWallOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsMedalWallOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-amber-200/80 max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#fae8d4] via-[#fdf0e1] to-[#f7e2ca] border-b border-amber-200/80 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-[#111827]">Medal Wall</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-800 bg-slate-400/25 border border-slate-400/40 px-2 py-0.5 rounded-full tabular-nums">
                    <span>✪</span>
                    <span>{realMedalsList.length}</span>
                  </span>
                </div>
                <p className="text-[11px] text-[#6B7280] font-medium mt-0.5">
                  {displayUser.name}&apos;s received medals • Auto-updated live
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMedalWallOpen(false)}
                className="w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#334155] flex items-center justify-center shadow-xs cursor-pointer"
                aria-label="Close Medal Wall"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {realMedalsList.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-14 h-14 mx-auto rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-2xl opacity-75">
                    🏅
                  </div>
                  <p className="text-sm font-extrabold text-[#111827]">No medals received yet</p>
                  <p className="text-xs text-[#6B7280] max-w-[260px] mx-auto leading-relaxed">
                    Jab bhi medal receive hoga (events, store ya official awards se), wo yahan automatic add ho jayega.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {realMedalsList.map((medal) => (
                    <div
                      key={medal.id}
                      className="rounded-2xl p-2.5 bg-gradient-to-b from-amber-50/80 to-white border border-amber-200/70 flex flex-col items-center text-center shadow-2xs"
                    >
                      <div
                        className={`w-12 h-12 rounded-full bg-gradient-to-br ${
                          medal.bg || 'from-amber-400 via-yellow-500 to-amber-700'
                        } border-2 ${
                          medal.ring || 'border-amber-200'
                        } shadow-xs flex items-center justify-center text-xl overflow-hidden`}
                      >
                        {medal.imageUrl ? (
                          <img
                            src={medal.imageUrl}
                            alt={medal.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{medal.icon}</span>
                        )}
                      </div>
                      <span className="mt-2 text-[11px] font-extrabold text-[#111827] leading-tight line-clamp-2">
                        {medal.name}
                      </span>
                      {medal.source && (
                        <span className="mt-0.5 text-[9.5px] font-semibold text-amber-800/80 truncate max-w-full">
                          {medal.source}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {isOwnProfile && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
        />
      )}

      {/* AVATAR CUSTOMIZATION MODAL */}
      {isOwnProfile && (
        <AvatarCustomizationModal
          isOpen={isAvatarCustomizationOpen}
          onClose={() => setIsAvatarCustomizationOpen(false)}
        />
      )}

      {/* PUBLIC / OWN TEAM DETAILS & JOIN TEAM POPUP */}
      <TeamDetailModal
        isOpen={selectedTournamentTeamId !== null}
        teamId={selectedTournamentTeamId}
        onClose={() => setSelectedTournamentTeamId(null)}
      />
    </div>
  );
};