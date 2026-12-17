import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { Sparkles, Power, RotateCcw, ShieldCheck, Flame, Plus, Award } from 'lucide-react';
import { soundEngine } from '../../../utils/soundEffects';

export const SeatCharismaControl: React.FC = () => {
  const {
    activeRoom,
    isSeatCharismaVisible,
    toggleSeatCharismaVisible,
    resetRoomSeatCharisma,
    showToast,
    user,
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);

  if (!activeRoom) return null;

  const isHost = activeRoom.host.id === user.id;

  const handleReset = () => {
    soundEngine.playClick();
    resetRoomSeatCharisma();
    setConfirmReset(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Main Toggles */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#FEF3C7]/45 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-100 text-[#D97706] border border-amber-200">
              <Sparkles className="w-5 h-5 text-[#F59E0B] fill-amber-400/30" />
            </div>
            <div>
              <h4 className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5">
                <span>Room Seat Charisma ✨</span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${
                    isSeatCharismaVisible
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {isSeatCharismaVisible ? 'ACTIVE (ON)' : 'HIDDEN (OFF)'}
                </span>
              </h4>
              <p className="text-[10px] text-[#64748B]">
                Display &amp; manage live charisma levels for all mic stage seats.
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            onClick={() => {
              soundEngine.playClick();
              toggleSeatCharismaVisible();
            }}
            className={`p-2 rounded-xl border flex items-center space-x-1.5 font-bold text-xs transition active:scale-95 cursor-pointer ${
              isSeatCharismaVisible
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
                : 'bg-rose-50 border-rose-300 text-rose-700'
            }`}
            title="Toggle Seat Charisma On/Off"
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isSeatCharismaVisible ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Reset Charisma Action Card */}
      <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-between">
        <div>
          <h5 className="text-xs font-extrabold text-[#0F172A] flex items-center space-x-1">
            <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
            <span>Reset Seat Charisma</span>
          </h5>
          <p className="text-[10px] text-[#64748B]">
            Clear all seat charisma scores back to zero for a fresh stage round.
          </p>
        </div>

        {confirmReset ? (
          <div className="flex items-center space-x-1.5">
            <button
              onClick={handleReset}
              className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase transition active:scale-95 cursor-pointer"
            >
              Confirm
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1 rounded-xl bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] text-[10px] font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              soundEngine.playClick();
              setConfirmReset(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[10px] font-black uppercase tracking-wider transition active:scale-95 flex items-center space-x-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Scores</span>
          </button>
        )}
      </div>

      {/* Live Seat Charisma Roster */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center space-x-1">
            <Award className="w-3 h-3 text-[#F59E0B]" />
            <span>Active Mic Seats ({activeRoom.seats.filter((s) => s.user).length})</span>
          </span>
          <span className="text-[10px] text-[#64748B] tabular-nums">
            Capacity: {activeRoom.seatCapacity} seats
          </span>
        </div>

        <div className="space-y-1.5 max-h-[200px] overflow-y-auto no-scrollbar pr-0.5">
          {activeRoom.seats.map((seat, idx) => {
            const hasUser = !!seat.user;
            const charismaVal = seat.charisma !== undefined ? seat.charisma : (seat.user?.charisma || 0);

            return (
              <div
                key={idx}
                className={`p-2.5 rounded-xl border flex items-center justify-between transition ${
                  hasUser
                    ? 'bg-white border-[#E2E8F0] hover:border-indigo-300 shadow-xs'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-75'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="relative">
                    {hasUser ? (
                      <img
                        src={seat.user!.avatar}
                        alt={seat.user!.name}
                        className="w-8 h-8 rounded-full object-cover border border-amber-300"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#EEF2FF] border border-[#E2E8F0] flex items-center justify-center text-[10px] text-[#4F46E5] font-bold">
                        #{idx + 1}
                      </div>
                    )}
                    <span className="absolute -bottom-1 -left-1 px-1 rounded-full bg-white text-[7px] font-black text-[#D97706] border border-amber-300 shadow-xs">
                      #{idx + 1}
                    </span>
                  </div>

                  <div>
                    <h6 className="text-xs font-bold text-[#0F172A]">
                      {hasUser ? seat.user!.name : 'Empty Mic'}
                    </h6>
                    <span className="text-[9px] text-[#64748B]">
                      {hasUser
                        ? seat.user!.id === activeRoom.host.id
                          ? '👑 Room Host'
                          : 'Seat Speaker'
                        : 'Available to take'}
                    </span>
                  </div>
                </div>

                {hasUser && (
                  <div className="flex items-center space-x-2">
                    <div className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center space-x-1">
                      <Sparkles className="w-3 h-3 text-[#F59E0B] fill-amber-400" />
                      <span className="text-xs font-black text-[#D97706] tabular-nums">
                        {charismaVal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
