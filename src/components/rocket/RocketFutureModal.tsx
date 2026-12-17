import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  Rocket,
  Crown,
  Trophy,
  Flame,
  Sparkles,
  Zap,
  Clock,
  ChevronRight,
  Gift,
  Users,
  Medal,
  Award,
  History,
  Info,
  CheckCircle2,
  Play,
  ClipboardList,
  HelpCircle,
  Eye,
  ImageIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ROCKET_CONTRIBUTION_TIERS,
  ROCKET_LEVELS,
  INITIAL_ROCKET_RECORDS,
  RocketContributionTier,
} from '../../data/rocketFutureData';
import { soundEngine } from '../../utils/soundEffects';
import { ChatzoRocket3D } from './ChatzoRocket3D';
import { RocketTier } from '../../types';

// 5 Rocket Skins matching Image 2
interface RocketSkin {
  id: string;
  level: number;
  name: string;
  primaryColor: string;
  glowColor: string;
  thrusterColor: string;
  accentColor: string;
  unlocked: boolean;
}

const ROCKET_SKINS: RocketSkin[] = [
  {
    id: 'skin-gold',
    level: 5,
    name: 'Imperial Gold Rocket',
    primaryColor: '#facc15',
    glowColor: '#eab308',
    thrusterColor: '#f97316',
    accentColor: '#fde047',
    unlocked: true,
  },
  {
    id: 'skin-rose',
    level: 4,
    name: 'Cyber Rose Rocket',
    primaryColor: '#f43f5e',
    glowColor: '#ec4899',
    thrusterColor: '#a855f7',
    accentColor: '#fda4af',
    unlocked: true,
  },
  {
    id: 'skin-silver',
    level: 3,
    name: 'Silver Chrome Rocket',
    primaryColor: '#e2e8f0',
    glowColor: '#94a3b8',
    thrusterColor: '#38bdf8',
    accentColor: '#ffffff',
    unlocked: true,
  },
  {
    id: 'skin-blue',
    level: 2,
    name: 'Azure Plasma Rocket',
    primaryColor: '#0ea5e9',
    glowColor: '#06b6d4',
    thrusterColor: '#3b82f6',
    accentColor: '#7dd3fc',
    unlocked: true,
  },
  {
    id: 'skin-classic',
    level: 1,
    name: 'Classic Booster Rocket',
    primaryColor: '#f8fafc',
    glowColor: '#a855f7',
    thrusterColor: '#06b6d4',
    accentColor: '#c084fc',
    unlocked: true,
  },
];

export const RocketFutureModal: React.FC = () => {
  const {
    isRocketFutureOpen,
    setIsRocketFutureOpen,
    user,
    rocketPoints,
    rocketLevel,
    rocketRank,
    roomRocketPoints,
    rocketLeaderboard,
    rocketRecords,
    rocketFuelPercent,
    setRocketFuelPercent,
    addRocketFuel,
    rocketGiftingCoins,
    addRocketGiftingCoins,
    activeRocketTier,
    nextRocketTierTarget,
    launchRocket,
    showToast,
    activeRoom,
  } = useApp();

  const [selectedSkinId, setSelectedSkinId] = useState<string>('skin-classic');
  const [activePodiumTab, setActivePodiumTab] = useState<'top1' | 'top2' | 'top3' | 'in_room'>('top1');
  const [isLaunching, setIsLaunching] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showRecordsModal, setShowRecordsModal] = useState<boolean>(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);
  const [showRefImageModal, setShowRefImageModal] = useState<boolean>(false);

  if (!isRocketFutureOpen) return null;

  const activeSkin = ROCKET_SKINS.find((s) => s.id === selectedSkinId) || ROCKET_SKINS[4];

  // Quick Fuel (+50,000 Diamonds Gifting Fuel)
  const handleQuickFuel = () => {
    soundEngine.playCoinWin();
    addRocketGiftingCoins(50000);
    showToast('⚡ Added +50,000 💎 Diamonds Gifting Fuel! Launching towards next tier!', 'success');
  };

  // Launch Rocket Action
  const handleLaunchRocket = () => {
    if (isLaunching) return;

    setIsLaunching(true);
    soundEngine.playRocketIgnition();

    // Trigger full screen rocket animation for current active tier
    launchRocket(activeRocketTier, undefined, undefined, true);

    showToast(`🚀 Tier ${activeRocketTier} Rocket Blast-Off! Raining lucky diamonds across the broad!`, 'success');

    setTimeout(() => {
      setIsLaunching(false);
    }, 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-0 sm:p-3 animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md h-full max-h-[96vh] sm:rounded-3xl bg-[#F8FAFC] text-[#0F172A] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.18)] border border-[#E2E8F0]">
        {/* ========================================================= */}
        {/* 1. TOP LIVE TICKERS */}
        {/* ========================================================= */}
        <div
          className="relative z-10 p-2 space-y-1.5 shrink-0 border-b border-[#E2E8F0]"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          {/* Ticker 1 */}
          <div className="flex items-center justify-between px-2.5 py-1 rounded-xl bg-white border border-amber-200 text-[10.5px] shadow-xs">
            <div className="flex items-center space-x-1.5 min-w-0">
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                S
              </div>
              <span className="font-bold text-[#0F172A] truncate max-w-[170px]">
                {activeRoom?.title || 'SUKOON-E-QALAB'} (R♡D☆X) won diamonds
              </span>
            </div>
            <div className="flex items-center space-x-1 shrink-0 ml-1">
              <button
                type="button"
                onClick={() => showToast('Greedy Pot game opened!', 'info')}
                className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-500 text-white font-black text-[9px] hover:brightness-105 active:scale-95 transition"
              >
                play
              </button>
              <span className="font-mono text-[#D97706] font-extrabold text-[10px] tabular-nums">+2134</span>
            </div>
          </div>

          {/* Ticker 2 */}
          <div className="flex items-center justify-between px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-[10.5px] shadow-xs">
            <div className="flex items-center space-x-1.5 min-w-0">
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white text-[9px] font-black flex items-center justify-center shrink-0">
                M
              </div>
              <span className="font-bold text-[#0F172A] truncate max-w-[170px]">
                Mysterious wins Jackpot
              </span>
            </div>
            <button
              type="button"
              onClick={() => showToast('Jackpot game opened!', 'info')}
              className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-500 text-white font-black text-[9px] hover:brightness-105 active:scale-95 transition"
            >
              play
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 2. MAIN SCI-FI LAUNCHPAD & CONTROLS */}
        {/* ========================================================= */}
        <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar flex flex-col justify-between p-3 space-y-2.5">
          {/* Dark 3D Stage Card for Rocket & Launch Controls */}
          <div className="relative flex items-center justify-between min-h-[228px] rounded-3xl bg-gradient-to-b from-[#0F172A] via-[#1E1B4B] to-[#0F172A] p-2.5 border border-indigo-200/30 shadow-md overflow-hidden">
            {/* ---------------- LEFT COLUMN: ROCKET SKINS ---------------- */}
            <div className="flex flex-col items-center space-y-1.5 shrink-0 z-20">
              {/* Level 1 Glowing Circular Badge */}
              <div className="relative w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] border-2 border-indigo-200 flex items-center justify-center font-black text-white text-xs shadow-md">
                {rocketLevel || 1}
              </div>

              {/* Stack of 5 Rocket Skins */}
              <div className="flex flex-col space-y-1">
                {ROCKET_SKINS.map((skin) => {
                  const isSelected = skin.id === selectedSkinId;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedSkinId(skin.id);
                      }}
                      className={`relative w-8 h-8 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-900/90 border-2 border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.8)] scale-105'
                          : 'bg-white/10 border border-white/15 hover:border-indigo-300/60 hover:bg-white/20'
                      }`}
                      title={skin.name}
                    >
                      <img
                        src="/assets/rocket_booster_icon.svg"
                        alt={skin.name}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 object-contain"
                      />
                      {skin.level === 1 && (
                        <span className="text-[7px] font-black text-cyan-300 -mt-0.5 leading-none uppercase">
                          Lv.1
                        </span>
                      )}
                      {isSelected && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-cyan-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ---------------- CENTER STAGE: 3D FUTURISTIC ROCKET ---------------- */}
            <div className="relative flex-1 flex flex-col items-center justify-center h-56 select-none overflow-hidden">
              {/* Sci-Fi Gantry Ring Portal Halo behind Rocket */}
              <div className="absolute w-44 h-44 rounded-full border border-indigo-400/25 bg-radial-gradient from-indigo-500/15 to-transparent blur-[1px]" />
              <div className="absolute w-36 h-36 rounded-full border-2 border-dashed border-cyan-400/30 animate-spin [animation-duration:35s]" />

              {/* Launchpad Platform Rings at bottom */}
              <div className="absolute bottom-2 w-48 h-10 rounded-full border-2 border-cyan-400/60 bg-gradient-to-t from-cyan-500/20 to-indigo-600/20 shadow-[0_0_20px_rgba(6,182,212,0.45)] flex items-center justify-center">
                <div className="w-36 h-6 rounded-full border border-fuchsia-400/70 bg-fuchsia-500/15" />
              </div>

              {/* Idle Thruster Flames Particle Emitter */}
              <div className="absolute bottom-5 flex justify-center space-x-1.5 z-10">
                <motion.div
                  animate={{
                    height: isLaunching ? [40, 90, 60] : [14, 28, 16],
                    opacity: [0.8, 1, 0.7],
                  }}
                  transition={{ repeat: Infinity, duration: 0.3 }}
                  className="w-2.5 rounded-full bg-gradient-to-b from-cyan-300 via-blue-500 to-transparent blur-[1px]"
                />
                <motion.div
                  animate={{
                    height: isLaunching ? [60, 110, 80] : [20, 36, 22],
                    opacity: [0.9, 1, 0.8],
                  }}
                  transition={{ repeat: Infinity, duration: 0.25, delay: 0.05 }}
                  className="w-4 rounded-full bg-gradient-to-b from-amber-200 via-orange-500 to-transparent blur-[1px]"
                />
                <motion.div
                  animate={{
                    height: isLaunching ? [40, 90, 60] : [14, 28, 16],
                    opacity: [0.8, 1, 0.7],
                  }}
                  transition={{ repeat: Infinity, duration: 0.32, delay: 0.1 }}
                  className="w-2.5 rounded-full bg-gradient-to-b from-cyan-300 via-blue-500 to-transparent blur-[1px]"
                />
              </div>

              {/* 3D Standing Rocket */}
              <motion.div
                animate={
                  isLaunching
                    ? { y: [-10, -220, -10], scale: [1, 1.2, 1] }
                    : { y: [-3, 4, -3] }
                }
                transition={
                  isLaunching
                    ? { duration: 1.8, ease: 'easeInOut' }
                    : { repeat: Infinity, duration: 3, ease: 'easeInOut' }
                }
                className="relative z-20 flex flex-col items-center cursor-pointer group"
                onClick={handleLaunchRocket}
                title="Tap to Launch Rocket"
              >
                <div className="relative w-40 h-44 flex items-center justify-center filter drop-shadow-[0_12px_24px_rgba(99,102,241,0.5)] group-hover:scale-105 transition-transform overflow-visible">
                  <ChatzoRocket3D
                    tier={activeSkin.level as RocketTier}
                    size="md"
                    showPlatform={false}
                    showFloatingHeartsAndStars={true}
                  />
                </div>

                {/* Skin Name & Ref Image Trigger */}
                <div className="mt-1 flex items-center space-x-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-indigo-400/50 text-[9px] font-black text-amber-300 uppercase tracking-wider backdrop-blur-sm shadow-md">
                    {activeSkin.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRefImageModal(true);
                    }}
                    className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-black text-[8px] font-black uppercase tracking-wider shadow-sm flex items-center space-x-0.5 cursor-pointer active:scale-95 transition"
                    title="View Reference Image Blueprint"
                  >
                    <Eye className="w-2.5 h-2.5" />
                    <span>Ref Image</span>
                  </button>
                </div>
              </motion.div>
            </div>

            {/* ---------------- RIGHT COLUMN: FUEL CYLINDER & 4 BUTTONS ---------------- */}
            <div className="flex flex-col items-center space-y-2 shrink-0 z-20">
              <div className="flex flex-col space-y-1.5">
                <button
                  type="button"
                  onClick={() => setIsRocketFutureOpen(false)}
                  className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center transition active:scale-95 shadow-md"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowRefImageModal(true)}
                  className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 to-yellow-300 hover:brightness-110 border border-amber-200 text-slate-950 flex items-center justify-center transition active:scale-95 shadow-md"
                  title="View Rocket Booster Reference Image"
                >
                  <Eye className="w-4 h-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowRulesModal(true)}
                  className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center transition active:scale-95 shadow-md"
                  title="Rules & Info"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowRecordsModal(true)}
                  className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center transition active:scale-95 shadow-md"
                  title="Launch Records"
                >
                  <ClipboardList className="w-4 h-4" />
                </button>
              </div>

              {/* Vertical Glass Fuel Tube / Cylinder Tank */}
              <div className="relative w-7 h-24 rounded-full bg-slate-950/75 border-2 border-indigo-300/60 p-0.5 flex flex-col justify-end overflow-hidden shadow-[0_0_12px_rgba(99,102,241,0.4)]">
                <motion.div
                  initial={{ height: '0%' }}
                  animate={{ height: `${Math.max(5, rocketFuelPercent)}%` }}
                  transition={{ duration: 0.6 }}
                  className={`w-full rounded-full transition-all ${
                    rocketFuelPercent >= 100
                      ? 'bg-gradient-to-t from-fuchsia-600 via-pink-500 to-amber-300 shadow-[0_0_10px_rgba(236,72,153,0.9)] animate-pulse'
                      : 'bg-gradient-to-t from-indigo-600 via-violet-500 to-cyan-400'
                  }`}
                />
                <div className="absolute inset-y-0 left-1 w-1 bg-white/30 rounded-full pointer-events-none" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-full bg-slate-900/85 border border-indigo-400/60 text-[8.5px] font-black text-amber-300 whitespace-nowrap shadow-md tabular-nums">
                  {rocketFuelPercent}%
                </div>
              </div>
            </div>
          </div>

          {/* ---------------- GIFTING PROGRESS & LAUNCH ACTIONS ---------------- */}
          <div className="space-y-2 bg-white p-3 rounded-2xl border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#0F172A] flex items-center space-x-1 tabular-nums">
                <span>⚡ Gifting Fuel:</span>
                <span className="text-[#6366F1] font-extrabold">{rocketGiftingCoins.toLocaleString()}</span>
                <span className="text-[#94A3B8]">/</span>
                <span className="text-[#0284C7] font-black">{nextRocketTierTarget.toLocaleString()} 💎</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] font-black border border-indigo-200">
                Tier {activeRocketTier} • {activeRocketTier === 1 ? '2 Lakh' : activeRocketTier === 2 ? '5 Lakh' : activeRocketTier === 3 ? '10 Lakh' : activeRocketTier === 4 ? '25 Lakh' : '50 Lakh'}
              </span>
            </div>

            {/* Gifting Tiers Progress Bar */}
            <div className="relative w-full h-3 bg-slate-200 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, rocketFuelPercent)}%` }}
                transition={{ duration: 0.5 }}
                className="h-full rounded-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-500"
              />
            </div>

            {/* Lakh Milestones Strip */}
            <div className="grid grid-cols-5 gap-1 text-[8.5px] font-black text-center pt-0.5">
              {[
                { tier: 1, label: '2 Lakh', coins: 200000 },
                { tier: 2, label: '5 Lakh', coins: 500000 },
                { tier: 3, label: '10 Lakh', coins: 1000000 },
                { tier: 4, label: '25 Lakh', coins: 2500000 },
                { tier: 5, label: '50 Lakh', coins: 5000000 },
              ].map((m) => {
                const isPassed = rocketGiftingCoins >= m.coins;
                const isCurrent = activeRocketTier === m.tier;
                return (
                  <div
                    key={m.tier}
                    className={`py-1 rounded-lg border flex flex-col items-center transition ${
                      isPassed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : isCurrent
                        ? 'bg-indigo-50 border-[#6366F1] text-[#6366F1] shadow-xs'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                    }`}
                  >
                    <span>{m.label}</span>
                    <span className="text-[7px] opacity-80">{isPassed ? '✓ Done' : isCurrent ? 'Active' : 'Locked'}</span>
                  </div>
                );
              })}
            </div>

            {/* Launch / Quick Fuel Action Buttons */}
            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={handleQuickFuel}
                className="flex-1 py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 border border-[#E2E8F0] text-xs font-bold text-[#0F172A] flex items-center justify-center space-x-1 active:scale-95 transition"
              >
                <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>+50K Gifting Fuel</span>
              </button>

              <button
                type="button"
                onClick={handleLaunchRocket}
                className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center space-x-1.5 shadow-md active:scale-95 transition cursor-pointer ${
                  rocketFuelPercent >= 100 || rocketGiftingCoins >= nextRocketTierTarget
                    ? 'bg-gradient-to-r from-[#F59E0B] via-orange-500 to-rose-500 text-white hover:brightness-105 animate-bounce'
                    : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:brightness-105 shadow-indigo-500/20'
                }`}
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{rocketFuelPercent >= 100 ? 'LAUNCH ROCKET! 🚀' : 'Test Launch 🚀'}</span>
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* 3. BOTTOM SECTION: MY REWARD & PODIUM TABS */}
          {/* ========================================================= */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-sm"
              >
                My Reward
              </button>

              <div className="flex items-center space-x-1">
                {[
                  { id: 'top1', label: 'Top1' },
                  { id: 'top2', label: 'Top2' },
                  { id: 'top3', label: 'Top3' },
                  { id: 'in_room', label: 'In Room' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePodiumTab(tab.id as any)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition ${
                      activePodiumTab === tab.id
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                        : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Podium Reward Cards Showcase */}
            <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex items-center justify-between">
              {activePodiumTab === 'top1' && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🥇</span>
                    <div>
                      <div className="text-xs font-black text-[#D97706]">Top 1 Rocket King Reward</div>
                      <div className="text-[10px] text-[#64748B]">
                        50,000 Diamonds + Gold Crown Badge + VIP Launch FX
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0284C7] text-[10px] font-black border border-sky-200 tabular-nums">
                    50K 💎
                  </span>
                </div>
              )}

              {activePodiumTab === 'top2' && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🥈</span>
                    <div>
                      <div className="text-xs font-black text-[#0F172A]">Top 2 Rocket Lord Reward</div>
                      <div className="text-[10px] text-[#64748B]">
                        30,000 Diamonds + Silver Lord Chat Badge
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0284C7] text-[10px] font-black border border-sky-200 tabular-nums">
                    30K 💎
                  </span>
                </div>
              )}

              {activePodiumTab === 'top3' && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🥉</span>
                    <div>
                      <div className="text-xs font-black text-amber-700">Top 3 Rocket Knight Reward</div>
                      <div className="text-[10px] text-[#64748B]">
                        15,000 Diamonds + Bronze Knight Badge
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0284C7] text-[10px] font-black border border-sky-200 tabular-nums">
                    15K 💎
                  </span>
                </div>
              )}

              {activePodiumTab === 'in_room' && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🎁</span>
                    <div>
                      <div className="text-xs font-black text-sky-700">In Room Audience Bonus</div>
                      <div className="text-[10px] text-[#64748B]">
                        Whole-room diamond drops whenever a rocket launches!
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-black border border-sky-200">
                    Rain 💎
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* 4. FOOTER: ROCKET KING TOP 3 AVATARS */}
          {/* ========================================================= */}
          <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between shrink-0 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div>
              <h4 className="text-xs font-black text-[#0F172A]">Rocket king</h4>
              <p className="text-[9px] text-[#64748B] font-semibold">last / this week</p>
            </div>

            <div className="flex items-center space-x-2">
              {rocketLeaderboard.slice(0, 3).map((player, idx) => (
                <div key={player.userId || idx} className="relative flex flex-col items-center">
                  <span className="text-xs -mb-1">
                    {idx === 0 ? '👑' : idx === 1 ? '🥈' : '🥉'}
                  </span>
                  <div
                    className={`w-7 h-7 rounded-full overflow-hidden border-2 bg-slate-100 ${
                      idx === 0
                        ? 'border-amber-400 ring-1 ring-amber-400/50'
                        : idx === 1
                        ? 'border-slate-300'
                        : 'border-amber-600'
                    }`}
                  >
                    <img
                      src={player.avatar}
                      alt={player.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setShowLeaderboardModal(true)}
                className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 ml-1"
                title="View Full Rocket King Leaderboard"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ================= RULES MODAL ================= */}
        {showRulesModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
            <div className="relative w-full max-w-xs p-4 rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] space-y-3 shadow-[0_20px_50px_rgba(15,23,42,0.18)]">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <span className="font-black text-[#D97706] text-sm flex items-center gap-1.5">
                  <Rocket className="w-4 h-4" /> Rocket System Rules
                </span>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-xs space-y-2 text-[#475569] leading-relaxed max-h-[60vh] overflow-y-auto no-scrollbar pr-1">
                <p>
                  🚀 <b className="text-[#0F172A]">Rocket Launch:</b> When room members send gifts, rocket fuel fills up automatically. Once the cylinder reaches 100%, the rocket is ready to blast off!
                </p>
                <p>
                  💎 <b className="text-[#0F172A]">Whole Room Diamond Rain:</b> Every time the rocket blasts off, all audience members in the room collect lucky diamond rewards!
                </p>
                <p>
                  👑 <b className="text-[#0F172A]">Rocket King Leaderboard:</b> The top 3 users with the highest fueling contributions become the Rocket Kings of the week and earn exclusive badges and massive diamond pots!
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs transition active:scale-95"
              >
                Understood!
              </button>
            </div>
          </div>
        )}

        {/* ================= RECORDS MODAL ================= */}
        {showRecordsModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
            <div className="relative w-full max-w-xs p-4 rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] space-y-3 shadow-[0_20px_50px_rgba(15,23,42,0.18)]">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <span className="font-black text-[#6366F1] text-sm flex items-center gap-1.5">
                  <History className="w-4 h-4" /> Launch History
                </span>
                <button
                  type="button"
                  onClick={() => setShowRecordsModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2 text-xs max-h-[60vh] overflow-y-auto no-scrollbar pr-1">
                {rocketRecords.slice(0, 5).map((rec, i) => (
                  <div key={rec.id || i} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                    <div>
                      <div className="font-bold text-[#0F172A]">{rec.roundName || 'Season Launch Round'}</div>
                      <div className="text-[10px] text-[#64748B]">{rec.date}</div>
                    </div>
                    <span className="text-[10px] font-black text-[#0284C7] tabular-nums">
                      +{rec.rewardCoins?.toLocaleString()} 💎
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowRecordsModal(false)}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs transition active:scale-95"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* ================= FULL LEADERBOARD MODAL ================= */}
        {showLeaderboardModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
            <div className="relative w-full max-w-xs p-4 rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] space-y-3 shadow-[0_20px_50px_rgba(15,23,42,0.18)]">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <span className="font-black text-[#D97706] text-sm flex items-center gap-1.5">
                  <Crown className="w-4 h-4" /> Rocket King Leaderboard
                </span>
                <button
                  type="button"
                  onClick={() => setShowLeaderboardModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2 text-xs max-h-[60vh] overflow-y-auto no-scrollbar pr-1">
                {rocketLeaderboard.slice(0, 10).map((player) => (
                  <div
                    key={player.userId}
                    className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="font-black text-[#D97706] text-xs w-4 tabular-nums">
                        #{player.rank}
                      </span>
                      <img
                        src={player.avatar}
                        alt={player.name}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover border border-[#E2E8F0]"
                      />
                      <span className="font-bold text-[#0F172A] truncate max-w-[110px]">
                        {player.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-[#6366F1] tabular-nums">
                      {player.rocketPoints.toLocaleString()} pts
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowLeaderboardModal(false)}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs transition active:scale-95"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* ================= ROCKET BOOSTER REFERENCE IMAGE & BLUEPRINT MODAL ================= */}
        {showRefImageModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
            <div className="relative w-full max-w-sm p-4 rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] space-y-3 shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <div className="flex items-center space-x-2">
                  <span className="text-xl">🚀</span>
                  <div>
                    <h4 className="font-black text-sm text-[#0F172A]">
                      Rocket Booster Reference Image
                    </h4>
                    <p className="text-[10px] text-[#64748B]">Stage-1 Dual Heavy Propulsion Architecture</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRefImageModal(false)}
                  className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Reference Image Gallery */}
              <div className="space-y-2">
                <div className="relative w-full h-56 rounded-2xl bg-[#0F172A] border border-indigo-200 overflow-hidden flex items-center justify-center shadow-inner group">
                  <img
                    src="/assets/rocket_booster_reference.svg"
                    alt="Official Rocket Booster Reference Blueprint"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1 filter drop-shadow-[0_8px_20px_rgba(168,85,247,0.7)] group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/85 border border-cyan-400/60 text-[9px] font-black text-cyan-300 tracking-wider uppercase">
                    MK-IV Space Booster Blueprint
                  </span>
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-400 text-black text-[9px] font-black">
                    Official Reference
                  </span>
                </div>

                {/* Launchpad Reference Card */}
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center space-x-2.5">
                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-indigo-200 bg-indigo-50 flex items-center justify-center shrink-0 shadow-xs">
                    <img
                      src="/assets/rocket_booster_icon.svg"
                      alt="Orbital Launchpad Reference"
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-[#0F172A] block truncate">
                      Orbital Launchpad Reference
                    </span>
                    <span className="text-[9.5px] text-[#64748B] block leading-tight">
                      Atmospheric stage staging with whole-room diamond drops!
                    </span>
                  </div>
                </div>

                {/* Key Telemetry Specifications */}
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <span className="text-[#64748B] block text-[9px] font-bold">THRUST SYSTEM</span>
                    <span className="font-extrabold text-[#6366F1]">Stage-1 Dual Boosters</span>
                  </div>
                  <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <span className="text-[#64748B] block text-[9px] font-bold">DIAMOND RAIN</span>
                    <span className="font-extrabold text-[#D97706]">100% Active in Room</span>
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowRefImageModal(false)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs transition active:scale-95 shadow-md"
              >
                Close Reference Viewer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
