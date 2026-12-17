import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  Smartphone,
  ShieldCheck,
  X,
  Sparkles,
  Gift,
  Mic2,
  Crown,
  ShoppingBag,
  Gem,
  Trophy,
  Users,
  Eye,
  Sliders,
  Radio,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  ArrowRight,
  Flame,
  Volume2,
  Video,
} from 'lucide-react';

export const UserVsAdminGuideModal: React.FC = () => {
  const {
    isModeGuideOpen,
    setIsModeGuideOpen,
    portalMode,
    setPortalMode,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'user' | 'admin'>('user');

  if (!isModeGuideOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/45 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-4xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden my-auto max-h-[92vh] flex flex-col"
        >
          {/* Modal Header */}
          <div className="p-4 sm:p-5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md font-black">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-base sm:text-lg font-black text-[#0F172A] tracking-wide">
                    Chatzo App Division (User View vs Admin Console)
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                    2-in-1 Architecture
                  </span>
                </div>
                <p className="text-xs text-[#475569]">
                  User use karega to kya dikhega &amp; Chatzo Admin use kare to kaisa dikhega
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                setIsModeGuideOpen(false);
              }}
              className="w-9 h-9 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="p-3 sm:px-6 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center p-1 rounded-2xl bg-white border border-[#E2E8F0] w-full sm:w-auto">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('user');
                }}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center space-x-2 transition cursor-pointer ${
                  activeTab === 'user'
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>1. USER VIEW (यूज़र यूज़ करेगा)</span>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('admin');
                }}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center space-x-2 transition cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>2. CHATZO ADMIN CONSOLE (एडमिन यूज़ करेगा)</span>
              </button>
            </div>

            {/* Quick Switch Action */}
            <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <span className="text-[11px] text-[#64748B] font-medium">Current Active:</span>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                portalMode === 'admin'
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700'
              }`}>
                {portalMode === 'admin' ? '🛡️ Admin Console' : '📱 User Mobile View'}
              </span>
            </div>
          </div>

          {/* Tab Content Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-left bg-[#F8FAFC]">
            {activeTab === 'user' ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Summary Banner */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-start space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-[#6366F1] shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-[#0F172A]">
                      User View (Mobile Social Party App Experience)
                    </h4>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                      Jab aam user Chatzo app kholega, to use mobile smartphone style interface dikhega jisme clean bottom navigation bar, live voice chatrooms, 3D gifting animations, diamond wallet aur profile store hoga. Isme koi bhi administrative ya backend control nahi dikhega.
                    </p>
                  </div>
                </div>

                {/* Features Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
                        <Mic2 className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        1. Live Voice Chatrooms &amp; Mic Grid
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>8 ya 12 mic seats par baithkar dosto ke sath live baat karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>Background music stream sunna aur soundboard (applause, laser FX) play karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>Live chat comments, animated emojis aur seat reactions bhejna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                        <Gift className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        2. 3D Virtual Gifting &amp; Combos
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>Gift Tray se custom icons (Gallery images / emojis) wale gifts select karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>Full-screen 3D SVGA/MP4 video animation effects with transparent background</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>Combo multipliers (1x, 10x, 66x, 99x, 520x, 1314x) aur global marquee banner</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                        <Flame className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        3. Rocket Launch &amp; Lucky Bags (Red Packets)
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>Space rocket launch countdown aur all-room global audio-visual broadcast</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>Lucky Bag drop: Host ya user diamonds drop karte hain, sabhi log diamonds grab karte hain</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-pink-50 border border-pink-200 flex items-center justify-center text-pink-600">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        4. Chatzo Store &amp; Flo Bag Inventory
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-pink-500 font-bold">•</span>
                        <span>Avatar Frames (Dragon halo, Celestial crown, Golden wings) equip karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-pink-500 font-bold">•</span>
                        <span>Luxury ride vehicles (Supercars, Helicopters) room entrance animation ke liye</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-pink-500 font-bold">•</span>
                        <span>Flo Bag me earned items, gifts aur active effects rakhna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                        <Gem className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        5. Wallet &amp; Indian Payment Gateways
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Diamonds live balance dekhna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>₹99 se ₹9,999 ke packs UPI, Paytm, PhonePe se recharge karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Transaction history aur diamond ledger dekhna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                        <Crown className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        6. User Profile, VIP Levels &amp; CP Space
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>Level progress bar, VIP tier badge, received gifts wall</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>CP (Couple / Bestie) relationship space aur rings</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>Private inbox chat aur friends system</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Bottom Callout */}
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      User mode me interface phone view (max-w-md) me chalta hai jisse mobile look feel hota hai.
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setPortalMode('user');
                      setIsModeGuideOpen(false);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-xs flex items-center space-x-1.5 cursor-pointer shrink-0 transition"
                  >
                    <span>Experience User View</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Summary Banner */}
                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-start space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-[#0F172A]">
                      Chatzo Admin Console (Super Admin Command Center)
                    </h4>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                      Jab Chatzo Admin login karega, to screen wide desktop-grade dashboard (max-w-6xl) ban jayegi. Yahan Admin ko gifts create karne, gallery se icons lagane, videos me se black background remove karne, rooms ko live monitor karne aur user economy control karne ke pure rights milte hain.
                    </p>
                  </div>
                </div>

                {/* Admin Modules Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-amber-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                        <Gift className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        1. Gift Creator Studio (Icon System + Videos)
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span><strong>Gallery Icon Upload:</strong> Device gallery/file se gift ka image icon upload karna ya emoji set karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span><strong>Transparent Background Toggle:</strong> CSS Screen blend mode se video me se solid black background hatana</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span><strong>Audio SFX &amp; Pricing:</strong> Gift sound effects aur Diamond price set karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span><strong>Live Room Test:</strong> Test gift direct kisi bhi live room me bhej kar animation check karna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
                        <Layers className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        2. Avatar Frame &amp; Effects Studio
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>Gallery se PNG / animated GIF frame design upload karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>Automatic transparency filter aur center circular hole cutout</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-[#6366F1] font-bold">•</span>
                        <span>Test avatars par real-time frame glow aur spin preview</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-rose-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                        <Radio className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        3. Party Room Moderation Console
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>All active rooms live monitor karna (listener count, host name, active mics)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>Abusive user ko room se kick/mute karna ya illegal room terminate karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>Global Alert Dispatcher: Ek click me sabhi rooms me system notice broadcast karna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-emerald-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                        <Users className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        4. User Accounts &amp; Economy Management
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Kisi bhi user ko direct Diamonds grant ya deduct karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Users ko VIP 1-7 ya SVIP Crown tier assign karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Ban / Unban account permissions aur transaction logs inspect karna</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-sky-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                        <Sliders className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        5. Real-Time Platform Analytics
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-sky-600 font-bold">•</span>
                        <span>24 Hours me circulate huye diamonds volume</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-sky-600 font-bold">•</span>
                        <span>Top most popular gifts leaderboard (Racing Car, Helicopter, Crown)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-sky-600 font-bold">•</span>
                        <span>Active live hosts aur room engagement rate</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-amber-300 transition space-y-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                        6. Official Events &amp; Prize Pools
                      </h5>
                    </div>
                    <ul className="text-xs text-[#475569] space-y-1.5 pl-2">
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>All-India State Championships configure karna</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>₹60,000 cash aur Sovereign Crown frame prize pool set karna</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Bottom Callout */}
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      Admin mode me pura system 100% control hota hai bina user app restrictions ke.
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setPortalMode('admin');
                      setIsModeGuideOpen(false);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center space-x-1.5 cursor-pointer shrink-0 transition"
                  >
                    <span>Open Admin Console</span>
                    <ArrowRight className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
