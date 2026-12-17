import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { X } from 'lucide-react';
import { getVipAvatarRing } from '../common/VipAvatarBadge';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export const ActiveRoomMiniBar: React.FC = () => {
  const {
    activeRoom,
    isRoomMinimized,
    currentScreen,
    expandRoom,
    leaveRoom,
    user,
  } = useApp();

  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const isExpandedRoomView =
    !isRoomMinimized && (currentScreen === 'room' || currentScreen === 'party-room');

  // Show compact floating circle whenever a room is minimized or user navigates out of the room view
  if (!activeRoom || isExpandedRoomView) {
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-leave-btn="true"]')) return;
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: dragOffset.x,
      startY: dragOffset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      dragStartRef.current.moved = true;
      setDragOffset({
        x: Math.max(-260, Math.min(20, dragStartRef.current.startX + dx)),
        y: Math.max(-440, Math.min(36, dragStartRef.current.startY + dy)),
      });
    }
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleExpandClick = () => {
    if (dragStartRef.current?.moved) return;
    soundEngine.playClick();
    expandRoom();
  };

  const roomAvatar =
    activeRoom.host?.avatar ||
    user?.avatar ||
    DEFAULT_AVATAR_DATA_URI;

  return (
    <div
      id="active-room-minibar"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
        touchAction: 'none',
      }}
      className="fixed bottom-24 right-4 z-50 select-none"
    >
      <div className="relative w-14 h-14">
        {/* Tappable Circular Room DP Pod -> Re-opens Chatroom */}
        <button
          type="button"
          onClick={handleExpandClick}
          title={`Return to ${activeRoom.title}`}
          className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-[#6366F1] via-[#8B5CF6] to-emerald-400 shadow-[0_8px_24px_rgba(15,23,42,0.22)] active:scale-95 transition cursor-pointer"
        >
          <div
            className={`w-full h-full rounded-full overflow-hidden bg-white ring-2 ring-white ${getVipAvatarRing(
              activeRoom.host?.vipTier
            )}`}
          >
            <img
              src={roomAvatar}
              alt={activeRoom.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Live green indicator dot */}
          <span className="absolute bottom-0.5 left-0.5 flex h-3 w-3 pointer-events-none">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white" />
          </span>
        </button>

        {/* Direct Leave Party Button */}
        <button
          id="btn-minibar-leave-room"
          data-leave-btn="true"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playClick();
            leaveRoom();
          }}
          title="Leave Party Room"
          aria-label="Leave Party Room"
          className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 shadow-md flex items-center justify-center transition active:scale-90 cursor-pointer z-10"
        >
          <X className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};
