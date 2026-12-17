import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  Radio,
  Users,
  Mic,
  MicOff,
  UserX,
  Megaphone,
  AlertTriangle,
  Play,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Trash2,
  Eye,
} from 'lucide-react';
import { Room } from '../../types';
import { DEFAULT_FEMALE_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export const AdminRoomModerationSection: React.FC = () => {
  const {
    rooms,
    enterRoom,
    triggerGlobalGiftBroadcast,
    showToast,
    user,
  } = useApp();

  const [broadcastText, setBroadcastText] = useState('🔥 Official Chatzo Mega Tournament starts in 30 mins! Big diamond prizes await!');
  const [broadcastType, setBroadcastType] = useState<'system' | 'vip' | 'event'>('system');
  const [mutedRoomIds, setMutedRoomIds] = useState<string[]>([]);
  const [terminatedRoomIds, setTerminatedRoomIds] = useState<string[]>([]);

  const handleToggleRoomMute = (roomId: string) => {
    soundEngine.playClick();
    if (mutedRoomIds.includes(roomId)) {
      setMutedRoomIds((prev) => prev.filter((id) => id !== roomId));
      showToast('🔊 Room audio unmuted by Admin', 'info');
    } else {
      setMutedRoomIds((prev) => [...prev, roomId]);
      showToast('🔇 Room audio muted by Admin for moderation', 'info');
    }
  };

  const handleTerminateRoom = (roomId: string, title: string) => {
    soundEngine.playClick();
    setTerminatedRoomIds((prev) => [...prev, roomId]);
    showToast(`⛔ Room "${title}" has been suspended & closed by Chatzo Admin.`, 'error');
  };

  const handleKickUserSimulation = (username: string, roomTitle: string) => {
    soundEngine.playClick();
    showToast(`👢 User @${username} removed from "${roomTitle}" by Chatzo Admin.`, 'info');
  };

  const handleDispatchGlobalBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    soundEngine.playSuccess();

    triggerGlobalGiftBroadcast({
      id: `admin-broadcast-${Date.now()}`,
      senderName: '🛡️ CHATZO OFFICIAL ADMIN',
      senderAvatar: user.avatar || DEFAULT_FEMALE_AVATAR_DATA_URI,
      receiverName: 'All Chatzo Rooms',
      gift: {
        id: 'admin-notice',
        name: 'Official System Alert',
        category: 'Official',
        price: 100000,
        coinPrice: 100000,
        currency: 'Diamonds',
        icon: '📢',
        animationType: 'sparkle',
        active: true,
      },
      combo: 1,
      roomId: rooms[0]?.id || '',
      roomTitle: broadcastText.trim(),
      showSenderReceiverName: true,
    });

    showToast('📢 Global System Announcement dispatched to ALL rooms!', 'success');
  };

  const activeLiveRooms = rooms.filter((r) => !terminatedRoomIds.includes(r.id));

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* 1. Header Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0 shadow-xs">
            <Radio className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base sm:text-lg font-black text-[#0F172A]">
                Party Room Moderation &amp; Control
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold tabular-nums">
                {activeLiveRooms.length} Live Rooms Active
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Monitor active audio party rooms, mute speakers, kick users, and dispatch all-room broadcasts
            </p>
          </div>
        </div>
      </div>

      {/* 2. Global Alert Dispatcher (Admin Command Tool) */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-[#6366F1]" /> Dispatch Global Announcement to All Rooms
          </h4>
          <span className="text-[10px] text-[#64748B] font-mono">Appears on every user screen</span>
        </div>

        <form onSubmit={handleDispatchGlobalBroadcast} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={broadcastText}
            onChange={(e) => setBroadcastText(e.target.value)}
            placeholder="Type official notification message to push across all active rooms..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs sm:text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] font-medium"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-1.5 cursor-pointer shrink-0 active:scale-95 transition"
          >
            <Megaphone className="w-4 h-4" />
            <span>Push Live Alert</span>
          </button>
        </form>
      </div>

      {/* 3. Live Active Rooms Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#6366F1]" /> Live Audio Chatrooms Monitor ({activeLiveRooms.length})
          </h4>
          <span className="text-[11px] text-[#64748B]">Real-time room occupancy</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {activeLiveRooms.map((room) => {
            const isMuted = mutedRoomIds.includes(room.id);
            return (
              <div
                key={room.id}
                className={`p-4 rounded-3xl border transition-all shadow-[0_4px_20px_rgba(15,23,42,0.05)] ${
                  isMuted
                    ? 'bg-rose-50/70 border-rose-300'
                    : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <img
                        src={room.host.avatar || DEFAULT_FEMALE_AVATAR_DATA_URI}
                        alt={room.host.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover border border-[#E2E8F0]"
                      />
                      <span className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-emerald-500 border-2 border-white">
                        <Radio className="w-2.5 h-2.5 text-white" />
                      </span>
                    </div>

                    <div>
                      <h5 className="text-sm font-black text-[#0F172A] line-clamp-1">{room.title}</h5>
                      <p className="text-[11px] text-[#64748B]">
                        Host: <span className="font-bold text-[#0F172A]">{room.host.name}</span> (@{room.host.username})
                      </p>
                      <div className="flex items-center space-x-2 mt-1 text-[10px] text-[#64748B] tabular-nums">
                        <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold">
                          {room.category}
                        </span>
                        <span>👥 {room.onlineCount || 28} listeners</span>
                        <span>🎙️ {room.seats?.filter((s) => s.user).length || 5}/8 on mic</span>
                      </div>
                    </div>
                  </div>

                  {isMuted && (
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-rose-700 font-bold">
                      MUTED
                    </span>
                  )}
                </div>

                {/* Moderation Action Buttons */}
                <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      enterRoom(room);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-sm transition"
                  >
                    <Eye className="w-3.5 h-3.5 text-white" />
                    <span>Enter &amp; Inspect</span>
                  </button>

                  <div className="flex items-center space-x-1.5">
                    {/* Mute/Unmute Room Audio */}
                    <button
                      onClick={() => handleToggleRoomMute(room.id)}
                      className={`p-2 rounded-xl border text-xs font-bold flex items-center space-x-1 cursor-pointer transition ${
                        isMuted
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                      }`}
                      title={isMuted ? 'Unmute Room' : 'Mute Room Mic'}
                    >
                      {isMuted ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                    </button>

                    {/* Kick Host/Speaker */}
                    <button
                      onClick={() => handleKickUserSimulation(room.host.username, room.title)}
                      className="p-2 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100 text-xs font-bold cursor-pointer transition"
                      title="Kick Abusive User"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>

                    {/* Terminate Room */}
                    <button
                      onClick={() => handleTerminateRoom(room.id, room.title)}
                      className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer transition"
                      title="Terminate Room"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
