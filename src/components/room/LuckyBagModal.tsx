import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Gem,
  Sparkles,
  Trophy,
  Flame,
  Users,
  Send,
  CheckCircle2,
  Crown,
  Heart,
  Plus,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface LuckyBagModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LuckyBagModal: React.FC<LuckyBagModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    activeRoom,
    activeLuckyBagEvent,
    luckyBagModalMode,
    setLuckyBagModalMode,
    sendLuckyBag,
    grabLuckyBagCoins,
    addCoins,
    showToast,
  } = useApp();

  // Send Tab state
  const [selectedCoins, setSelectedCoins] = useState<number>(10000);
  const [customCoins, setCustomCoins] = useState<string>('');
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [packets, setPackets] = useState<number>(10);
  const [distType, setDistType] = useState<'random' | 'equal'>('random');
  const [luckyMessage, setLuckyMessage] = useState<string>(
    'Good luck to all Chatzo friends! 🧧✨'
  );

  // Claim animation state
  const [isOpening, setIsOpening] = useState<boolean>(false);
  const [lastGrabbedAmount, setLastGrabbedAmount] = useState<number | null>(null);

  if (!isOpen) return null;

  const coinPresets = [1000, 2000, 5000, 10000, 20000, 50000];
  const packetPresets = [5, 10, 20, 50, 100];

  const totalCost = isCustom ? parseInt(customCoins || '0', 10) || 0 : selectedCoins;
  const hasEnoughCoins = (user.diamonds || 0) >= totalCost && totalCost > 0;

  // Check if current user already claimed active lucky bag
  const myClaim = activeLuckyBagEvent?.claims.find((c) => c.userId === user.id);
  const isClaimedByMe = !!myClaim;
  const isAllClaimed =
    activeLuckyBagEvent &&
    (activeLuckyBagEvent.remainingPackets <= 0 || activeLuckyBagEvent.remainingCoins <= 0);

  const handleSend = () => {
    soundEngine.playClick();
    if (totalCost <= 0) {
      showToast('Please enter a valid diamond amount.', 'error');
      return;
    }
    if (!hasEnoughCoins) {
      showToast(`Need ${totalCost.toLocaleString()} 💎 Diamonds! Recharge your wallet first.`, 'error');
      return;
    }

    const success = sendLuckyBag(totalCost, packets, luckyMessage, distType);
    if (success) {
      setLuckyBagModalMode('claim');
    }
  };

  const handleGrab = () => {
    if (isOpening || isClaimedByMe || isAllClaimed) return;
    setIsOpening(true);
    soundEngine.playClick();

    setTimeout(() => {
      const amount = grabLuckyBagCoins();
      setLastGrabbedAmount(amount);
      setIsOpening(false);
    }, 900);
  };

  const handleQuickAddCoins = (_amount: number) => {
    soundEngine.playClick();
    showToast('💳 Please recharge via Wallet with real payment to get Diamonds.', 'info');
  };

  return (
    <div
      id="lucky-bag-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="lucky-bag-modal-card"
        className="relative w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden text-[#0F172A]"
      >
        {/* Top Ambient Header Strip */}
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-r from-[#EEF2FF] via-[#FFF7ED] to-[#FEF2F2] pointer-events-none" />

        {/* Modal Header */}
        <div className="relative z-10 flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2">
            <span className="text-2xl drop-shadow animate-bounce">🧧</span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black text-[#0F172A] tracking-wide">
                  {luckyBagModalMode === 'send' ? 'Send Lucky Bag' : 'Chatzo Lucky Bag'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-xs">
                  BROADCAST
                </span>
              </div>
              <p className="text-[10px] text-[#64748B]">
                {luckyBagModalMode === 'send'
                  ? 'Send diamonds to all Chatzo chatrooms so friends can grab!'
                  : 'Join room and take your share of lucky diamonds!'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Diamond balance */}
            <div className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0284C7] text-xs font-black tabular-nums">
              <Gem className="w-3.5 h-3.5 text-[#0EA5E9]" />
              <span>{(user.diamonds || 0).toLocaleString()}</span>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
              aria-label="Close lucky bag modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher: Grab Lucky Bag vs Send Lucky Bag */}
        <div className="relative z-10 flex items-center space-x-2 my-3 p-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0]">
          <button
            onClick={() => {
              soundEngine.playClick();
              setLuckyBagModalMode('claim');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
              luckyBagModalMode === 'claim'
                ? 'bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white shadow-md'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <span>🧧</span>
            <span>Grab Lucky Bag</span>
            {activeLuckyBagEvent && !isAllClaimed && (
              <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping" />
            )}
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setLuckyBagModalMode('send');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
              luckyBagModalMode === 'send'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-md'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Lucky Bag</span>
          </button>
        </div>

        {/* ================= MODE 1: CLAIM / GRAB LUCKY BAG ================= */}
        {luckyBagModalMode === 'claim' && (
          <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar space-y-4">
            {!activeLuckyBagEvent ? (
              <div className="py-12 text-center space-y-3">
                <div className="text-5xl">🧧</div>
                <h4 className="text-sm font-black text-[#0F172A]">No Active Lucky Bag</h4>
                <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                  Be the first to drop a Lucky Bag! Broadcast diamonds to all Chatzo chatrooms and light up the party!
                </p>
                <button
                  onClick={() => setLuckyBagModalMode('send')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md hover:brightness-105 active:scale-95 transition cursor-pointer"
                >
                  Send a Lucky Bag 🧧
                </button>
              </div>
            ) : (
              <>
                {/* Active Bag Showcase Banner */}
                <div className="rounded-2xl p-4 bg-gradient-to-b from-[#FFF7ED] via-[#FEF2F2] to-white border border-amber-200 shadow-xs flex flex-col items-center text-center relative overflow-hidden">
                  <div className="absolute top-2 right-2 flex items-center space-x-1 text-[10px] text-[#D97706] font-bold bg-white px-2 py-0.5 rounded-full border border-amber-200 shadow-xs tabular-nums">
                    <Users className="w-3 h-3 text-[#F59E0B]" />
                    <span>
                      {activeLuckyBagEvent.remainingPackets} / {activeLuckyBagEvent.totalPackets} left
                    </span>
                  </div>

                  {/* Sender Avatar */}
                  <div className="relative mb-2">
                    <div className="w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-red-500 to-yellow-400 shadow-md">
                      <img
                        src={activeLuckyBagEvent.senderAvatar}
                        alt={activeLuckyBagEvent.senderName}
                        className="w-full h-full rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <span className="absolute -bottom-1 -right-1 text-lg">🧧</span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <span className="text-sm font-black text-[#0F172A]">
                      {activeLuckyBagEvent.senderName}
                    </span>
                    {activeLuckyBagEvent.senderVipTier && (
                      <span className="px-1.5 py-0.2 rounded text-[8px] font-black bg-amber-100 text-[#D97706] border border-amber-300">
                        {activeLuckyBagEvent.senderVipTier}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#475569] italic font-medium mt-1">
                    "{activeLuckyBagEvent.message}"
                  </p>

                  <div className="flex items-center space-x-2 mt-2 text-xs">
                    <span className="text-[#64748B]">Room:</span>
                    <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                      {activeLuckyBagEvent.roomTitle}
                    </span>
                    <span className="text-[#0284C7] font-extrabold flex items-center space-x-1 tabular-nums">
                      <Gem className="w-3.5 h-3.5 text-[#0EA5E9]" />
                      <span>{activeLuckyBagEvent.totalCoins.toLocaleString()} Diamonds</span>
                    </span>
                  </div>

                  {/* Big Grab Action Button */}
                  <div className="my-4">
                    {isClaimedByMe ? (
                      <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 mb-1" />
                        <span className="text-xs font-bold text-[#475569]">You Grabbed:</span>
                        <div className="flex items-center space-x-1 text-[#0284C7] text-lg font-black tabular-nums">
                          <Gem className="w-5 h-5 text-[#0EA5E9]" />
                          <span>+{myClaim?.amount.toLocaleString()} Diamonds!</span>
                        </div>
                        {myClaim?.isBestLuck && (
                          <span className="mt-1 px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-slate-950 flex items-center space-x-1 shadow-xs">
                            <Crown className="w-3 h-3 text-slate-950" />
                            <span>BEST LUCK WINNER 👑</span>
                          </span>
                        )}
                      </div>
                    ) : isAllClaimed ? (
                      <div className="p-3 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] text-xs font-bold">
                        All Lucky Bags have been claimed! 🧧
                      </div>
                    ) : (
                      <button
                        id="lucky-bag-open-btn"
                        onClick={handleGrab}
                        disabled={isOpening}
                        className={`relative w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-amber-400 via-red-500 to-yellow-400 shadow-xl shadow-red-500/30 flex items-center justify-center cursor-pointer transition active:scale-90 hover:scale-105 group ${
                          isOpening ? 'animate-spin' : 'animate-bounce'
                        }`}
                      >
                        <div className="w-full h-full rounded-full bg-gradient-to-b from-red-600 to-rose-700 border-2 border-amber-300 flex flex-col items-center justify-center text-amber-100 font-black shadow-inner">
                          <span className="text-2xl group-hover:scale-110 transition-transform">
                            🧧
                          </span>
                          <span className="text-[11px] tracking-wider font-extrabold text-amber-200">
                            {isOpening ? 'OPENING...' : 'GRAB!'}
                          </span>
                        </div>
                      </button>
                    )}
                  </div>
                </div>

                {/* Claim History / Leaderboard */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1.5">
                      <Trophy className="w-4 h-4 text-[#F59E0B]" />
                      <h4 className="text-xs font-black text-[#0F172A]">
                        Lucky Grabbers ({activeLuckyBagEvent.claims.length})
                      </h4>
                    </div>
                    <span className="text-[10px] text-[#64748B] tabular-nums">
                      Total claimed:{' '}
                      {(
                        activeLuckyBagEvent.totalCoins - activeLuckyBagEvent.remainingCoins
                      ).toLocaleString()}{' '}
                      / {activeLuckyBagEvent.totalCoins.toLocaleString()}
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar">
                    {activeLuckyBagEvent.claims.length === 0 ? (
                      <p className="text-center py-4 text-xs text-[#64748B]">
                        No one has grabbed yet. Be the first to grab diamonds!
                      </p>
                    ) : (
                      activeLuckyBagEvent.claims.map((claim, idx) => (
                        <div
                          key={claim.id}
                          className={`p-2 rounded-xl flex items-center justify-between border transition ${
                            claim.isBestLuck
                              ? 'bg-amber-50 border-amber-300 shadow-xs'
                              : 'bg-[#F8FAFC] border-[#E2E8F0]'
                          }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="text-[11px] font-black text-[#D97706] w-4 text-center">
                              #{idx + 1}
                            </span>
                            <div className="w-7 h-7 rounded-full overflow-hidden border border-amber-300 shrink-0">
                              <img
                                src={claim.userAvatar}
                                alt={claim.userName}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1">
                                <span className="text-xs font-bold text-[#0F172A] truncate max-w-[110px]">
                                  {claim.userName}
                                </span>
                                {claim.isBestLuck && (
                                  <span className="px-1.5 py-0.2 rounded text-[7px] font-black bg-amber-400 text-slate-950 flex items-center space-x-0.5">
                                    <Crown className="w-2.5 h-2.5" />
                                    <span>Best Luck</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1 text-[#0284C7] text-xs font-black shrink-0 tabular-nums">
                            <Gem className="w-3 h-3 text-[#0EA5E9]" />
                            <span>+{claim.amount.toLocaleString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ================= MODE 2: SEND LUCKY BAG ================= */}
        {luckyBagModalMode === 'send' && (
          <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar space-y-4">
            {/* Diamond Amount Selection */}
            <div>
              <label className="text-xs font-black text-[#0F172A] block mb-1.5">
                1. Select Total Diamond Pool:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {coinPresets.map((amount) => {
                  const isSelected = !isCustom && selectedCoins === amount;
                  return (
                    <button
                      key={amount}
                      onClick={() => {
                        soundEngine.playClick();
                        setIsCustom(false);
                        setSelectedCoins(amount);
                      }}
                      className={`p-2.5 rounded-xl border flex flex-col items-center justify-center transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] border-sky-400 text-white font-black shadow-md'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:border-indigo-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center space-x-1 text-xs font-extrabold tabular-nums">
                        <Gem className={`w-3 h-3 ${isSelected ? 'text-sky-100' : 'text-[#0EA5E9]'}`} />
                        <span>{amount.toLocaleString()}</span>
                      </div>
                      <span className={`text-[9px] mt-0.5 ${isSelected ? 'text-white/90' : 'text-[#64748B]'}`}>Diamonds</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Input */}
              <div className="mt-2 flex items-center space-x-2">
                <button
                  onClick={() => setIsCustom(true)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    isCustom
                      ? 'bg-[#6366F1] text-white border-[#6366F1]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Custom
                </button>
                {isCustom && (
                  <input
                    type="number"
                    value={customCoins}
                    onChange={(e) => setCustomCoins(e.target.value)}
                    placeholder="Enter diamond amount..."
                    className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
                  />
                )}
              </div>
            </div>

            {/* Shares / Packets Selector */}
            <div>
              <label className="text-xs font-black text-[#0F172A] block mb-1.5">
                2. Number of Lucky Shares (Packets):
              </label>
              <div className="flex items-center space-x-2">
                {packetPresets.map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      soundEngine.playClick();
                      setPackets(p);
                    }}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer tabular-nums ${
                      packets === p
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-sm'
                        : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Distribution Mode */}
            <div>
              <label className="text-xs font-black text-[#0F172A] block mb-1.5">
                3. Distribution Mode:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setDistType('random');
                  }}
                  className={`p-2 rounded-xl border text-left flex items-center space-x-2 cursor-pointer transition ${
                    distType === 'random'
                      ? 'bg-[#EEF2FF] border-[#6366F1] text-[#0F172A]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="text-lg">🎲</span>
                  <div>
                    <span className="text-xs font-black block">Lucky Random Split</span>
                    <span className="text-[9px] text-[#64748B]">Random amount, Best Luck winner!</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setDistType('equal');
                  }}
                  className={`p-2 rounded-xl border text-left flex items-center space-x-2 cursor-pointer transition ${
                    distType === 'equal'
                      ? 'bg-[#EEF2FF] border-[#6366F1] text-[#0F172A]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="text-lg">⚖️</span>
                  <div>
                    <span className="text-xs font-black block">Equal Share</span>
                    <span className="text-[9px] text-[#64748B]">Everyone gets identical diamonds</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Lucky Wish Message */}
            <div>
              <label className="text-xs font-black text-[#0F172A] block mb-1.5">
                4. Lucky Wish Message:
              </label>
              <input
                type="text"
                value={luckyMessage}
                onChange={(e) => setLuckyMessage(e.target.value)}
                maxLength={45}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
              />
              <div className="flex items-center space-x-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                {[
                  'Good luck to all Chatzo friends! 🧧✨',
                  'Party Hard & Win Big! 🎉',
                  'Fortune & Blessings for Everyone! 💫',
                ].map((msg) => (
                  <button
                    key={msg}
                    onClick={() => setLuckyMessage(msg)}
                    className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] text-[9px] text-[#475569] hover:text-[#0F172A] shrink-0 cursor-pointer"
                  >
                    {msg}
                  </button>
                ))}
              </div>
            </div>

            {/* Recharge helper if user needs diamonds */}
            <div className="p-2.5 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-[#0F172A] block">
                  Need More Diamonds?
                </span>
                <span className="text-[9px] text-[#64748B]">
                  Recharge Diamonds via Wallet with real payment
                </span>
              </div>
              <button
                onClick={() => handleQuickAddCoins(50000)}
                className="px-2.5 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-300 text-[#0284C7] text-[10px] font-black flex items-center space-x-1 active:scale-95 transition cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Recharge 💎</span>
              </button>
            </div>

            {/* Submit Send Button */}
            <button
              id="lucky-bag-send-submit-btn"
              onClick={handleSend}
              disabled={!hasEnoughCoins}
              className={`w-full py-3 rounded-2xl font-black text-sm flex items-center justify-center space-x-2 shadow-md transition active:scale-95 cursor-pointer ${
                hasEnoughCoins
                  ? 'bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 hover:brightness-105 text-white'
                  : 'bg-[#E2E8F0] text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
              }`}
            >
              <span className="text-lg">🧧</span>
              <span>
                Broadcast Lucky Bag ({totalCost.toLocaleString()} 💎 Diamonds • {packets} Shares)
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
