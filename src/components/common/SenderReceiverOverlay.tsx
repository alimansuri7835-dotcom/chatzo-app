import React from 'react';
import {
  SenderReceiverOverlayConfig,
  DEFAULT_SENDER_RECEIVER_CONFIG,
} from '../../types';
import { Crown, Heart, Sparkles, Gem, ArrowRight, Zap, Star } from 'lucide-react';
import { DEFAULT_AVATAR_DATA_URI, DEFAULT_FEMALE_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export interface SenderReceiverUser {
  id?: string;
  name: string;
  avatar: string;
  level?: number;
  vipTier?: string;
  frame?: string;
}

export interface SenderReceiverOverlayProps {
  sender: SenderReceiverUser;
  receiver: SenderReceiverUser;
  giftName: string;
  giftIcon?: string;
  combo?: number;
  config?: SenderReceiverOverlayConfig;
  className?: string;
}

export const SenderReceiverOverlay: React.FC<SenderReceiverOverlayProps> = ({
  sender,
  receiver,
  giftName,
  giftIcon,
  combo = 1,
  config = DEFAULT_SENDER_RECEIVER_CONFIG,
  className = '',
}) => {
  if (config.enabled === false) return null;

  const style = config.style || 'romantic_heart';
  const size = config.size || 'medium';

  // Size styling multiplier
  const sizeScale =
    size === 'small'
      ? 'scale-90 text-[10px]'
      : size === 'large'
      ? 'scale-105 text-sm'
      : size === 'xlarge'
      ? 'scale-115 text-base'
      : 'scale-100 text-xs';

  const avatarSize =
    size === 'small'
      ? 'w-9 h-9'
      : size === 'large'
      ? 'w-14 h-14'
      : size === 'xlarge'
      ? 'w-16 h-16'
      : 'w-11 h-11';

  // Format custom text if specified
  const formattedCustomText = config.customTextFormat
    ? config.customTextFormat
        .replace('{sender_name}', sender.name || 'Sender')
        .replace('{gift_name}', giftName || 'Gift')
        .replace('{receiver_name}', receiver.name || 'Receiver')
    : null;

  // ───────────────────────────────────────────────────────────────────────────
  // STYLE 1: ROMANTIC HEART / NEON LOVE (Matching reference image exactly)
  // ───────────────────────────────────────────────────────────────────────────
  if (style === 'romantic_heart') {
    return (
      <div
        className={`relative flex items-center justify-between gap-3 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#1f0a38]/90 via-[#2d0a4e]/95 to-[#1f0a38]/90 backdrop-blur-xl border border-pink-500/40 shadow-2xl shadow-pink-950/80 animate-in fade-in zoom-in-95 duration-300 ${sizeScale} ${className}`}
      >
        {/* Ambient Top Glow */}
        <div className="absolute -top-4 inset-x-10 h-8 bg-pink-500/25 blur-xl pointer-events-none" />

        {/* SENDER SIDE (LEFT) */}
        <div className="flex items-center space-x-2.5 min-w-0">
          {config.showSenderDp && (
            <div className="relative shrink-0">
              {/* Decorative Frame */}
              <div
                className={`${avatarSize} rounded-full p-[2.5px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-500 shadow-lg shadow-pink-500/30 flex items-center justify-center`}
              >
                <img
                  src={sender.avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={sender.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_DATA_URI;
                  }}
                />
              </div>
              <Crown className="w-4 h-4 text-amber-300 fill-amber-400 absolute -top-1.5 -left-1 drop-shadow animate-bounce" />
            </div>
          )}

          <div className="flex flex-col min-w-0">
            {config.showSenderName && (
              <span className="font-black text-white truncate drop-shadow flex items-center gap-1">
                {sender.name}
                <span className="text-amber-400 text-xs">👑</span>
              </span>
            )}
            {config.showSenderBadge && (
              <div className="flex items-center space-x-1 mt-0.5">
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-xs border border-pink-400/40 flex items-center gap-0.5">
                  <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                  <span>Lv. {sender.level || 52}</span>
                  <Gem className="w-2.5 h-2.5 text-cyan-300" />
                </span>
              </div>
            )}
          </div>
        </div>

        {/* CENTER HEART & CONNECTING ARROW */}
        {config.showConnector && (
          <div className="flex flex-col items-center justify-center px-2 shrink-0">
            <div className="flex items-center space-x-2">
              <span className="text-pink-400 font-bold text-xs animate-pulse">➔</span>
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 via-rose-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/50 animate-pulse">
                  <Heart className="w-4 h-4 text-white fill-white" />
                </div>
                <Sparkles className="w-3 h-3 text-amber-300 absolute -top-1 -right-1 animate-spin duration-3000" />
              </div>
              <span className="text-pink-400 font-bold text-xs animate-pulse">➔</span>
            </div>

            <div className="text-center mt-0.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-pink-300/90 block">
                sent
              </span>
              {config.showGiftName && (
                <span className="text-xs sm:text-sm font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-pink-300 to-rose-400 drop-shadow flex items-center justify-center gap-1">
                  <span>{giftName || 'Gift'}</span>
                  {giftIcon && <span>{giftIcon}</span>}
                </span>
              )}
            </div>
          </div>
        )}

        {/* RECEIVER SIDE (RIGHT) */}
        <div className="flex items-center space-x-2.5 min-w-0 flex-row-reverse text-right">
          {config.showReceiverDp && (
            <div className="relative shrink-0 ml-2.5">
              {/* Decorative Frame */}
              <div
                className={`${avatarSize} rounded-full p-[2.5px] bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 shadow-lg shadow-pink-500/30 flex items-center justify-center`}
              >
                <img
                  src={receiver.avatar || DEFAULT_FEMALE_AVATAR_DATA_URI}
                  alt={receiver.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_FEMALE_AVATAR_DATA_URI;
                  }}
                />
              </div>
              <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-500 absolute -top-1 -right-1 drop-shadow animate-ping" />
            </div>
          )}

          <div className="flex flex-col min-w-0">
            {config.showReceiverName && (
              <span className="font-black text-white truncate drop-shadow flex items-center justify-end gap-1">
                <span className="text-pink-400 text-xs">💕</span>
                {receiver.name}
              </span>
            )}
            {config.showReceiverBadge && (
              <div className="flex items-center justify-end space-x-1 mt-0.5">
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-gradient-to-r from-pink-600 to-rose-600 text-white shadow-xs border border-pink-400/40 flex items-center gap-0.5">
                  <Heart className="w-2.5 h-2.5 fill-pink-300 text-pink-300" />
                  <span>Lv. {receiver.level || 38}</span>
                  <span className="text-[8px]">🔷</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Combo Badge */}
        {combo > 1 && (
          <div className="absolute -bottom-2.5 right-6 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[10px] shadow-lg shadow-amber-500/40 animate-bounce">
            x{combo}
          </div>
        )}
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STYLE 2: LUXURY CROWN (Royal Crest & Gold Filigree)
  // ───────────────────────────────────────────────────────────────────────────
  if (style === 'luxury_crown') {
    return (
      <div
        className={`relative flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#2a1703]/90 via-[#402306]/95 to-[#2a1703]/90 backdrop-blur-xl border-2 border-amber-400/60 shadow-2xl shadow-amber-950/90 animate-in fade-in duration-300 ${sizeScale} ${className}`}
      >
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md">
          <Crown className="w-3 h-3 fill-slate-950" />
          Imperial Gift
        </div>

        {/* Sender */}
        <div className="flex items-center space-x-2.5 min-w-0">
          {config.showSenderDp && (
            <div className="relative shrink-0">
              <div className={`${avatarSize} rounded-full p-[2.5px] bg-gradient-to-tr from-amber-300 via-yellow-400 to-amber-600 ring-2 ring-amber-400/40 shadow-lg flex items-center justify-center`}>
                <img
                  src={sender.avatar}
                  alt={sender.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <Crown className="w-4 h-4 text-amber-300 fill-amber-400 absolute -top-2 -left-1 drop-shadow" />
            </div>
          )}
          <div className="flex flex-col min-w-0">
            {config.showSenderName && (
              <span className="font-black text-amber-200 truncate flex items-center gap-1">
                {sender.name}
              </span>
            )}
            {config.showSenderBadge && (
              <span className="px-2 py-0.5 rounded-md text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 w-fit">
                SVIP Lv.{sender.level || 50}
              </span>
            )}
          </div>
        </div>

        {/* Center Golden Crest */}
        {config.showConnector && (
          <div className="flex flex-col items-center justify-center px-3">
            <div className="flex items-center space-x-1 text-amber-300">
              <Sparkles className="w-3.5 h-3.5 animate-spin" />
              <ArrowRight className="w-4 h-4" />
              <Crown className="w-4 h-4 fill-amber-400" />
            </div>
            {config.showGiftName && (
              <span className="text-xs sm:text-sm font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-amber-300 to-orange-400 mt-0.5">
                {giftName}
              </span>
            )}
          </div>
        )}

        {/* Receiver */}
        <div className="flex items-center space-x-2.5 min-w-0 flex-row-reverse text-right">
          {config.showReceiverDp && (
            <div className="relative shrink-0 ml-2.5">
              <div className={`${avatarSize} rounded-full p-[2.5px] bg-gradient-to-tr from-amber-300 via-yellow-400 to-amber-600 ring-2 ring-amber-400/40 shadow-lg flex items-center justify-center`}>
                <img
                  src={receiver.avatar}
                  alt={receiver.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          )}
          <div className="flex flex-col min-w-0">
            {config.showReceiverName && (
              <span className="font-black text-amber-200 truncate">
                {receiver.name}
              </span>
            )}
            {config.showReceiverBadge && (
              <span className="px-2 py-0.5 rounded-md text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 w-fit ml-auto">
                VIP Lv.{receiver.level || 30}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STYLE 3: DEFAULT NEON (Cyber laser & vibrant neon rings)
  // ───────────────────────────────────────────────────────────────────────────
  if (style === 'default_neon') {
    return (
      <div
        className={`relative flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-950/80 via-purple-950/90 to-fuchsia-950/80 backdrop-blur-xl border border-cyan-400/50 shadow-2xl shadow-cyan-950/80 animate-in fade-in duration-300 ${sizeScale} ${className}`}
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          {config.showSenderDp && (
            <div className={`${avatarSize} rounded-full p-[2px] bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 shadow-md shadow-cyan-500/40 shrink-0`}>
              <img
                src={sender.avatar}
                alt={sender.name}
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <div className="flex flex-col min-w-0">
            {config.showSenderName && (
              <span className="font-black text-cyan-300 truncate">
                {sender.name}
              </span>
            )}
            {config.showSenderBadge && (
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-cyan-950/60 text-cyan-400 border border-cyan-500/30 w-fit">
                NEON Lv.{sender.level || 40}
              </span>
            )}
          </div>
        </div>

        {config.showConnector && (
          <div className="flex flex-col items-center justify-center px-2">
            <div className="flex items-center space-x-1.5 text-cyan-400">
              <Zap className="w-3.5 h-3.5 animate-pulse text-amber-300" />
              <ArrowRight className="w-4 h-4" />
            </div>
            {config.showGiftName && (
              <span className="text-xs sm:text-sm font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-pink-400">
                {giftName}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center space-x-2.5 min-w-0 flex-row-reverse text-right">
          {config.showReceiverDp && (
            <div className={`${avatarSize} rounded-full p-[2px] bg-gradient-to-tr from-fuchsia-500 via-pink-500 to-cyan-400 shadow-md shadow-fuchsia-500/40 shrink-0 ml-2.5`}>
              <img
                src={receiver.avatar}
                alt={receiver.name}
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <div className="flex flex-col min-w-0">
            {config.showReceiverName && (
              <span className="font-black text-fuchsia-300 truncate">
                {receiver.name}
              </span>
            )}
            {config.showReceiverBadge && (
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-fuchsia-950/60 text-fuchsia-400 border border-fuchsia-500/30 w-fit ml-auto">
                Lv.{receiver.level || 25}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STYLE 4: MINIMAL PREMIUM (Glassmorphic & Sleek)
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div
      className={`relative flex items-center justify-between gap-3 px-4 py-2 rounded-full bg-black/75 backdrop-blur-xl border border-white/20 shadow-xl ${sizeScale} ${className}`}
    >
      <div className="flex items-center space-x-2 min-w-0">
        {config.showSenderDp && (
          <img
            src={sender.avatar}
            alt={sender.name}
            className={`${avatarSize} rounded-full object-cover ring-1 ring-white/30 shrink-0`}
            referrerPolicy="no-referrer"
          />
        )}
        {config.showSenderName && (
          <span className="font-bold text-white truncate text-xs">
            {sender.name}
          </span>
        )}
      </div>

      {config.showConnector && (
        <div className="flex items-center space-x-1.5 text-xs font-bold text-amber-300">
          <span>➔</span>
          <span>{giftName}</span>
          <span>➔</span>
        </div>
      )}

      <div className="flex items-center space-x-2 min-w-0 flex-row-reverse text-right">
        {config.showReceiverDp && (
          <img
            src={receiver.avatar}
            alt={receiver.name}
            className={`${avatarSize} rounded-full object-cover ring-1 ring-white/30 shrink-0 ml-2`}
            referrerPolicy="no-referrer"
          />
        )}
        {config.showReceiverName && (
          <span className="font-bold text-white truncate text-xs">
            {receiver.name}
          </span>
        )}
      </div>
    </div>
  );
};
