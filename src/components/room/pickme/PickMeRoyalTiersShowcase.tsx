import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Heart, Sparkles, X, Flame, ArrowRight, Play, Star } from 'lucide-react';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeRoyalTiersShowcaseProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PickMeRoyalTiersShowcase: React.FC<PickMeRoyalTiersShowcaseProps> = ({
  isOpen,
  onClose,
}) => {
  const [isPlayingMotion, setIsPlayingMotion] = useState(true);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-xl select-none overflow-y-auto no-scrollbar">
      {/* Cinematic Modal Container */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="relative w-full max-w-5xl rounded-[32px] bg-gradient-to-b from-[#1a0826] via-[#100318] to-[#07010a] border border-pink-500/30 shadow-[0_25px_80px_rgba(244,63,94,0.3)] text-white p-4 sm:p-6 overflow-hidden my-auto"
      >
        {/* Ambient Floating Particle Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-10 left-10 w-72 h-72 rounded-full bg-pink-600/15 blur-[100px] animate-pulse" />
          <div className="absolute bottom-10 right-10 w-80 h-80 rounded-full bg-amber-500/15 blur-[120px] animate-pulse" style={{ animationDuration: '4s' }} />
        </div>

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex flex-col">
            <div className="flex items-center space-x-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-pink-300 font-bold">
                Chatzo Voice Chatroom • Mutual Match Celebration
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black tracking-wider bg-gradient-to-r from-pink-400 via-rose-300 to-amber-300 bg-clip-text text-transparent mt-1 flex items-center space-x-2">
              <span>🪐 PICK ME — MUTUAL MATCH ROYAL TIERS</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-gray-300 mt-0.5">
              Gifting Milestones &amp; Live Dynamic Animation Sequences (0 - 50,000+ Diamonds)
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsPlayingMotion((prev) => !prev);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center space-x-1.5 transition cursor-pointer shadow-md ${
                isPlayingMotion
                  ? 'bg-emerald-500 text-white shadow-emerald-500/30'
                  : 'bg-white/10 hover:bg-white/20 text-gray-200'
              }`}
            >
              <Play className={`w-3.5 h-3.5 ${isPlayingMotion ? 'fill-current animate-pulse' : ''}`} />
              <span>{isPlayingMotion ? 'Motion Active' : 'Play Motion'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 3-PANEL SPLIT MOTION GRID CONTAINER */}
        {/* ======================================================== */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          
          {/* ====================================================== */}
          {/* COLUMN 1 (LEFT) — TIER 1 [0 - 5,000 Diamonds] */}
          {/* ====================================================== */}
          <div className="rounded-2xl bg-[#180524]/90 border border-pink-500/30 p-3 sm:p-4 flex flex-col space-y-3 relative overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
            {/* Tier Pill Header */}
            <div className="flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-pink-950/80 border border-pink-400/50 text-pink-300 text-[11px] font-black uppercase tracking-wider shadow-sm">
                TIER 1 • 0 - 5,000
              </span>
            </div>

            {/* Top Animation Stage: Pink Floral Heart Frame */}
            <div className="relative rounded-2xl bg-gradient-to-b from-[#2e093d] to-[#12021c] border border-pink-500/20 p-3 flex flex-col items-center justify-center min-h-[200px] overflow-hidden">
              {/* Floating ambient hearts */}
              {isPlayingMotion && (
                <div className="absolute inset-0 pointer-events-none">
                  <motion.div
                    animate={{ y: [-10, -40], opacity: [0, 1, 0], scale: [0.6, 1, 0.4] }}
                    transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut' }}
                    className="absolute bottom-10 left-8 text-pink-400 text-xs"
                  >
                    💖
                  </motion.div>
                  <motion.div
                    animate={{ y: [-5, -50], opacity: [0, 0.9, 0], scale: [0.5, 0.9, 0.3] }}
                    transition={{ duration: 3, repeat: Infinity, delay: 1, ease: 'easeOut' }}
                    className="absolute bottom-12 right-10 text-rose-300 text-xs"
                  >
                    🌸
                  </motion.div>
                </div>
              )}

              {/* Pink Floral Heart Frame Header */}
              <div className="relative flex flex-col items-center">
                {/* Bow & Roses top */}
                <span className="text-xl mb-[-6px] z-10">🎀</span>
                
                {/* Heart Container */}
                <motion.div
                  animate={isPlayingMotion ? { scale: [1, 1.05, 1] } : {}}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-44 h-28 rounded-3xl border-2 border-pink-400/60 bg-gradient-to-b from-pink-900/40 to-rose-950/50 flex flex-col items-center justify-center relative p-2 shadow-[0_0_20px_rgba(244,63,94,0.4)]"
                >
                  {/* Rose decorations on sides */}
                  <div className="absolute -left-2 top-4 text-base">🌹</div>
                  <div className="absolute -right-2 top-4 text-base">🌹</div>

                  {/* DPs + Connecting Heart */}
                  <div className="flex items-center space-x-3 relative z-10">
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-pink-500 to-rose-400 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
                        alt="Kabir"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <motion.div
                      animate={isPlayingMotion ? { scale: [1, 1.25, 1] } : {}}
                      transition={{ duration: 1.2, repeat: Infinity }}
                    >
                      <Heart className="w-6 h-6 text-pink-400 fill-pink-400" />
                    </motion.div>
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-rose-400 to-pink-500 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80"
                        alt="Aria"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Diamond Counter Badge */}
                  <div className="mt-2 px-3 py-0.5 rounded-full bg-gradient-to-r from-pink-600 to-rose-600 border border-pink-300/40 text-white text-[10px] font-black flex items-center space-x-1 shadow-sm">
                    <span>2,450 💎</span>
                  </div>
                </motion.div>

                {/* Bottom Ribbon */}
                <div className="mt-[-8px] z-20 px-4 py-1 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 text-white text-[9px] font-black uppercase tracking-wider shadow-md border border-pink-200/50">
                  MUTUAL MATCH 💕
                </div>
              </div>
            </div>

            {/* Couple Hug Illustration */}
            <div className="relative rounded-xl overflow-hidden border border-pink-500/20 bg-[#12011b] h-36 flex items-center justify-center">
              <motion.div
                animate={isPlayingMotion ? { y: [-2, 2, -2] } : {}}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <img
                  src="https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400&auto=format&fit=crop&q=80"
                  alt="Couple Hug"
                  className="w-full h-full object-cover opacity-85 hover:opacity-15 transition"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#180524] via-transparent to-transparent" />
                <span className="absolute bottom-2 text-[11px] font-bold text-pink-200">
                  Tender Romantic Hug &amp; Sway
                </span>
              </motion.div>
            </div>

            {/* Motion Flow Steps Section */}
            <div className="p-2.5 rounded-xl bg-black/40 border border-pink-500/20 space-y-1.5 text-[10px]">
              <span className="text-pink-300 font-bold block uppercase tracking-wider text-[9px] mb-1">
                Motion Flow (Tier 1)
              </span>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>1. Heart Pulse &amp; DP Entrance</span>
                <span className="text-pink-400 font-bold">Active</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>2. Floating Hearts &amp; Petals</span>
                <span className="text-pink-400 font-bold">Looping</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5">
                <span>3. Couple Hug Embrace</span>
                <span className="text-pink-400 font-bold">Swaying</span>
              </div>
            </div>
          </div>

          {/* ====================================================== */}
          {/* COLUMN 2 (CENTER) — TIER 2 [5,000 - 25,000 Diamonds] */}
          {/* ====================================================== */}
          <div className="rounded-2xl bg-[#200714]/90 border border-amber-500/40 p-3 sm:p-4 flex flex-col space-y-3 relative overflow-hidden shadow-[0_10px_35px_rgba(245,158,11,0.25)]">
            {/* Tier Pill Header */}
            <div className="flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-amber-950/80 border border-amber-400/60 text-amber-300 text-[11px] font-black uppercase tracking-wider shadow-sm flex items-center space-x-1">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span>TIER 2 • 5K - 25K</span>
              </span>
            </div>

            {/* Top Animation Stage: Golden Crown Heart Frame */}
            <div className="relative rounded-2xl bg-gradient-to-b from-[#381206] to-[#140302] border border-amber-500/30 p-3 flex flex-col items-center justify-center min-h-[200px] overflow-hidden">
              {/* Floating golden sparkle particles */}
              {isPlayingMotion && (
                <div className="absolute inset-0 pointer-events-none">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0 border border-dashed border-amber-400/30 rounded-3xl m-2"
                  />
                </div>
              )}

              {/* Golden Crown Header */}
              <div className="relative flex flex-col items-center">
                <motion.div
                  animate={isPlayingMotion ? { y: [-3, 3, -3] } : {}}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="mb-[-8px] z-10"
                >
                  <Crown className="w-6 h-6 text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
                </motion.div>

                {/* Golden Heart Frame */}
                <motion.div
                  animate={isPlayingMotion ? { scale: [1, 1.04, 1] } : {}}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-44 h-28 rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-amber-950/60 to-rose-950/60 flex flex-col items-center justify-center relative p-2 shadow-[0_0_25px_rgba(245,158,11,0.5)]"
                >
                  <div className="absolute -left-2 top-4 text-base">✨</div>
                  <div className="absolute -right-2 top-4 text-base">✨</div>

                  {/* DPs */}
                  <div className="flex items-center space-x-3 relative z-10">
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 to-rose-500 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"
                        alt="Kabir"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <motion.div
                      animate={isPlayingMotion ? { rotate: [0, 15, -15, 0] } : {}}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <Sparkles className="w-6 h-6 text-amber-300 animate-spin" style={{ animationDuration: '4s' }} />
                    </motion.div>
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 to-amber-400 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80"
                        alt="Aria"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Diamond Counter Badge */}
                  <div className="mt-2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-600 border border-amber-200/50 text-white text-[10px] font-black flex items-center space-x-1 shadow-sm">
                    <span>12,450 💎</span>
                  </div>
                </motion.div>

                {/* Golden Ribbon */}
                <div className="mt-[-8px] z-20 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-slate-950 text-[9px] font-black uppercase tracking-wider shadow-md border border-amber-200">
                  GOLDEN COUPLE MATCH 👑
                </div>
              </div>
            </div>

            {/* Couple Hug Illustration with Golden Aura */}
            <div className="relative rounded-xl overflow-hidden border border-amber-500/30 bg-[#160205] h-36 flex items-center justify-center">
              <motion.div
                animate={isPlayingMotion ? { scale: [1, 1.03, 1] } : {}}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <img
                  src="https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=400&auto=format&fit=crop&q=80"
                  alt="Golden Embrace"
                  className="w-full h-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#200714] via-transparent to-transparent" />
                <span className="absolute bottom-2 text-[11px] font-bold text-amber-200">
                  Swirling Golden Aura &amp; Fairy Lights
                </span>
              </motion.div>
            </div>

            {/* Motion Flow Steps Section */}
            <div className="p-2.5 rounded-xl bg-black/40 border border-amber-500/20 space-y-1.5 text-[10px]">
              <span className="text-amber-300 font-bold block uppercase tracking-wider text-[9px] mb-1">
                Motion Flow (Tier 2)
              </span>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>1. Golden Crown &amp; DP Pulse</span>
                <span className="text-amber-400 font-bold">Active</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>2. Swirling Gold &amp; Petals</span>
                <span className="text-amber-400 font-bold">Looping</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5">
                <span>3. Tender Golden Embrace</span>
                <span className="text-amber-400 font-bold">Glowing</span>
              </div>
            </div>
          </div>

          {/* ====================================================== */}
          {/* COLUMN 3 (RIGHT) — TIER 3 [25,000 - 50,000+ Diamonds] */}
          {/* ====================================================== */}
          <div className="rounded-2xl bg-[#241304]/90 border border-yellow-400/50 p-3 sm:p-4 flex flex-col space-y-3 relative overflow-hidden shadow-[0_10px_40px_rgba(234,179,8,0.35)]">
            {/* Tier Pill Header */}
            <div className="flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-yellow-950/90 border border-yellow-300 text-yellow-300 text-[11px] font-black uppercase tracking-wider shadow-sm flex items-center space-x-1 animate-pulse">
                <Crown className="w-3.5 h-3.5 text-yellow-400" />
                <span>TIER 3 • 25K - 50K+</span>
              </span>
            </div>

            {/* Top Animation Stage: Grand Royal Crown & Angel Wings */}
            <div className="relative rounded-2xl bg-gradient-to-b from-[#422507] to-[#150a02] border border-yellow-500/40 p-3 flex flex-col items-center justify-center min-h-[200px] overflow-hidden">
              {/* Fireworks and Wings */}
              {isPlayingMotion && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-between px-2">
                  <motion.span
                    animate={{ rotate: [-5, 5, -5], scale: [1, 1.1, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="text-3xl filter drop-shadow-[0_0_12px_rgba(234,179,8,0.9)] transform -scale-x-100"
                  >
                    🪽
                  </motion.span>
                  <motion.span
                    animate={{ rotate: [5, -5, 5], scale: [1, 1.1, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="text-3xl filter drop-shadow-[0_0_12px_rgba(234,179,8,0.9)]"
                  >
                    🪽
                  </motion.span>
                </div>
              )}

              {/* Grand Crown Header */}
              <div className="relative flex flex-col items-center z-10">
                <motion.div
                  animate={isPlayingMotion ? { scale: [1, 1.15, 1] } : {}}
                  transition={{ duration: 1.5, repeat: Infinity }}
                  className="mb-[-8px]"
                >
                  <Crown className="w-7 h-7 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,1)]" />
                </motion.div>

                {/* Diamond Encrusted Heart Frame */}
                <motion.div
                  animate={isPlayingMotion ? { scale: [1, 1.06, 1] } : {}}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-44 h-28 rounded-3xl border-2 border-yellow-300 bg-gradient-to-b from-amber-900/80 via-yellow-950/70 to-[#2c1303] flex flex-col items-center justify-center relative p-2 shadow-[0_0_35px_rgba(250,204,21,0.7)]"
                >
                  <div className="absolute -left-2 top-4 text-base">⭐</div>
                  <div className="absolute -right-2 top-4 text-base">⭐</div>

                  {/* DPs */}
                  <div className="flex items-center space-x-3 relative z-10">
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-yellow-400 via-amber-300 to-rose-400 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"
                        alt="Kabir"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <motion.div
                      animate={isPlayingMotion ? { scale: [1, 1.3, 1], rotate: [0, 360] } : {}}
                      transition={{ duration: 3, repeat: Infinity }}
                    >
                      <Sparkles className="w-6 h-6 text-yellow-300 fill-yellow-300" />
                    </motion.div>
                    <div className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-rose-400 via-amber-300 to-yellow-400 shadow-md">
                      <img
                        src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80"
                        alt="Aria"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Diamond Counter Badge */}
                  <div className="mt-2 px-3 py-0.5 rounded-full bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600 border border-yellow-200 text-slate-950 text-[10px] font-black flex items-center space-x-1 shadow-md">
                    <span>50,000 💎</span>
                  </div>
                </motion.div>

                {/* Grand Royal Ribbon */}
                <div className="mt-[-8px] z-20 px-3 py-1 rounded-full bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-950 text-[9px] font-black uppercase tracking-wider shadow-lg border border-white">
                  GRAND ROYAL MATCH 👑✨
                </div>
              </div>
            </div>

            {/* Grand Couple Hug with Fireworks */}
            <div className="relative rounded-xl overflow-hidden border border-yellow-400/40 bg-[#1a0c02] h-36 flex items-center justify-center">
              <motion.div
                animate={isPlayingMotion ? { scale: [1, 1.04, 1] } : {}}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <img
                  src="https://images.unsplash.com/photo-1519741497674-611481863552?w=400&auto=format&fit=crop&q=80"
                  alt="Grand Royal Climax"
                  className="w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#241304] via-transparent to-transparent" />
                <span className="absolute bottom-2 text-[11px] font-bold text-yellow-200">
                  Fireworks &amp; Radiant Golden Rays Climax
                </span>
              </motion.div>
            </div>

            {/* Motion Flow Steps Section */}
            <div className="p-2.5 rounded-xl bg-black/40 border border-yellow-500/20 space-y-1.5 text-[10px]">
              <span className="text-yellow-300 font-bold block uppercase tracking-wider text-[9px] mb-1">
                Motion Flow (Tier 3)
              </span>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>1. Royal Crown &amp; Wings Open</span>
                <span className="text-yellow-400 font-bold">Active</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5 border-b border-white/5">
                <span>2. Golden Rays &amp; Fireworks</span>
                <span className="text-yellow-400 font-bold">Looping</span>
              </div>
              <div className="flex items-center justify-between text-gray-300 py-0.5">
                <span>3. Grand Royal Hug Climax</span>
                <span className="text-yellow-400 font-bold">Radiant</span>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="relative z-10 mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-gray-400">
          <span>Chatzo Interactive Pairing Engine • Dynamic Gifting Progression • Real-Time Screen Animation Tiers</span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSuccess();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-xs shadow-lg active:scale-95 transition cursor-pointer"
          >
            Done Viewing Motion Showcase
          </button>
        </div>
      </motion.div>
    </div>
  );
};
