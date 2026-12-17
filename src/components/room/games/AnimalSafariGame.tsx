import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Gem,
  Trophy,
  RotateCcw,
  Clock,
  Flame,
  Volume2,
  VolumeX,
  HelpCircle,
  Crown,
  Star,
  Plus,
  X,
  Gamepad2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../../context/AppContext';
import { soundEngine } from '../../../utils/soundEffects';
import {
  CRAZY_ZOO_SYMBOL_ASSETS,
  SafeAssetImage,
  preloadChatzoAssets,
} from '../../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../../utils/chatzoWalletSync';
import {
  calculateAnimalSafariPayout,
  clampPayoutToRoundCap,
  ensureGameWinControllerSubscribed,
  getSharedRoomRoundId,
  lockAndResolveAnimalSafariRound,
  normalizeSafariBetsMap,
  preloadUserDailyGameStats,
  RealGameWinnerEntry,
  recordGameRoundSettlement,
  submitSharedRoundBet,
  subscribeToRealDailyGameWinners,
  subscribeToRoomGameBroadcast,
} from '../../../services/gameWinControllerService';

export const SafariAnimalSvg: React.FC<{ animalId: string; className?: string }> = ({ animalId, className }) => {
  switch (animalId) {
    case 'rabbit':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="rab-body" x1="50" y1="20" x2="50" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient id="rab-ear" x1="50" y1="0" x2="50" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>
          <path d="M30 45 C25 15, 38 5, 43 25 L45 50 Z" fill="url(#rab-ear)" stroke="#475569" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M34 35 C32 20, 38 12, 40 28 Z" fill="#F472B6" opacity="0.85" />
          <path d="M70 45 C75 15, 62 5, 57 25 L55 50 Z" fill="url(#rab-ear)" stroke="#475569" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M66 35 C68 20, 62 12, 60 28 Z" fill="#F472B6" opacity="0.85" />
          <path d="M25 50 C20 75, 35 90, 50 90 C65 90, 80 75, 75 50 C70 30, 30 30, 25 50 Z" fill="url(#rab-body)" stroke="#475569" strokeWidth="3" />
          <ellipse cx="50" cy="68" rx="18" ry="14" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="38" cy="52" r="5" fill="#1E293B" />
          <circle cx="36.5" cy="50.5" r="1.5" fill="#FFFFFF" />
          <circle cx="62" cy="52" r="5" fill="#1E293B" />
          <circle cx="60.5" cy="50.5" r="1.5" fill="#FFFFFF" />
          <path d="M46 63 L54 63 L50 69 Z" fill="#EC4899" />
          <path d="M50 69 L50 76 M44 74 Q50 78, 56 74" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <rect x="46.5" y="76" width="7" height="6" rx="1" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="50" y1="76" x2="50" y2="82" stroke="#CBD5E1" strokeWidth="1" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="cat-body" x1="50" y1="20" x2="50" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path d="M26 40 L18 16 L42 32 Z" fill="url(#cat-body)" stroke="#7C2D12" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M28 36 L23 22 L38 31 Z" fill="#FBCFE8" opacity="0.9" />
          <path d="M74 40 L82 16 L58 32 Z" fill="url(#cat-body)" stroke="#7C2D12" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M72 36 L77 22 L62 31 Z" fill="#FBCFE8" opacity="0.9" />
          <path d="M22 45 C18 68, 30 88, 50 88 C70 88, 82 68, 78 45 C74 28, 26 28, 22 45 Z" fill="url(#cat-body)" stroke="#7C2D12" strokeWidth="3" />
          <path d="M35 32 Q50 26, 65 32 L60 48 Q50 42, 40 48 Z" fill="#FFEDD5" opacity="0.85" />
          <path d="M36 60 Q50 52, 64 60 C70 75, 60 85, 50 85 C40 85, 30 75, 36 60 Z" fill="#FFFBEB" />
          <ellipse cx="38" cy="52" rx="6" ry="5" fill="#10B981" stroke="#065F46" strokeWidth="1.5" />
          <ellipse cx="38" cy="52" rx="2" ry="4" fill="#022C22" />
          <circle cx="36.5" cy="50" r="1.2" fill="#FFFFFF" />
          <ellipse cx="62" cy="52" rx="6" ry="5" fill="#10B981" stroke="#065F46" strokeWidth="1.5" />
          <ellipse cx="62" cy="52" rx="2" ry="4" fill="#022C22" />
          <circle cx="60.5" cy="50" r="1.2" fill="#FFFFFF" />
          <polygon points="47,63 53,63 50,67" fill="#F43F5E" />
          <path d="M50 67 L50 72 M42 68 L26 66 M42 72 L24 73 M58 68 L74 66 M58 72 L76 73" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'dog':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="dog-ear" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <path d="M28 40 C15 45, 12 72, 28 80 C36 84, 38 65, 36 50 Z" fill="url(#dog-ear)" stroke="#78350F" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M72 40 C85 45, 88 72, 72 80 C64 84, 62 65, 64 50 Z" fill="url(#dog-ear)" stroke="#78350F" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M26 42 C20 70, 34 88, 50 88 C66 88, 80 70, 74 42 C70 24, 30 24, 26 42 Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="3" />
          <circle cx="39" cy="50" r="5.5" fill="#1E293B" />
          <circle cx="37.5" cy="48.5" r="1.8" fill="#FFFFFF" />
          <circle cx="61" cy="50" r="5.5" fill="#1E293B" />
          <circle cx="59.5" cy="48.5" r="1.8" fill="#FFFFFF" />
          <ellipse cx="50" cy="65" rx="16" ry="13" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
          <path d="M43 59 C43 56, 57 56, 57 59 C57 63, 43 63, 43 59 Z" fill="#0F172A" />
          <path d="M50 63 L50 72 Q50 78, 50 78" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M45 74 C45 74, 45 84, 50 84 C55 84, 55 74, 55 74 Z" fill="#F43F5E" stroke="#BE123C" strokeWidth="1.5" />
        </svg>
      );
    case 'sheep':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M30 38 C15 32, 12 55, 26 58 C30 59, 34 50, 28 45 C22 40, 26 36, 32 38 Z" fill="#92400E" stroke="#451A03" strokeWidth="2" strokeLinejoin="round" />
          <path d="M70 38 C85 32, 88 55, 74 58 C70 59, 66 50, 72 45 C78 40, 74 36, 68 38 Z" fill="#92400E" stroke="#451A03" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="50" cy="30" r="18" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.5" />
          <circle cx="38" cy="34" r="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="62" cy="34" r="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="28" cy="44" r="11" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="72" cy="44" r="11" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <ellipse cx="50" cy="58" rx="22" ry="19" fill="#FDE68A" stroke="#B45309" strokeWidth="2.5" />
          <circle cx="41" cy="54" r="4" fill="#1C1917" />
          <circle cx="39.8" cy="52.8" r="1.2" fill="#FFFFFF" />
          <circle cx="59" cy="54" r="4" fill="#1C1917" />
          <circle cx="57.8" cy="52.8" r="1.2" fill="#FFFFFF" />
          <path d="M46 66 Q50 70, 54 66 Q54 72, 50 74 Q46 72, 46 66 Z" fill="#B45309" />
          <path d="M50 74 L50 80" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'dolphin':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="dol-grad" x1="20" y1="20" x2="80" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <path d="M15 70 C35 75, 60 55, 82 30 C88 23, 75 25, 70 30 C50 50, 30 60, 15 70 Z" fill="url(#dol-grad)" stroke="#0369A1" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M52 46 C50 35, 58 32, 62 42 Z" fill="#0284C7" stroke="#0369A1" strokeWidth="2" />
          <path d="M82 30 C90 22, 95 18, 92 25 C88 32, 85 35, 82 30 Z" fill="url(#dol-grad)" stroke="#0369A1" strokeWidth="2" />
          <path d="M82 30 C88 38, 92 45, 88 40 C85 35, 84 32, 82 30 Z" fill="url(#dol-grad)" stroke="#0369A1" strokeWidth="2" />
          <path d="M25 67 C40 68, 58 55, 72 40 C65 52, 45 62, 25 67 Z" fill="#E0F2FE" opacity="0.65" />
          <circle cx="30" cy="52" r="3" fill="#0F172A" />
          <circle cx="29" cy="51" r="1" fill="#FFFFFF" />
          <path d="M18 64 Q24 66, 28 62" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'panda':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="12" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <circle cx="68" cy="32" r="12" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <circle cx="50" cy="54" r="28" fill="#F8FAFC" stroke="#64748B" strokeWidth="3" />
          <ellipse cx="38" cy="50" rx="10" ry="12" transform="rotate(-25 38 50)" fill="#1E293B" />
          <circle cx="36" cy="48" r="4.5" fill="#FFFFFF" />
          <circle cx="35" cy="47" r="2" fill="#0F172A" />
          <ellipse cx="62" cy="50" rx="10" ry="12" transform="rotate(25 62 50)" fill="#1E293B" />
          <circle cx="64" cy="48" r="4.5" fill="#FFFFFF" />
          <circle cx="65" cy="47" r="2" fill="#0F172A" />
          <ellipse cx="50" cy="65" rx="7" ry="5" fill="#1E293B" />
          <path d="M50 70 L50 76 M44 75 Q50 80, 56 75" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'eagle':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M30 65 C25 80, 40 92, 50 92 C60 92, 75 80, 70 65 C65 55, 35 55, 30 65 Z" fill="#78350F" stroke="#451A03" strokeWidth="2.5" />
          <path d="M32 55 C26 35, 40 22, 52 22 C68 22, 74 38, 70 55 C65 62, 35 62, 32 55 Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="2.5" />
          <path d="M52 46 L76 50 L64 64 L50 56 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="38,36 48,34 44,44" fill="#0F172A" />
          <circle cx="43" cy="38" r="2.5" fill="#EF4444" />
          <circle cx="42" cy="37" r="1" fill="#FFFFFF" />
          <path d="M36 34 L50 34" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'lion':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="lion-mane" x1="50" y1="10" x2="50" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#9A3412" />
            </linearGradient>
            <linearGradient id="lion-face" x1="50" y1="35" x2="50" y2="85" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <path d="M50 10 C20 10, 10 35, 12 55 C10 75, 30 90, 50 90 C70 90, 90 75, 88 55 C90 35, 80 10, 50 10 Z" fill="url(#lion-mane)" stroke="#7C2D12" strokeWidth="3" />
          <circle cx="28" cy="35" r="9" fill="#D97706" stroke="#7C2D12" strokeWidth="2" />
          <circle cx="72" cy="35" r="9" fill="#D97706" stroke="#7C2D12" strokeWidth="2" />
          <path d="M26 48 C22 72, 36 84, 50 84 C64 84, 78 72, 74 48 C70 34, 30 34, 26 48 Z" fill="url(#lion-face)" stroke="#B45309" strokeWidth="2.5" />
          <ellipse cx="50" cy="67" rx="16" ry="12" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M33 46 Q38 42, 43 46 Q38 50, 33 46 Z" fill="#1C1917" />
          <path d="M57 46 Q62 42, 67 46 Q62 50, 57 46 Z" fill="#1C1917" />
          <path d="M31 43 L45 45" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M69 43 L55 45" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="44,60 56,60 50,68" fill="#451A03" />
          <path d="M50 68 L50 77 M42 74 Q50 80, 58 74" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
};

export const SafariHeaderLionEmblem: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="hdr-lion" x1="50" y1="0" x2="50" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="50%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="46" fill="url(#hdr-lion)" stroke="#FEF08A" strokeWidth="4" />
    <path d="M50 20 C32 20, 26 36, 28 50 C26 64, 38 76, 50 76 C62 76, 74 64, 72 50 C74 36, 68 20, 50 20 Z" fill="#78350F" />
    <circle cx="50" cy="52" r="20" fill="#F59E0B" stroke="#D97706" strokeWidth="2" />
    <polygon points="45,46 55,46 50,54" fill="#291104" />
    <path d="M38 42 L45 44 M62 42 L55 44" stroke="#291104" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M50 54 L50 62 M44 60 Q50 65, 56 60" stroke="#291104" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const SAFARI_ANIMAL_IMAGES: Record<string, string> = {
  rabbit: '/assets/games/crazy-zoo/rabbit.png',
  cat: '/assets/games/crazy-zoo/cat.png',
  dog: '/assets/games/crazy-zoo/dog.png',
  sheep: '/assets/games/crazy-zoo/sheep.png',
  dolphin: '/assets/games/crazy-zoo/dolphin.png',
  panda: '/assets/games/crazy-zoo/panda.png',
  eagle: '/assets/games/crazy-zoo/eagle.png',
  lion: '/assets/games/crazy-zoo/lion.png',
};

const SAFARI_ANIMAL_FALLBACK_IMAGES: Record<string, string> = {
  rabbit: '/assets/aistudio/RABBIT_f4baa04a.png',
  cat: '/assets/aistudio/CAT_e6f079c6.png',
  dog: '/assets/aistudio/DOG_4ff2fb0a.png',
  sheep: '/assets/aistudio/SHEEP_2ac57312.png',
  dolphin: '/assets/aistudio/DOLPHIN_eab5cbe9.png',
  panda: '/assets/aistudio/PANDA_59682f26.png',
  eagle: '/assets/aistudio/EAGLE_a23aaac1.png',
  lion: '/assets/aistudio/LION_59d04c05.png',
};

export const SafariAnimalIcon: React.FC<{
  animalId: string;
  alt?: string;
  className?: string;
  isHeaderEmblem?: boolean;
}> = ({ animalId, alt, className = '', isHeaderEmblem = false }) => {
  const primarySrc = SAFARI_ANIMAL_IMAGES[animalId];
  const secondarySrc = SAFARI_ANIMAL_FALLBACK_IMAGES[animalId];
  const fallbackNode = isHeaderEmblem ? (
    <SafariHeaderLionEmblem className={`bg-transparent ${className}`} />
  ) : (
    <SafariAnimalSvg animalId={animalId} className={`bg-transparent ${className}`} />
  );

  return (
    <SafeAssetImage
      src={primarySrc}
      fallbackSrc={secondarySrc}
      fallbackNode={fallbackNode}
      alt={alt || animalId}
      draggable={false}
      className={`bg-transparent object-contain select-none pointer-events-none ${className}`}
    />
  );
};

export interface SafariAnimal {
  id: string;
  name: string;
  hindiName: string;
  emoji: string;
  image: string;
  multiplier: number;
  position: 'top' | 'bottom';
  badgeColor: string;
  glowColor: string;
}

// Exactly 8 Animals: Top 4 (All x5) & Bottom 4 (x10, x15, x25, x45)
export const SAFARI_ANIMALS: SafariAnimal[] = [
  // --- TOP ROW (4 Animals - All x5 Multiplier) ---
  {
    id: 'rabbit',
    name: 'Rabbit',
    hindiName: 'खरगोश',
    emoji: '🐰',
    image: '/assets/games/crazy-zoo/rabbit.png',
    multiplier: 5,
    position: 'top',
    badgeColor: 'from-[#FF8B2E] to-[#DF4D14]',
    glowColor: 'rgba(249,115,22,0.75)',
  },
  {
    id: 'cat',
    name: 'Cat',
    hindiName: 'बिल्ली',
    emoji: '🐱',
    image: '/assets/games/crazy-zoo/cat.png',
    multiplier: 5,
    position: 'top',
    badgeColor: 'from-[#FF8B2E] to-[#DF4D14]',
    glowColor: 'rgba(245,158,11,0.75)',
  },
  {
    id: 'dog',
    name: 'Dog',
    hindiName: 'कुत्ता',
    emoji: '🐶',
    image: '/assets/games/crazy-zoo/dog.png',
    multiplier: 5,
    position: 'top',
    badgeColor: 'from-[#FF8B2E] to-[#DF4D14]',
    glowColor: 'rgba(245,158,11,0.75)',
  },
  {
    id: 'sheep',
    name: 'Sheep',
    hindiName: 'भेड़',
    emoji: '🐑',
    image: '/assets/games/crazy-zoo/sheep.png',
    multiplier: 5,
    position: 'top',
    badgeColor: 'from-[#FF8B2E] to-[#DF4D14]',
    glowColor: 'rgba(245,158,11,0.75)',
  },

  // --- BOTTOM ROW (4 Animals - x10, x15, x25, x45 Multipliers) ---
  {
    id: 'dolphin',
    name: 'Dolphin',
    hindiName: 'डॉल्फ़िन',
    emoji: '🐬',
    image: '/assets/games/crazy-zoo/dolphin.png',
    multiplier: 10,
    position: 'bottom',
    badgeColor: 'from-[#FF8B2E] to-[#E04F16]',
    glowColor: 'rgba(234,88,12,0.75)',
  },
  {
    id: 'panda',
    name: 'Panda',
    hindiName: 'पांडा',
    emoji: '🐼',
    image: '/assets/games/crazy-zoo/panda.png',
    multiplier: 15,
    position: 'bottom',
    badgeColor: 'from-[#FF8B2E] to-[#D94A10]',
    glowColor: 'rgba(245,158,11,0.8)',
  },
  {
    id: 'eagle',
    name: 'Eagle',
    hindiName: 'बाज़',
    emoji: '🦅',
    image: '/assets/games/crazy-zoo/eagle.png',
    multiplier: 25,
    position: 'bottom',
    badgeColor: 'from-[#A855F7] to-[#7E22CE]',
    glowColor: 'rgba(147,51,234,0.85)',
  },
  {
    id: 'lion',
    name: 'Lion King',
    hindiName: 'बब्बर शेर',
    emoji: '🦁',
    image: '/assets/games/crazy-zoo/lion.png',
    multiplier: 45,
    position: 'bottom',
    badgeColor: 'from-[#FF942E] to-[#D9440C]',
    glowColor: 'rgba(251,191,36,0.95)',
  },
];

const CHIP_VALUES = [100, 500, 1000, 5000, 10000, 25000];
const SAVANNA_BG_URL = '/assets/aistudio/Gemini_Generated_Image_9937iy9937iy9937_d8bf0a37.png';

type GamePhase = 'betting' | 'racing' | 'result';
type LuckyWinType = 'top_all' | 'bottom_multi' | null;

interface SafariRankUser {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  coinsWon: number;
  vipTier: string;
  badge: string;
}

interface TopRewardDef {
  rank: number;
  coins: number;
  diamonds: number;
  title: string;
  badge: string;
  bgGradient: string;
  borderColor: string;
}

interface FloatingBetBurst {
  id: string;
  targetKey: string;
  amount: number;
}

const TOP_REWARDS: TopRewardDef[] = [
  {
    rank: 1,
    coins: 50000,
    diamonds: 500,
    title: 'Safari Monarch King',
    badge: '👑 1ST REWARD',
    bgGradient: 'from-amber-500 via-yellow-400 to-amber-600',
    borderColor: 'border-yellow-200',
  },
  {
    rank: 2,
    coins: 25000,
    diamonds: 250,
    title: 'Safari Grand Champion',
    badge: '🥈 2ND REWARD',
    bgGradient: 'from-slate-400 via-slate-200 to-slate-400',
    borderColor: 'border-slate-200',
  },
  {
    rank: 3,
    coins: 10000,
    diamonds: 100,
    title: 'Safari Bronze Master',
    badge: '🥉 3RD REWARD',
    bgGradient: 'from-amber-700 via-orange-600 to-amber-800',
    borderColor: 'border-amber-500',
  },
];

interface AnimalSafariGameProps {
  soundMuted: boolean;
  onClose?: () => void;
  onToggleSound?: () => void;
  onOpenRecharge?: () => void;
  onOpenOtherGames?: () => void;
}

export const AnimalSafariGame: React.FC<AnimalSafariGameProps> = ({
  soundMuted,
  onClose,
  onToggleSound,
  onOpenRecharge,
  onOpenOtherGames,
}) => {
  const { user, activeRoom, spendCoins, awardGameWin, sendRoomMessage, showToast } = useApp();
  const roomId = activeRoom?.id || 'global_lobby';
  const playableBalance = user.diamonds || 0;

  // Round State
  const [phase, setPhase] = useState<GamePhase>('betting');
  const [countdown, setCountdown] = useState<number>(15);
  const [roundNumber, setRoundNumber] = useState<number>(1280);
  const [selectedChip, setSelectedChip] = useState<number>(500);
  const [userBets, setUserBets] = useState<Record<string, number>>({});
  const [previousBets, setPreviousBets] = useState<Record<string, number>>({});
  const [highlightIndex, setHighlightIndex] = useState<number>(0);
  const [betBursts, setBetBursts] = useState<FloatingBetBurst[]>([]);

  // Multi-Open & Lucky Win State
  const [winningAnimals, setWinningAnimals] = useState<SafariAnimal[]>([]);
  const [luckyWinType, setLuckyWinType] = useState<LuckyWinType>(null);
  const [luckyWinAlertText, setLuckyWinAlertText] = useState<string | null>(null);

  // User Cumulative Coins Won (for Leaderboard)
  const [userSessionWinnings, setUserSessionWinnings] = useState<number>(0);
  const [dailyWinners, setDailyWinners] = useState<RealGameWinnerEntry[]>([]);
  const [claimedRewards, setClaimedRewards] = useState<Record<number, boolean>>({});

  // Leaderboard & Paytable Modal State
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [showPaytable, setShowPaytable] = useState<boolean>(false);

  const userBetsRef = useRef<Record<string, number>>({});
  const raceStepTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isMountedRef = useRef<boolean>(true);
  const roomIdRef = useRef<string>(roomId);
  const currentRoundIdRef = useRef<string>('');
  const lockedRoundCapRef = useRef<number>(0);
  roomIdRef.current = roomId;

  useEffect(() => {
    userBetsRef.current = userBets;
  }, [userBets]);

  useEffect(() => {
    isMountedRef.current = true;
    void preloadChatzoAssets(CRAZY_ZOO_SYMBOL_ASSETS);
    return () => {
      isMountedRef.current = false;
      if (raceStepTimeoutRef.current) clearTimeout(raceStepTimeoutRef.current);
      burstTimeoutsRef.current.forEach((t) => clearTimeout(t));
      burstTimeoutsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!isLeaderboardOpen && !showPaytable) return;
    const handleCloseSubModal = (e: Event) => {
      if (isLeaderboardOpen) {
        setIsLeaderboardOpen(false);
        e.preventDefault();
      } else if (showPaytable) {
        setShowPaytable(false);
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseSubModal);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseSubModal);
  }, [isLeaderboardOpen, showPaytable]);

  // Recent Winning History (Matches reference: Rabbit 5x, Dolphin 10x, Multi Top4, Panda 15x, etc.)
  const [recentHistory, setRecentHistory] = useState<{ animals: SafariAnimal[]; isLuckyWin: boolean }[]>([
    { animals: [SAFARI_ANIMALS[0]], isLuckyWin: false },
    { animals: [SAFARI_ANIMALS[4]], isLuckyWin: false },
    { animals: SAFARI_ANIMALS.slice(0, 4), isLuckyWin: true },
    { animals: [SAFARI_ANIMALS[5]], isLuckyWin: false },
    { animals: [SAFARI_ANIMALS[2]], isLuckyWin: false },
    { animals: [SAFARI_ANIMALS[6]], isLuckyWin: false },
    { animals: [SAFARI_ANIMALS[7]], isLuckyWin: false },
  ]);

  const [roundWinDetails, setRoundWinDetails] = useState<{
    won: boolean;
    amount: number;
    animals: SafariAnimal[];
    isLuckyWin: boolean;
    luckyType: LuckyWinType;
  } | null>(null);

  // Audio tone helper
  const playBeep = useCallback(
    (freq: number = 600, duration: number = 0.08) => {
      if (soundMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.09, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration + 0.02);
      } catch {}
    },
    [soundMuted]
  );

  // Total bet placed in current round
  const totalRoundBet = Object.values(userBets).reduce((sum, b) => sum + b, 0);

  // Real-Time Safari Player Leaderboard (Zero Fake Users)
  const safariRankings: SafariRankUser[] = dailyWinners.map((entry, idx) => {
    const rank = idx + 1;
    const isMe = entry.userId === user.id;
    return {
      rank,
      userId: entry.userId,
      name: isMe ? `${entry.name} (You)` : entry.name,
      avatar: entry.avatar || user.avatar,
      coinsWon: isMe ? Math.max(entry.winnings, userSessionWinnings) : entry.winnings,
      vipTier: isMe ? user.vipTier || 'VIP' : 'VIP',
      badge:
        rank === 1
          ? '👑 Grand King'
          : rank === 2
          ? '🥈 Safari Star'
          : rank === 3
          ? '🥉 High Roller'
          : 'Lucky Hunter',
    };
  });

  // User rank in leaderboard
  const myRankEntry = safariRankings.find((r) => r.userId === user.id) || null;

  // Handle Claiming Top 1-3 Reward
  const handleClaimTopReward = (rewardRank: number) => {
    if (claimedRewards[rewardRank]) {
      showToast('You have already claimed this daily reward!', 'info');
      return;
    }

    if (!myRankEntry || myRankEntry.rank !== rewardRank) {
      showToast(
        myRankEntry
          ? `Only Rank #${rewardRank} can claim this prize! Your rank is #${myRankEntry.rank}.`
          : `Only Rank #${rewardRank} can claim this prize! Win a round to enter today's rankings.`,
        'error'
      );
      return;
    }

    const reward = TOP_REWARDS.find((r) => r.rank === rewardRank);
    if (!reward) return;

    soundEngine.playCoinWin();
    try {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.5 },
        colors: ['#ffd700', '#f59e0b', '#ec4899', '#38bdf8', '#10b981'],
      });
    } catch {}

    awardGameWin(reward.coins + reward.diamonds, `Safari Top ${rewardRank} Reward`);
    setClaimedRewards((prev) => ({ ...prev, [rewardRank]: true }));

    sendRoomMessage(
      `👑 [SAFARI RANK REWARD] @${user.name} claimed Rank #${rewardRank} Daily Reward: +${(reward.coins + reward.diamonds).toLocaleString()} 💎 Diamonds! 🎉`
    );

    showToast(
      `🎉 Claimed Rank #${rewardRank} Reward: +${(reward.coins + reward.diamonds).toLocaleString()} Diamonds!`,
      'success'
    );
  };

  // Spawn rising chip burst effect on tap
  const spawnTapBurst = (targetKey: string, amount: number) => {
    const id = `${targetKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setBetBursts((prev) => [...prev.slice(-10), { id, targetKey, amount }]);
    const tid = setTimeout(() => {
      if (!isMountedRef.current) return;
      setBetBursts((prev) => prev.filter((b) => b.id !== id));
    }, 680);
    burstTimeoutsRef.current.push(tid);
  };

  // Handle Placing a Bet on Animal or Category
  const handlePlaceBet = (targetKey: string, targetName: string) => {
    if (phase !== 'betting') {
      showToast('Betting is locked! Wait for next round countdown.', 'info');
      return;
    }

    const cleanTargetKey = String(targetKey).trim().toLowerCase();
    void runExclusiveWalletAction(
      `safari:bet:${cleanTargetKey}`,
      () => {
        if (playableBalance < selectedChip) {
          soundEngine.playError();
          showToast(`Not enough Diamonds! Need ${selectedChip.toLocaleString()}.`, 'error');
          return;
        }

        const success = spendCoins(selectedChip, `🦁 Bet on ${targetName} (Safari Game)`);
        if (!success) return;

        playBeep(860, 0.05);
        spawnTapBurst(targetKey, selectedChip);
        const nextBets = {
          ...userBetsRef.current,
          [cleanTargetKey]: (userBetsRef.current[cleanTargetKey] || 0) + selectedChip,
        };
        userBetsRef.current = nextBets;
        setUserBets(nextBets);
        void submitSharedRoundBet({
          roomId: roomIdRef.current,
          gameId: 'animal_safari',
          roundId: currentRoundIdRef.current,
          userId: user?.id,
          userName: user?.name,
          userAvatar: user?.avatar,
          betsDelta: { [cleanTargetKey]: selectedChip },
        });
      },
      { cooldownMs: 120 }
    );
  };

  // Repeat Previous Round Bets
  const handleRepeatBets = () => {
    if (phase !== 'betting') return;
    const prevTotal = Object.values(previousBets).reduce((sum, b) => sum + b, 0);
    if (prevTotal === 0) {
      showToast('No previous bets to repeat!', 'info');
      return;
    }

    void runExclusiveWalletAction(
      'safari:repeat-bets',
      () => {
        if (playableBalance < prevTotal) {
          showToast(`Not enough Diamonds to repeat (${prevTotal.toLocaleString()} needed)!`, 'error');
          return;
        }

        const success = spendCoins(prevTotal, `🦁 Repeat Safari Bets`);
        if (!success) return;

        soundEngine.playClick();
        const merged: Record<string, number> = { ...userBetsRef.current };
        Object.entries(previousBets).forEach(([k, v]) => {
          const cleanKey = String(k).trim().toLowerCase();
          merged[cleanKey] = (merged[cleanKey] || 0) + v;
        });
        userBetsRef.current = merged;
        setUserBets(merged);
        void submitSharedRoundBet({
          roomId: roomIdRef.current,
          gameId: 'animal_safari',
          roundId: currentRoundIdRef.current,
          userId: user?.id,
          userName: user?.name,
          userAvatar: user?.avatar,
          betsDelta: previousBets,
        });
        showToast(`Repeated previous bets (${prevTotal.toLocaleString()} 💎 Diamonds)!`, 'success');
      },
      { cooldownMs: 220 }
    );
  };

  // Clear Bets (refunds uncommitted bets before countdown locks)
  const handleClearBets = () => {
    if (phase !== 'betting' || totalRoundBet === 0) return;
    const negDelta: Record<string, number> = {};
    Object.entries(userBetsRef.current).forEach(([k, v]) => {
      if (v > 0) negDelta[k] = -v;
    });
    awardGameWin(totalRoundBet, 'Safari Bet Cancel Refund');
    userBetsRef.current = {};
    setUserBets({});
    void submitSharedRoundBet({
      roomId: roomIdRef.current,
      gameId: 'animal_safari',
      roundId: currentRoundIdRef.current,
      userId: user?.id,
      betsDelta: negDelta,
    });
    soundEngine.playClick();
    showToast(`Cancelled and refunded ${totalRoundBet.toLocaleString()} 💎 Diamonds.`, 'info');
  };

  // Main Auto Countdown Loop
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    if (phase === 'betting') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          setCountdown((prev) => prev - 1);
          if (countdown <= 4 && countdown > 1) {
            playBeep(450, 0.08);
          } else if (countdown === 1) {
            playBeep(900, 0.2);
          }
        }, 1000);
      } else {
        setPhase('racing');
        setCountdown(6);
        startRacingAnimation();
      }
    } else if (phase === 'result') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          setCountdown((prev) => prev - 1);
        }, 1000);
      } else {
        setPreviousBets(userBetsRef.current);
        userBetsRef.current = {};
        setUserBets({});
        setRoundWinDetails(null);
        setWinningAnimals([]);
        setLuckyWinType(null);
        setLuckyWinAlertText(null);
        currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'animal_safari', 25000);
        lockedRoundCapRef.current = 0;
        setRoundNumber((prev) => prev + 1);
        setPhase('betting');
        setCountdown(15);
      }
    }

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, countdown]);

  useEffect(() => {
    ensureGameWinControllerSubscribed();
    void preloadUserDailyGameStats(user?.id);
    currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'animal_safari', 25000);
    const unsubDaily = subscribeToRealDailyGameWinners('animal_safari', (winners) => {
      if (!isMountedRef.current) return;
      setDailyWinners(winners);
      const myEntry = winners.find((w) => w.userId === user?.id);
      if (myEntry && myEntry.winnings > 0) {
        setUserSessionWinnings((prev) => Math.max(prev, myEntry.winnings));
      }
    });
    const unsub = subscribeToRoomGameBroadcast(roomIdRef.current, 'animal_safari', (broadcast) => {
      if (!isMountedRef.current) return;
      if (broadcast.roundId === currentRoundIdRef.current && broadcast.maxRoundPayoutCap > 0) {
        lockedRoundCapRef.current = broadcast.maxRoundPayoutCap;
      }
    });
    return () => {
      unsubDaily();
      unsub();
    };
  }, [user?.id, roomId]);

  // Race Wheel Animation with Deceleration and Centrally-Locked Shared Round Outcome
  const startRacingAnimation = async () => {
    const roundBetsSnapshot = { ...(userBetsRef.current || {}) };
    const locked = await lockAndResolveAnimalSafariRound({
      roomId: roomIdRef.current,
      roundId: currentRoundIdRef.current,
      userId: user?.id,
      animals: SAFARI_ANIMALS.map((a) => ({
        id: a.id,
        row: a.position,
        multiplier: a.multiplier,
      })),
      localBets: roundBetsSnapshot,
    });

    if (!isMountedRef.current) return;
    lockedRoundCapRef.current = locked.maxRoundPayoutCap;

    let isLucky = false;
    let luckyType: LuckyWinType = null;
    const normalizedWinningIds = (locked.winningIds || []).map((wid) =>
      String(wid).trim().toLowerCase()
    );
    let chosenWinners: SafariAnimal[] = SAFARI_ANIMALS.filter((a) =>
      normalizedWinningIds.includes(a.id.toLowerCase())
    );
    if (chosenWinners.length === 0) {
      chosenWinners = [SAFARI_ANIMALS[0]];
    }

    if (locked.luckyMode === 'top_all') {
      isLucky = true;
      luckyType = 'top_all';
      setLuckyWinAlertText('LUCKY WIN: TOP 4 ANIMALS ALL OPEN TOGETHER!');
    } else if (locked.luckyMode === 'bottom_multi') {
      isLucky = true;
      luckyType = 'bottom_multi';
      setLuckyWinAlertText('LUCKY WIN: BOTTOM HIGH-ROLLERS OPEN TOGETHER!');
    } else {
      isLucky = false;
      luckyType = null;
      setLuckyWinAlertText(null);
    }

    const primaryTargetIdx = SAFARI_ANIMALS.findIndex((a) => a.id === chosenWinners[0].id);

    let currentIndex = 0;
    let speed = 58;
    let stepCount = 0;
    const totalSteps = SAFARI_ANIMALS.length * 4 + primaryTargetIdx;

    const step = () => {
      if (!isMountedRef.current) return;
      currentIndex = (currentIndex + 1) % SAFARI_ANIMALS.length;
      setHighlightIndex(currentIndex);
      playBeep(700 + (currentIndex % 3) * 55, 0.03);
      stepCount++;

      if (stepCount >= totalSteps) {
        // Hold stationary on the winning animal(s) for 1.2s so the user clearly sees which animal won before result pops up
        setHighlightIndex(primaryTargetIdx);
        setWinningAnimals(chosenWinners);
        setLuckyWinType(luckyType);
        raceStepTimeoutRef.current = setTimeout(() => {
          if (!isMountedRef.current) return;
          finalizeRoundResult(chosenWinners, isLucky, luckyType, roundBetsSnapshot);
        }, 1200);
      } else {
        if (stepCount > totalSteps - 12) {
          speed += 36;
        } else if (stepCount > totalSteps - 20) {
          speed += 18;
        } else if (stepCount > totalSteps - 30) {
          speed += 8;
        }
        raceStepTimeoutRef.current = setTimeout(step, speed);
      }
    };

    if (raceStepTimeoutRef.current) clearTimeout(raceStepTimeoutRef.current);
    raceStepTimeoutRef.current = setTimeout(step, speed);
  };

  // Calculate Winnings on Result (Exact bet * multiplier + category payouts)
  const finalizeRoundResult = (
    winners: SafariAnimal[],
    isLucky: boolean,
    luckyType: LuckyWinType,
    snapshotBets?: Record<string, number>
  ) => {
    const safariCandidates = SAFARI_ANIMALS.map((a) => ({
      id: a.id,
      row: a.position,
      multiplier: a.multiplier,
    }));
    const rawBetsSource =
      snapshotBets && Object.keys(snapshotBets).length > 0
        ? snapshotBets
        : userBetsRef.current || {};
    const normalizedBets = normalizeSafariBetsMap(rawBetsSource, safariCandidates);
    const totalRoundBet = Object.values(normalizedBets).reduce((sum, amt) => sum + (amt || 0), 0);

    const rawWin = calculateAnimalSafariPayout({
      winningIds: winners.map((w) => w.id),
      animals: safariCandidates,
      userBets: normalizedBets,
    });
    const totalWin =
      totalRoundBet > 0 ? clampPayoutToRoundCap(rawWin, lockedRoundCapRef.current) : 0;

    if (totalRoundBet > 0) {
      recordGameRoundSettlement({
        gameId: 'animal_safari',
        userId: user?.id,
        userName: user?.name,
        userAvatar: user?.avatar,
        totalBet: totalRoundBet,
        totalPayout: totalWin,
      });
    }

    setRecentHistory((prev) => [{ animals: winners, isLuckyWin: isLucky }, ...prev.slice(0, 8)]);

    if (totalWin > 0) {
      awardGameWin(totalWin, isLucky ? `Safari Lucky Win` : `Safari ${winners[0].name}`);
      setUserSessionWinnings((prev) => prev + totalWin);
      soundEngine.playCoinWin();
      try {
        confetti({
          particleCount: isLucky ? 120 : 80,
          spread: isLucky ? 90 : 70,
          origin: { y: 0.6 },
          colors: ['#ffd700', '#f59e0b', '#ec4899', '#10b981', '#38bdf8'],
        });
      } catch {}

      if (totalWin >= 2000) {
        sendRoomMessage(
          isLucky
            ? `🎉 [SAFARI LUCKY WIN] ${winners.map((w) => `${w.emoji} ${w.name}`).join(' + ')} hit together! @${user.name} won +${totalWin.toLocaleString()} 💎 Diamonds! 🔥🦁`
            : `🎉 [ANIMAL SAFARI] @${user.name} won +${totalWin.toLocaleString()} 💎 Diamonds on ${winners[0].emoji} ${winners[0].name} (${winners[0].multiplier}x)! 🦁🔥`
        );
      }
    }

    setRoundWinDetails({
      won: totalWin > 0,
      amount: totalWin,
      animals: winners,
      isLuckyWin: isLucky,
      luckyType,
    });

    setPhase('result');
    setCountdown(4);
  };

  const topAnimals = SAFARI_ANIMALS.filter((a) => a.position === 'top');
  const bottomAnimals = SAFARI_ANIMALS.filter((a) => a.position === 'bottom');

  const formatShortCoins = (val: number) => {
    if (val >= 1000) {
      const k = val / 1000;
      return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
    }
    return `${val}`;
  };

  return (
    <div
      className="relative w-full overflow-hidden select-none text-[#2B1707]"
      style={{
        backgroundImage: `url('${SAVANNA_BG_URL}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
      }}
    >
      {/* Savanna Sunbeam Atmosphere + Bottom Ground Scrim for High Legibility */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,244,214,0.16) 0%, rgba(120,76,20,0.06) 28%, rgba(44,25,6,0.45) 68%, rgba(24,13,3,0.82) 100%)',
        }}
      />

      {/* Subtle Floating Golden Savanna Dust Motes */}
      <div className="absolute inset-x-0 top-0 h-44 pointer-events-none overflow-hidden">
        <motion.span
          animate={{ y: [-4, 8, -4], opacity: [0.35, 0.8, 0.35] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
          className="absolute left-[18%] top-8 w-1.5 h-1.5 rounded-full bg-[#FFF3A8] blur-[0.5px]"
        />
        <motion.span
          animate={{ y: [6, -6, 6], opacity: [0.25, 0.75, 0.25] }}
          transition={{ repeat: Infinity, duration: 4.2, ease: 'easeInOut' }}
          className="absolute left-[34%] top-14 w-1 h-1 rounded-full bg-[#FFE484]"
        />
        <motion.span
          animate={{ y: [-5, 7, -5], opacity: [0.3, 0.7, 0.3] }}
          transition={{ repeat: Infinity, duration: 3.8, ease: 'easeInOut' }}
          className="absolute right-[24%] top-10 w-1.5 h-1.5 rounded-full bg-[#FFF7C2] blur-[0.5px]"
        />
      </div>

      {/* Main Sheet Content */}
      <div className="relative z-10 flex flex-col w-full px-3 pt-1.5 pb-3 space-y-2.5">
        {/* Top Sheet Drag Handle */}
        <div className="w-10 h-1 rounded-full bg-[#3A230D]/30 mx-auto" />

        {/* ========================================================= */}
        {/* HEADER BAR: [X] [Lion Badge + Title] .... [Ranking] [15s] [?] */}
        {/* ========================================================= */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onClose && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                }}
                aria-label="Close Animal Safari"
                className="w-8 h-8 rounded-full bg-[#FFFDF5]/95 hover:bg-white border border-[#E5C888] text-[#5C3A1B] flex items-center justify-center shadow-[0_2px_8px_rgba(40,20,2,0.25)] active:scale-95 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}

            {/* Glowing Golden Lion App Badge */}
            <div className="relative w-11 h-11 rounded-xl bg-gradient-to-b from-[#FFE680] via-[#F5B025] to-[#C8740A] p-0.5 border-2 border-[#FFF3B4] shadow-[0_0_16px_rgba(251,191,36,0.85),0_4px_10px_rgba(0,0,0,0.3)] shrink-0 overflow-hidden flex items-center justify-center">
              <div
                className="absolute inset-0 pointer-events-none opacity-60"
                style={{
                  background:
                    'radial-gradient(circle at center, rgba(255,250,210,0.85) 0%, transparent 70%)',
                }}
              />
              <SafariAnimalIcon
                animalId="lion"
                alt="Animal Safari"
                isHeaderEmblem={true}
                className="relative z-10 w-full h-full scale-105 drop-shadow-[0_2px_4px_rgba(60,25,2,0.45)]"
              />
            </div>

            {/* Title & Subtitle */}
            <div className="min-w-0">
              <div
                className="text-[14px] font-black uppercase tracking-tight text-[#FFF8DA] leading-[1.05] truncate"
                style={{
                  textShadow:
                    '0 1px 0 #5C2F05, 0 -1px 0 #5C2F05, 1px 0 0 #5C2F05, -1px 0 0 #5C2F05, 0 2px 4px rgba(38,16,2,0.75)',
                }}
              >
                ANIMAL SAFARI
              </div>
              <div
                className="text-[12.5px] font-black text-[#FFF7DA] leading-tight tabular-nums"
                style={{
                  textShadow:
                    '0 1px 0 #5C2F05, 0 -1px 0 #5C2F05, 1px 0 0 #5C2F05, -1px 0 0 #5C2F05, 0 2px 3px rgba(38,16,2,0.75)',
                }}
              >
                #{roundNumber}
              </div>
              <p className="text-[10px] font-bold text-[#3D220A] leading-tight truncate drop-shadow-[0_1px_0_rgba(255,248,220,0.65)]">
                Lucky Win Multi-Open
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Golden Ranking Pill */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsLeaderboardOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-full bg-gradient-to-b from-[#FFE98A] via-[#F7BE38] to-[#DE8D12] border border-[#FFF5C8] text-[#452103] text-[10.5px] font-black flex items-center gap-1 shadow-[0_3px_10px_rgba(65,30,0,0.35)] active:scale-95 transition cursor-pointer whitespace-nowrap"
              title="View User Rankings & Top 1-3 Rewards"
            >
              <Trophy className="w-3.5 h-3.5 text-[#7A3E02] shrink-0" />
              <span className="tabular-nums">
                {myRankEntry ? `RANKING #${myRankEntry.rank}` : 'RANKING'}
              </span>
            </button>

            {/* Countdown / Racing / Result Pill */}
            {phase === 'betting' && (
              <motion.div
                animate={{ scale: countdown <= 4 ? [1, 1.07, 1] : 1 }}
                transition={{ repeat: countdown <= 4 ? Infinity : 0, duration: 0.7 }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-b from-[#34D399] to-[#059669] border border-[#A7F3D0]/85 text-white shadow-[0_3px_10px_rgba(5,150,105,0.45)] whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="text-[11px] font-black tracking-wide tabular-nums">{countdown}s</span>
              </motion.div>
            )}

            {phase === 'racing' && (
              <motion.div
                animate={{ scale: [1, 1.07, 1] }}
                transition={{ repeat: Infinity, duration: 0.45 }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-b from-[#FB7185] via-[#F97316] to-[#EA580C] border border-amber-200/80 text-white shadow-[0_3px_12px_rgba(234,88,12,0.55)] whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5" />
                <span className="text-[10.5px] font-black tracking-wider uppercase">RACING</span>
              </motion.div>
            )}

            {phase === 'result' && (
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#D97706] border border-[#FEF08A] text-white font-black text-[11px] shadow-[0_3px_10px_rgba(217,119,6,0.5)] tabular-nums whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5" />
                <span>{countdown}s</span>
              </div>
            )}

            {/* Help (?) Circle Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowPaytable((p) => !p);
              }}
              className="w-7 h-7 rounded-full bg-[#FFFDF5]/95 hover:bg-white border border-[#E5C888] text-[#6B4423] flex items-center justify-center shadow-[0_2px_8px_rgba(40,20,2,0.22)] cursor-pointer shrink-0 active:scale-95 transition"
              title="Rules, Wallet & Settings"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PAYTABLE / WALLET / SOUND DRAWER (when ? is tapped)       */}
        {/* ========================================================= */}
        <AnimatePresence>
          {showPaytable && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="w-full bg-[#FFF9EB]/95 backdrop-blur-md border border-[#E5C687] rounded-2xl p-3 text-[11px] text-[#5C3A1B] space-y-2 overflow-hidden shadow-lg"
            >
              <div className="flex items-center justify-between font-black text-[#3B210B]">
                <span className="flex items-center gap-1.5">
                  <span>🦁 SAFARI PAYTABLE & CONTROLS</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowPaytable(false)}
                  className="w-6 h-6 rounded-full bg-amber-100 hover:bg-amber-200 flex items-center justify-center text-[#5C3A1B] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Wallet + Sound + Arcade Switcher inside Help drawer so main savanna stays clutter-free */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/90 border border-amber-200 rounded-xl px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs">💎</span>
                  <span className="font-black text-[#B45309] tabular-nums">
                    {playableBalance.toLocaleString()}
                  </span>
                  {onOpenRecharge && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onOpenRecharge();
                      }}
                      className="ml-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[10px] font-black flex items-center gap-0.5 cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>Recharge</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onToggleSound();
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-amber-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {soundMuted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                          <span>Muted</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Sound On</span>
                        </>
                      )}
                    </button>
                  )}
                  {onOpenOtherGames && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setShowPaytable(false);
                        onOpenOtherGames();
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-amber-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer text-[#5C3A1B]"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 text-amber-600" />
                      <span>All Games</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1 text-[10px] leading-snug">
                <div>
                  • <b>Top 4 Animals</b>: 🐰 Rabbit, 🐱 Cat, 🐶 Dog, 🐑 Sheep — <b>All x5</b>
                </div>
                <div>
                  • <b>Bottom 4 High-Rollers</b>: 🐬 Dolphin (<b>x10</b>), 🐼 Panda (<b>x15</b>), 🦅 Eagle (<b>x25</b>), 🦁 Lion King (<b>x45</b>)
                </div>
                <div>
                  • <b>Lucky Win Multi-Open</b>: Random rounds open all Top 4 together or 2 Bottom High-Rollers together!
                </div>
                <div>
                  • <b>Daily Ranking</b>: Top 1 to 3 players claim 50,500, 25,250, and 10,100 💎 Diamonds.
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* LUCKY WIN FLASHING BANNER (WHEN ACTIVE)                   */}
        {/* ========================================================= */}
        <AnimatePresence>
          {(luckyWinAlertText || luckyWinType) && (
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full py-1.5 px-3 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#EA580C] to-[#F59E0B] border border-[#FEF08A] text-white font-black text-[11px] text-center shadow-[0_4px_16px_rgba(245,158,11,0.55)] flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-yellow-100 animate-spin shrink-0" />
              <span>{luckyWinAlertText || 'LUCKY WIN COMBO ACTIVATED! MULTI-ANIMALS OPENING!'}</span>
              <Sparkles className="w-4 h-4 text-yellow-100 animate-spin shrink-0" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* HISTORY BAR (Cream glass capsule with floating LUCKY tag) */}
        {/* ========================================================= */}
        <div className="w-full rounded-2xl bg-[#FFF8E8]/88 backdrop-blur-md border border-[#F1D28B]/90 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(55,30,5,0.22)] flex items-center gap-2 overflow-hidden">
          <span className="text-[11px] font-black text-[#4B2B0D] shrink-0 flex items-center gap-1 tracking-wide">
            <span aria-hidden="true">🔥</span>
            <span>HISTORY:</span>
          </span>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5 pb-0.5 flex-1">
            {recentHistory.map((item, idx) => (
              <div
                key={idx}
                className={`relative px-2 py-0.5 rounded-full border shrink-0 flex items-center gap-1 ${
                  item.isLuckyWin
                    ? 'bg-gradient-to-b from-[#FFF9DF] to-[#FCEBB6] border-[#E5A93B] shadow-xs'
                    : 'bg-white/95 border-[#E6CFA0] shadow-2xs'
                }`}
                title={item.animals.map((a) => `${a.name} (${a.multiplier}x)`).join(', ')}
              >
                {item.isLuckyWin && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F97316] to-[#D97706] text-white text-[7px] font-black tracking-wider leading-none shadow-xs whitespace-nowrap">
                    LUCKY
                  </span>
                )}
                <div className="flex items-center -space-x-0.5 bg-transparent">
                  {item.animals.map((a, aIdx) => (
                    <SafariAnimalIcon
                      key={aIdx}
                      animalId={a.id}
                      alt={a.name}
                      className="w-5 h-5 drop-shadow-[0_1px_2px_rgba(60,30,5,0.28)]"
                    />
                  ))}
                </div>
                <span className="text-[10.5px] font-black text-[#4B2B0D] tabular-nums whitespace-nowrap">
                  {item.animals.length > 1 ? 'MULTI' : `${item.animals[0]?.multiplier}x`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ========================================================= */}
        {/* ROW 1: TOP ANIMALS (ALL X5)                               */}
        {/* ========================================================= */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5 gap-2">
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#FFE066] fill-[#FBBF24] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] shrink-0" />
              <span
                className="text-[12px] font-black uppercase tracking-wide text-white"
                style={{ textShadow: '0 1px 3px rgba(32,16,3,0.9)' }}
              >
                TOP ANIMALS
              </span>
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FF9A3C] to-[#EA580C] border border-[#FFD699]/75 text-white text-[9.5px] font-black leading-none shadow-sm">
                ALL X5
              </span>
            </div>
            <span
              className="text-[10px] font-bold text-[#FFF5DC] whitespace-nowrap"
              style={{ textShadow: '0 1px 2px rgba(25,12,2,0.85)' }}
            >
              Can all open together in Lucky Win!
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {topAnimals.map((animal) => {
              const animalIdx = SAFARI_ANIMALS.findIndex((a) => a.id === animal.id);
              const isRacingHighlight = phase === 'racing' && highlightIndex === animalIdx;
              const isWinner = winningAnimals.some((w) => w.id === animal.id);
              const userBetOnAnimal = userBets[animal.id] || 0;
              const activeBursts = betBursts.filter((b) => b.targetKey === animal.id);

              return (
                <motion.button
                  key={animal.id}
                  type="button"
                  whileTap={phase === 'betting' ? { scale: 0.93 } : {}}
                  onClick={() => handlePlaceBet(animal.id, animal.name)}
                  disabled={phase !== 'betting'}
                  className={`relative rounded-2xl pt-2 pb-1.5 px-1 flex flex-col items-center justify-between min-h-[92px] border-[1.5px] transition-transform duration-150 cursor-pointer select-none ${
                    isWinner
                      ? 'bg-gradient-to-b from-[#FFF29C] via-[#FFD147] to-[#F59E0B] border-[#FFFBEB] shadow-[0_0_24px_rgba(255,215,64,0.95)] scale-[1.06] z-20'
                      : isRacingHighlight
                      ? 'bg-gradient-to-b from-[#FFF4B8] via-[#FDE047] to-[#F59E0B] border-[#FFFBEB] shadow-[0_0_22px_rgba(255,215,64,0.9)] scale-[1.05] z-10'
                      : userBetOnAnimal > 0
                      ? 'bg-gradient-to-b from-[#FFFDF7] to-[#FDEFC8] border-[#F59E0B] ring-2 ring-[#FBBF24]/80 shadow-[0_4px_14px_rgba(245,158,11,0.45)]'
                      : 'bg-gradient-to-b from-[#FFFDF8] to-[#F5EBD6] border-[#E7C887] shadow-[0_5px_12px_rgba(32,16,3,0.3)] hover:brightness-[1.02]'
                  } ${phase !== 'betting' && !isWinner && !isRacingHighlight ? 'opacity-90' : ''}`}
                >
                  {/* Protruding Top-Right Multiplier Pill */}
                  <span
                    className={`absolute -top-1.5 -right-1 px-2 py-0.5 rounded-full bg-gradient-to-b ${animal.badgeColor} border border-[#FFD699] text-white text-[10px] font-black leading-none shadow-[0_2px_6px_rgba(0,0,0,0.3)] z-10`}
                  >
                    x{animal.multiplier}
                  </span>

                  {/* Floating +Chip Tap Burst Effect */}
                  <AnimatePresence>
                    {activeBursts.map((burst) => (
                      <motion.span
                        key={burst.id}
                        initial={{ opacity: 1, y: 6, scale: 0.7 }}
                        animate={{ opacity: 0, y: -22, scale: 1.08 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6 }}
                        className="absolute -top-3 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[9px] font-black shadow-md pointer-events-none z-30 whitespace-nowrap"
                      >
                        +{formatShortCoins(burst.amount)}
                      </motion.span>
                    ))}
                  </AnimatePresence>

                  {/* Generous Animal Illustration */}
                  <div className="w-13 h-13 flex items-center justify-center my-0.5 bg-transparent">
                    <SafariAnimalIcon
                      animalId={animal.id}
                      alt={animal.name}
                      className={`w-full h-full scale-[1.08] filter drop-shadow-[0_4px_6px_rgba(65,35,8,0.28)] ${
                        isWinner ? 'animate-bounce' : ''
                      }`}
                    />
                  </div>

                  {/* Bilingual Labels */}
                  <div className="flex flex-col items-center leading-tight">
                    <span className="text-[11.5px] font-extrabold text-[#2B1707] leading-tight">
                      {animal.name}
                    </span>
                    <span className="text-[9.5px] font-semibold text-[#7A5734] leading-tight">
                      {animal.hindiName}
                    </span>
                  </div>

                  {/* Staked Coin Pill Pinned Cleanly on Bottom Border */}
                  {userBetOnAnimal > 0 && (
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] border border-[#FFF3B8] text-white font-black text-[9px] flex items-center gap-0.5 shadow-sm tabular-nums z-20 whitespace-nowrap"
                    >
                      <Gem className="w-2.5 h-2.5 shrink-0" />
                      <span>{formatShortCoins(userBetOnAnimal)}</span>
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* ========================================================= */}
        {/* ROW 2: BOTTOM HIGH-ROLLERS (x10, x15, x25, x45 LION KING) */}
        {/* ========================================================= */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5 gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-sm leading-none" aria-hidden="true">
                🔥
              </span>
              <span
                className="text-[12px] font-black uppercase tracking-wide text-white"
                style={{ textShadow: '0 1px 3px rgba(25,12,2,0.9)' }}
              >
                BOTTOM HIGH-ROLLERS
              </span>
            </div>
            <span
              className="text-[10.5px] font-bold text-[#FFF5DC] whitespace-nowrap"
              style={{ textShadow: '0 1px 2px rgba(25,12,2,0.85)' }}
            >
              Jackpot Multipliers
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {bottomAnimals.map((animal) => {
              const animalIdx = SAFARI_ANIMALS.findIndex((a) => a.id === animal.id);
              const isRacingHighlight = phase === 'racing' && highlightIndex === animalIdx;
              const isWinner = winningAnimals.some((w) => w.id === animal.id);
              const userBetOnAnimal = userBets[animal.id] || 0;
              const isLionKing = animal.multiplier === 45;
              const activeBursts = betBursts.filter((b) => b.targetKey === animal.id);

              return (
                <motion.button
                  key={animal.id}
                  type="button"
                  whileTap={phase === 'betting' ? { scale: 0.93 } : {}}
                  onClick={() => handlePlaceBet(animal.id, animal.name)}
                  disabled={phase !== 'betting'}
                  className={`relative rounded-2xl pt-2 pb-1.5 px-1 flex flex-col items-center justify-between min-h-[92px] border-[1.5px] transition-transform duration-150 cursor-pointer select-none ${
                    isWinner
                      ? 'bg-gradient-to-b from-[#FFF29C] via-[#FFD147] to-[#F59E0B] border-[#FFFBEB] shadow-[0_0_24px_rgba(255,215,64,0.95)] scale-[1.06] z-20'
                      : isRacingHighlight
                      ? 'bg-gradient-to-b from-[#FFF4B8] via-[#FDE047] to-[#F59E0B] border-[#FFFBEB] shadow-[0_0_22px_rgba(255,215,64,0.9)] scale-[1.05] z-10'
                      : isLionKing
                      ? 'bg-gradient-to-b from-[#FFE98A] via-[#F7C644] to-[#DC8F12] border-[#FFF1AA] shadow-[0_0_18px_rgba(251,191,36,0.65),0_5px_12px_rgba(32,16,3,0.35)]'
                      : userBetOnAnimal > 0
                      ? 'bg-gradient-to-b from-[#FFFDF7] to-[#FDEFC8] border-[#F59E0B] ring-2 ring-[#FBBF24]/80 shadow-[0_4px_14px_rgba(245,158,11,0.45)]'
                      : 'bg-gradient-to-b from-[#FFFDF8] to-[#F5EBD6] border-[#E7C887] shadow-[0_5px_12px_rgba(32,16,3,0.3)] hover:brightness-[1.02]'
                  } ${phase !== 'betting' && !isWinner && !isRacingHighlight ? 'opacity-90' : ''}`}
                >
                  {/* Royal Crown Crest Perched on Lion King Top Center */}
                  {isLionKing && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none drop-shadow-[0_2px_4px_rgba(90,45,0,0.65)]">
                      <Crown className="w-5 h-5 text-[#FFF6B3] fill-[#F59E0B] stroke-[#92400E] stroke-[1.75]" />
                    </div>
                  )}

                  {/* Shimmer & Sparkles inside Lion King Card */}
                  {isLionKing && (
                    <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
                      <motion.div
                        animate={{ x: ['-120%', '140%'] }}
                        transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut', repeatDelay: 1.5 }}
                        className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/35 to-transparent -skew-x-12"
                      />
                      <span className="absolute left-1.5 top-4 text-[10px] text-[#FFFBEB] opacity-90">
                        ✦
                      </span>
                      <span className="absolute right-1.5 bottom-6 text-[9px] text-[#FFFBEB] opacity-85">
                        ✦
                      </span>
                    </div>
                  )}

                  {/* Protruding Top-Right Multiplier Pill */}
                  <span
                    className={`absolute -top-1.5 -right-1 px-2 py-0.5 rounded-full bg-gradient-to-b ${animal.badgeColor} ${
                      animal.multiplier === 25 ? 'border-[#E9D5FF]' : 'border-[#FFD699]'
                    } border text-white text-[10px] font-black leading-none shadow-[0_2px_6px_rgba(0,0,0,0.32)] z-10`}
                  >
                    x{animal.multiplier}
                  </span>

                  {/* Floating +Chip Tap Burst Effect */}
                  <AnimatePresence>
                    {activeBursts.map((burst) => (
                      <motion.span
                        key={burst.id}
                        initial={{ opacity: 1, y: 6, scale: 0.7 }}
                        animate={{ opacity: 0, y: -22, scale: 1.08 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6 }}
                        className="absolute -top-3 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[9px] font-black shadow-md pointer-events-none z-30 whitespace-nowrap"
                      >
                        +{formatShortCoins(burst.amount)}
                      </motion.span>
                    ))}
                  </AnimatePresence>

                  {/* Generous Animal Illustration */}
                  <div className="w-13 h-13 flex items-center justify-center my-0.5 relative z-10 bg-transparent">
                    <SafariAnimalIcon
                      animalId={animal.id}
                      alt={animal.name}
                      className={`w-full h-full scale-[1.08] filter drop-shadow-[0_4px_6px_rgba(65,35,8,0.3)] ${
                        isWinner ? 'animate-bounce' : ''
                      }`}
                    />
                  </div>

                  {/* Bilingual Labels */}
                  <div className="flex flex-col items-center leading-tight relative z-10">
                    <span className="text-[11.5px] font-extrabold text-[#2B1707] leading-tight">
                      {animal.name}
                    </span>
                    <span
                      className={`text-[9.5px] font-semibold leading-tight ${
                        isLionKing ? 'text-[#5C3104]' : 'text-[#7A5734]'
                      }`}
                    >
                      {animal.hindiName}
                    </span>
                  </div>

                  {/* Staked Coin Pill Pinned Cleanly on Bottom Border */}
                  {userBetOnAnimal > 0 && (
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] border border-[#FFF3B8] text-white font-black text-[9px] flex items-center gap-0.5 shadow-sm tabular-nums z-20 whitespace-nowrap"
                    >
                      <Gem className="w-2.5 h-2.5 shrink-0" />
                      <span>{formatShortCoins(userBetOnAnimal)}</span>
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* ========================================================= */}
        {/* GROUP BET BAR: ALL TOP 4 (x5) & ALL BOTTOM 4 (High x)     */}
        {/* ========================================================= */}
        <div className="w-full grid grid-cols-2 gap-2.5 pt-0.5">
          {/* ALL TOP 4 */}
          <motion.button
            type="button"
            whileTap={phase === 'betting' ? { scale: 0.96 } : {}}
            onClick={() => handlePlaceBet('top_category', 'Top 4 Animals Sweep')}
            disabled={phase !== 'betting'}
            className={`relative rounded-2xl px-3 py-2 border-[1.5px] flex items-center justify-between cursor-pointer shadow-[0_4px_12px_rgba(30,15,2,0.3)] transition ${
              userBets['top_category']
                ? 'bg-gradient-to-b from-[#FFFDF7] to-[#FCEBB6] border-[#F59E0B] ring-2 ring-[#FBBF24]/75'
                : 'bg-gradient-to-b from-[#FFFDF7] to-[#F5E9CE] border-[#E4C27D] hover:brightness-[1.02]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#F59E0B] fill-[#FBBF24] shrink-0" />
              <span className="text-[12px] font-black text-[#2B1707] tracking-tight whitespace-nowrap">
                ALL TOP 4
              </span>
            </div>
            {userBets['top_category'] ? (
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[10px] font-black tabular-nums shadow-2xs">
                💎 {formatShortCoins(userBets['top_category'])}
              </span>
            ) : (
              <span className="text-[13px] font-black text-[#D96B08]">x5</span>
            )}
          </motion.button>

          {/* ALL BOTTOM 4 */}
          <motion.button
            type="button"
            whileTap={phase === 'betting' ? { scale: 0.96 } : {}}
            onClick={() => handlePlaceBet('bottom_category', 'Bottom High-Rollers')}
            disabled={phase !== 'betting'}
            className={`relative rounded-2xl px-3 py-2 border-[1.5px] flex items-center justify-between cursor-pointer shadow-[0_4px_12px_rgba(30,15,2,0.3)] transition ${
              userBets['bottom_category']
                ? 'bg-gradient-to-b from-[#FFFDF7] to-[#FCEBB6] border-[#F59E0B] ring-2 ring-[#FBBF24]/75'
                : 'bg-gradient-to-b from-[#FFFDF7] to-[#F5E9CE] border-[#E4C27D] hover:brightness-[1.02]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm leading-none" aria-hidden="true">
                🔥
              </span>
              <span className="text-[12px] font-black text-[#2B1707] tracking-tight whitespace-nowrap">
                ALL BOTTOM 4
              </span>
            </div>
            {userBets['bottom_category'] ? (
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[10px] font-black tabular-nums shadow-2xs">
                💎 {formatShortCoins(userBets['bottom_category'])}
              </span>
            ) : (
              <span className="text-[12.5px] font-black text-[#D96B08] whitespace-nowrap">
                High x
              </span>
            )}
          </motion.button>
        </div>

        {/* ========================================================= */}
        {/* ROUND RESULT ALERT BANNER                                 */}
        {/* ========================================================= */}
        <AnimatePresence>
          {roundWinDetails && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -4 }}
              className={`w-full px-3 py-2 rounded-2xl border flex items-center justify-between shadow-lg ${
                roundWinDetails.won
                  ? 'bg-gradient-to-r from-[#FFF6CE] via-[#FFE58F] to-[#FFF6CE] border-[#F59E0B] text-[#3B210B]'
                  : 'bg-[#2B1A09]/85 backdrop-blur-md border-[#D8AD5C]/45 text-[#F6E4BE]'
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-transparent">
                  {roundWinDetails.animals.map((a, i) => (
                    <SafariAnimalIcon
                      key={i}
                      animalId={a.id}
                      alt={a.name}
                      className="w-7 h-7 drop-shadow-[0_2px_4px_rgba(40,20,5,0.35)]"
                    />
                  ))}
                </div>
                <div className="text-left">
                  <div className="text-[11.5px] font-black flex items-center gap-1">
                    <span>
                      {roundWinDetails.isLuckyWin
                        ? 'LUCKY WIN HIT!'
                        : `WINNER: ${roundWinDetails.animals[0]?.name.toUpperCase()}`}
                    </span>
                    <span className={roundWinDetails.won ? 'text-[#B45309]' : 'text-[#FFD666]'}>
                      ({roundWinDetails.animals.map((a) => `x${a.multiplier}`).join(', ')})
                    </span>
                  </div>
                  <div
                    className={`text-[10px] font-semibold ${
                      roundWinDetails.won ? 'text-[#784918]' : 'text-[#E7CFA2]'
                    }`}
                  >
                    {roundWinDetails.won
                      ? `Congratulations! Won in Round #${roundNumber}`
                      : `Next round starts in ${countdown}s`}
                  </div>
                </div>
              </div>

              {roundWinDetails.won && (
                <div className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white font-black text-xs flex items-center gap-1 shadow-sm tabular-nums shrink-0">
                  <Gem className="w-3.5 h-3.5" />
                  <span>+{roundWinDetails.amount.toLocaleString()}</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* DARK SAVANNA BETTING CONSOLE TRAY                         */}
        {/* ========================================================= */}
        <div className="w-full rounded-2xl bg-[#2B1A09]/76 backdrop-blur-md border border-[#D8AD5C]/45 px-3 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11.5px] font-semibold text-[#F6E4BE]">
              Select Bet (Per Tap):
            </span>
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#F6E4BE]">
              <span>Total Round Bet:</span>
              <span className="inline-flex items-center gap-1 font-black text-[#7DD3FC] tabular-nums text-[13px]">
                <Gem className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>{totalRoundBet.toLocaleString()}</span>
              </span>
            </div>
          </div>

          {/* 6 Bet Chip Buttons */}
          <div className="grid grid-cols-6 gap-1.5">
            {CHIP_VALUES.map((chipVal) => {
              const isSelected = selectedChip === chipVal;
              const canAfford = playableBalance >= chipVal;
              return (
                <motion.button
                  key={chipVal}
                  type="button"
                  whileTap={phase === 'betting' ? { scale: 0.93 } : {}}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedChip(chipVal);
                  }}
                  disabled={phase !== 'betting'}
                  className={`py-2 px-1 rounded-xl text-center border text-[12px] font-black transition cursor-pointer select-none tabular-nums ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#FFD452] via-[#F4A11B] to-[#D97706] text-white border-[#FFF3B0] shadow-[0_0_14px_rgba(245,176,37,0.75)]'
                      : canAfford
                      ? 'bg-gradient-to-b from-[#FFFDF7] to-[#EFE1C3] border-[#D9BA7C] text-[#3B210B] shadow-[0_3px_6px_rgba(0,0,0,0.28)] hover:brightness-105'
                      : 'bg-gradient-to-b from-[#EFE9DA] to-[#DDD2BD] border-[#BCA984] text-[#8B7655] opacity-70'
                  }`}
                >
                  {chipVal >= 1000 ? `${chipVal / 1000}K` : chipVal}
                </motion.button>
              );
            })}
          </div>

          {/* Subtle Clear & Repeat Action Strip when relevant or available */}
          {(totalRoundBet > 0 || Object.keys(previousBets).length > 0) && (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleClearBets}
                disabled={phase !== 'betting' || totalRoundBet === 0}
                className="flex-1 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-[#E4B865]/25 text-[10.5px] font-bold text-[#F6E4BE] cursor-pointer disabled:opacity-40 transition"
              >
                Clear Bets
              </button>
              <button
                type="button"
                onClick={handleRepeatBets}
                disabled={phase !== 'betting' || Object.keys(previousBets).length === 0}
                className="flex-1 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-[#FBBF24]/45 text-[10.5px] font-black text-[#FFE082] cursor-pointer disabled:opacity-40 transition flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Repeat Last Bet</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================= */}
      {/* USER RANKING & TOP 1-3 REWARD MODAL                       */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isLeaderboardOpen && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-3">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLeaderboardOpen(false)}
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-gradient-to-b from-[#FFFDF7] to-[#FAF1DC] border border-[#E4C27D] rounded-3xl p-4 shadow-[0_20px_50px_rgba(20,10,2,0.45)] overflow-hidden z-10 max-h-[90vh] flex flex-col text-[#2B1707]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E5CFA0]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#F59E0B] to-orange-500 flex items-center justify-center text-white font-black shadow-sm">
                    <Trophy className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#2B1707]">SAFARI USER RANKING</h3>
                    <p className="text-[10px] text-[#7A5734]">Daily Top 1 to 3 Claim Rewards</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLeaderboardOpen(false)}
                  className="p-1.5 rounded-full bg-white border border-[#E5CFA0] text-[#7A5734] hover:text-[#2B1707] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-4 py-3 flex-1">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#2B1707] flex items-center space-x-1">
                      <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span>TOP 1 TO 3 REWARD TIERS</span>
                    </span>
                    <span className="text-[9px] text-[#059669] font-bold">Daily Settlement</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {TOP_REWARDS.map((rew) => {
                      const isMyRank = myRankEntry?.rank === rew.rank;
                      const isClaimed = claimedRewards[rew.rank];

                      return (
                        <div
                          key={rew.rank}
                          className={`rounded-2xl p-2.5 flex flex-col items-center justify-between border relative overflow-hidden text-center shadow-xs ${
                            rew.rank === 1
                              ? 'bg-gradient-to-b from-amber-50 to-white border-amber-300'
                              : rew.rank === 2
                              ? 'bg-gradient-to-b from-slate-100 to-white border-slate-300'
                              : 'bg-gradient-to-b from-orange-50 to-white border-amber-200'
                          }`}
                        >
                          <div
                            className={`px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase mb-1 ${
                              rew.rank === 1
                                ? 'bg-[#F59E0B] text-white'
                                : rew.rank === 2
                                ? 'bg-slate-500 text-white'
                                : 'bg-orange-500 text-white'
                            }`}
                          >
                            {rew.rank === 1 ? '🥇 RANK 1' : rew.rank === 2 ? '🥈 RANK 2' : '🥉 RANK 3'}
                          </div>

                          <div className="space-y-0.5 my-1">
                            <div className="text-xs font-black text-[#2B1707] flex items-center justify-center space-x-0.5 tabular-nums">
                              <Gem className="w-3 h-3 text-[#0EA5E9]" />
                              <span>{(rew.coins + rew.diamonds).toLocaleString()}</span>
                            </div>
                            <div className="text-[9px] font-bold text-[#0284C7] tabular-nums">
                              Diamonds 💎
                            </div>
                          </div>

                          {isMyRank ? (
                            <button
                              type="button"
                              onClick={() => handleClaimTopReward(rew.rank)}
                              disabled={isClaimed}
                              className={`w-full py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition cursor-pointer shadow-xs ${
                                isClaimed
                                  ? 'bg-[#10B981] text-white cursor-default'
                                  : 'bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-110 text-white active:scale-95'
                              }`}
                            >
                              {isClaimed ? 'CLAIMED ✓' : 'CLAIM!'}
                            </button>
                          ) : (
                            <span className="text-[8px] text-[#7A5734] font-medium">
                              Top {rew.rank} Only
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#7A5734]">
                    TODAY&apos;S SAFARI LEADERBOARD:
                  </span>

                  <div className="space-y-1">
                    {safariRankings.length === 0 ? (
                      <div className="py-6 px-3 rounded-2xl bg-white border border-[#E5CFA0] text-center space-y-1">
                        <Trophy className="w-7 h-7 text-[#F59E0B]/40 mx-auto" />
                        <p className="text-xs font-bold text-[#2B1707]">No winners recorded today yet</p>
                        <p className="text-[10px] text-[#7A5734]">
                          Win a round in Animal Safari to appear on today&apos;s real-time leaderboard!
                        </p>
                      </div>
                    ) : (
                      safariRankings.map((player) => {
                        const isMe = player.userId === user.id;

                        return (
                          <div
                            key={player.userId}
                            className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
                              isMe
                                ? 'bg-amber-50 border-amber-300 shadow-xs'
                                : 'bg-white border-[#E5CFA0]'
                            }`}
                          >
                            <div className="flex items-center space-x-2">
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                                  player.rank === 1
                                    ? 'bg-[#F59E0B] text-white'
                                    : player.rank === 2
                                    ? 'bg-slate-400 text-white'
                                    : player.rank === 3
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-amber-100 text-[#92400E]'
                                }`}
                              >
                                {player.rank}
                              </span>

                              <img
                                src={player.avatar}
                                alt={player.name}
                                className="w-7 h-7 rounded-full object-cover border border-[#E5CFA0]"
                              />

                              <div className="text-left">
                                <div className="text-xs font-bold text-[#2B1707] flex items-center space-x-1">
                                  <span>{player.name}</span>
                                  {isMe && (
                                    <span className="px-1 py-0.2 rounded bg-[#F59E0B] text-white text-[8px] font-black">
                                      YOU
                                    </span>
                                  )}
                                </div>
                                <span className="text-[9px] text-[#7A5734] font-medium">
                                  {player.badge}
                                </span>
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-xs font-black text-[#0284C7] flex items-center space-x-1 tabular-nums">
                                <Gem className="w-3 h-3 text-[#0EA5E9]" />
                                <span>{player.coinsWon.toLocaleString()}</span>
                              </div>
                              <span className="text-[8px] text-[#7A5734]">Total Won</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5CFA0]">
                <button
                  type="button"
                  onClick={() => setIsLeaderboardOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white font-black text-xs transition cursor-pointer shadow-sm"
                >
                  Back to Game
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
