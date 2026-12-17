import React from 'react';
import { useApp } from '../../context/AppContext';
import { Lock, Check, Users } from 'lucide-react';
import { RoomLevelBadge } from '../common/RoomLevelBadge';
import { clampRoomLevel, getRoomLevelConfig } from '../../config/roomLevels';

export const SeatingCapacityControl: React.FC = () => {
  const { activeRoom, setRoomSeatCapacity } = useApp();

  if (!activeRoom) return null;

  const roomLevel = clampRoomLevel(activeRoom.roomLevel ?? activeRoom.level ?? 0);
  const levelConfig = getRoomLevelConfig(roomLevel);
  const currentCapacity = activeRoom.seatCapacity || 8;

  const capacities: { capacity: 8 | 10 | 16 | 20; requiredLevel: number; label: string; desc: string }[] = [
    { capacity: 8, requiredLevel: 0, label: '8 Seats', desc: 'Starter & Bronze Tier (Lv.0–Lv.5)' },
    { capacity: 10, requiredLevel: 6, label: '10 Seats', desc: 'Silver & Iron Golem Tier · Unlocked at Lv.6 (Lv.6–Lv.8)' },
    { capacity: 16, requiredLevel: 9, label: '16 Seats', desc: 'Gold & Royal Grand Tier · Unlocked at Lv.9 (Lv.9–Lv.12)' },
    { capacity: 20, requiredLevel: 13, label: '20 Seats', desc: 'Diamond & Mythic Sovereign Tier · Unlocked at Lv.13 (Lv.13–Lv.20)' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1 border-b border-[#E2E8F0]">
        <div>
          <h4 className="text-xs font-bold text-[#0F172A] flex items-center space-x-1.5">
            <Users className="w-4 h-4 text-[#6366F1]" />
            <span>Room Seat Capacity</span>
          </h4>
          <div className="flex items-center space-x-1.5 mt-0.5">
            <RoomLevelBadge level={roomLevel} size="xs" showName={true} />
          </div>
        </div>
        <span className="text-[10px] bg-[#EEF2FF] text-[#4F46E5] border border-indigo-200 px-2 py-0.5 rounded-full font-bold">
          Active: {currentCapacity} Seats ({levelConfig.seatCapacity} Max)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {capacities.map((item) => {
          const isUnlocked = (roomLevel ?? 1) >= item.requiredLevel;
          const isSelected = currentCapacity === item.capacity;

          return (
            <button
              key={item.capacity}
              type="button"
              disabled={!isUnlocked}
              onClick={() => setRoomSeatCapacity(item.capacity)}
              className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] border-[#6366F1] text-[#0F172A] shadow-sm ring-1 ring-indigo-200'
                  : isUnlocked
                  ? 'bg-white border-[#E2E8F0] text-[#0F172A] hover:border-[#6366F1]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed opacity-70'
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold">{item.label}</span>
                  {isSelected && (
                    <span className="text-[9px] bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black px-1.5 py-0.5 rounded-full">
                      CURRENT
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#64748B]">{item.desc}</p>
              </div>

              <div>
                {isSelected ? (
                  <div className="w-5 h-5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                ) : isUnlocked ? (
                  <span className="text-[10px] text-[#4F46E5] font-bold px-2 py-1 rounded bg-[#EEF2FF]">
                    Select
                  </span>
                ) : (
                  <div className="flex items-center space-x-1 text-[10px] text-[#64748B] bg-[#F1F5F9] px-2 py-1 rounded">
                    <Lock className="w-3 h-3" />
                    <span>Req Lv.{item.requiredLevel}</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
