import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Sparkles, Square, RotateCcw, Clock, Heart, ChevronDown, ChevronUp, Flame, X } from 'lucide-react';
import { PickMeRound, PickMeRoundStatus, PickMeHeartTier } from '../../../types';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeHostControlBarProps {
  round: PickMeRound | null;
  onStartRound: () => void;
  onAnnounceRound: (simulatedTier?: PickMeHeartTier) => void;
  onEndRound: () => void;
  onNewRound: () => void;
  canManage: boolean;
  roundDurationSeconds?: number;
  onClose?: () => void;
}

export const PickMeHostControlBar: React.FC<PickMeHostControlBarProps> = ({
  round,
  onStartRound,
  onAnnounceRound,
  onEndRound,
  onNewRound,
  canManage,
  roundDurationSeconds = 150,
  onClose,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [timeLeft, setTimeLeft] = useState(roundDurationSeconds);
  const [testTier, setTestTier] = useState<PickMeHeartTier>('luxury_pink');

  const isActive = round?.status === 'active';
  const isAnnouncing = round?.status === 'announcing';
  const isCompleted = round?.status === 'completed';
  const isIdle = !round || round.status === 'idle';

  // Timer countdown
  useEffect(() => {
    if (!isActive || !round?.startTime) {
      setTimeLeft(roundDurationSeconds);
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - round.startTime) / 1000);
      const remaining = Math.max(0, roundDurationSeconds - elapsed);
      setTimeLeft(remaining);
      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, round?.startTime, roundDurationSeconds]);

  // If not admin/host or if PickMe round has ended/completed, remove host control bar from seat bottom
  if (!canManage) return null;
  if (isCompleted) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const selectionsCount = round ? Object.keys(round.selections || {}).length : 0;
  const matchesCount = round?.matches?.length || 0;

  return (
    <div className="w-full max-w-sm mx-auto my-1 px-3 select-none">
      <motion.div
        layout
        className="rounded-2xl p-2.5 bg-white/95 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md text-[#0F172A]"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-pink-500 animate-ping" />
            <h4 className="text-xs font-black text-[#0F172A] flex items-center space-x-1">
              <span>💗 PickMe Host Control</span>
              {isActive && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[8px] font-black uppercase">
                  LIVE
                </span>
              )}
            </h4>
          </div>

          <div className="flex items-center space-x-2">
            {/* Countdown Timer */}
            <div className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-black text-[#D97706] tabular-nums">
              <Clock className="w-3 h-3 text-[#F59E0B]" />
              <span>{timeFormatted}</span>
            </div>

            {/* Toggle collapse */}
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="p-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] cursor-pointer transition active:scale-95"
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Close button to dismiss host controls */}
            {onClose && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                }}
                className="p-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] cursor-pointer transition active:scale-95 ml-0.5"
                title="Close Host Controls"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="pt-2 mt-2 border-t border-[#E2E8F0] space-y-2 overflow-hidden"
            >
              {/* Stats Bar */}
              <div className="flex items-center justify-between text-[10px] text-[#64748B] px-1 tabular-nums">
                <span>Picks Cast: <b className="text-rose-600">{selectionsCount}</b></span>
                <span>Matches: <b className="text-emerald-600">{matchesCount}</b></span>
                <span className="capitalize text-[9px] text-[#64748B]">
                  Status: <b className="text-[#0F172A]">{round?.status || 'Idle'}</b>
                </span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                {/* Start Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onStartRound();
                  }}
                  disabled={isActive}
                  className={`py-1.5 px-1 rounded-xl text-xs font-black flex items-center justify-center space-x-1 transition active:scale-95 cursor-pointer ${
                    isActive
                      ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-sm'
                  }`}
                  title="Start a new PickMe round"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Start</span>
                </button>

                {/* Announce Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    onAnnounceRound(testTier);
                  }}
                  disabled={isAnnouncing}
                  className="py-1.5 px-1 rounded-xl text-xs font-black flex items-center justify-center space-x-1 bg-gradient-to-r from-pink-500 via-rose-500 to-[#8B5CF6] hover:brightness-105 text-white shadow-sm transition active:scale-95 cursor-pointer animate-pulse"
                  title="Announce mutual PickMe matches"
                >
                  <Sparkles className="w-3 h-3 fill-current" />
                  <span>Announce</span>
                </button>

                {/* End / New Round Button */}
                {isCompleted ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onNewRound();
                    }}
                    className="py-1.5 px-1 rounded-xl text-xs font-black flex items-center justify-center space-x-1 bg-emerald-600 hover:bg-emerald-500 text-white transition active:scale-95 cursor-pointer"
                    title="Start fresh new round"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>New Round</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onEndRound();
                    }}
                    className="py-1.5 px-1 rounded-xl text-xs font-black flex items-center justify-center space-x-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition active:scale-95 cursor-pointer"
                    title="End current round"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>End</span>
                  </button>
                )}
              </div>

              {/* Gifting Tier Demo Selector for Host Testing */}
              <div className="pt-1.5 border-t border-[#E2E8F0] flex items-center justify-between text-[9px]">
                <span className="text-[#64748B] flex items-center space-x-1">
                  <Flame className="w-2.5 h-2.5 text-[#F59E0B]" />
                  <span>Gift Tier Effect:</span>
                </span>
                <select
                  value={testTier}
                  onChange={(e) => setTestTier(e.target.value as PickMeHeartTier)}
                  className="px-2 py-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[9px] font-bold text-[#0F172A] focus:outline-hidden"
                >
                  <option value="blue">💙 10K (Blue Heart)</option>
                  <option value="premium_blue">💙✨ 50K (Premium Blue)</option>
                  <option value="purple">💜 100K (Purple Heart)</option>
                  <option value="luxury_pink">💗 100K+ (Ultimate Pink)</option>
                </select>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
