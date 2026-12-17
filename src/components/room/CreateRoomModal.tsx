import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { RoomCategory, Room } from '../../types';
import {
  Mic2,
  Sparkles,
  Users,
  Radio,
  X,
  Palette,
  Tag,
  MessageSquare,
  Flame,
  Check,
  Shuffle,
  ShieldCheck,
  ArrowRight,
  Crown,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import {
  ROOM_BACKGROUNDS_CATALOG,
  getRoomBackgroundFallbackGradient,
} from '../../data/roomBackgroundsData';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ROOM_TITLE_SUGGESTIONS = [
  'Midnight Beats & Deep Talks Club ☕',
  'Bollywood Melodies & Karaoke 🎙️',
  'Late Night Chill & Lofi Vibes ✨',
  'State Champions War Room 🏆',
  'Heart to Heart & Shayari Night 🌹',
  'EDM Bass Drop & Party Lounge 🔥',
  'VIP Elite Friends & Fun Hangout 👑',
];

const CATEGORIES: { id: RoomCategory; name: string; icon: string; desc: string }[] = [
  { id: 'Party', name: 'Party', icon: '🎉', desc: 'Music, chat & celebration' },
  { id: 'Live', name: 'Live Stage', icon: '🎙️', desc: 'Audio streaming & podcasts' },
  { id: 'Events', name: 'Events', icon: '🏆', desc: 'Competitions & tournaments' },
  { id: 'Chat', name: 'Chat', icon: '💬', desc: 'Casual hangouts & gossip' },
  { id: 'Social', name: 'Social', icon: '🤝', desc: 'Community & meetups' },
  { id: 'Befriend', name: 'Befriend', icon: '💖', desc: 'Make new best friends' },
  { id: 'Nearby', name: 'Nearby', icon: '📍', desc: 'Local state listeners' },
];

const THEMES = ROOM_BACKGROUNDS_CATALOG.map((bg) => ({
  id: bg.id as Room['backgroundTemplate'],
  name: bg.name,
  thumbnail: bg.thumbnail,
  badge: bg.tag || bg.category,
  colors: bg.colors,
}));

const POPULAR_TAGS = [
  '🎵 Music & Chat',
  '🎉 Chill Party',
  '🎙️ Late Night Talks',
  '💎 VIP Lounge',
  '🔥 Gaming & Fun',
  '❤️ Romance & Shayari',
  '🎧 Acoustic Jam',
];

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({ isOpen, onClose }) => {
  const { user, rooms, createPartyRoom, enterRoom, showToast } = useApp();

  const ownRoom = rooms.find(
    (r) => r.host.id === user.id || r.host.username === user.username
  );

  const [title, setTitle] = useState(`${user.name}'s Party Lounge 🌟`);
  const [category, setCategory] = useState<RoomCategory>('Party');
  const [template, setTemplate] = useState<Room['backgroundTemplate']>(
    (ROOM_BACKGROUNDS_CATALOG[0]?.id as Room['backgroundTemplate']) || 'bg-royal-crescent-palace'
  );
  const [seatCapacity, setSeatCapacity] = useState<8 | 10 | 16 | 20>(8);
  const [selectedTag, setSelectedTag] = useState('🎵 Music & Chat');
  const [notice, setNotice] = useState(
    'Welcome to my chatroom! Respect each other, enjoy music & light up the stage 🚀'
  );
  const [failedImgUrls, setFailedImgUrls] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const markImgFailed = (url?: string) => {
    if (!url) return;
    setFailedImgUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const handleRandomizeTitle = () => {
    soundEngine.playClick();
    const randomIndex = Math.floor(Math.random() * ROOM_TITLE_SUGGESTIONS.length);
    setTitle(ROOM_TITLE_SUGGESTIONS[randomIndex]);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a room title');
      return;
    }

    soundEngine.playClick();
    createPartyRoom(title.trim(), category, template, selectedTag, seatCapacity, notice);
    onClose();
  };

  const handleEnterExistingRoom = () => {
    if (!ownRoom) return;
    soundEngine.playClick();
    onClose();
    enterRoom(ownRoom);
    showToast(`Entering your chatroom: "${ownRoom.title}" 🎙️✨`, 'success');
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Mic2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#0F172A] tracking-wide flex items-center gap-1.5">
                <span>Create Your Chatroom</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#6366F1] text-[9px] font-bold border border-indigo-200">
                  STAGE HOST
                </span>
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Go live, grab mic seat #0, and invite friends
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Existing Room Owner Banner (if user already owns a room) */}
        {ownRoom && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                You already own a Chatroom!
              </span>
              <span className="text-[10px] text-emerald-600 font-mono tabular-nums">
                {ownRoom.onlineCount} online
              </span>
            </div>

            <p className="text-[11px] text-[#1E293B] truncate">
              "{ownRoom.title}"
            </p>

            <button
              type="button"
              onClick={handleEnterExistingRoom}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-500 hover:brightness-105 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
            >
              <span>Directly Enter My Own Chatroom</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleCreate} className="space-y-4">
          {/* Room Title */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
                Chatroom Title
              </label>
              <button
                type="button"
                onClick={handleRandomizeTitle}
                className="text-[10px] font-bold text-[#6366F1] hover:text-[#8B5CF6] flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                Randomize
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={50}
                placeholder="Enter catchy room title..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#94A3B8] font-mono tabular-nums">
                {title.length}/50
              </span>
            </div>
          </div>

          {/* Category Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#8B5CF6]" />
              Party Category
            </label>

            <div className="grid grid-cols-4 gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setCategory(cat.id);
                  }}
                  className={`p-2 rounded-xl border text-center transition flex flex-col items-center cursor-pointer ${
                    category === cat.id
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white shadow-md shadow-indigo-500/20'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#EEF2FF]'
                  }`}
                >
                  <span className="text-lg">{cat.icon}</span>
                  <span className="text-[10px] font-bold mt-0.5 truncate w-full">
                    {cat.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Background / Stage Atmosphere Theme */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#F59E0B]" />
              Stage Atmosphere Theme
            </label>

            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((th) => (
                <button
                  type="button"
                  key={th.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setTemplate(th.id);
                  }}
                  className={`p-2 rounded-xl border text-left transition relative overflow-hidden cursor-pointer ${
                    template === th.id
                      ? 'border-[#6366F1] ring-2 ring-[#6366F1]/35 shadow-md'
                      : 'border-[#E2E8F0] opacity-90 hover:opacity-100'
                  }`}
                  style={{ background: getRoomBackgroundFallbackGradient(th.colors) }}
                >
                  {!failedImgUrls[th.thumbnail] && (
                    <img
                      src={th.thumbnail}
                      alt=""
                      onError={() => markImgFailed(th.thumbnail)}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/15" />
                  <div className="relative z-10 flex flex-col justify-between h-16">
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-white self-start max-w-[calc(100%-1.5rem)] truncate">
                      {th.badge}
                    </span>
                    <span className="text-[10px] font-black text-white leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                      {th.name}
                    </span>
                  </div>
                  {template === th.id && (
                    <div className="absolute top-1.5 right-1.5 z-20 w-4 h-4 rounded-full bg-[#6366F1] text-white flex items-center justify-center shadow-sm">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Seat Capacity */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#6366F1]" />
              Mic Seats Capacity
            </label>

            <div className="grid grid-cols-4 gap-2">
              {([8, 10, 16, 20] as const).map((seats) => (
                <button
                  type="button"
                  key={seats}
                  onClick={() => {
                    soundEngine.playClick();
                    setSeatCapacity(seats);
                  }}
                  className={`py-2 rounded-xl text-xs font-black transition border cursor-pointer ${
                    seatCapacity === seats
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white shadow-sm'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {seats} Seats
                </button>
              ))}
            </div>
          </div>

          {/* Popular Stage Tag */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#8B5CF6]" />
              Room Tag
            </label>

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_TAGS.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedTag(t);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition border cursor-pointer ${
                    selectedTag === t
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent'
                      : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Room Greeting Notice */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#10B981]" />
              Welcome Notice &amp; Rules
            </label>
            <textarea
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              rows={2}
              maxLength={150}
              placeholder="Notice shown to all audience upon entering..."
              className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white resize-none"
            />
          </div>

          {/* Submit Action (Sticky bottom bar so it is ALWAYS visible and never hidden) */}
          <div className="sticky bottom-0 -mx-5 -mb-5 p-4 bg-white/95 border-t border-[#E2E8F0] backdrop-blur-md z-20">
            <button
              type="submit"
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 active:scale-95 transition cursor-pointer"
            >
              <Mic2 className="w-4 h-4" />
              <span>🚀 Create &amp; Go Live Now</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
