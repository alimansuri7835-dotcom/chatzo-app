import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { ROCKET_TIERS } from '../../data/rocketData';
import { RocketTier } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { ChatzoRocket3D } from './ChatzoRocket3D';
import {
  Rocket,
  Crown,
  Sparkles,
  Flame,
  CheckCircle2,
  X,
  Play,
  Zap,
  Clock,
  Gem,
  Heart,
  Star,
  Users,
  Eye,
  ChevronRight,
  Shield,
  Layers,
  ArrowRight,
} from 'lucide-react';

export const RocketStoryboardModal: React.FC = () => {
  const { isRocketStoryboardOpen, setIsRocketStoryboardOpen, launchRocket, user, addCoins, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'tiers' | 'storyboard' | 'leaderboard'>('tiers');
  const [selectedTier, setSelectedTier] = useState<RocketTier>(1);

  if (!isRocketStoryboardOpen) return null;

  const currentTier = ROCKET_TIERS.find((t) => t.tier === selectedTier) || ROCKET_TIERS[0];

  const handleTestLaunch = (tier: RocketTier) => {
    soundEngine.playRocketIgnition();
    const config = ROCKET_TIERS.find((t) => t.tier === tier) || ROCKET_TIERS[0];
    if ((user.diamonds || 0) < config.coinCost) {
      showToast('💳 Insufficient Diamonds! Please recharge via Wallet first.', 'error');
      return;
    }
    setTimeout(() => {
      launchRocket(tier);
      setIsRocketStoryboardOpen(false);
    }, 150);
  };

  // 8-step in-room launch animation storyboard steps from prompt
  const storyboardSteps = [
    {
      step: 1,
      title: 'Gift Initiated',
      subtitle: 'User sends Rocket Booster',
      desc: 'Participant clicks Rocket Booster gift in chatroom or uses the launchpad.',
      icon: '🎁',
      color: '#d946ef',
    },
    {
      step: 2,
      title: 'Bottom-Center Launch',
      subtitle: 'Rocket emerges into stage',
      desc: 'Rocket ignites with billowing volumetric purple smoke and blasts upward from bottom-center of the chatroom.',
      icon: '🚀',
      color: '#ec4899',
    },
    {
      step: 3,
      title: 'Center Screen Rise',
      subtitle: 'Approaches focal position',
      desc: 'The rocket decelerates into center-screen with specular highlights and active thruster fire.',
      icon: '✨',
      color: '#f59e0b',
    },
    {
      step: 4,
      title: 'Cinematic Room Effect',
      subtitle: 'Full-room immersive aura',
      desc: 'Entire chatroom receives tier-specific visual aura: expanding shockwaves, floating hearts & golden stars.',
      icon: '🌌',
      color: '#8b5cf6',
    },
    {
      step: 5,
      title: 'Top Gifter Banner',
      subtitle: 'Prominent floating card',
      desc: 'Displays gifter avatar, username, crown badge, rocket level, diamond spend, and room name.',
      icon: '👑',
      color: '#eab308',
    },
    {
      step: 6,
      title: 'Tier Configured Hover',
      subtitle: '5s / 10s / 12s active duration',
      desc: 'Rocket remains visible with continuous animated thruster particles for the full tier duration.',
      icon: '⏱️',
      color: '#06b6d4',
    },
    {
      step: 7,
      title: 'Hyperdrive Acceleration',
      subtitle: 'Upward orbital departure',
      desc: 'Rocket accelerates upward with glowing speed streaks and disappears into orbit.',
      icon: '⚡',
      color: '#3b82f6',
    },
    {
      step: 8,
      title: 'Chatroom Clear & Airdrop',
      subtitle: 'Normal controls restored',
      desc: 'Chatroom controls, seats, and chat remain fully accessible. Diamond airdrop reward card available for room members.',
      icon: '💎',
      color: '#10b981',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[94vh] rounded-3xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-6 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden text-[#0F172A]">
        {/* Modal Header */}
        <div
          className="flex items-center justify-between p-3.5 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 mb-3 border-b border-[#E2E8F0] relative z-10 shrink-0"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-md shadow-indigo-500/20">
              <Rocket className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0F172A]">
                  CHATZO PREMIUM ROCKET BOOSTER SYSTEM
                </h2>
              </div>
              <p className="text-xs text-[#64748B]">
                Official UI/UX Design Reference &amp; 3D Rocket Gifting Architecture
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              setIsRocketStoryboardOpen(false);
            }}
            className="p-2 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer shadow-xs"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-3 flex items-center space-x-2 p-1 rounded-2xl bg-white border border-[#E2E8F0] shrink-0 relative z-10 shadow-xs">
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('tiers');
            }}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer ${
              activeTab === 'tiers'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>5 Rocket Tiers</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('storyboard');
            }}
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition cursor-pointer ${
              activeTab === 'storyboard'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>8-Step Launch Storyboard</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: 5 ROCKET TIERS SHOWCASE (3D MODELS & COMPARISON) */}
        {/* ======================================================== */}
        {activeTab === 'tiers' && (
          <div className="flex-1 overflow-y-auto pr-1 space-y-4 no-scrollbar relative z-10">
            {/* Tier Selector Carousel */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {ROCKET_TIERS.map((tier) => {
                const isSelected = selectedTier === tier.tier;
                return (
                  <button
                    key={tier.tier}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedTier(tier.tier);
                    }}
                    className={`p-2 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center relative overflow-hidden ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#EEF2FF] to-white border-[#6366F1] ring-2 ring-indigo-500/25 shadow-sm'
                        : 'bg-white hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    <span className="text-base sm:text-lg mb-1">{tier.rocketIcon}</span>
                    <span className="text-[10px] font-black uppercase text-[#0F172A]">LV.{tier.tier}</span>
                    <span className="text-[9px] text-[#D97706] font-bold whitespace-nowrap tabular-nums">
                      {(tier.coinCost / 1000).toFixed(0)}K
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Tier Spotlight Card */}
            <div className="rounded-3xl bg-white border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
                {/* 3D Rocket Interactive Render (Keep inner 3D viewport dark for 3D contrast) */}
                <div className="relative flex flex-col items-center shrink-0">
                  <div className="w-48 h-56 sm:w-56 sm:h-64 rounded-3xl bg-gradient-to-b from-[#0F172A] to-[#1E1B4B] border border-indigo-300/40 flex items-center justify-center p-2 relative overflow-hidden shadow-lg">
                    <ChatzoRocket3D
                      tier={selectedTier}
                      size="lg"
                      showPlatform={true}
                      showSmoke={true}
                      showEnergyRings={true}
                      showFloatingHeartsAndStars={true}
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/80 border border-indigo-400/50 text-[9px] font-black text-indigo-200">
                      3D Asset Preview
                    </div>
                  </div>

                  {/* 1-Click Test Launch Button */}
                  <button
                    onClick={() => handleTestLaunch(selectedTier)}
                    className="mt-3 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-500/20 cursor-pointer active:scale-95 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-white text-white" />
                    <span>TEST LAUNCH ANIMATION</span>
                  </button>
                </div>

                {/* Tier Specifications */}
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h3 className="text-lg sm:text-xl font-black text-[#0F172A]">{currentTier.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-[#D97706] border border-amber-200 text-[10px] font-black uppercase">
                      {currentTier.badge}
                    </span>
                  </div>

                  <p className="text-xs text-[#6366F1] font-bold mt-0.5">{currentTier.subtitle}</p>

                  <p className="text-xs text-[#475569] mt-2 leading-relaxed">
                    {currentTier.description}
                  </p>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4 text-xs">
                    <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200">
                      <span className="text-[10px] text-[#64748B] uppercase font-bold block">Diamond Cost</span>
                      <span className="text-sm font-black text-[#0284C7] tabular-nums">
                        💎 {currentTier.coinCost.toLocaleString()}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200">
                      <span className="text-[10px] text-[#64748B] uppercase font-bold block">Diamond Drop</span>
                      <span className="text-sm font-black text-sky-700 tabular-nums">
                        💎 {currentTier.diamondPool.toLocaleString()}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                      <span className="text-[10px] text-[#64748B] uppercase font-bold block">Room Duration</span>
                      <span className="text-sm font-black text-[#6366F1] tabular-nums">
                        ⏱️ {currentTier.durationSeconds} Seconds
                      </span>
                    </div>
                  </div>

                  {/* Visual Features Checklist */}
                  <div className="mt-4 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1.5">
                    <div className="flex items-center space-x-2 text-[#1E293B]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      <span>Signature glossy obsidian fuselage with neon magenta &amp; gold trims</span>
                    </div>
                    <div className="flex items-center space-x-2 text-[#1E293B]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      <span>Glowing Chatzo crown insignia &amp; bold neon CHATZO typography</span>
                    </div>
                    <div className="flex items-center space-x-2 text-[#1E293B]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      <span>Volumetric purple billowing smoke &amp; high-tech circular LED launchpad</span>
                    </div>
                    <div className="flex items-center space-x-2 text-[#1E293B]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      <span>Floating Top Gifter banner visible throughout full launch sequence</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: 8-STEP IN-ROOM LAUNCH STORYBOARD DIAGRAM */}
        {/* ======================================================== */}
        {activeTab === 'storyboard' && (
          <div className="flex-1 overflow-y-auto pr-1 space-y-3 no-scrollbar relative z-10">
            <div className="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-[#1E293B] flex items-center justify-between">
              <span>Sequence executed in chatroom upon gift trigger:</span>
              <span className="text-[#6366F1] font-bold">Duration: 5s / 10s / 12s</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {storyboardSteps.map((step) => (
                <div
                  key={step.step}
                  className="p-3 rounded-2xl bg-white border border-[#E2E8F0] flex items-start space-x-3 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-indigo-300 transition"
                >
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 shadow-xs border"
                    style={{
                      backgroundColor: `${step.color}18`,
                      borderColor: `${step.color}40`,
                    }}
                  >
                    <span>{step.icon}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-black uppercase text-[#6366F1]">
                        STEP {step.step}
                      </span>
                      <h4 className="text-xs font-black text-[#0F172A] truncate">{step.title}</h4>
                    </div>
                    <p className="text-[10.5px] text-[#D97706] font-bold">{step.subtitle}</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-center">
              <button
                onClick={() => handleTestLaunch(1)}
                className="py-3 px-6 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center space-x-2 shadow-lg shadow-indigo-500/25 cursor-pointer active:scale-95 transition"
              >
                <Rocket className="w-4 h-4 text-amber-200" />
                <span>EXPERIENCE LIVE IN-ROOM LAUNCH SEQUENCE</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
