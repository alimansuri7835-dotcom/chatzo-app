import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Sparkles, Trophy, ShieldAlert, X, Gift, Check, Flame } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface TournamentContributeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOURNAMENT_GIFTS = [
  {
    id: 'tg-flag',
    name: 'State Pride Flag',
    icon: '🚩',
    points: 10,
    costCoins: 100,
    description: 'Waves state flag in grand arena',
  },
  {
    id: 'tg-torch',
    name: 'Arena Torch',
    icon: '🔥',
    points: 50,
    costCoins: 500,
    description: 'Ignites victory flames for your team',
  },
  {
    id: 'tg-chariot',
    name: 'Royal War Chariot',
    icon: '🏆',
    points: 250,
    costCoins: 2500,
    description: 'Sends glorious arena fanfare',
  },
  {
    id: 'tg-diamond-crown',
    name: 'Tournament Diamond Crown',
    icon: '👑',
    points: 1000,
    costCoins: 10000,
    description: 'National championship tribute',
  },
];

export const TournamentContributeModal: React.FC<TournamentContributeModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, sendTournamentContribution, spendCoins, showToast } = useApp();
  const [selectedGift, setSelectedGift] = useState(TOURNAMENT_GIFTS[0]);

  if (!isOpen) return null;

  const playableBalance = user.diamonds || 0;

  const handleSendGift = () => {
    if (playableBalance < selectedGift.costCoins) {
      soundEngine.playError();
      showToast('Insufficient Diamonds! Please recharge in wallet.', 'error');
      return;
    }

    // Deduct coins for gift
    spendCoins(selectedGift.costCoins, `Tournament Gift: ${selectedGift.name}`);

    // Add Tournament Points ONLY (strict separation guaranteed)
    sendTournamentContribution(selectedGift.points, selectedGift.name);
    soundEngine.playSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-md overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.14)] relative">
        {/* Modal Header */}
        <div
          className="p-4.5 border-b border-[#E2E8F0] flex items-center justify-between relative z-10"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#F59E0B] to-amber-400 flex items-center justify-center shadow-sm">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#0F172A]">Contribute to Tournament</h3>
              <p className="text-[11px] text-[#64748B] font-medium">
                Boost your Tournament Points & Team Leaderboard rank
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto relative z-10 bg-[#F8FAFC]">
          {/* HARD RULE ENFORCEMENT CALLOUT */}
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1">
            <div className="flex items-center space-x-1.5 font-bold text-amber-800">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>STRICT PROGRESSION RULE</span>
            </div>
            <p className="text-[11px] text-amber-800/90 leading-relaxed">
              Tournament contributions award <strong>Tournament Points ONLY</strong>. Gifting{' '}
              <span className="underline font-bold text-[#0F172A]">NEVER</span> increases VIP Level or
              Chatzo Level. VIP Level is exclusively earned through recharge/purchases.
            </p>
          </div>

          {/* Current Stats */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm">
              <span className="text-[9px] text-[#64748B] font-bold block uppercase">
                Chatzo Level
              </span>
              <span className="text-sm font-black text-sky-700 tabular-nums">
                Lv {user.chatzoLevel || user.level}
              </span>
            </div>
            <div className="p-2.5 rounded-2xl bg-white border border-amber-200 shadow-sm">
              <span className="text-[9px] text-[#64748B] font-bold block uppercase">
                VIP Level
              </span>
              <span className="text-sm font-black text-amber-700 tabular-nums">
                VIP {user.vipLevel || 0}
              </span>
            </div>
            <div className="p-2.5 rounded-2xl bg-white border border-indigo-200 shadow-sm">
              <span className="text-[9px] text-indigo-600 font-bold block uppercase">
                Tournament Pts
              </span>
              <span className="text-sm font-black text-indigo-700 tabular-nums">
                {(user.tournamentPoints || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Gift Selection */}
          <div>
            <label className="block text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-2">
              Select Tournament Gift
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {TOURNAMENT_GIFTS.map((g) => {
                const isSelected = selectedGift.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedGift(g);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all relative ${
                      isSelected
                        ? 'bg-indigo-50 border-[#6366F1] ring-2 ring-indigo-500/20 shadow-sm'
                        : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-2xl mb-1">{g.icon}</div>
                    <div className="text-xs font-bold text-[#0F172A] truncate">{g.name}</div>
                    <div className="flex items-center space-x-1 mt-0.5">
                      <Sparkles className="w-3 h-3 text-[#6366F1]" />
                      <span className="text-[11px] font-black text-indigo-700 tabular-nums">
                        +{g.points.toLocaleString()} pts
                      </span>
                    </div>
                    <div className="text-[10px] text-amber-700 font-bold mt-1 tabular-nums">
                      💎 {g.costCoins.toLocaleString()} diamonds
                    </div>

                    {isSelected && (
                      <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wallet Balance & Action Button */}
          <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between text-xs shadow-sm">
            <span className="text-[#64748B] font-medium">Wallet Balance:</span>
            <span className="font-bold text-amber-700 font-mono tabular-nums">
              💎 {playableBalance.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSendGift}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-sm shadow-md hover:brightness-105 active:scale-95 transition flex items-center justify-center space-x-2"
          >
            <Flame className="w-4 h-4 text-amber-300 fill-amber-300" />
            <span className="tabular-nums">
              Contribute {selectedGift.points.toLocaleString()} Points (💎 {selectedGift.costCoins} Diamonds)
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
