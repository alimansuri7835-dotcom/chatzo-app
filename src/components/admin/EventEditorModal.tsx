import React, { useState } from 'react';
import { ChatzoLiveEvent, addCustomEvent } from '../../data/eventData';
import { soundEngine } from '../../utils/soundEffects';
import {
  X,
  Trophy,
  Flame,
  Calendar,
  Sparkles,
  MapPin,
  Tag,
  Gift,
  Users,
  Shield,
  Check,
  Globe,
} from 'lucide-react';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';

interface EventEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishSuccess?: (event: ChatzoLiveEvent) => void;
}

const EVENT_BANNER_PRESETS = [
  {
    id: 'b1',
    name: 'Cosmic Nebula Arena',
    url: makePosterSvgDataUri('Cosmic Arena', '#6366F1', '#8B5CF6', '🏆'),
  },
  {
    id: 'b2',
    name: 'Golden Trophy Stadium',
    url: makePosterSvgDataUri('Trophy Stadium', '#F59E0B', '#D97706', '👑'),
  },
  {
    id: 'b3',
    name: 'Space Rocket Launch',
    url: makePosterSvgDataUri('Rocket Rush', '#0EA5E9', '#6366F1', '🚀'),
  },
  {
    id: 'b4',
    name: 'Live Stage Concert',
    url: makePosterSvgDataUri('Stage Concert', '#EC4899', '#8B5CF6', '🎤'),
  },
  {
    id: 'b5',
    name: 'Cyberpunk Neon Matrix',
    url: makePosterSvgDataUri('Neon Matrix', '#10B981', '#0EA5E9', '⚡'),
  },
];

const STATES = [
  'All India 🇮🇳',
  'Gujarat',
  'Maharashtra',
  'Delhi',
  'Punjab',
  'Rajasthan',
  'Uttar Pradesh',
  'West Bengal',
  'Karnataka',
  'Tamil Nadu',
  'Kerala',
  'Haryana',
  'Telangana',
  'Madhya Pradesh',
  'Bihar',
];

export const EventEditorModal: React.FC<EventEditorModalProps> = ({
  isOpen,
  onClose,
  onPublishSuccess,
}) => {
  const [title, setTitle] = useState('Chatzo Diwali Mega Festival 2026');
  const [type, setType] = useState<ChatzoLiveEvent['type']>('tournament');
  const [bannerUrl, setBannerUrl] = useState(EVENT_BANNER_PRESETS[0].url);
  const [description, setDescription] = useState(
    'Top chatrooms and gifters compete for the Golden Trophy! Daily multiplier bonuses and exclusive diamond rewards.'
  );
  const [prizePool, setPrizePool] = useState('10,000,000 💎 + Gold Trophy');
  const [stateScope, setStateScope] = useState('All India 🇮🇳');
  const [tag, setTag] = useState('OFFICIAL MEGA EVENT');
  const [entryRequirement, setEntryRequirement] = useState('Open to All Users');
  const [startDate, setStartDate] = useState('2026-09-25');
  const [endDate, setEndDate] = useState('2026-10-10');
  const [isPublishing, setIsPublishing] = useState(false);

  if (!isOpen) return null;

  const handlePublish = () => {
    if (!title.trim()) return;
    setIsPublishing(true);
    soundEngine.playGiftFanfare();

    const newEvent: ChatzoLiveEvent = {
      id: `evt-custom-${Date.now()}`,
      title: title.trim(),
      type,
      bannerImage: bannerUrl.trim() || EVENT_BANNER_PRESETS[0].url,
      description: description.trim(),
      prizePool: prizePool.trim(),
      startDate,
      endDate,
      stateScope,
      tag: tag.trim() || 'LIVE EVENT',
      status: 'active',
      participantsCount: 1,
      entryRequirement,
      createdAt: new Date().toISOString(),
    };

    addCustomEvent(newEvent);

    setTimeout(() => {
      setIsPublishing(false);
      onPublishSuccess?.(newEvent);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-black shadow-sm">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0F172A]">Create New Event / Tournament</h3>
              <p className="text-[10px] text-[#475569]">Launch tournaments, festivals, state battles &amp; special events</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs text-[#1E293B] bg-[#F8FAFC]">
          {/* Live Preview Card */}
          <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white relative shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div className="h-32 w-full relative">
              <img
                src={bannerUrl || EVENT_BANNER_PRESETS[0].url}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
              <div className="absolute top-2.5 left-2.5 flex items-center space-x-1.5">
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  {tag}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-md text-amber-700 text-[9px] font-bold border border-amber-200">
                  {stateScope}
                </span>
              </div>
            </div>

            <div className="p-3.5 space-y-1.5 bg-white relative z-10">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-black text-[#0F172A]">{title || 'Event Title'}</h4>
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                  🏆 {prizePool}
                </span>
              </div>
              <p className="text-[11px] text-[#475569] line-clamp-2">{description}</p>
              <div className="flex items-center space-x-3 text-[10px] text-[#64748B] pt-1">
                <span>📅 {startDate} to {endDate}</span>
                <span>·</span>
                <span>👥 {entryRequirement}</span>
              </div>
            </div>
          </div>

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Event Title */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Event Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chatzo Diwali Mega Festival"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            {/* Event Type */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Event Category / Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1]"
              >
                <option value="tournament">🏆 Tournament Arena (टूर्नामेंट)</option>
                <option value="state-war">⚔️ State War (राज्य युद्ध)</option>
                <option value="festival">🎉 Festival Carnival (त्योहार)</option>
                <option value="singing-war">🎙️ Voice &amp; Singing War</option>
                <option value="rocket-future">🚀 Rocket Future Rush</option>
                <option value="vip-rush">👑 High Roller VIP Rush</option>
              </select>
            </div>

            {/* Scope / State */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Region / State Scope</label>
              <select
                value={stateScope}
                onChange={(e) => setStateScope(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1]"
              >
                {STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Prize Pool */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Prize Pool / Rewards</label>
              <input
                type="text"
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                placeholder="e.g. 10,000,000 💎 + Gold Trophy"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          </div>

          {/* Banner Preset Selector */}
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1.5">Choose Banner Artwork Preset</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {EVENT_BANNER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setBannerUrl(p.url);
                  }}
                  className={`relative rounded-xl overflow-hidden h-14 border transition group cursor-pointer ${
                    bannerUrl === p.url
                      ? 'border-[#6366F1] ring-2 ring-indigo-500/30 scale-102'
                      : 'border-[#E2E8F0] opacity-85 hover:opacity-100'
                  }`}
                >
                  <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-slate-900/40 flex items-end p-1 text-[9px] font-bold text-white">
                    {p.name}
                  </div>
                  {bannerUrl === p.url && (
                    <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#6366F1] flex items-center justify-center text-white">
                      <Check className="w-2.5 h-2.5" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Description & Badge Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Badge Tag</label>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="e.g. OFFICIAL MEGA EVENT, HIGH ROLLER"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Entry Requirement</label>
              <input
                type="text"
                value={entryRequirement}
                onChange={(e) => setEntryRequirement(e.target.value)}
                placeholder="e.g. Open to All Users, Level 5+"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] font-medium focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">Event Description &amp; Rules</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe event rules, point scoring, and how participants win..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] font-medium focus:outline-none focus:border-[#6366F1]"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E2E8F0] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] hover:text-[#0F172A] font-bold transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={isPublishing || !title.trim()}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black shadow-md shadow-indigo-500/20 flex items-center space-x-2 transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-200" />
            <span>{isPublishing ? 'Publishing Event...' : 'Publish & Broadcast Live Event'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
