import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Heart, Sparkles, Gem, Gift } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CP_GIFTS } from '../../data/cpStoreData';

export const CpSendGiftModal: React.FC = () => {
  const {
    isCpGiftModalOpen,
    setIsCpGiftModalOpen,
    user,
    cpPartnerName,
    cpPartnerAvatar,
    sendCpGift,
  } = useApp();

  if (!isCpGiftModalOpen) return null;

  const handleSend = (gift: typeof CP_GIFTS[0]) => {
    const ok = sendCpGift(gift.id, gift.coinCost, gift.intimacyBoost, gift.cpPointsAdded ?? gift.cpPoints ?? 50);
    if (ok) {
      setIsCpGiftModalOpen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] p-4 shadow-2xl relative overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-rose-50 border border-rose-200 text-[#F43F5E] flex items-center justify-center">
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-[#0F172A] flex items-center gap-1">
                Send Couple Gift to
                <span className="text-rose-600">{cpPartnerName}</span>
              </div>
              <div className="text-[10px] text-[#64748B]">Boosts Intimacy & CP Level</div>
            </div>
          </div>
          <button
            onClick={() => setIsCpGiftModalOpen(false)}
            className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Gift Grid */}
        <div className="grid grid-cols-2 gap-2.5 my-3.5 max-h-[340px] overflow-y-auto pr-0.5">
          {CP_GIFTS.map((gift) => (
            <button
              key={gift.id}
              onClick={() => handleSend(gift)}
              className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-rose-50/70 border border-[#E2E8F0] hover:border-rose-300 transition-all text-left group active:scale-95 flex flex-col justify-between relative overflow-hidden cursor-pointer"
            >
              {gift.cpOnly && (
                <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-full bg-[#F43F5E] text-[8px] font-black text-white shadow-xs">
                  💑 CP
                </span>
              )}
              <div>
                {gift.videoUrl ? (
                  <div className="w-full h-20 rounded-xl overflow-hidden mb-1.5 border border-[#E2E8F0] bg-black">
                    <video
                      src={gift.videoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>
                ) : (
                  <div className="text-2xl mb-1">{gift.icon}</div>
                )}
                <div className="text-xs font-bold text-[#0F172A] group-hover:text-rose-600 truncate">
                  {gift.name}
                </div>
                <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
                  +{gift.intimacyBoost.toLocaleString()} Intimacy
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] font-black text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-xl px-2 py-1 tabular-nums">
                <span className="flex items-center gap-1">
                  <Gem className="w-3 h-3 text-cyan-500" />
                  {gift.coinCost.toLocaleString()}
                </span>
                <span className="text-[9px] text-[#6366F1]">SEND</span>
              </div>
            </button>
          ))}
        </div>

        {/* Footer Balance */}
        <div className="flex items-center justify-between text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
          <span>Your Diamonds:</span>
          <div className="flex items-center space-x-2.5 tabular-nums">
            <span className="font-black text-cyan-700 flex items-center gap-1">
              <span>💎</span>
              {(user.diamonds || 0).toLocaleString()}
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
