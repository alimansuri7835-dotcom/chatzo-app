import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Cake, ShieldCheck, Sparkles, CheckCircle2, User, Image, Calendar, Clock, Crown, ArrowRight } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';

export interface BirthdayPartyDetails {
  starName: string;
  starAvatar: string;
  title: string;
  role: 'Birthday Queen' | 'Birthday King' | 'Birthday Star';
  date: string;
  seatCapacity: 8 | 12 | 16 | 20;
  wishText: string;
  isVerified: boolean;
  ticketId: string;
}

interface BirthdayPartyApplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActivatePartyRoom: (details: BirthdayPartyDetails) => void;
  currentPartyDetails: BirthdayPartyDetails | null;
}

const PRESET_AVATARS = PRESET_AVATAR_DATA_URIS.slice(0, 5);

export const BirthdayPartyApplyModal: React.FC<BirthdayPartyApplyModalProps> = ({
  isOpen,
  onClose,
  onActivatePartyRoom,
  currentPartyDetails,
}) => {
  const [starName, setStarName] = useState(currentPartyDetails?.starName || 'Ali Mansuri');
  const [starAvatar, setStarAvatar] = useState(
    currentPartyDetails?.starAvatar || PRESET_AVATARS[0]
  );
  const [title, setTitle] = useState(
    currentPartyDetails?.title || "Ali's Birthday Party 🎂"
  );
  const [role, setRole] = useState<'Birthday Queen' | 'Birthday King' | 'Birthday Star'>(
    currentPartyDetails?.role || 'Birthday Queen'
  );
  const [seatCapacity, setSeatCapacity] = useState<8 | 12 | 16 | 20>(
    currentPartyDetails?.seatCapacity || 12
  );
  const [date, setDate] = useState(currentPartyDetails?.date || 'Tonight at 9:00 PM');
  const [wishText, setWishText] = useState(
    currentPartyDetails?.wishText || 'Join the grand celebration! Cake, music, royal stage & luxury gifting! 🎈✨'
  );

  const [activeTab, setActiveTab] = useState<'apply' | 'admin-verify'>('apply');
  const [isSubmitted, setIsSubmitted] = useState(!!currentPartyDetails?.isVerified);
  const [isActivating, setIsActivating] = useState(false);

  if (!isOpen) return null;

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playSuccess();
    setIsSubmitted(true);
    setActiveTab('admin-verify');
  };

  const handleAdminVerifyAndActivate = () => {
    soundEngine.playVipEntranceFanfare('crown');
    setIsActivating(true);

    const partyDetails: BirthdayPartyDetails = {
      starName: starName.trim() || 'Birthday Star',
      starAvatar,
      title: title.trim() || `${starName}'s Birthday Party 🎂`,
      role,
      date,
      seatCapacity,
      wishText,
      isVerified: true,
      ticketId: `B-PARTY-${Math.floor(100000 + Math.random() * 900000)}`,
    };

    setTimeout(() => {
      setIsActivating(false);
      onActivatePartyRoom(partyDetails);
      onClose();
    }, 600);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 select-none pointer-events-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-md cursor-pointer z-0"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-3xl p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] z-10 flex flex-col max-h-[92vh] overflow-y-auto no-scrollbar"
        >
          {/* Header Banner */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#F59E0B] to-rose-500 flex items-center justify-center shadow-md shadow-amber-500/20">
                <Cake className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span>Chatzo Luxury Birthday Room</span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] font-black uppercase">
                    OFFICIAL
                  </span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Exclusive luxury party stage • Chatzo Admin Verification
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#0F172A] cursor-pointer transition active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Switcher: 1. Apply Form | 2. Chatzo Admin Verification */}
          <div className="grid grid-cols-2 gap-2 my-3 p-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 ${
                activeTab === 'apply'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>1. Submit Details</span>
              {isSubmitted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admin-verify')}
              className={`py-2 px-3 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 ${
                activeTab === 'admin-verify'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>2. Chatzo Admin Review</span>
            </button>
          </div>

          {/* =======================================================================
              TAB 1: USER APPLICATION FORM (Name, DP, Date, Seat Count 8/12/16/20)
             ======================================================================= */}
          {activeTab === 'apply' && (
            <form onSubmit={handleSubmitApplication} className="space-y-3.5 animate-in fade-in">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0]">
                <span className="text-[11px] font-bold text-[#6366F1] flex items-center space-x-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
                  <span>How it works:</span>
                </span>
                <p className="text-[10px] text-[#475569] mt-1 leading-relaxed">
                  Regular chatroom se hat ke ye ek luxury VIP birthday party chatroom hai. Jiska birthday hai uska name aur DP submit karein, Chatzo Admin verify karke room activate karega!
                </p>
              </div>

              {/* Birthday Person Name */}
              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1 flex items-center space-x-1">
                  <User className="w-3.5 h-3.5 text-[#6366F1]" />
                  <span>Birthday Person Name (जिसका बर्थडे है):</span>
                </label>
                <input
                  type="text"
                  required
                  value={starName}
                  onChange={(e) => {
                    setStarName(e.target.value);
                    if (!title || title.includes("'s Birthday Party")) {
                      setTitle(`${e.target.value}'s Birthday Party 🎂`);
                    }
                  }}
                  placeholder="e.g. Ali Mansuri, Ananya, Rahul..."
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                />
              </div>

              {/* Role Title in Room (Birthday Queen / Birthday King) */}
              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1 flex items-center space-x-1">
                  <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Royal Birthday Crown Title:</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Birthday Queen', 'Birthday King', 'Birthday Star'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        role === r
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Birthday Person DP Selection */}
              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1.5 flex items-center space-x-1">
                  <Image className="w-3.5 h-3.5 text-[#6366F1]" />
                  <span>Birthday Person DP / Photo (अवतार चुनें या URL दें):</span>
                </label>
                <div className="flex items-center space-x-2 mb-2">
                  <div className="w-12 h-12 rounded-full p-[2px] bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] overflow-hidden shrink-0 shadow-sm">
                    <img
                      src={starAvatar}
                      alt="Star DP"
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={starAvatar}
                    onChange={(e) => setStarAvatar(e.target.value)}
                    placeholder="Enter custom image URL..."
                    className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                  />
                </div>
                {/* Preset Avatars Row */}
                <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar py-1">
                  {PRESET_AVATARS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setStarAvatar(p)}
                      className={`w-9 h-9 rounded-full overflow-hidden border-2 transition active:scale-95 cursor-pointer shrink-0 ${
                        starAvatar === p
                          ? 'border-[#6366F1] ring-2 ring-[#6366F1]/30 scale-105'
                          : 'border-[#E2E8F0] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={p} alt="Preset" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Room Celebration Title & Date */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10.5px] font-bold text-[#475569] block mb-1">
                    Room Title:
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold text-[#475569] block mb-1">
                    Celebration Time:
                  </label>
                  <input
                    type="text"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                  />
                </div>
              </div>

              {/* Seat Capacity Selector (8, 12, 16, 20 Seats - No Level Restriction!) */}
              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1.5 flex items-center justify-between">
                  <span>Seats Configuration (सीट संख्या 8, 12, 16, 20):</span>
                  <span className="text-[9.5px] text-[#059669] font-black">
                    ★ No Room Level Required!
                  </span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([8, 12, 16, 20] as const).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSeatCapacity(num)}
                      className={`py-2 rounded-xl text-center border font-black text-xs transition cursor-pointer tabular-nums ${
                        seatCapacity === num
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <span>{num} Seats</span>
                    </button>
                  ))}
                </div>
                <p className="text-[9.5px] text-[#64748B] mt-1">
                  Admin room me kabhi bhi 8, 12, 16 ya 20 seats switch kar sakta hai bina kisi level ke.
                </p>
              </div>

              {/* Submit Application Button */}
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs tracking-wide shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-2"
              >
                <span>Send Application to Chatzo Admin</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* =======================================================================
              TAB 2: CHATZO ADMIN VERIFICATION & ACTIVATION PANEL
             ======================================================================= */}
          {activeTab === 'admin-verify' && (
            <div className="space-y-4 py-1 animate-in fade-in">
              {/* Application Summary Card */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-[#D97706] flex items-center space-x-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Official Chatzo Admin Review</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-[9.5px]">
                    Verified &amp; Approved
                  </span>
                </div>

                <div className="flex items-center space-x-3 pt-1">
                  <div className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-[#F59E0B] via-rose-500 to-[#6366F1] shadow-md shrink-0">
                    <img
                      src={starAvatar}
                      alt={starName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover bg-white"
                    />
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm">👑</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-black text-[#0F172A] truncate">{starName}</h4>
                    <p className="text-[10.5px] text-[#6366F1] font-bold">{role} • {title}</p>
                    <p className="text-[9.5px] text-[#64748B] mt-0.5 tabular-nums">
                      Capacity: <span className="text-[#D97706] font-bold">{seatCapacity} Seats</span> | {date}
                    </p>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[10px] text-[#475569]">
                  <span className="text-[#6366F1] font-bold">Chatzo System Msg:</span> &quot;Birthday Star details verified. Luxury Party Room template &amp; 3D Birthday Cake Stage ready for activation.&quot;
                </div>
              </div>

              {/* Features that will activate */}
              <div className="grid grid-cols-2 gap-2 text-left">
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10px]">
                  <span className="font-bold text-[#D97706] block">🎂 Luxury Birthday Stage</span>
                  <span className="text-[#64748B]">Glowing marquee, 3D cake, balloons &amp; crown seat</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10px]">
                  <span className="font-bold text-rose-600 block">🎁 Exclusive Party Gifts</span>
                  <span className="text-[#64748B]">Dream Castle, Crown Cake, Star Car &amp; Love Fireworks</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10px]">
                  <span className="font-bold text-[#6366F1] block">🪑 20 Luxury Seats</span>
                  <span className="text-[#64748B]">Admin can switch 8, 12, 16, 20 seats anytime</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10px]">
                  <span className="font-bold text-[#059669] block">🎉 Royal Entry Animation</span>
                  <span className="text-[#64748B]">Grand arrival banner, confetti &amp; birthday chimes</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  disabled={isActivating}
                  onClick={handleAdminVerifyAndActivate}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-sm tracking-wide shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
                >
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>
                    {isActivating
                      ? 'Activating Luxury Birthday Room...'
                      : 'Confirm & Activate Birthday Chatroom 🚀'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('apply')}
                  className="w-full py-2 text-center text-xs text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
                >
                  Edit Application Details
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
