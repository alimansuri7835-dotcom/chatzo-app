import React, { useState } from 'react';
import { Room } from '../../types';
import { RoomLevelEmblem } from '../common/RoomLevelBadge';
import { soundEngine } from '../../utils/soundEffects';
import { isChatzoOfficialChatroom } from '../../config/officialChatroom';
import { clampRoomLevel } from '../../config/roomLevels';
import {
  X,
  Volume2,
  Users,
  Sparkles,
  ArrowRight,
  Compass,
  Radio,
  Search,
  CheckCircle2,
} from 'lucide-react';

interface RoomQuickSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: Room[];
  currentRoomId: string;
  onSelectRoom: (room: Room) => void;
}

export const RoomQuickSwitcherModal: React.FC<RoomQuickSwitcherModalProps> = ({
  isOpen,
  onClose,
  rooms,
  currentRoomId,
  onSelectRoom,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const categories = ['all', 'Recommend', 'Live', 'Befriend', 'Official'];

  const filteredRooms = rooms
    .filter((r) => {
      const isOfficial = isChatzoOfficialChatroom(r) || Boolean(r.isOfficialOffice);
      const matchesCat =
        selectedCategory === 'all' ||
        (selectedCategory === 'Official' && isOfficial) ||
        (r.category && r.category.toLowerCase() === selectedCategory.toLowerCase());
      const matchesSearch =
        !searchQuery.trim() ||
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.host.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.tag && r.tag.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      const aOfficial = isChatzoOfficialChatroom(a);
      const bOfficial = isChatzoOfficialChatroom(b);
      if (aOfficial && !bOfficial) return -1;
      if (!aOfficial && bOfficial) return 1;
      if (a.isPinnedTop && !b.isPinnedTop) return -1;
      if (!a.isPinnedTop && b.isPinnedTop) return 1;
      return (b.onlineCount || 0) - (a.onlineCount || 0);
    });

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[85vh] space-y-3.5 overflow-hidden text-[#0F172A]">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0] relative z-10">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-sm">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-black text-[#0F172A] tracking-wide">
                  Active Audio Rooms
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#4F46E5] font-bold tabular-nums">
                  {rooms.length} Live
                </span>
              </div>
              <p className="text-[10px] text-[#64748B]">
                Swipe up/down anytime in room to quick-switch!
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search input */}
        <div className="relative z-10">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audio room by title or host..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar relative z-10 pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                soundEngine.playClick();
                setSelectedCategory(cat);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold capitalize whitespace-nowrap transition cursor-pointer active:scale-95 ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {cat === 'all' ? 'All Rooms' : cat}
            </button>
          ))}
        </div>

        {/* Rooms Scroll List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 relative z-10 no-scrollbar max-h-[50vh]">
          {filteredRooms.map((room) => {
            const isCurrent = room.id === currentRoomId;
            const seatedCount = (room.seats || []).filter((s) => s.user).length;

            return (
              <div
                key={room.id}
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectRoom(room);
                  onClose();
                }}
                className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group active:scale-[0.98] ${
                  isCurrent
                    ? 'bg-indigo-50/80 border-[#6366F1] shadow-sm ring-1 ring-[#6366F1]/25'
                    : 'bg-[#F8FAFC] hover:bg-white border-[#E2E8F0] hover:border-[#6366F1]/40'
                }`}
              >
                {/* Left: Thumbnail & Badges */}
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="relative w-12 h-12 rounded-2xl overflow-hidden shrink-0 border border-[#E2E8F0] bg-white shadow-xs flex items-center justify-center">
                    <RoomLevelEmblem
                      level={clampRoomLevel(Number(room.level ?? room.roomLevel ?? 0))}
                      size={44}
                      showLabel={true}
                    />
                    {isCurrent && (
                      <div className="absolute top-1 right-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 block animate-ping" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center space-x-1.5 flex-wrap">
                      <h4 className="text-xs font-black text-[#0F172A] truncate group-hover:text-[#4F46E5] transition-colors">
                        {room.title}
                      </h4>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669] text-[8px] font-black uppercase tracking-tight flex items-center space-x-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                          <span>CURRENT</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 text-[10px] text-[#64748B]">
                      <span className="truncate">Host: <strong className="text-[#0F172A]">{room.host.name}</strong></span>
                      <span>•</span>
                      <span className="flex items-center space-x-0.5 text-[#D97706] font-bold shrink-0 tabular-nums">
                        <Users className="w-3 h-3 text-[#F59E0B]" />
                        <span>{room.onlineCount || 80}</span>
                      </span>
                    </div>

                    {room.tag && (
                      <span className="inline-block text-[8.5px] font-semibold text-[#64748B] truncate tabular-nums">
                        {room.tag} {seatedCount > 0 ? `· 🎙️ ${seatedCount} on mic` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Action Button */}
                <div className="shrink-0">
                  {isCurrent ? (
                    <div className="px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-[#4F46E5] text-[10px] font-black flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                      <span>Inside</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[11px] font-black flex items-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer"
                    >
                      <span>Join</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer tip */}
        <div className="pt-2 border-t border-[#E2E8F0] text-center relative z-10">
          <p className="text-[10px] text-[#64748B]">
            💡 Quick Gesture: Swipe <strong className="text-[#4F46E5]">UP</strong> for next room, swipe <strong className="text-[#4F46E5]">DOWN</strong> for previous room!
          </p>
        </div>
      </div>
    </div>
  );
};
