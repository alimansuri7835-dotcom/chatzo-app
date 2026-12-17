import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Pin,
  Mic,
  MicOff,
  VolumeX,
  Volume2,
  Palette,
  Shield,
  ShieldAlert,
  Users,
  Search,
  Check,
  Trash2,
  Sparkles,
  Lock,
  Unlock,
  MessageSquare,
  Clock,
  Send,
  Sliders,
  CheckCircle2,
  Flame,
  Award,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { User, Room } from '../../types';
import { isChatzoOfficialChatroom, isMainOfficialRoomAdmin } from '../../config/officialChatroom';
import {
  ROOM_BACKGROUNDS_CATALOG,
  getAvailableRoomBackgrounds,
  getRoomBackgroundFallbackGradient,
} from '../../data/roomBackgroundsData';
import { SafeAssetImage } from '../../utils/chatzoStabilityGuard';

interface RoomManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
  initialTab?: 'pin' | 'mute' | 'theme' | 'seats';
}

type ManagementTab = 'pin' | 'mute' | 'theme' | 'seats';

// High-fidelity themes sourced from the new uploaded room backgrounds
export const ROOM_THEMES = ROOM_BACKGROUNDS_CATALOG.map((bg) => ({
  id: bg.effectType,
  name: bg.name,
  description: bg.description,
  wallpaper: bg.thumbnail,
  tag: bg.tag,
  accentColor: bg.accent,
  glowColor: bg.glowColor,
  textColor: bg.textColor,
  borderColor: bg.borderColor,
}));

// Preset announcements for fast 1-tap pinning
const PRESET_ANNOUNCEMENTS = [
  '🎉 Welcome everyone to our Party Room! Enjoy music, chat & great vibes!',
  '🎁 Mega Lucky Bag dropping soon! Stay active in chat to grab the diamonds!',
  '🎤 Open Mic is active! Take an empty mic seat to perform or speak!',
  '✨ Official Room Rules: Please be polite, respectful & keep it friendly!',
  '🏆 Room Tournament is live! Send gifts to push the room to the top rank!',
  '🎵 Feel free to suggest your favorite tracks in chat for the DJ!',
];

export const RoomManagementModal: React.FC<RoomManagementModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'pin',
}) => {
  const {
    user,
    activeRoom,
    setActiveRoom,
    roomMessages,
    setRoomTheme,
    pinRoomMessage,
    unpinRoomMessage,
    muteRoomUser,
    unmuteRoomUser,
    clearRoomChat,
    toggleSeatLock,
    setRoomSeatCapacity,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ManagementTab>(initialTab);

  // Pin Announcement State
  const [announcementText, setAnnouncementText] = useState<string>('');

  // User Moderation State
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [muteDuration, setMuteDuration] = useState<string>('15 mins');
  const [muteMicCheck, setMuteMicCheck] = useState<boolean>(true);
  const [muteChatCheck, setMuteChatCheck] = useState<boolean>(true);
  const [isSilenceRoomActive, setIsSilenceRoomActive] = useState<boolean>(
    Boolean(activeRoom?.micLockedForAll)
  );
  const [confirmClearChat, setConfirmClearChat] = useState<boolean>(false);

  if (!isOpen || !activeRoom) return null;

  const isChatzoOfficial = isChatzoOfficialChatroom(activeRoom);
  const isOfficialMainAdmin = isMainOfficialRoomAdmin(user);
  const isHost = isChatzoOfficial
    ? isOfficialMainAdmin
    : activeRoom.host.id === user.id;
  const availableRoomThemes = getAvailableRoomBackgrounds(isChatzoOfficial, isOfficialMainAdmin).map(
    (bg) => ({
      id: bg.effectType,
      name: bg.name,
      description: bg.description,
      wallpaper: bg.thumbnail,
      tag: bg.tag,
      accentColor: bg.accent,
      glowColor: bg.glowColor,
      textColor: bg.textColor,
      borderColor: bg.borderColor,
      colors: bg.colors,
    })
  );

  // Compile active real seated participants in room
  const allParticipants: { user: User; seatIndex?: number }[] = [
    ...activeRoom.seats
      .map((s, idx) => ({ user: s.user, seatIndex: idx }))
      .filter((item): item is { user: User; seatIndex: number } => Boolean(item.user && item.user.id !== user.id)),
  ];

  const filteredParticipants = allParticipants.filter((p) =>
    p.user.name.toLowerCase().includes(userSearchQuery.toLowerCase())
  );

  // Active Pinned Message
  const currentPinned = activeRoom.pinnedMessage;

  // Handle Pin Announcement submit
  const handlePinSubmit = () => {
    if (!announcementText.trim()) {
      showToast('Please type an announcement message to pin!', 'info');
      return;
    }
    pinRoomMessage(announcementText.trim(), user.name, user.avatar);
    setAnnouncementText('');
  };

  // Toggle Global Room Silence
  const handleToggleRoomSilence = () => {
    const next = !isSilenceRoomActive;
    setIsSilenceRoomActive(next);

    // Mute all non-host seats
    const updatedSeats = activeRoom.seats.map((s) => {
      if (s.user && s.user.id !== user.id) {
        return { ...s, isMuted: next };
      }
      return s;
    });

    setActiveRoom({
      ...activeRoom,
      micLockedForAll: next,
      seats: updatedSeats,
    });

    soundEngine.playClick();
    showToast(
      next
        ? '🔇 Silent Room activated: All guest microphones muted!'
        : '🔊 Silent Room deactivated: Guest microphones restored!',
      'info'
    );
  };

  // Lock/Unlock all empty seats
  const handleLockAllSeats = (lock: boolean) => {
    const updated = activeRoom.seats.map((s) => (!s.user ? { ...s, isLocked: lock } : s));
    setActiveRoom({ ...activeRoom, seats: updated });
    soundEngine.playClick();
    showToast(lock ? 'All empty seats locked!' : 'All seats unlocked!', 'info');
  };

  const modalNode = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[999] isolate pointer-events-auto flex items-end sm:items-center justify-center p-0 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          className="relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[90vh] overflow-hidden select-none z-10"
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-md shadow-indigo-500/20">
                <ShieldAlert className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <h3 className="text-sm font-black text-[#0F172A] tracking-wide">
                    Room Management
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[8px] font-black text-[#D97706] uppercase">
                    Host Moderator
                  </span>
                </div>
                <p className="text-[10px] text-[#64748B] tabular-nums">
                  {activeRoom.title} • {activeRoom.onlineCount} online
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="p-1.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center border-b border-[#E2E8F0] px-2 py-1.5 bg-[#F8FAFC] gap-1 overflow-x-auto no-scrollbar">
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('pin');
              }}
              className={`flex-1 min-w-[75px] py-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'pin'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${activeTab === 'pin' ? 'text-white' : 'text-[#D97706]'}`} />
              <span>Pin Notice</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('mute');
              }}
              className={`flex-1 min-w-[75px] py-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'mute'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
              }`}
            >
              <VolumeX className={`w-3.5 h-3.5 ${activeTab === 'mute' ? 'text-white' : 'text-rose-500'}`} />
              <span>Mute Users</span>
              {activeRoom.mutedUsers && activeRoom.mutedUsers.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {activeRoom.mutedUsers.length}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('theme');
              }}
              className={`flex-1 min-w-[75px] py-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'theme'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
              }`}
            >
              <Palette className={`w-3.5 h-3.5 ${activeTab === 'theme' ? 'text-white' : 'text-[#6366F1]'}`} />
              <span>Room Theme</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('seats');
              }}
              className={`flex-1 min-w-[75px] py-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'seats'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
              }`}
            >
              <Sliders className={`w-3.5 h-3.5 ${activeTab === 'seats' ? 'text-white' : 'text-[#8B5CF6]'}`} />
              <span>Controls</span>
            </button>
          </div>

          {/* Modal Content Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[60vh] no-scrollbar bg-white">
            {/* ========================================================= */}
            {/* 1. PIN NOTICE / MESSAGE TAB */}
            {/* ========================================================= */}
            {activeTab === 'pin' && (
              <div className="space-y-4">
                {/* Currently Pinned Message Display */}
                {currentPinned ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-xs relative overflow-hidden">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-[#D97706] shrink-0">
                          <Pin className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[11px] font-black text-[#B45309]">
                              Active Pinned Announcement
                            </span>
                            <span className="text-[9px] text-[#64748B]">• {currentPinned.pinnedAt}</span>
                          </div>
                          <span className="text-[9px] text-[#475569]">
                            By {currentPinned.author}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          unpinRoomMessage();
                        }}
                        className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-600 transition active:scale-95 cursor-pointer flex items-center space-x-1 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Unpin</span>
                      </button>
                    </div>

                    <p className="mt-2.5 text-xs text-[#1E293B] leading-relaxed bg-white p-2.5 rounded-xl border border-amber-200/80 select-text">
                      "{currentPinned.text}"
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center py-3">
                    <Pin className="w-6 h-6 text-[#6366F1]/60 mx-auto mb-1 stroke-[1.5]" />
                    <p className="text-xs font-bold text-[#0F172A]">No message currently pinned</p>
                    <p className="text-[10px] text-[#64748B] mt-0.5">
                      Pin an announcement to display it persistently over the room chat for all members.
                    </p>
                  </div>
                )}

                {/* Compose New Announcement */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-[#0F172A] flex items-center justify-between">
                    <span className="flex items-center space-x-1">
                      <MessageSquare className="w-3.5 h-3.5 text-[#6366F1]" />
                      <span>Compose New Announcement to Pin</span>
                    </span>
                    <span className="text-[10px] text-[#64748B] tabular-nums">
                      {announcementText.length}/180
                    </span>
                  </label>

                  <textarea
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value.slice(0, 180))}
                    placeholder="Enter an official announcement, room guidelines, or event reminder to pin..."
                    rows={3}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] text-xs focus:outline-hidden focus:border-[#6366F1] focus:bg-white resize-none transition"
                  />

                  <button
                    onClick={handlePinSubmit}
                    disabled={!announcementText.trim()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 disabled:opacity-40 text-white font-black text-xs shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-1.5 cursor-pointer active:scale-98 transition"
                  >
                    <Pin className="w-3.5 h-3.5 fill-white text-white" />
                    <span>Pin Announcement to Room Top</span>
                  </button>
                </div>

                {/* Preset Announcement Templates */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                    Quick Preset Templates (Tap to Fill)
                  </span>
                  <div className="space-y-1.5">
                    {PRESET_ANNOUNCEMENTS.map((preset, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          soundEngine.playClick();
                          setAnnouncementText(preset);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50/70 border border-[#E2E8F0] hover:border-indigo-300 text-[11px] text-[#1E293B] transition active:scale-99 flex items-center justify-between group cursor-pointer"
                      >
                        <span className="truncate pr-2">{preset}</span>
                        <Send className="w-3 h-3 text-[#94A3B8] group-hover:text-[#6366F1] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Chat Messages to Pin */}
                {roomMessages && roomMessages.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                      Or Pin a Message from Chat Stream
                    </span>
                    <div className="space-y-1 max-h-36 overflow-y-auto no-scrollbar">
                      {roomMessages
                        .filter((m) => m.type === 'chat' && m.text)
                        .slice(-6)
                        .reverse()
                        .map((msg) => (
                          <div
                            key={msg.id}
                            className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs gap-2"
                          >
                            <div className="truncate flex items-center space-x-1.5 flex-1 min-w-0">
                              <span className="text-[10px] font-bold text-[#6366F1] shrink-0">
                                {msg.userName}:
                              </span>
                              <span className="text-[11px] text-[#1E293B] truncate">{msg.text}</span>
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playClick();
                                pinRoomMessage(msg.text || '', msg.userName, msg.userAvatar);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-black text-[#6366F1] shrink-0 cursor-pointer active:scale-95"
                            >
                              Pin
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================= */}
            {/* 2. USER MODERATION & MUTING TAB */}
            {/* ========================================================= */}
            {activeTab === 'mute' && (
              <div className="space-y-4">
                {/* Global Room-Wide Silence Toggle */}
                <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 flex items-center justify-between">
                  <div className="space-y-0.5 max-w-[70%]">
                    <div className="flex items-center space-x-1.5">
                      <VolumeX className="w-4 h-4 text-rose-500" />
                      <span className="text-xs font-black text-[#0F172A]">Silence Room (Mute Guests)</span>
                    </div>
                    <p className="text-[10px] text-[#64748B]">
                      Instantly mutes all non-host microphones on seats during speeches or events.
                    </p>
                  </div>

                  <button
                    onClick={handleToggleRoomSilence}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer shadow-sm flex items-center space-x-1 ${
                      isSilenceRoomActive
                        ? 'bg-[#10B981] hover:bg-emerald-600 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    {isSilenceRoomActive ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Unsilence</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Mute All</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Currently Muted Users (if any) */}
                {activeRoom.mutedUsers && activeRoom.mutedUsers.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-rose-500" />
                      <span>Currently Muted Users ({activeRoom.mutedUsers.length})</span>
                    </span>

                    <div className="space-y-1.5">
                      {activeRoom.mutedUsers.map((muted) => (
                        <div
                          key={muted.userId}
                          className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <div className="w-7 h-7 rounded-full overflow-hidden border border-rose-200 bg-white flex items-center justify-center shrink-0">
                              {muted.userAvatar ? (
                                <img
                                  src={muted.userAvatar}
                                  alt={muted.userName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[10px] font-black text-rose-600">
                                  {muted.userName.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-xs font-black text-[#0F172A] truncate">
                                  {muted.userName}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 font-bold">
                                  {muted.duration || '15 mins'}
                                </span>
                              </div>
                              <div className="flex items-center space-x-1.5 text-[9px] text-[#64748B] mt-0.5">
                                {muted.isMicMuted && <span>Mic Muted 🎙️</span>}
                                {muted.isChatMuted && <span>Chat Muted 💬</span>}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              unmuteRoomUser(muted.userId);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-700 transition active:scale-95 cursor-pointer shrink-0"
                          >
                            Unmute
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mute Duration & Settings Controls */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block">
                    Mute Action Settings
                  </span>

                  <div className="flex items-center space-x-3 text-xs">
                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={muteMicCheck}
                        onChange={(e) => setMuteMicCheck(e.target.checked)}
                        className="rounded-sm accent-[#6366F1]"
                      />
                      <span className="text-[#1E293B] font-medium">Mute Mic 🎙️</span>
                    </label>

                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={muteChatCheck}
                        onChange={(e) => setMuteChatCheck(e.target.checked)}
                        className="rounded-sm accent-[#6366F1]"
                      />
                      <span className="text-[#1E293B] font-medium">Mute Chat 💬</span>
                    </label>
                  </div>

                  {/* Duration Selector */}
                  <div className="space-y-1">
                    <span className="text-[9px] text-[#64748B] block">Duration:</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['5 mins', '15 mins', '1 hour', 'Session'].map((dur) => (
                        <button
                          key={dur}
                          onClick={() => setMuteDuration(dur)}
                          className={`py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer active:scale-95 ${
                            muteDuration === dur
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-xs'
                              : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {dur}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Participant List to Mute */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider tabular-nums">
                      Room Participants ({filteredParticipants.length})
                    </span>
                  </div>

                  {/* Search box */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      placeholder="Search participant name..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] text-xs focus:outline-hidden focus:border-[#6366F1] focus:bg-white"
                    />
                  </div>

                  {/* Participants rows */}
                  <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar">
                    {filteredParticipants.map(({ user: participant, seatIndex }) => {
                      const isAlreadyMuted = activeRoom.mutedUsers?.some(
                        (m) => m.userId === participant.id
                      );

                      return (
                        <div
                          key={participant.id}
                          className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50/40 border border-[#E2E8F0] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <div className="w-7 h-7 rounded-full overflow-hidden border border-[#E2E8F0] shrink-0">
                              <img
                                src={participant.avatar}
                                alt={participant.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-xs font-bold text-[#0F172A] truncate">
                                  {participant.name}
                                </span>
                                {seatIndex !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded-sm bg-indigo-50 border border-indigo-200 text-[#6366F1] text-[8px] font-black tabular-nums">
                                    Seat #{seatIndex + 1}
                                  </span>
                                )}
                              </div>
                              <span className="text-[9px] text-[#64748B] block tabular-nums">
                                ID: {participant.id.slice(0, 8)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1.5 shrink-0">
                            {isAlreadyMuted ? (
                              <button
                                onClick={() => {
                                  soundEngine.playClick();
                                  unmuteRoomUser(participant.id);
                                }}
                                className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-bold cursor-pointer active:scale-95"
                              >
                                Unmute
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  soundEngine.playClick();
                                  muteRoomUser(participant.id, participant.name, {
                                    isMicMuted: muteMicCheck,
                                    isChatMuted: muteChatCheck,
                                    duration: muteDuration,
                                    userAvatar: participant.avatar,
                                  });
                                }}
                                className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-[10px] font-bold cursor-pointer active:scale-95 flex items-center space-x-1"
                              >
                                <VolumeX className="w-3 h-3" />
                                <span>Mute</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Clear Chat Stream Action */}
                <div className="pt-2 border-t border-[#E2E8F0]">
                  {!confirmClearChat ? (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setConfirmClearChat(true);
                      }}
                      className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition cursor-pointer flex items-center justify-center space-x-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                      <span>Purge & Clear Room Chat History</span>
                    </button>
                  ) : (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center space-x-2 text-rose-800">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                        <span className="text-xs font-bold">
                          Clear the public chat stream for this room?
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            clearRoomChat();
                            setConfirmClearChat(false);
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
                        >
                          Yes, Clear Chat
                        </button>
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            setConfirmClearChat(false);
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-xs font-bold transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* 3. ROOM THEME & ATMOSPHERE TAB */}
            {/* ========================================================= */}
            {activeTab === 'theme' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-black text-[#0F172A]">Select Room Theme</h4>
                    <p className="text-[10px] text-[#64748B]">
                      Changes room backdrop, lighting accents, and ambience in real-time.
                    </p>
                  </div>
                  {activeRoom.theme && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] text-[9px] font-black uppercase">
                      Current: {activeRoom.theme}
                    </span>
                  )}
                </div>

                {/* Theme Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {availableRoomThemes.map((theme) => {
                    const isSelected =
                      activeRoom.theme === theme.id ||
                      (!activeRoom.theme && activeRoom.wallpaper === theme.wallpaper);

                    return (
                      <div
                        key={theme.id}
                        onClick={() => {
                          setRoomTheme(theme.id, theme.wallpaper);
                        }}
                        className={`group relative rounded-2xl p-2.5 border transition cursor-pointer active:scale-98 overflow-hidden ${
                          isSelected
                            ? 'border-[#6366F1] bg-indigo-50/40 shadow-md ring-2 ring-[#6366F1]/25'
                            : 'border-[#E2E8F0] bg-white hover:border-indigo-200 hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {/* Background Thumbnail Preview with Gradient Overlay */}
                        <div
                          className="relative h-24 rounded-xl overflow-hidden mb-2"
                          style={{ background: getRoomBackgroundFallbackGradient(theme.colors) }}
                        >
                          <SafeAssetImage
                            src={theme.wallpaper}
                            alt=""
                            fallbackGradient={getRoomBackgroundFallbackGradient(theme.colors)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none" />

                          {/* Tag Badge */}
                          <span
                            className={`absolute top-2 left-2 z-10 max-w-[calc(100%-2.5rem)] truncate px-1.5 py-0.5 rounded-full text-[8px] font-black text-white bg-gradient-to-r ${theme.accentColor} shadow-md`}
                          >
                            {theme.tag}
                          </span>

                          {/* Active Indicator Checkmark */}
                          {isSelected && (
                            <div className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-[#6366F1] text-white flex items-center justify-center shadow-lg">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>

                        {/* Theme Info */}
                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0F172A]">{theme.name}</span>
                            {isSelected && (
                              <span className="text-[9px] font-black text-[#6366F1]">
                                Active Theme
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-[#64748B] line-clamp-2 leading-tight">
                            {theme.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          className={`w-full mt-2 py-1.5 rounded-xl text-[10px] font-black transition flex items-center justify-center space-x-1 ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                              : 'bg-[#F8FAFC] hover:bg-indigo-50 text-[#0F172A] border border-[#E2E8F0]'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-white" />
                              <span>Applied</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3 h-3 text-[#6366F1]" />
                              <span>Apply This Theme</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* 4. SEAT & ROOM CONTROLS TAB */}
            {/* ========================================================= */}
            {activeTab === 'seats' && (
              <div className="space-y-4">
                {/* Seat Capacity Control */}
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block">
                    Room Seat Capacity Layout
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {([8, 10, 16, 20] as const).map((cap) => (
                      <button
                        key={cap}
                        onClick={() => {
                          soundEngine.playClick();
                          setRoomSeatCapacity(cap);
                        }}
                        className={`py-2 rounded-xl text-xs font-black border transition cursor-pointer active:scale-95 tabular-nums ${
                          activeRoom.seatCapacity === cap
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm'
                            : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        {cap} Seats
                      </button>
                    ))}
                  </div>
                </div>

                {/* Seat Lock Quick Actions */}
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block">
                    Bulk Seat Locking
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleLockAllSeats(true)}
                      className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#B45309] text-xs font-black flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#D97706]" />
                      <span>Lock Empty Seats</span>
                    </button>

                    <button
                      onClick={() => handleLockAllSeats(false)}
                      className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-black flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Unlock All Seats</span>
                    </button>
                  </div>
                </div>

                {/* Individual Seat List with Lock/Mute/Kick */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block tabular-nums">
                    Individual Stage Seats ({activeRoom.seats.length})
                  </span>

                  <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto no-scrollbar">
                    {activeRoom.seats.map((seat, sIdx) => (
                      <div
                        key={sIdx}
                        className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                          seat.user
                            ? 'bg-indigo-50/70 border-indigo-200'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center space-x-1.5 truncate">
                          <span className="text-[10px] font-black text-[#6366F1] tabular-nums">
                            #{sIdx + 1}
                          </span>
                          <span className="text-[11px] font-bold text-[#0F172A] truncate max-w-[70px]">
                            {seat.user ? seat.user.name : seat.isLocked ? 'Locked' : 'Empty'}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          {/* Lock Seat Button */}
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              toggleSeatLock(sIdx);
                            }}
                            className={`p-1 rounded-md border text-[10px] transition cursor-pointer active:scale-90 ${
                              seat.isLocked
                                ? 'bg-amber-50 border-amber-300 text-[#D97706]'
                                : 'bg-white border-[#E2E8F0] text-[#94A3B8] hover:text-[#475569]'
                            }`}
                            title={seat.isLocked ? 'Unlock Seat' : 'Lock Seat'}
                          >
                            {seat.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Close Button */}
          <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end">
            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#475569] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
            >
              Close Panel
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
