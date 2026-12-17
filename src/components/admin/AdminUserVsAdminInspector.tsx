import React from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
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
} from 'lucide-react';

export const AdminUserVsAdminInspector: React.FC = () => {
  const {
    setPortalMode,
    setCurrentScreen,
  } = useApp();

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* 1. Header Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-[#6366F1] shrink-0 shadow-xs">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base sm:text-lg font-black text-[#0F172A]">
                Application 2-Way Division: User View vs Chatzo Admin View
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-black">
                Architectural Breakdown
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Side-by-side inspection answering: &quot;User use karega to kya kya dikhega, Chatzo Admin use kare to kaisa dikhega&quot;
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playClick();
            setPortalMode('user');
          }}
          className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-xs flex items-center space-x-2 cursor-pointer shadow-md shadow-indigo-500/20 shrink-0 transition"
        >
          <span>Switch to User View Now</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Side-by-Side Dual Column Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* =========================================================================
            LEFT COLUMN: 1. USER USE KAREGA TO KYA-KYA DIKHEGA
            ========================================================================= */}
        <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0F172A] uppercase tracking-wider">
                  1. User View (मोबाइल यूज़र अनुभव)
                </h4>
                <span className="text-[10px] text-[#6366F1] font-mono">Clean Mobile Phone Layout (max-w-md)</span>
              </div>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
              User Safe UI
            </span>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            Jab normal user Chatzo app kholega, to use sirf social entertainment aur party chatroom features dikhenge. Backend admin ya database settings user se puri tarah hidden rehti hain.
          </p>

          <div className="space-y-3 pt-2">
            {/* Feature 1 */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Mic2 className="w-4 h-4 text-[#6366F1]" />
                <span>Live Audio Rooms &amp; Mic Seats</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                8 ya 12 mic seats par bolna, real-time audio party, ambient sound effects (applause, laser FX), room chat comments aur animated emoji reactions.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Gift className="w-4 h-4 text-amber-500" />
                <span>Gifting &amp; 3D Video Animations</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Gift tray se custom icon wale gifts bhejna (Racing Car, Helicopter, Crown), combos (10x, 99x, 520x), cinematic video overlay with transparent background.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <ShoppingBag className="w-4 h-4 text-pink-500" />
                <span>Chatzo Store &amp; Flo Bag</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Avatar frames (Dragon halo, Celestial crown), entrance luxury supercars aur inventory bag jisme earned badges aur effects manage hote hain.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Gem className="w-4 h-4 text-sky-500" />
                <span>Wallet &amp; Indian Recharges</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                INR packs (UPI, Paytm, PhonePe, Cards) se diamonds recharge karna aur recharge history check karna.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Crown className="w-4 h-4 text-amber-500" />
                <span>Profile, VIP Levels &amp; CP Space</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                XP level bar, VIP 1-7 badges, CP relationship space (Couple rings &amp; besties), gifts wall gallery aur personal visitor stats.
              </p>
            </div>
          </div>
        </div>

        {/* =========================================================================
            RIGHT COLUMN: 2. CHATZO ADMIN USE KARE TO KAISA DIKHEGA
            ========================================================================= */}
        <div className="p-5 rounded-3xl bg-white border border-amber-200 shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0F172A] uppercase tracking-wider">
                  2. Chatzo Admin Console (एडमिन कंसोल)
                </h4>
                <span className="text-[10px] text-amber-700 font-mono">Wide Command Center (max-w-6xl Desktop)</span>
              </div>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold">
              Full Super Powers
            </span>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            Jab Chatzo Admin open karega, to use wide-screen dashboard milega jisme catalog creation, gallery se icon lagana, video background transparency, live room policing aur user economy injection ke full control tools honge.
          </p>

          <div className="space-y-3 pt-2">
            {/* Admin Tool 1 */}
            <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Gift className="w-4 h-4 text-amber-600" />
                <span>Gift Creator &amp; Gallery Icon System</span>
              </div>
              <p className="text-[11px] text-[#475569]">
                <strong>Device Gallery se icon upload:</strong> PNG/JPG/WebP image select karna, Transparent Background Toggle (CSS blend mode se black background remove karna), SVGA/MP4 video set karna aur Diamond pricing adjust karna.
              </p>
            </div>

            {/* Admin Tool 2 */}
            <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Layers className="w-4 h-4 text-[#6366F1]" />
                <span>Avatar Frame Studio &amp; Halos</span>
              </div>
              <p className="text-[11px] text-[#475569]">
                Gallery se animated GIF ya PNG frame upload karna, center hole cutout filter lagana aur live sample avatars par frame testing karna.
              </p>
            </div>

            {/* Admin Tool 3 */}
            <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Radio className="w-4 h-4 text-rose-500" />
                <span>Live Room Moderation &amp; Dispatcher</span>
              </div>
              <p className="text-[11px] text-[#475569]">
                Sabhi active party rooms ko live monitor karna, abusive user ko kick/mute karna, room terminate karna aur all-rooms global announcement broadcast karna.
              </p>
            </div>

            {/* Admin Tool 4 */}
            <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>User Economy &amp; VIP Operations</span>
              </div>
              <p className="text-[11px] text-[#475569]">
                Kisi bhi user ko direct +50,000 Diamonds inject karna, VIP 1-7 ya SVIP Crown tier assign karna aur rule-breaking accounts ko ban/unban karna.
              </p>
            </div>

            {/* Admin Tool 5 */}
            <div className="p-3 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1">
              <div className="flex items-center space-x-2 text-xs font-black text-[#0F172A]">
                <Sliders className="w-4 h-4 text-sky-600" />
                <span>Live Analytics &amp; Health Monitor</span>
              </div>
              <p className="text-[11px] text-[#475569]">
                24h diamond circulation (14.8M 💎), top sent gifts chart, active room count aur 99.98% server uptime status check karna.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
