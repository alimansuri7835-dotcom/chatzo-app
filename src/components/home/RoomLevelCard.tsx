import React from 'react';
import { Gamepad2, Heart, Users, Crown } from 'lucide-react';
import { Room, User } from '../../types';
import { RoomLevelEmblem } from '../common/RoomLevelBadge';
import { calculateRoomLevelProgress, clampRoomLevel } from '../../config/roomLevels';
import {
  FUN_GAME_LABELS,
  resolveRoomCardTheme,
} from '../../config/roomCardThemes';
import { isChatzoOfficialChatroom } from '../../config/officialChatroom';
import { SafeAssetImage } from '../../utils/chatzoStabilityGuard';

interface RoomLevelCardProps {
  room: Room;
  rank: number;
  onEnter: (room: Room) => void;
  onOpenUserProfile: (user: User) => void;
  /** Optional subtle right-aligned timestamp for Recent tab */
  visitedAgoLabel?: string;
}

/** Crisp 3-bar audio equalizer SVG matching the reference card's Chat & count icon */
const MiniAudioBarsIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <rect x="2" y="7" width="2.2" height="7" rx="1.1" />
    <rect x="6.9" y="3" width="2.2" height="11" rx="1.1" />
    <rect x="11.8" y="5.5" width="2.2" height="8.5" rx="1.1" />
  </svg>
);

/** Compact tricolor flag emblem matching reference room cards */
const CountryFlagIcon: React.FC = () => (
  <svg
    viewBox="0 0 21 15"
    className="w-[18px] h-[13px] rounded-[2px] shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.22)] border border-white/40"
    aria-hidden="true"
  >
    <rect width="21" height="5" y="0" fill="#FF9933" />
    <rect width="21" height="5" y="5" fill="#FFFFFF" />
    <rect width="21" height="5" y="10" fill="#138808" />
    <circle cx="10.5" cy="7.5" r="1.7" fill="none" stroke="#1E3A8A" strokeWidth="0.7" />
  </svg>
);

export const RoomLevelCard: React.FC<RoomLevelCardProps> = ({
  room,
  rank,
  onEnter,
  visitedAgoLabel,
}) => {
  const isChatzoOfficial = isChatzoOfficialChatroom(room);
  const rawRoomPoints = Math.max(0, Math.floor(Number(room.roomPoints ?? room.exp ?? 0) || 0));
  const pointsLevel = calculateRoomLevelProgress(rawRoomPoints).currentLevel;
  const effectiveLevel = clampRoomLevel(
    room.roomLevelResetV1 === false
      ? 0
      : Math.max(Number(room.level ?? room.roomLevel ?? 0) || 0, pointsLevel)
  );
  const cardTheme = resolveRoomCardTheme(room);

  const seatedCount = Array.isArray(room.seats)
    ? room.seats.filter((s) => s && s.user !== null).length
    : 0;
  const liveUserQuantity = Math.max(
    0,
    Number(room.onlineCount ?? 0),
    seatedCount
  );

  // Determine exact live mode badge: Game > Pick Me > Chat
  const activeFunGame = room.activeFunGame || null;
  const isPickMe = Boolean(room.isPickMeActive) && !activeFunGame;
  const funGameName =
    room.activeFunGameLabel ||
    (activeFunGame ? FUN_GAME_LABELS[activeFunGame] || 'Game' : '');

  const showTopStarBadge = isChatzoOfficial || rank === 1;

  return (
    <div
      onClick={() => onEnter(room)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEnter(room);
        }
      }}
      className="group relative w-full h-[116px] sm:h-[120px] rounded-xl overflow-hidden cursor-pointer select-none transition-transform duration-150 active:scale-[0.985]"
      style={{
        border: `2.5px solid ${cardTheme.borderColor}`,
        boxShadow: cardTheme.shadow,
        background: cardTheme.fallbackGradient,
      }}
    >
      {/* Full-Bleed Party Box Theme Illustration */}
      <SafeAssetImage
        src={cardTheme.imageUrl}
        alt=""
        fallbackGradient={cardTheme.fallbackGradient}
        className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
      />

      {/* Left Readability Scrim (Tailored to Light Pastel vs Dark Palace Theme) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: cardTheme.scrimGradient }}
      />

      {/* Ornate Corner Metallic Bevel Accents (Exact Reference Frame Style) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute top-0 left-0 w-3.5 h-3.5 border-t-[3px] border-l-[3px] rounded-tl-[8px]"
          style={{ borderColor: cardTheme.accentColor }}
        />
        <div
          className="absolute top-0 right-0 w-3.5 h-3.5 border-t-[3px] border-r-[3px] rounded-tr-[8px]"
          style={{ borderColor: cardTheme.accentColor }}
        />
        <div
          className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b-[3px] border-l-[3px] rounded-bl-[8px]"
          style={{ borderColor: cardTheme.accentColor }}
        />
        <div
          className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b-[3px] border-r-[3px] rounded-br-[8px]"
          style={{ borderColor: cardTheme.accentColor }}
        />
      </div>

      {/* Main Content Grid: Left Info Stack + Right Automatic Room Level Badge */}
      <div className="relative z-10 h-full flex items-center justify-between pl-3 pr-2 py-2.5 gap-2">
        {/* LEFT COLUMN: Top Mode Tag -> Middle Room Name -> Bottom User Quantity */}
        <div className="flex-1 min-w-0 h-full flex flex-col justify-between">
          {/* TOP ROW: Optional Top Emblem + Live Mode Pill (Chat / Pick Me / Game) + Room Icon */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {showTopStarBadge && (
              <span
                className="w-[22px] h-[22px] rounded-md bg-gradient-to-br from-[#84CC16] to-[#16A34A] border border-white/80 shadow-xs flex items-center justify-center shrink-0"
                title={isChatzoOfficial ? 'Chatzo Official Room' : 'Top Ranked Live Room'}
              >
                <Crown className="w-3 h-3 text-[#FEF08A] fill-[#FEF08A]" />
              </span>
            )}

            {/* Dynamic Mode Pill: Game / Pick Me / Chat */}
            {activeFunGame ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-indigo-200/80 shadow-xs text-[12px] font-black text-[#1E1B4B] leading-tight whitespace-nowrap">
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-2.5 h-2.5" />
                </span>
                <span>Game{funGameName ? ` · ${funGameName}` : ''}</span>
              </span>
            ) : isPickMe ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-pink-200/80 shadow-xs text-[12px] font-black text-[#111827] leading-tight whitespace-nowrap">
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#EC4899] to-[#F43F5E] text-white flex items-center justify-center shrink-0">
                  <Heart className="w-2.5 h-2.5 fill-white" />
                </span>
                <span>Pick Me</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-sky-200/80 shadow-xs text-[12px] font-black text-[#111827] leading-tight whitespace-nowrap">
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#0EA5E9] text-white flex items-center justify-center shrink-0">
                  <MiniAudioBarsIcon className="w-2.5 h-2.5" />
                </span>
                <span>Chat</span>
              </span>
            )}

            {/* Small Purple Room Emblem Chip (Exact Reference Accent beside Mode Pill) */}
            <span
              className="w-[22px] h-[22px] rounded-md bg-white/90 border border-purple-200/90 shadow-xs flex items-center justify-center text-[#7C3AED] shrink-0"
              aria-hidden="true"
            >
              <Users className="w-3 h-3 fill-purple-500/25" />
            </span>

            {visitedAgoLabel && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/55 text-white/95 backdrop-blur-xs whitespace-nowrap">
                {visitedAgoLabel}
              </span>
            )}
          </div>

          {/* MIDDLE ROW: Country Flag + Bold Chatroom Name */}
          <div className="flex items-center gap-1.5 min-w-0 pr-1">
            <CountryFlagIcon />
            <h3
              className={`text-[15px] sm:text-[15.5px] font-black truncate leading-snug tracking-tight ${cardTheme.titleClass}`}
              style={{
                textShadow: cardTheme.isDark
                  ? '0 2px 6px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)'
                  : '0 1px 0 rgba(255,255,255,0.92), 0 0 8px rgba(255,255,255,0.75)',
              }}
              title={room.title}
            >
              {room.title}
            </h3>
          </div>

          {/* BOTTOM ROW: Audio Bars Icon + Live Online User Quantity */}
          <div
            className={`flex items-center gap-1.5 text-[13px] font-black tabular-nums leading-none ${cardTheme.countClass}`}
            style={{
              textShadow: cardTheme.isDark
                ? '0 1px 4px rgba(0,0,0,0.9)'
                : '0 1px 0 rgba(255,255,255,0.85)',
            }}
          >
            <MiniAudioBarsIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{liveUserQuantity}</span>
          </div>
        </div>

        {/* RIGHT SIDE: Automatic Official Room Level Badge (Exact LV.1–LV.20 Reference Badges) */}
        <div className="shrink-0 flex flex-col items-center justify-center -mr-0.5">
          <RoomLevelEmblem
            level={effectiveLevel}
            size={84}
            showLabel={true}
            className="transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      </div>
    </div>
  );
};
