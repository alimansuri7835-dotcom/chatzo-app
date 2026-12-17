import React from 'react';
import { Room } from '../../types';
import { getRoomDp } from '../../data/mockData';
import {
  ChevronUp,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Users,
  Compass,
  Sparkles,
  X,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { clampRoomLevel } from '../../config/roomLevels';

interface RoomSwipePeekIndicatorProps {
  swipeOffset: number;
  prevRoom: Room | null;
  nextRoom: Room | null;
  currentIndex: number;
  totalRooms: number;
  threshold?: number;
  showSwipeHint: boolean;
  onDismissSwipeHint: () => void;
  onPrevRoomClick: () => void;
  onNextRoomClick: () => void;
  onOpenRoomList: () => void;
}

export const RoomSwipePeekIndicator: React.FC<RoomSwipePeekIndicatorProps> = ({
  swipeOffset,
  prevRoom,
  nextRoom,
  currentIndex,
  totalRooms,
  threshold = 60,
  showSwipeHint,
  onDismissSwipeHint,
  onPrevRoomClick,
  onNextRoomClick,
  onOpenRoomList,
}) => {
  const isDraggingUp = swipeOffset < -15;
  const isDraggingDown = swipeOffset > 15;
  const progressPercent = Math.min(
    100,
    Math.round((Math.abs(swipeOffset) / threshold) * 100)
  );
  const isThresholdMet = Math.abs(swipeOffset) >= threshold;

  return (
    <>
      {/* 1. INITIAL ROOM ENTRY SWIPE HINT TOAST */}
      {showSwipeHint && (
        <div className="absolute top-16 inset-x-0 z-40 flex justify-center pointer-events-none px-4 animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-[0_8px_24px_rgba(15,23,42,0.12)] flex items-center space-x-2 text-[#0F172A]">
            <div className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
              <span className="text-xs font-bold">↕</span>
            </div>
            <span className="text-[11px] font-black tracking-wide">
              Swipe <strong className="text-[#6366F1]">UP / DOWN</strong> to switch rooms ({currentIndex + 1}/{totalRooms})
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDismissSwipeHint();
              }}
              className="p-0.5 rounded-full hover:bg-slate-100 text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 2. FLOATING RIGHT-DOCK QUICK SWITCHER CAPSULE (WORKS ON BOTH MOBILE & DESKTOP) */}
      <div className="absolute right-2 top-28 z-30 flex flex-col items-center pointer-events-none select-none">
        <div className="pointer-events-auto flex flex-col items-center p-1 rounded-2xl bg-white/90 backdrop-blur-md border border-[#E2E8F0] shadow-[0_8px_24px_rgba(15,23,42,0.12)] space-y-1">
          {/* Previous Room Button */}
          <button
            onClick={() => {
              soundEngine.playClick();
              onPrevRoomClick();
            }}
            disabled={!prevRoom}
            className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-indigo-50 disabled:opacity-30 border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#6366F1] transition active:scale-90 cursor-pointer"
            title={`Previous Room: ${prevRoom?.title || 'None'}`}
          >
            <ChevronUp className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Room Counter & Quick Switcher Opener */}
          <button
            onClick={() => {
              soundEngine.playClick();
              onOpenRoomList();
            }}
            className="px-1.5 py-1 rounded-xl bg-gradient-to-b from-[#EEF2FF] to-[#F5F3FF] hover:from-indigo-100 hover:to-violet-100 border border-indigo-200 text-center cursor-pointer transition active:scale-95 group"
            title="Click to view all live rooms"
          >
            <span className="block text-[9px] font-black text-[#6366F1] tracking-tight leading-none tabular-nums">
              {currentIndex + 1}/{totalRooms}
            </span>
            <span className="block text-[7px] font-bold text-[#64748B] uppercase tracking-tighter mt-0.5 group-hover:text-[#0F172A]">
              ROOMS
            </span>
          </button>

          {/* Next Room Button */}
          <button
            onClick={() => {
              soundEngine.playClick();
              onNextRoomClick();
            }}
            disabled={!nextRoom}
            className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-indigo-50 disabled:opacity-30 border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#6366F1] transition active:scale-90 cursor-pointer"
            title={`Next Room: ${nextRoom?.title || 'None'}`}
          >
            <ChevronDown className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Subtle swipe indicator pill */}
        <div className="mt-1 flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-sm text-[7.5px] font-bold text-[#64748B]">
          <span>↕</span>
          <span>Swipe</span>
        </div>
      </div>

      {/* 3. LIVE PEEK CARD: SWIPING UP (NEXT ROOM PREVIEW AT BOTTOM) */}
      {isDraggingUp && nextRoom && (
        <div className="absolute bottom-20 inset-x-3 z-40 pointer-events-none animate-in fade-in duration-150">
          <div
            className={`p-3.5 rounded-3xl border shadow-[0_16px_40px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all ${
              isThresholdMet
                ? 'bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#FFFBEB] border-[#6366F1] ring-2 ring-indigo-300/70 scale-102'
                : 'bg-white/95 border-[#E2E8F0]'
            }`}
          >
            {/* Top Prompt with animated arrow */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] text-xs">
              <div className="flex items-center space-x-1.5 font-black text-[#6366F1]">
                <ArrowUp className={`w-3.5 h-3.5 ${isThresholdMet ? 'animate-bounce' : ''}`} />
                <span className="text-[11px] uppercase tracking-wider">
                  {isThresholdMet ? 'RELEASE TO ENTER NEXT ROOM! 🎙️' : 'PULL UP FOR NEXT ROOM'}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#64748B] tabular-nums">
                {progressPercent}%
              </span>
            </div>

            {/* Room Info Row */}
            <div className="flex items-center space-x-3 pt-2">
              <div className="relative w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-amber-300 shadow-sm">
                <img
                  src={getRoomDp(nextRoom)}
                  alt={nextRoom.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-slate-900/75 text-[7px] font-black text-center text-amber-300 py-0.2">
                  Lvl {clampRoomLevel(nextRoom.level ?? 0)}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-[#0F172A] truncate">
                  {nextRoom.title}
                </h4>
                <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
                  <span className="truncate">Host: <strong className="text-[#1E293B]">{nextRoom.host.name}</strong></span>
                  <span>•</span>
                  <span className="flex items-center space-x-0.5 text-[#D97706] font-bold shrink-0 tabular-nums">
                    <Users className="w-3 h-3" />
                    <span>{nextRoom.onlineCount || 100}</span>
                  </span>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1]">
                  {nextRoom.tag || '🎙️ Live'}
                </span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-500 transition-all duration-75"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 4. LIVE PEEK CARD: SWIPING DOWN (PREVIOUS ROOM PREVIEW AT TOP) */}
      {isDraggingDown && prevRoom && (
        <div className="absolute top-16 inset-x-3 z-40 pointer-events-none animate-in fade-in duration-150">
          <div
            className={`p-3.5 rounded-3xl border shadow-[0_16px_40px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all ${
              isThresholdMet
                ? 'bg-gradient-to-r from-[#ECFEFF] via-[#EEF2FF] to-[#F5F3FF] border-cyan-500 ring-2 ring-cyan-300/70 scale-102'
                : 'bg-white/95 border-[#E2E8F0]'
            }`}
          >
            {/* Top Prompt with animated arrow */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] text-xs">
              <div className="flex items-center space-x-1.5 font-black text-cyan-700">
                <ArrowDown className={`w-3.5 h-3.5 ${isThresholdMet ? 'animate-bounce' : ''}`} />
                <span className="text-[11px] uppercase tracking-wider">
                  {isThresholdMet ? 'RELEASE TO ENTER PREVIOUS ROOM! 🎙️' : 'PULL DOWN FOR PREVIOUS ROOM'}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#64748B] tabular-nums">
                {progressPercent}%
              </span>
            </div>

            {/* Room Info Row */}
            <div className="flex items-center space-x-3 pt-2">
              <div className="relative w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-cyan-300 shadow-sm">
                <img
                  src={getRoomDp(prevRoom)}
                  alt={prevRoom.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-slate-900/75 text-[7px] font-black text-center text-cyan-300 py-0.2">
                  Lvl {clampRoomLevel(prevRoom.level ?? 0)}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-[#0F172A] truncate">
                  {prevRoom.title}
                </h4>
                <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
                  <span className="truncate">Host: <strong className="text-[#1E293B]">{prevRoom.host.name}</strong></span>
                  <span>•</span>
                  <span className="flex items-center space-x-0.5 text-cyan-700 font-bold shrink-0 tabular-nums">
                    <Users className="w-3 h-3" />
                    <span>{prevRoom.onlineCount || 80}</span>
                  </span>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-700">
                  {prevRoom.tag || '🎙️ Live'}
                </span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#6366F1] via-cyan-500 to-emerald-500 transition-all duration-75"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
