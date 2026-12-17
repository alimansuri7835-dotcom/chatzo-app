import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ROCKET_TIERS } from '../../data/rocketData';
import { RocketTier } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { ChatzoRocket3D } from '../rocket/ChatzoRocket3D';
import {
  Rocket,
  Sparkles,
  Gem,
  X,
  Flame,
  Zap,
  Info,
  CheckCircle2,
  Users,
  Eye,
  Clock,
  Crown,
} from 'lucide-react';

interface RocketLauncherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RocketLauncherModal: React.FC<RocketLauncherModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    activeRoom,
    launchRocket,
    addCoins,
    showToast,
    setIsRocketStoryboardOpen,
    rocketGiftingCoins,
    addRocketGiftingCoins,
    topRocketSender,
    activeRocketTier,
    nextRocketTierTarget,
  } = useApp();
  const [selectedTier, setSelectedTier] = useState<RocketTier>(1);
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isOpen) return null;

  const currentTierConfig = ROCKET_TIERS.find((t) => t.tier === selectedTier) || ROCKET_TIERS[0];
  const isUnlockedByGifting = rocketGiftingCoins >= currentTierConfig.coinCost;
  const hasEnoughCoins = (user.diamonds || 0) >= currentTierConfig.coinCost || isUnlockedByGifting;

  const handleLaunch = () => {
    soundEngine.playClick();
    if (isUnlockedByGifting) {
      const success = launchRocket(selectedTier, undefined, undefined, true);
      if (success) {
        setIsConfirming(false);
        onClose();
      }
      return;
    }

    if (!hasEnoughCoins) {
      showToast(
        `Need ${currentTierConfig.coinCost.toLocaleString()} 💎 Diamonds to launch! Recharge via Wallet first.`,
        'error'
      );
      return;
    }
    const success = launchRocket(selectedTier);
    if (success) {
      setIsConfirming(false);
      onClose();
    }
  };

  const handleQuickAddCoins = (_amount: number) => {
    soundEngine.playClick();
    showToast('💳 Please recharge via Wallet with real payment to get Diamonds.', 'info');
  };

  const handleQuickAddGiftFuel = (amount: number) => {
    soundEngine.playCoinWin();
    addRocketGiftingCoins(amount);
    showToast(`Added +${amount.toLocaleString()} 💎 Diamonds Gifting Fuel! 🚀`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden text-[#0F172A]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Rocket className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black tracking-wide text-[#0F172A]">
                  CHATZO ROCKET BOOSTER
                </h3>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-[#6366F1] border border-indigo-200">
                  5 Tiers
                </span>
              </div>
              <p className="text-xs text-[#64748B]">
                Blast off in chatroom & distribute diamond rain to everyone!
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => {
                soundEngine.playClick();
                setIsRocketStoryboardOpen(true);
              }}
              className="p-2 rounded-full bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] text-[#64748B] hover:text-[#6366F1] transition cursor-pointer"
              title="View 5 Tiers & Storyboard"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="p-2 rounded-full bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Balance bar */}
        <div className="my-3 p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between relative z-10">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1.5">
              <div className="w-6 h-6 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center">
                <Gem className="w-3.5 h-3.5 text-[#0EA5E9]" />
              </div>
              <div>
                <div className="text-[10px] text-[#64748B] font-medium">Your Diamonds</div>
                <div className="text-xs font-black text-[#0284C7] tabular-nums">
                  {(user.diamonds || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Quick test coin recharge & gifting fuel shortcut */}
          <div className="flex items-center space-x-1">
            <button
              onClick={() => handleQuickAddGiftFuel(200000)}
              className="px-2 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#6366F1] text-[10px] font-black flex items-center space-x-1 active:scale-95 transition cursor-pointer"
              title="Add 2 Lakh Gifting Fuel"
            >
              <Zap className="w-3 h-3" />
              <span>+2L Fuel</span>
            </button>
            <button
              onClick={() => handleQuickAddGiftFuel(500000)}
              className="px-2 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#D97706] text-[10px] font-black flex items-center space-x-1 active:scale-95 transition cursor-pointer"
              title="Add 5 Lakh Gifting Fuel"
            >
              <Crown className="w-3 h-3" />
              <span>+5L Fuel</span>
            </button>
          </div>
        </div>

        {/* Top Sender Spotlight Card */}
        {topRocketSender && (
          <div className="mb-3 p-2.5 rounded-xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-amber-50 border border-[#E2E8F0] flex items-center justify-between relative z-10 shadow-xs">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="relative shrink-0 pt-1">
                <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10">
                  <Crown className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] animate-bounce" />
                </div>
                <div className="w-9 h-9 rounded-full p-0.5 bg-gradient-to-tr from-[#F59E0B] via-[#6366F1] to-[#8B5CF6] shadow-sm">
                  <img
                    src={topRocketSender.avatar}
                    alt={topRocketSender.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[9px] font-black uppercase text-[#D97706] tracking-wider">
                    👑 Top Sender (Pilot)
                  </span>
                  {topRocketSender.vipTier && (
                    <span className="text-[8px] px-1 rounded bg-amber-100 text-[#D97706] font-bold border border-amber-200">
                      {topRocketSender.vipTier}
                    </span>
                  )}
                </div>
                <div className="text-xs font-black text-[#0F172A] truncate max-w-[150px]">{topRocketSender.name}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9px] text-[#64748B] font-semibold">Fuel Contributed</div>
              <div className="text-xs font-black text-[#0284C7] tabular-nums">{topRocketSender.coinsContributed.toLocaleString()} 💎</div>
            </div>
          </div>
        )}

        {/* Live Gifting Fuel Tracker Banner */}
        <div className="mb-3 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-[11px] relative z-10">
          <div className="flex items-center space-x-1.5">
            <Rocket className="w-3.5 h-3.5 text-[#6366F1] animate-pulse" />
            <span className="font-bold text-[#64748B]">Gifting Fuel Progress:</span>
            <span className="font-black text-[#0284C7] tabular-nums">{rocketGiftingCoins.toLocaleString()} 💎</span>
          </div>
          <span className="text-[10px] font-bold text-[#6366F1] tabular-nums">
            {rocketGiftingCoins >= 200000 ? '🚀 2L+ Unlocked' : `${(200000 - rocketGiftingCoins).toLocaleString()} to Tier 1`}
          </span>
        </div>

        {/* 5 Tiers List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 no-scrollbar relative z-10">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] px-1 flex items-center justify-between">
            <span>Select Rocket Tier (1 to 5)</span>
            <span className="text-[#64748B] font-normal normal-case">
              Target: {activeRoom?.title || 'Global Chatroom'}
            </span>
          </div>

          {ROCKET_TIERS.map((tier) => {
            const isSelected = selectedTier === tier.tier;

            return (
              <div
                key={tier.tier}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedTier(tier.tier);
                  setIsConfirming(false);
                }}
                className={`p-3 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-white border-[#6366F1] shadow-[0_6px_18px_rgba(99,102,241,0.14)] ring-1 ring-[#6366F1]'
                    : 'bg-white hover:bg-[#F8FAFC] border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.04)]'
                }`}
              >
                {/* Active checkmark */}
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#6366F1]" />
                  </div>
                )}

                <div className="flex items-start space-x-3">
                  {/* Mini 3D Rocket Preview with Top Sender DP */}
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-xs border overflow-hidden p-0.5 bg-[#0F172A]"
                    style={{
                      borderColor: `${tier.themeColor}66`,
                    }}
                  >
                    <ChatzoRocket3D
                      tier={tier.tier}
                      size="sm"
                      showPlatform={false}
                      showFloatingHeartsAndStars={false}
                      pilotAvatar={topRocketSender?.avatar || user.avatar}
                      pilotName={topRocketSender?.name || user.name}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-black text-[#0F172A] truncate">{tier.name}</h4>
                      <span
                        className="px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider shadow-2xs shrink-0"
                        style={{
                          backgroundColor: `${tier.themeColor}22`,
                          color: tier.themeColor,
                          border: `1px solid ${tier.themeColor}55`,
                        }}
                      >
                        {tier.badge}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">
                      {tier.description}
                    </p>

                    {/* Stats strip */}
                    <div className="mt-2 flex items-center space-x-3 text-[11px] tabular-nums">
                      <div className="flex items-center space-x-1 font-bold text-[#0284C7]">
                        <Gem className="w-3.5 h-3.5 text-[#0EA5E9]" />
                        <span>{tier.coinCost.toLocaleString()} Diamonds</span>
                      </div>

                      <div className="text-[#CBD5E1]">•</div>

                      <div className="flex items-center space-x-1 font-bold text-[#6366F1]">
                        <Gem className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>{tier.diamondPool.toLocaleString()} 💎</span>
                      </div>

                      <div className="text-[#CBD5E1]">•</div>

                      <div className="flex items-center space-x-1 text-[#64748B] font-bold">
                        <Clock className="w-3 h-3 text-[#8B5CF6]" />
                        <span>{tier.durationSeconds}s Effect</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Panel */}
        <div className="mt-4 pt-3 border-t border-[#E2E8F0] relative z-10">
          <div className="flex items-center justify-between mb-3 text-xs text-[#64748B]">
            <div className="flex items-center space-x-1.5">
              <Flame className="w-4 h-4 text-[#F59E0B] animate-bounce" />
              <span className="font-semibold">Cinematic Duration:</span>
              <span className="text-[#0F172A] font-bold">{currentTierConfig.durationSeconds} Seconds Room-wide</span>
            </div>
            <div className="font-bold text-[#0284C7] tabular-nums">
              💎 {currentTierConfig.coinCost.toLocaleString()} Diamonds
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {isUnlockedByGifting ? (
              <button
                onClick={handleLaunch}
                className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#10B981] to-teal-500 hover:brightness-110 text-white font-black text-sm tracking-wider shadow-lg active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer animate-bounce"
              >
                <Rocket className="w-5 h-5" />
                <span>
                  MILESTONE BLAST OFF! 🚀 ({currentTierConfig.badge} UNLOCKED)
                </span>
              </button>
            ) : !hasEnoughCoins ? (
              <button
                onClick={() => handleQuickAddCoins(currentTierConfig.coinCost)}
                className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:brightness-110 text-white font-black text-sm tracking-wide shadow-md active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Gem className="w-4 h-4" />
                <span className="tabular-nums">
                  Top Up {Math.max(0, currentTierConfig.coinCost - (user.diamonds || 0)).toLocaleString()} Diamonds & Launch
                </span>
              </button>
            ) : isConfirming ? (
              <div className="flex-1 flex items-center space-x-2">
                <button
                  onClick={() => setIsConfirming(false)}
                  className="px-4 py-3 rounded-2xl bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] text-[#64748B] font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLaunch}
                  className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-sm tracking-wider shadow-md active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer animate-pulse"
                >
                  <Rocket className="w-5 h-5" />
                  <span className="tabular-nums">CONFIRM BLAST OFF! ({currentTierConfig.coinCost.toLocaleString()} 💎)</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsConfirming(true)}
                className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-sm tracking-wider shadow-[0_6px_18px_rgba(99,102,241,0.3)] active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Rocket className="w-5 h-5" />
                <span className="tabular-nums">
                  LAUNCH {currentTierConfig.badge} ({currentTierConfig.coinCost.toLocaleString()}{' '}
                  💎)
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
