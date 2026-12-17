import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Heart,
  Sparkles,
  ShoppingBag,
  Gift,
  Calendar,
  Flame,
  Award,
  Crown,
  ChevronRight,
  Settings,
  Shield,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CP_LEVELS_CONFIG, CP_ACHIEVEMENTS } from '../../data/cpStoreData';
import { CpSendGiftModal } from './CpSendGiftModal';
import { CpStoreModal } from './CpStoreModal';

export const CpProfileModal: React.FC = () => {
  const {
    isCpProfileOpen,
    setIsCpProfileOpen,
    user,
    cpLevel,
    cpPoints,
    cpDays,
    cpPartnerName,
    cpPartnerAvatar,
    equippedCpFrame,
    equippedCpEffect,
    triggerCpEffect,
    setIsCpGiftModalOpen,
    setIsCpStoreOpen,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'profile' | 'achievements' | 'diary'>('profile');

  if (!isCpProfileOpen) return null;

  const currentLevelConfig =
    CP_LEVELS_CONFIG.find((lvl) => lvl.level === cpLevel) || CP_LEVELS_CONFIG[0];
  const nextLevelConfig = CP_LEVELS_CONFIG.find((lvl) => lvl.level === cpLevel + 1);

  const prevMinPoints = currentLevelConfig.minIntimacy;
  const nextTargetPoints = nextLevelConfig ? nextLevelConfig.minIntimacy : currentLevelConfig.maxIntimacy;
  const progressPercent = nextLevelConfig
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((cpPoints - prevMinPoints) / (nextTargetPoints - prevMinPoints)) * 100)
        )
      )
    : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-md h-full max-h-[90vh] rounded-3xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] flex flex-col overflow-hidden shadow-2xl relative"
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between relative z-10"
          style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #F5F3FF 50%, #EEF2FF 100%)' }}
        >
          <div className="flex items-center space-x-2">
            <Heart className="w-5 h-5 text-[#F43F5E] fill-[#F43F5E] animate-pulse" />
            <div>
              <div className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                COUPLE SPACE
                <span className="px-1.5 py-0.2 rounded bg-rose-50 text-rose-600 text-[9px] font-extrabold border border-rose-200">
                  CP LV.{cpLevel}
                </span>
              </div>
              <div className="text-[10px] text-[#64748B]">
                Together for {cpDays} Days
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsCpProfileOpen(false)}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4 relative z-10">
          {/* Couple Hero Card */}
          <div
            className="rounded-3xl p-4 border border-rose-200 text-center relative overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
            style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          >
            {/* Couple Avatars Connected with Love Laser */}
            <div className="relative flex items-center justify-center space-x-6 my-2">
              {/* Me */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-18 h-18 rounded-full p-1 bg-gradient-to-tr from-[#F43F5E] via-pink-500 to-amber-300 shadow-md">
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-full h-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-[#F43F5E] text-white text-[9px] font-black">
                    ME
                  </div>
                </div>
                <span className="text-xs font-black text-[#0F172A] mt-1.5 max-w-[85px] truncate">
                  {user.name}
                </span>
              </div>

              {/* Heart Pulse Center */}
              <div className="relative flex flex-col items-center">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#F43F5E] to-pink-500 flex items-center justify-center shadow-md animate-bounce">
                  <Heart className="w-5 h-5 text-white fill-white" />
                </div>
                <div className="mt-1 px-2 py-0.5 rounded-full bg-white border border-rose-200 text-[9px] font-black text-rose-600 shadow-xs">
                  {cpDays} Days
                </div>
              </div>

              {/* Partner */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-18 h-18 rounded-full p-1 bg-gradient-to-tr from-[#6366F1] via-pink-500 to-rose-400 shadow-md">
                    <img
                      src={cpPartnerAvatar}
                      alt={cpPartnerName}
                      className="w-full h-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-[#6366F1] text-white text-[9px] font-black">
                    CP
                  </div>
                </div>
                <span className="text-xs font-black text-rose-700 mt-1.5 max-w-[85px] truncate">
                  {cpPartnerName}
                </span>
              </div>
            </div>

            {/* Level & Title Pill */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white border border-rose-200 mt-1 shadow-xs">
              <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="text-xs font-black text-rose-700">
                {currentLevelConfig.title} (CP LV.{cpLevel})
              </span>
            </div>

            {/* Intimacy Progress */}
            <div className="mt-3 bg-white rounded-2xl p-2.5 border border-[#E2E8F0] text-left shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-[#0F172A] flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#F43F5E]" /> Couple Intimacy
                </span>
                <span className="text-amber-600 tabular-nums">
                  {cpPoints.toLocaleString()} / {nextTargetPoints.toLocaleString()} ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  className="h-full bg-gradient-to-r from-[#F43F5E] via-pink-400 to-[#F59E0B] rounded-full"
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-[#64748B]">
                <span>LV.{cpLevel}</span>
                {nextLevelConfig ? (
                  <span className="text-rose-600 font-semibold">
                    Next: LV.{nextLevelConfig.level} ({nextLevelConfig.title})
                  </span>
                ) : (
                  <span className="text-amber-600 font-bold">MAX CP LEVEL</span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Action Grid */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setIsCpGiftModalOpen(true)}
              className="p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-rose-300 active:scale-95 transition-all text-center group shadow-xs cursor-pointer"
            >
              <Gift className="w-5 h-5 mx-auto text-[#F43F5E] group-hover:scale-110 transition-all mb-1" />
              <div className="text-xs font-extrabold text-[#0F172A]">Send Gift</div>
              <div className="text-[9px] text-[#64748B] mt-0.5">Boost Intimacy</div>
            </button>

            <button
              onClick={() => setIsCpStoreOpen(true)}
              className="p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-amber-300 active:scale-95 transition-all text-center group shadow-xs cursor-pointer"
            >
              <ShoppingBag className="w-5 h-5 mx-auto text-[#F59E0B] group-hover:scale-110 transition-all mb-1" />
              <div className="text-xs font-extrabold text-[#0F172A]">CP Store</div>
              <div className="text-[9px] text-[#64748B] mt-0.5">Frames & Effects</div>
            </button>

            <button
              onClick={() => triggerCpEffect()}
              className="p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 active:scale-95 transition-all text-center group shadow-xs cursor-pointer"
            >
              <Zap className="w-5 h-5 mx-auto text-[#6366F1] group-hover:scale-110 transition-all mb-1" />
              <div className="text-xs font-extrabold text-[#0F172A]">Trigger Effect</div>
              <div className="text-[9px] text-[#64748B] mt-0.5">Room Animation</div>
            </button>
          </div>

          {/* Tab Selector */}
          <div className="flex items-center space-x-1 rounded-2xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            {[
              { id: 'profile', label: 'CP Details' },
              { id: 'achievements', label: 'Achievements' },
              { id: 'diary', label: 'Love Diary' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: CP Details */}
          {activeTab === 'profile' && (
            <div className="space-y-2.5">
              <div className="rounded-2xl bg-white p-3.5 border border-[#E2E8F0] space-y-2 shadow-xs">
                <div className="text-xs font-bold text-[#0F172A]">Equipped Customizations</div>
                <div className="flex items-center justify-between text-xs text-[#64748B] py-1 border-b border-[#E2E8F0]">
                  <span>Couple Frame:</span>
                  <strong className="text-amber-600">
                    {equippedCpFrame === 'cp-frame-2' ? 'Eternal Romance Frame' : 'Standard CP Frame'}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B] py-1 border-b border-[#E2E8F0]">
                  <span>Couple Effect:</span>
                  <strong className="text-[#6366F1]">Cosmic Cupid Waves</strong>
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B] py-1">
                  <span>CP Days Together:</span>
                  <strong className="text-[#0F172A]">{cpDays} Consecutive Days</strong>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Achievements */}
          {activeTab === 'achievements' && (
            <div className="space-y-2">
              {CP_ACHIEVEMENTS.map((ach) => (
                <div
                  key={ach.id}
                  className={`p-2.5 rounded-2xl border flex items-center justify-between bg-white ${
                    ach.completed
                      ? 'border-rose-200 shadow-xs'
                      : 'border-[#E2E8F0] opacity-70'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <div className="text-2xl">{ach.icon}</div>
                    <div>
                      <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                        {ach.title}
                        {ach.completed && (
                          <span className="px-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] rounded font-bold">
                            DONE
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#64748B]">{ach.description}</div>
                    </div>
                  </div>
                  <div className="text-right text-[10px] font-bold text-amber-600">
                    +{ach.rewardIntimacy} Pts
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tab 3: Diary */}
          {activeTab === 'diary' && (
            <div className="space-y-2">
              {cpPartnerName ? (
                <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
                  <div className="text-[10px] text-rose-600 font-bold">Day {Math.max(1, cpDays)}</div>
                  <div className="text-xs text-[#1E293B] mt-0.5">
                    Official CP bond active with {cpPartnerName} on Chatzo • {cpPoints.toLocaleString()} Intimacy Points
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] text-center text-xs text-[#64748B]">
                  Abhi koi active CP diary entry nahi hai.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Nested Modals */}
        <CpSendGiftModal />
        <CpStoreModal />
      </motion.div>
    </div>
  );
};
