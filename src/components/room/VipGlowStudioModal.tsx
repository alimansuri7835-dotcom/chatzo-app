import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Mic, MicOff, Volume2, Shield, Crown, Flame, Gem, Zap, Star, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VipAvatarGlowFrame } from './VipAvatarGlowFrame';
import { VIP_LEVELS_CONFIG, getVipLevelConfig } from '../../data/vipLevelData';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface VipGlowStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VipGlowStudioModal: React.FC<VipGlowStudioModalProps> = ({ isOpen, onClose }) => {
  const { user, updateUser, showToast } = useApp();

  const [previewLevel, setPreviewLevel] = useState<number>(user.vipLevel && user.vipLevel > 0 ? user.vipLevel : 15);
  const [isTestSpeaking, setIsTestSpeaking] = useState<boolean>(true);
  const [testVolume, setTestVolume] = useState<number>(0.85);
  const [selectedSize, setSelectedSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('lg');
  const [showPill, setShowPill] = useState<boolean>(true);

  if (!isOpen) return null;

  const currentConfig = getVipLevelConfig(previewLevel);

  const TIER_SHORTCUTS = [
    { label: 'Bronze', level: 3, icon: Shield, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200 text-amber-800' },
    { label: 'Silver', level: 8, icon: Sparkles, color: 'text-sky-600', bg: 'bg-sky-50 border-sky-200 text-sky-800' },
    { label: 'Gold', level: 14, icon: Crown, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-300 text-amber-900' },
    { label: 'Platinum', level: 19, icon: Zap, color: 'text-cyan-600', bg: 'bg-cyan-50 border-cyan-200 text-cyan-800' },
    { label: 'Ruby', level: 24, icon: Flame, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-200 text-rose-800' },
    { label: 'Amethyst', level: 29, icon: Gem, color: 'text-purple-600', bg: 'bg-purple-50 border-purple-200 text-purple-800' },
    { label: 'Crown', level: 34, icon: Crown, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-300 text-amber-900' },
    { label: 'Celestial', level: 40, icon: Star, color: 'text-indigo-600', bg: 'bg-[#EEF2FF] border-indigo-200 text-indigo-900' },
  ];

  const handleApplyToProfile = () => {
    soundEngine.playLevelUp();
    updateUser({
      vipLevel: previewLevel,
      vipTier: previewLevel >= 21 ? 'SVIP' : 'VIP',
    });
    showToast(`🌟 VIP Level set to VIP ${previewLevel} (${currentConfig.title})!`, 'success');
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden text-[#0F172A]"
      >
        {/* Atmospheric Pastel Glow */}
        <div
          className="absolute -top-20 -right-20 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-20 transition-colors duration-500"
          style={{ backgroundColor: currentConfig.accentColor }}
        />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Crown className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0F172A] tracking-wide flex items-center gap-1.5">
                <span>VIP Glowing Frames Studio</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 text-[#D97706] border border-amber-200">
                  VIP 1 - 40
                </span>
              </h3>
              <p className="text-[10px] text-[#64748B]">
                Dynamic, voice-reactive animated aura frames in party rooms
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* LIVE CENTER PREVIEW STAGE (Subtle dark slate box so VIP aura glows clearly) */}
        <div className="my-4 py-6 px-4 rounded-2xl bg-[#0F172A] border border-[#CBD5E1] flex flex-col items-center justify-center relative overflow-hidden shadow-inner">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />

          {/* Glowing Avatar Frame Instance */}
          <VipAvatarGlowFrame
            vipLevel={previewLevel}
            isSpeaking={isTestSpeaking}
            speakingVolume={testVolume}
            size={selectedSize}
            showBadgePill={showPill}
          >
            <div className="w-full h-full rounded-full overflow-hidden border border-white/60 shadow-lg">
              <img
                src={user.avatar || DEFAULT_AVATAR_DATA_URI}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </VipAvatarGlowFrame>

          {/* Current Tier Info Banner */}
          <div className="mt-5 text-center space-y-0.5 z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border border-[#E2E8F0] shadow-sm">
              <span className="text-xs font-black tracking-wide" style={{ color: currentConfig.accentColor }}>
                VIP {previewLevel}
              </span>
              <span className="text-[#94A3B8] text-xs">•</span>
              <span className="text-xs font-bold text-[#0F172A]">
                {currentConfig.title}
              </span>
            </div>
            <p className="text-[10px] text-slate-300 pt-1 tabular-nums">
              {currentConfig.tierLabel} (₹{currentConfig.requiredRechargeInr.toLocaleString('en-IN')} Recharge Value)
            </p>
          </div>
        </div>

        {/* CONTROLS */}
        <div className="space-y-3.5 text-xs">
          {/* Level Slider (1 - 40) */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-[#1E293B] mb-1">
              <span>Select VIP Level</span>
              <span className="font-mono text-[#6366F1] tabular-nums">Level {previewLevel} / 40</span>
            </div>
            <input
              type="range"
              min={1}
              max={40}
              value={previewLevel}
              onChange={(e) => {
                setPreviewLevel(Number(e.target.value));
              }}
              className="w-full h-2 bg-[#E2E8F0] rounded-lg appearance-none cursor-pointer accent-[#6366F1]"
            />
          </div>

          {/* Tier Preset Quick Jumps */}
          <div>
            <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block mb-1.5">
              Quick Tier Presets
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {TIER_SHORTCUTS.map((t) => {
                const IconComponent = t.icon;
                const isSelected = getVipLevelConfig(previewLevel).tierGroup === t.label.toLowerCase();
                return (
                  <button
                    key={t.label}
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewLevel(t.level);
                    }}
                    className={`px-2 py-1.5 rounded-xl border flex items-center justify-center space-x-1 transition active:scale-95 cursor-pointer ${t.bg} ${
                      isSelected ? 'ring-2 ring-[#6366F1] shadow-sm' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <IconComponent className={`w-3 h-3 ${t.color}`} />
                    <span className="text-[10px] font-bold truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Voice Speaking Test Toggle */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setIsTestSpeaking(!isTestSpeaking);
                }}
                className={`p-2 rounded-lg border transition cursor-pointer ${
                  isTestSpeaking
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                    : 'bg-white border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                {isTestSpeaking ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
              <div>
                <span className="text-[11px] font-bold text-[#0F172A] block">
                  Mic Speaking Resonance
                </span>
                <span className="text-[9.5px] text-[#64748B]">
                  {isTestSpeaking ? 'Surging dynamic soundwave shockwaves' : 'Idle glowing aura'}
                </span>
              </div>
            </div>

            {/* Volume slider */}
            {isTestSpeaking && (
              <div className="flex items-center space-x-1.5 w-24">
                <Volume2 className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.1}
                  value={testVolume}
                  onChange={(e) => setTestVolume(Number(e.target.value))}
                  className="w-full h-1.5 bg-[#E2E8F0] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
                />
              </div>
            )}
          </div>

          {/* Preview Size Selector */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#1E293B] font-semibold">Preview Size</span>
            <div className="flex space-x-1 bg-[#F1F5F9] p-0.5 rounded-lg border border-[#E2E8F0]">
              {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSelectedSize(s)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase transition cursor-pointer ${
                    selectedSize === s
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="mt-5 pt-3 border-t border-[#E2E8F0] flex space-x-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#475569] hover:bg-[#F1F5F9] transition active:scale-95 cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={handleApplyToProfile}
            className="flex-2 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Apply VIP {previewLevel} to My Profile</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
