import React, { useState } from 'react';
import {
  Crown,
  Gamepad2,
  Gift,
  Menu,
  MicOff,
  Moon,
  Send,
  Smile,
  Sun,
  Users,
} from 'lucide-react';
import { User } from '../../types';
import { useApp } from '../../context/AppContext';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { FrameStudioConfig } from '../../services/frameStudioService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export type PreviewRoomSurface = 'light' | 'dark' | 'active';

interface ChatroomLivePreviewProps {
  title?: string;
  currentUser?: User | null;
  defaultSurface?: PreviewRoomSurface;
  headerActions?: React.ReactNode;
  seatOneFrame?: FrameStudioConfig | null;
  showCornerZoomedFrame?: boolean;
  children?: React.ReactNode;
}

const SEAT_INDICES = Array.from({ length: 20 }, (_, i) => i + 1);

export const ChatroomLivePreview: React.FC<ChatroomLivePreviewProps> = ({
  title = 'Live Room Preview',
  currentUser,
  defaultSurface = 'light',
  headerActions,
  seatOneFrame,
  showCornerZoomedFrame = false,
  children,
}) => {
  const { activeRoom } = useApp();

  const rawActiveBg = String(
    (activeRoom as any)?.customBackgroundUrl ||
      (activeRoom as any)?.backgroundImage ||
      (activeRoom as any)?.backgroundUrl ||
      ''
  ).trim();
  const activeBgUrl = rawActiveBg.startsWith('https://') ? rawActiveBg : '';

  const [surface, setSurface] = useState<PreviewRoomSurface>(() => {
    if (defaultSurface === 'active' && !activeBgUrl) return 'light';
    return defaultSurface;
  });

  const effectiveSurface: PreviewRoomSurface =
    surface === 'active' && !activeBgUrl ? 'light' : surface;

  const isLight = effectiveSurface === 'light';
  const previewAvatar = currentUser?.avatar || DEFAULT_AVATAR_DATA_URI;
  const previewName = currentUser?.name || 'Chatzo';

  return (
    <div className="space-y-2">
      {/* Interactive Preview Header & Surface Toggle (outside read-only stage) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-black text-[#2E1065] mr-1">{title}</span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-purple-100/80 border border-purple-200/80">
            <button
              type="button"
              onClick={() => setSurface('light')}
              className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold flex items-center gap-1 transition cursor-pointer ${
                effectiveSurface === 'light'
                  ? 'bg-white text-[#2E1065] shadow-xs'
                  : 'text-purple-700 hover:text-[#2E1065]'
              }`}
            >
              <Sun className="w-2.5 h-2.5 text-amber-500" />
              <span>Light Room</span>
            </button>
            <button
              type="button"
              onClick={() => setSurface('dark')}
              className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold flex items-center gap-1 transition cursor-pointer ${
                effectiveSurface === 'dark'
                  ? 'bg-[#2E1065] text-amber-200 shadow-xs'
                  : 'text-purple-700 hover:text-[#2E1065]'
              }`}
            >
              <Moon className="w-2.5 h-2.5" />
              <span>Dark Room</span>
            </button>
            {activeBgUrl && (
              <button
                type="button"
                onClick={() => setSurface('active')}
                className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold transition cursor-pointer ${
                  effectiveSurface === 'active'
                    ? 'bg-gradient-to-r from-[#4C1D95] to-[#D97706] text-white shadow-xs'
                    : 'text-purple-700 hover:text-[#2E1065]'
                }`}
              >
                Active BG
              </button>
            )}
          </div>
        </div>

        {headerActions && <div className="flex items-center gap-1.5">{headerActions}</div>}
      </div>

      {/* Scaled 9:16 Read-Only Mobile Chatroom Simulator */}
      <div className="flex justify-center">
        <div
          className={`relative w-full max-w-[300px] sm:max-w-[320px] aspect-[9/16] rounded-[26px] overflow-hidden border-[3px] shadow-[0_14px_38px_rgba(46,16,101,0.28)] select-none pointer-events-none ${
            isLight
              ? 'border-amber-300/80 bg-[#F8FAFC]'
              : 'border-amber-400/60 bg-[#140A29]'
          }`}
        >
          {/* Room Background Layer */}
          {effectiveSurface === 'active' && activeBgUrl ? (
            <>
              <img
                src={activeBgUrl}
                alt="Active room background"
                className="absolute inset-0 w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/55" />
            </>
          ) : isLight ? (
            <div className="absolute inset-0 bg-gradient-to-b from-[#EEF2FF] via-[#F8FAFC] to-[#F5F3FF]">
              <div className="absolute -top-12 -left-10 w-44 h-44 rounded-full bg-amber-300/20 blur-2xl" />
              <div className="absolute top-1/3 -right-12 w-48 h-48 rounded-full bg-purple-300/25 blur-2xl" />
              <div className="absolute bottom-10 left-1/4 w-44 h-44 rounded-full bg-indigo-200/30 blur-2xl" />
            </div>
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-[#1E1038] via-[#2E1065] to-[#0F0720]">
              <div className="absolute -top-10 right-0 w-44 h-44 rounded-full bg-amber-500/15 blur-2xl" />
              <div className="absolute top-1/3 -left-10 w-44 h-44 rounded-full bg-purple-500/25 blur-2xl" />
              <div className="absolute bottom-6 right-1/4 w-44 h-44 rounded-full bg-indigo-500/20 blur-2xl" />
            </div>
          )}

          {/* Read-Only Chatroom Chrome */}
          <div className="relative z-10 flex flex-col h-full px-2.5 pt-2.5 pb-2 justify-between">
            {/* Top Room Header */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <div
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-full border backdrop-blur-sm min-w-0 ${
                    isLight
                      ? 'bg-white/90 border-purple-200 text-[#0F172A]'
                      : 'bg-black/40 border-white/15 text-white'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#4C1D95] to-[#D97706] flex items-center justify-center shrink-0">
                    <Crown className="w-3 h-3 text-amber-200" />
                  </div>
                  <span className="text-[9.5px] font-black truncate">Chatzo Official</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[8.5px] font-bold flex items-center gap-0.5 tabular-nums ${
                      isLight
                        ? 'bg-white/90 border-purple-200 text-purple-800'
                        : 'bg-black/40 border-white/15 text-amber-200'
                    }`}
                  >
                    <Users className="w-2.5 h-2.5" />
                    24
                  </span>
                </div>
              </div>

              {/* Official 20-Seat Compact Bar */}
              <div
                className={`px-2 py-1 rounded-xl border flex items-center justify-between gap-1.5 ${
                  isLight
                    ? 'bg-white/95 border-amber-200 shadow-xs'
                    : 'bg-[#1F0F42]/90 border-amber-400/40'
                }`}
              >
                <div className="flex items-center gap-1 min-w-0">
                  <Crown className="w-2.5 h-2.5 text-amber-500 shrink-0 fill-amber-400" />
                  <span
                    className={`text-[7.5px] font-black truncate ${
                      isLight ? 'text-[#0F172A]' : 'text-amber-100'
                    }`}
                  >
                    CHATZO OFFICIAL • 20 SEATS • Main Admin: 78350001
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[6.5px] font-black shrink-0">
                  Manage
                </span>
              </div>
            </div>

            {/* 20-Seat Circular Grid (NO.1 to NO.20) */}
            <div className="my-auto py-1 grid grid-cols-5 gap-x-1 gap-y-2.5">
              {SEAT_INDICES.map((seatNum) => {
                const isSeatOne = seatNum === 1;
                const renderFrameOnSeatOne = isSeatOne && Boolean(seatOneFrame);

                return (
                  <div
                    key={seatNum}
                    className="flex flex-col items-center justify-start gap-1"
                  >
                    {renderFrameOnSeatOne ? (
                      <div className="relative w-10 h-10 flex items-center justify-center">
                        <AvatarWithFrame
                          avatarUrl={previewAvatar}
                          name={previewName}
                          fixedDpSizePx={32}
                          studioFrame={seatOneFrame}
                        />
                      </div>
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-2xs ${
                          isLight
                            ? 'bg-white/90 border-purple-200/90 text-purple-400'
                            : 'bg-white/10 border-white/20 text-purple-200/70'
                        }`}
                      >
                        <MicOff className="w-3.5 h-3.5 opacity-60" />
                      </div>
                    )}
                    <span
                      className={`text-[7.5px] font-black tracking-tight tabular-nums leading-none px-1 py-[1px] rounded ${
                        renderFrameOnSeatOne
                          ? 'bg-amber-400/90 text-[#2E1065]'
                          : isLight
                          ? 'text-slate-600'
                          : 'text-purple-100/85'
                      }`}
                    >
                      NO.{seatNum}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Sample Chat Messages & Bottom Toolbar */}
            <div className="space-y-1.5">
              <div className="space-y-1">
                <div
                  className={`w-fit max-w-[92%] px-2 py-1 rounded-xl text-[8px] font-semibold backdrop-blur-xs border ${
                    isLight
                      ? 'bg-white/85 border-purple-100 text-slate-700'
                      : 'bg-black/40 border-white/10 text-purple-100'
                  }`}
                >
                  <span className="font-black text-amber-500">System:</span> Welcome to Chatzo Official!
                </div>
                <div
                  className={`w-fit max-w-[90%] px-2 py-1 rounded-xl text-[8px] font-semibold backdrop-blur-xs border ${
                    isLight
                      ? 'bg-white/85 border-purple-100 text-slate-700'
                      : 'bg-black/40 border-white/10 text-purple-100'
                  }`}
                >
                  <span className="font-black text-purple-600 dark:text-amber-300">VIP:</span> Loving this room vibe ✨
                </div>
                <div
                  className={`w-fit max-w-[88%] px-2 py-1 rounded-xl text-[8px] font-semibold backdrop-blur-xs border ${
                    isLight
                      ? 'bg-amber-50/90 border-amber-200/80 text-amber-900'
                      : 'bg-amber-500/20 border-amber-300/30 text-amber-100'
                  }`}
                >
                  <span className="font-black">78350001</span> entered the room
                </div>
              </div>

              {/* Bottom Action Bar (mock) */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <div
                  className={`flex-1 h-7 px-2.5 rounded-full border flex items-center justify-between text-[8px] font-medium ${
                    isLight
                      ? 'bg-white/95 border-purple-200 text-slate-400'
                      : 'bg-black/45 border-white/15 text-purple-200/70'
                  }`}
                >
                  <span>Say hi...</span>
                  <Send className="w-2.5 h-2.5 opacity-60" />
                </div>
                <div
                  className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-white/95 border-purple-200 text-purple-600'
                      : 'bg-black/45 border-white/15 text-purple-200'
                  }`}
                >
                  <Smile className="w-3.5 h-3.5" />
                </div>
                <div
                  className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-white/95 border-purple-200 text-indigo-600'
                      : 'bg-black/45 border-white/15 text-indigo-200'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                </div>
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#6D28D9] to-[#D97706] flex items-center justify-center shrink-0 shadow-sm">
                  <Gift className="w-3.5 h-3.5 text-white" />
                </div>
                <div
                  className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-white/95 border-purple-200 text-slate-600'
                      : 'bg-black/45 border-white/15 text-white/80'
                  }`}
                >
                  <Menu className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          </div>

          {/* Corner Zoomed Avatar Frame Badge (Frame Studio) */}
          {showCornerZoomedFrame && seatOneFrame && (
            <div
              className={`absolute bottom-12 right-2 z-30 p-2 rounded-2xl border backdrop-blur-md shadow-lg flex flex-col items-center gap-0.5 ${
                isLight
                  ? 'bg-white/90 border-amber-300'
                  : 'bg-[#1A0B36]/90 border-amber-400/60'
              }`}
            >
              <AvatarWithFrame
                avatarUrl={previewAvatar}
                name={previewName}
                fixedDpSizePx={52}
                studioFrame={seatOneFrame}
              />
              <span
                className={`text-[8px] font-black ${
                  isLight ? 'text-[#2E1065]' : 'text-amber-200'
                }`}
              >
                Zoom
              </span>
            </div>
          )}

          {/* Full-Stage Overlay Slot (Gift Studio / Entry Studio) */}
          {children && (
            <div className="absolute inset-0 z-20 pointer-events-none flex flex-col items-center justify-between">
              {children}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
