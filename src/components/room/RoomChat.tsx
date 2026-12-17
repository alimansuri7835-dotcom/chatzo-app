import React from 'react';
import { getVipTierByLevel } from '../../utils/vipHelper';
import { VipTierEmblem } from '../common/VipTierEmblem';

interface VipRankBadgePillProps {
  vipLevel?: number;
  labelPrefix?: 'LV' | 'VIP';
  className?: string;
}

export const VipRankBadgePill: React.FC<VipRankBadgePillProps> = ({
  vipLevel = 0,
  labelPrefix = 'LV',
  className = '',
}) => {
  const safeLevel = Math.max(0, Math.min(50, Math.floor(vipLevel || 0)));
  const tier = getVipTierByLevel(safeLevel);

  return (
    <span
      className={`inline-flex items-center gap-[3px] pl-[2px] pr-1.5 py-[1px] rounded-full bg-gradient-to-r ${tier.badgeGradient} border ${tier.borderColor} ${tier.textColor} text-[9px] font-black tracking-tight shadow-xs select-none shrink-0 ${className}`}
      title={`${labelPrefix}.${safeLevel} • ${tier.tierGroup}`}
    >
      <VipTierEmblem level={safeLevel} size={13} />
      <span className="leading-none tabular-nums">
        {labelPrefix}.{safeLevel}
      </span>
    </span>
  );
};

interface RoomChatBubbleProps {
  vipLevel?: number;
  isOfficialAdmin?: boolean;
  chatBubbleId?: string;
  children: React.ReactNode;
}

/**
 * Chatroom Message Container:
 * - By default, NO chat bubble box is shown (clean transparent text directly under user header).
 * - Only when a user has been given a Chat Bubble and equips it (`chatBubbleId`), that custom bubble renders.
 */
export const RoomChatBubble: React.FC<RoomChatBubbleProps> = ({
  chatBubbleId,
  children,
}) => {
  const cleanBubbleId = typeof chatBubbleId === 'string' ? chatBubbleId.trim() : '';

  if (!cleanBubbleId) {
    return <div className="min-w-0 max-w-[92%]">{children}</div>;
  }

  const lower = cleanBubbleId.toLowerCase();

  if (lower.includes('diamond') || lower.includes('svip') || lower.includes('royal') || lower.includes('prism')) {
    return (
      <div className="relative inline-block max-w-[92%] rounded-2xl p-[1.5px] bg-gradient-to-r from-sky-400 via-indigo-400 to-amber-400 shadow-[0_4px_14px_rgba(99,102,241,0.22)]">
        <div className="relative rounded-[14.5px] bg-gradient-to-r from-[#1E1B4B]/90 via-[#312E81]/90 to-[#0F172A]/90 px-3 py-1.5 overflow-hidden text-white">
          {children}
        </div>
      </div>
    );
  }

  if (lower.includes('gold') || lower.includes('amber') || lower.includes('fire') || lower.includes('crown')) {
    return (
      <div className="relative inline-block max-w-[92%] rounded-2xl px-3 py-1.5 bg-gradient-to-r from-amber-950/85 via-orange-900/80 to-amber-950/85 border border-amber-400/70 shadow-[0_4px_12px_rgba(245,158,11,0.22)] overflow-hidden text-amber-50">
        {children}
      </div>
    );
  }

  if (lower.includes('pink') || lower.includes('love') || lower.includes('rose') || lower.includes('couple')) {
    return (
      <div className="relative inline-block max-w-[92%] rounded-2xl px-3 py-1.5 bg-gradient-to-r from-rose-950/85 via-pink-900/80 to-fuchsia-950/85 border border-pink-400/70 shadow-[0_4px_12px_rgba(244,63,94,0.22)] overflow-hidden text-pink-50">
        {children}
      </div>
    );
  }

  // Generic equipped custom chat bubble
  return (
    <div className="relative inline-block max-w-[92%] rounded-2xl px-3 py-1.5 bg-gradient-to-r from-indigo-950/85 via-violet-900/80 to-sky-950/85 border border-indigo-400/65 shadow-sm text-white">
      {children}
    </div>
  );
};
