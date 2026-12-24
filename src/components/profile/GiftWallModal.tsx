import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, HelpCircle, Lock, Sparkles, X } from 'lucide-react';
import { GiftWallEntry, GiftWallSendRecord } from '../../types';
import {
  buildLiveGiftWallCatalog,
  resolveGiftWallCanonicalId,
} from '../../utils/giftWallConfig';
import { useApp } from '../../context/AppContext';
import { GiftWallGrid } from '../common/GiftWallGrid';

interface GiftWallModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  userName: string;
  userAvatar?: string;
  giftWall?: GiftWallEntry[];
}

interface AggregatedGifterSummary {
  senderId: string;
  senderName: string;
  senderAvatar: string;
  count: number;
  sentAt: number;
}

interface EnrichedGiftWallSlot {
  id: string;
  name: string;
  icon: string;
  coinPrice: number;
  videoUrl?: string;
  imageUrl?: string;
  isCpOnly?: boolean;
  count: number;
  isLit: boolean;
  sentAt: number;
  badgeAvatar?: string;
  badgeName?: string;
  firstGifter: AggregatedGifterSummary | null;
  topGifter: AggregatedGifterSummary | null;
  lightUpGifter: AggregatedGifterSummary | null;
  records: GiftWallSendRecord[];
}

function formatGiftDate(timestamp?: number): string {
  if (!timestamp || timestamp <= 0) return '--';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '--';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

export const GiftWallModal: React.FC<GiftWallModalProps> = ({
  isOpen,
  onClose,
  userId,
  userName,
  userAvatar,
  giftWall = [],
}) => {
  const { liveGifts } = useApp();
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [brokenMediaSlotIds, setBrokenMediaSlotIds] = useState<Record<string, boolean>>({});

  const markSlotBroken = (slotId: string) => {
    setBrokenMediaSlotIds((prev) => (prev[slotId] ? prev : { ...prev, [slotId]: true }));
  };

  // Build enriched slots STRICTLY from live active gifts (never deleted/broken gifts)
  const { enrichedSlots, litSlots } = useMemo(() => {
    const safeWall: GiftWallEntry[] = Array.isArray(giftWall) ? giftWall : [];

    // Group all received entries by canonical gift ID
    const entriesByCanonical = new Map<string, GiftWallEntry[]>();
    for (const entry of safeWall) {
      if (!entry || Number(entry.count || 0) <= 0) continue;
      const canonical =
        resolveGiftWallCanonicalId({
          id: entry.giftId || entry.id,
          name: entry.name,
          cpOnly: entry.isCpOnly,
        }) ||
        entry.giftId ||
        entry.id;
      if (!canonical) continue;

      const list = entriesByCanonical.get(canonical) || [];
      list.push(entry);
      entriesByCanonical.set(canonical, list);
    }

    // Strictly live active gifts with valid media (excluding any broken runtime assets)
    const baseCatalog = buildLiveGiftWallCatalog(liveGifts).filter(
      (slot) => !brokenMediaSlotIds[slot.id]
    );

    const slots: EnrichedGiftWallSlot[] = baseCatalog.map((slot) => {
      const matchedEntries = entriesByCanonical.get(slot.id) || [];
      let totalCount = 0;
      let latestSentAt = 0;
      // Strictly use live catalog URLs so stale/broken Firestore URLs never appear
      const resolvedVideoUrl = slot.videoUrl || '';
      const resolvedImageUrl = slot.imageUrl || '';

      const rawRecords: GiftWallSendRecord[] = [];
      let explicitFirst: AggregatedGifterSummary | null = null;
      let explicitLightUp: AggregatedGifterSummary | null = null;

      matchedEntries.forEach((entry, idx) => {
        const entryCount = Number(entry.count || 0);
        totalCount += entryCount;
        const entrySentAt = Number(entry.sentAt || 0);
        if (entrySentAt > latestSentAt) {
          latestSentAt = entrySentAt;
        }

        if (entry.firstSenderName) {
          const candidateFirst: AggregatedGifterSummary = {
            senderId: entry.firstSenderId || entry.firstSenderName,
            senderName: entry.firstSenderName,
            senderAvatar: entry.firstSenderAvatar || entry.senderAvatar || '',
            count: 1,
            sentAt: Number(entry.firstSentAt || entrySentAt || Date.now()),
          };
          if (!explicitFirst || candidateFirst.sentAt < explicitFirst.sentAt) {
            explicitFirst = candidateFirst;
          }
        }

        if (entry.lightUpSenderName) {
          explicitLightUp = {
            senderId: entry.lightUpSenderId || entry.lightUpSenderName,
            senderName: entry.lightUpSenderName,
            senderAvatar: entry.lightUpSenderAvatar || entry.senderAvatar || '',
            count: 1,
            sentAt: Number(entry.lightUpSentAt || entrySentAt || Date.now()),
          };
        }

        if (Array.isArray(entry.records) && entry.records.length > 0) {
          entry.records.forEach((rec, rIdx) => {
            if (!rec) return;
            rawRecords.push({
              id: rec.id || `${slot.id}-${idx}-${rIdx}`,
              senderId: rec.senderId || rec.senderName || 'gifter',
              senderName: rec.senderName || 'Member',
              senderAvatar: rec.senderAvatar || '',
              count: Math.max(1, Number(rec.count || 1)),
              sentAt: Number(rec.sentAt || entrySentAt || Date.now()),
            });
          });
        } else if (entryCount > 0 && entry.senderName) {
          rawRecords.push({
            id: `${slot.id}-legacy-${idx}`,
            senderId: entry.senderId || entry.senderName,
            senderName: entry.senderName,
            senderAvatar: entry.senderAvatar || '',
            count: entryCount,
            sentAt: entrySentAt || Date.now(),
          });
        }
      });

      // Sort all records newest first for All Records(N)
      const sortedRecords = [...rawRecords].sort(
        (a, b) => (b.sentAt || 0) - (a.sentAt || 0)
      );

      // Compute First Gifter (oldest record)
      const oldestRecord =
        sortedRecords.length > 0
          ? sortedRecords[sortedRecords.length - 1]
          : null;

      const firstGifter: AggregatedGifterSummary | null =
        explicitFirst ||
        (oldestRecord
          ? {
              senderId: oldestRecord.senderId,
              senderName: oldestRecord.senderName,
              senderAvatar: oldestRecord.senderAvatar,
              count: oldestRecord.count,
              sentAt: oldestRecord.sentAt,
            }
          : null);

      // Compute Light Up Gifter
      const lightUpGifter: AggregatedGifterSummary | null =
        explicitLightUp || firstGifter;

      // Compute Top Gifter by aggregating counts across all records per sender
      const senderTotals = new Map<string, AggregatedGifterSummary>();
      for (const rec of sortedRecords) {
        const key = (rec.senderId || rec.senderName || 'gifter').trim();
        const prev = senderTotals.get(key);
        if (prev) {
          prev.count += rec.count;
          if (!prev.senderAvatar && rec.senderAvatar) {
            prev.senderAvatar = rec.senderAvatar;
          }
          if (rec.sentAt > prev.sentAt) {
            prev.sentAt = rec.sentAt;
          }
        } else {
          senderTotals.set(key, {
            senderId: rec.senderId,
            senderName: rec.senderName,
            senderAvatar: rec.senderAvatar,
            count: rec.count,
            sentAt: rec.sentAt,
          });
        }
      }

      let topGifter: AggregatedGifterSummary | null = null;
      for (const summary of senderTotals.values()) {
        if (
          !topGifter ||
          summary.count > topGifter.count ||
          (summary.count === topGifter.count && summary.sentAt > topGifter.sentAt)
        ) {
          topGifter = summary;
        }
      }

      const isLit = totalCount > 0;
      const badgeAvatar =
        topGifter?.senderAvatar ||
        lightUpGifter?.senderAvatar ||
        sortedRecords[0]?.senderAvatar ||
        '';
      const badgeName =
        topGifter?.senderName ||
        lightUpGifter?.senderName ||
        sortedRecords[0]?.senderName ||
        '';

      return {
        ...slot,
        videoUrl: resolvedVideoUrl,
        imageUrl: resolvedImageUrl,
        count: totalCount,
        isLit,
        sentAt: latestSentAt,
        badgeAvatar,
        badgeName,
        firstGifter,
        topGifter,
        lightUpGifter,
        records: sortedRecords,
      };
    });

    const litOnly = slots
      .filter((s) => s.isLit)
      .sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0));

    const allSorted = [...slots].sort((a, b) => {
      if (a.isLit && !b.isLit) return -1;
      if (!a.isLit && b.isLit) return 1;
      if (a.isLit && b.isLit) return (b.sentAt || 0) - (a.sentAt || 0);
      return 0;
    });

    return {
      enrichedSlots: allSorted,
      litSlots: litOnly,
    };
  }, [giftWall, liveGifts, brokenMediaSlotIds]);

  const [activeTab, setActiveTab] = useState<'all' | 'lit' | 'wall'>(() =>
    userId ? 'wall' : litSlots.length > 0 ? 'lit' : 'all'
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedGiftId(null);
      setActiveTab(litSlots.length > 0 ? 'lit' : 'all');
    }
  }, [isOpen, litSlots.length]);

  if (!isOpen) return null;

  const selectedSlot = selectedGiftId
    ? enrichedSlots.find((s) => s.id === selectedGiftId) || null
    : null;

  const displayedSlots = activeTab === 'lit' ? litSlots : enrichedSlots;

  const renderSenderAvatar = (
    avatarUrl?: string,
    name?: string,
    sizeClass = 'w-12 h-12',
    borderClass = 'border-[1.5px] border-white/85'
  ) => {
    if (avatarUrl) {
      return (
        <img
          src={avatarUrl}
          alt={name || 'Gifter'}
          className={`${sizeClass} rounded-full object-cover ${borderClass} bg-[#04153d] shrink-0 shadow-md`}
          referrerPolicy="no-referrer"
        />
      );
    }
    if (name && name !== '--') {
      return (
        <div
          className={`${sizeClass} rounded-full ${borderClass} bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md`}
        >
          {name.trim()[0]?.toUpperCase() || 'G'}
        </div>
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-full border border-sky-300/30 bg-[#04153d]/80 flex items-center justify-center text-sky-300/40 shrink-0`}
      >
        <Lock className="w-4 h-4" />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[150] bg-gradient-to-b from-[#07266b] via-[#04143b] to-[#020a1f] text-white flex flex-col max-w-md mx-auto select-none overflow-hidden">
      {/* Subtle Top Radial Blue Glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_50%_15%,rgba(38,132,255,0.32),transparent_65%)]" />

      {/* ━━━━━━━━━━━━━━━━━━━━ STAGE 2: GIFT DETAILS VIEW ━━━━━━━━━━━━━━━━━━━━ */}
      {selectedSlot ? (
        <div className="relative z-10 flex flex-col h-full overflow-hidden">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedGiftId(null)}
              className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-white/95 hover:bg-white/10 active:scale-95 transition cursor-pointer"
              aria-label="Back to Gift Wall"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
            </button>
            <h2 className="text-[17px] font-bold tracking-wide text-white">
              Details
            </h2>
            <div className="w-9" />
          </div>

          {/* Scrollable Details Body */}
          <div className="flex-1 overflow-y-auto pb-10">
            {/* Hero Gift Showcase */}
            <div className="flex flex-col items-center pt-2 px-4">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <div className="absolute inset-2 rounded-full bg-sky-400/20 blur-xl pointer-events-none" />
                {selectedSlot.videoUrl ? (
                  <video
                    src={selectedSlot.videoUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    onError={() => markSlotBroken(selectedSlot.id)}
                    className="relative z-10 w-24 h-24 rounded-2xl object-cover border border-sky-300/35 shadow-[0_8px_25px_rgba(0,0,0,0.55)]"
                  />
                ) : selectedSlot.imageUrl ? (
                  <img
                    src={selectedSlot.imageUrl}
                    alt={selectedSlot.name}
                    onError={() => markSlotBroken(selectedSlot.id)}
                    className="relative z-10 w-24 h-24 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.55)]"
                  />
                ) : null}
              </div>

              <h3 className="text-white font-bold text-[17px] mt-2 text-center">
                {selectedSlot.name}
              </h3>
              <div className="text-[#22d3ee] font-extrabold text-[19px] leading-tight mt-0.5 tabular-nums">
                x{selectedSlot.count}
              </div>
              <div className="text-slate-400/90 text-xs font-medium mt-0.5">
                {selectedSlot.isLit ? "It's lit now!" : 'Not lit yet'}
              </div>
            </div>

            {/* 3 Gifter Highlight Cards: First Gifter | Top Gifter | Light Up */}
            <div className="grid grid-cols-3 gap-2.5 items-end px-3.5 mt-6">
              {/* Left Card: First Gifter */}
              <div className="rounded-xl bg-gradient-to-b from-[#0b4493]/90 to-[#062961]/95 border border-sky-400/30 pt-3 pb-3 px-2 flex flex-col items-center text-center shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
                <span className="text-sky-200/90 text-[11.5px] font-medium mb-2.5">
                  First Gifter
                </span>
                {renderSenderAvatar(
                  selectedSlot.firstGifter?.senderAvatar,
                  selectedSlot.firstGifter?.senderName,
                  'w-13 h-13',
                  'border-[1.5px] border-white/85'
                )}
                <div className="text-white font-bold text-xs mt-2.5 w-full truncate px-0.5">
                  {selectedSlot.firstGifter?.senderName || '--'}
                </div>
                <div className="text-sky-200/80 text-[11px] font-medium mt-1 tabular-nums">
                  {selectedSlot.firstGifter
                    ? formatGiftDate(selectedSlot.firstGifter.sentAt)
                    : '--'}
                </div>
              </div>

              {/* Center Card (Elevated): Top Gifter */}
              <div className="rounded-xl bg-gradient-to-b from-[#0e4da6]/95 to-[#072d6b]/95 border border-sky-300/45 pt-3.5 pb-3.5 px-2 flex flex-col items-center text-center shadow-[0_10px_26px_rgba(0,0,0,0.45)] -translate-y-1.5">
                <span className="text-sky-200/95 text-xs font-medium mb-2.5">
                  Top Gifter
                </span>
                {renderSenderAvatar(
                  selectedSlot.topGifter?.senderAvatar,
                  selectedSlot.topGifter?.senderName,
                  'w-15 h-15',
                  'border-2 border-amber-200/90'
                )}
                <div className="text-white font-bold text-[12.5px] mt-2.5 w-full truncate px-0.5">
                  {selectedSlot.topGifter?.senderName || '--'}
                </div>
                <div className="text-[#22d3ee] font-extrabold text-[14px] mt-0.5 tabular-nums">
                  {selectedSlot.topGifter
                    ? `x${selectedSlot.topGifter.count}`
                    : 'x0'}
                </div>
              </div>

              {/* Right Card: Light Up */}
              <div className="rounded-xl bg-gradient-to-b from-[#0b4493]/90 to-[#062961]/95 border border-sky-400/30 pt-3 pb-3 px-2 flex flex-col items-center text-center shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
                <span className="text-sky-200/90 text-[11.5px] font-medium mb-2.5">
                  Light Up
                </span>
                {renderSenderAvatar(
                  selectedSlot.lightUpGifter?.senderAvatar,
                  selectedSlot.lightUpGifter?.senderName,
                  'w-13 h-13',
                  'border-[1.5px] border-white/85'
                )}
                <div className="text-white font-bold text-xs mt-2.5 w-full truncate px-0.5">
                  {selectedSlot.lightUpGifter?.senderName || '--'}
                </div>
                <div className="text-sky-200/80 text-[11px] font-medium mt-1 tabular-nums">
                  {selectedSlot.lightUpGifter
                    ? formatGiftDate(selectedSlot.lightUpGifter.sentAt)
                    : '--'}
                </div>
              </div>
            </div>

            {/* All Records(N) List */}
            <div className="px-4 mt-5 mb-2 text-sky-200/85 text-xs font-medium">
              All Records({selectedSlot.records.length})
            </div>

            <div className="mx-3.5 rounded-2xl bg-[#041335]/90 border border-sky-500/15 p-3.5">
              {selectedSlot.records.length === 0 ? (
                <div className="py-8 text-center text-sky-200/50 text-xs font-medium">
                  No sender records yet. Receive this gift in a chatroom to light it up!
                </div>
              ) : (
                <div className="space-y-3.5">
                  {selectedSlot.records.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {renderSenderAvatar(
                          rec.senderAvatar,
                          rec.senderName,
                          'w-11 h-11',
                          'border border-sky-300/35'
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-white font-bold text-[13.5px] truncate leading-snug">
                            {rec.senderName}
                          </div>
                          <div className="text-slate-400 text-xs font-medium mt-0.5 tabular-nums">
                            {formatGiftDate(rec.sentAt)}
                          </div>
                        </div>
                      </div>
                      <div className="text-sky-200/90 font-semibold text-sm tabular-nums shrink-0">
                        x{rec.count}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ━━━━━━━━━━━━━━━━━━━━ STAGE 1: MAIN GIFT WALL VIEW ━━━━━━━━━━━━━━━━━━━━ */
        <div className="relative z-10 flex flex-col h-full overflow-hidden">
          {/* Top Header Bar */}
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-white/95 hover:bg-white/10 active:scale-95 transition cursor-pointer"
              aria-label="Close Gift Wall"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
            </button>
            <h2 className="text-[17px] font-bold tracking-wide text-white">
              Gift Wall
            </h2>
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-white/95 hover:bg-white/10 active:scale-95 transition cursor-pointer"
              aria-label="Gift Wall Info"
            >
              <HelpCircle className="w-5 h-5 stroke-[2.2]" />
            </button>
          </div>

          {/* User Profile Summary Card with Overlapping DP */}
          <div className="mt-7 mx-3.5 relative shrink-0">
            {/* Overlapping Circular DP */}
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-20 w-15 h-15 rounded-full p-0.5 bg-gradient-to-b from-sky-300/90 to-blue-600/90 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userName}
                  className="w-full h-full rounded-full object-cover bg-[#051842]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-gradient-to-br from-sky-500 to-blue-800 flex items-center justify-center text-white font-black text-lg">
                  {userName?.trim()?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
            </div>

            {/* Rounded Royal Blue Card */}
            <div className="rounded-2xl bg-gradient-to-b from-[#0d4296]/85 to-[#072761]/90 border border-sky-400/25 pt-9 pb-3.5 px-3.5 shadow-[0_10px_30px_rgba(2,10,34,0.55)]">
              <div className="text-center text-white font-bold text-[15px] tracking-wide truncate px-2 mb-3">
                {userName}
              </div>

              {/* Inner Dark Navy Lit X/Y Box */}
              <div className="w-full rounded-xl bg-[#04173e]/95 border border-sky-400/15 py-2.5 px-4 flex items-center justify-center gap-1.5 shadow-inner">
                <span className="text-white/95 text-sm font-medium mr-0.5">
                  Lit
                </span>
                <span className="text-[#22d3ee] text-[22px] font-extrabold leading-none tabular-nums">
                  {litSlots.length}
                </span>
                <span className="text-slate-400/90 text-[18px] font-semibold leading-none tabular-nums">
                  /{enrichedSlots.length}
                </span>
              </div>
            </div>
          </div>

          {/* All | Lit Filter Tabs */}
          <div className="mt-3.5 mb-1.5 px-4 flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="flex-1 flex flex-col items-center justify-center py-1.5 cursor-pointer"
            >
              <span
                className={`text-[15px] transition ${
                  activeTab === 'all'
                    ? 'text-white font-bold'
                    : 'text-slate-400/80 font-medium hover:text-white/80'
                }`}
              >
                All
              </span>
              <div
                className={`w-4 h-[3px] rounded-full mt-1 transition-all ${
                  activeTab === 'all'
                    ? 'bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]'
                    : 'bg-transparent'
                }`}
              />
            </button>

            <div className="w-[1px] h-3.5 bg-sky-300/25" />

            <button
              type="button"
              onClick={() => setActiveTab('lit')}
              className="flex-1 flex flex-col items-center justify-center py-1.5 cursor-pointer"
            >
              <span
                className={`text-[15px] transition ${
                  activeTab === 'lit'
                    ? 'text-white font-bold'
                    : 'text-slate-400/80 font-medium hover:text-white/80'
                }`}
              >
                Lit
              </span>
                <div
                  className={`w-4 h-[3px] rounded-full mt-1 transition-all ${
                    activeTab === 'lit'
                      ? 'bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]'
                      : 'bg-transparent'
                  }`}
                />
              </button>

            {userId && (
              <>
                <div className="w-[1px] h-3.5 bg-sky-300/25" />
                <button
                  type="button"
                  onClick={() => setActiveTab('wall')}
                  className="flex-1 flex flex-col items-center justify-center py-1.5 cursor-pointer"
                >
                  <span
                    className={`text-[15px] transition ${
                      activeTab === 'wall'
                        ? 'text-white font-bold'
                        : 'text-slate-400/80 font-medium hover:text-white/80'
                    }`}
                  >
                    Gift Wall
                  </span>
                  <div
                    className={`w-4 h-[3px] rounded-full mt-1 transition-all ${
                      activeTab === 'wall'
                        ? 'bg-amber-300 shadow-[0_0_8px_#fcd34d]'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              </>
            )}
          </div>

          {/* 4-Column Shield-Pedestal Gift Grid OR Live Firestore Gift Wall */}
          <div className="flex-1 overflow-y-auto px-3.5 pt-2 pb-10">
            {activeTab === 'wall' && userId ? (
              <GiftWallGrid
                scope="user"
                targetId={userId}
                emptyText={`${userName} has not unlocked any gifts yet`}
              />
            ) : displayedSlots.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                <div className="w-14 h-14 rounded-full bg-sky-500/10 border border-sky-400/20 flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6 text-[#22d3ee]" />
                </div>
                <p className="text-white/90 font-bold text-sm">
                  No Gifts Lit Up Yet
                </p>
                <p className="text-sky-200/60 text-xs mt-1">
                  Receive gifts in chatrooms to light up your Gift Wall and showcase your top gifters!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className="mt-4 px-4 py-1.5 rounded-full bg-[#0d4296] border border-sky-400/40 text-xs font-bold text-[#22d3ee] hover:bg-[#104fb3] transition cursor-pointer"
                >
                  View All Gifts ({enrichedSlots.length})
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
                {displayedSlots.map((slot, index) => {
                  const gradId = `shield-grad-${index}`;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedGiftId(slot.id)}
                      className="relative flex flex-col items-center pt-1 pb-2 group cursor-pointer focus:outline-none"
                    >
                      {/* Blue Shield / Pentagon Pedestal SVG Background */}
                      <svg
                        viewBox="0 0 100 102"
                        className="absolute inset-x-0 bottom-0 w-full h-[80%] pointer-events-none drop-shadow-[0_6px_12px_rgba(2,8,28,0.65)]"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <linearGradient
                            id={gradId}
                            x1="0%"
                            y1="0%"
                            x2="0%"
                            y2="100%"
                          >
                            {slot.isLit ? (
                              <>
                                <stop offset="0%" stopColor="#0f4ba8" />
                                <stop offset="60%" stopColor="#0a3782" />
                                <stop offset="100%" stopColor="#072762" />
                              </>
                            ) : (
                              <>
                                <stop offset="0%" stopColor="#092961" />
                                <stop offset="100%" stopColor="#041537" />
                              </>
                            )}
                          </linearGradient>
                        </defs>
                        <path
                          d="M 4 16 Q 4 5 15 5 L 85 5 Q 96 5 96 16 L 96 67 Q 96 75 88 79 L 55 96 Q 50 99 45 96 L 12 79 Q 4 75 4 67 Z"
                          fill={`url(#${gradId})`}
                          stroke={
                            slot.isLit
                              ? 'rgba(56, 189, 248, 0.45)'
                              : 'rgba(56, 189, 248, 0.18)'
                          }
                          strokeWidth="1.8"
                        />
                      </svg>

                      {/* Floating Gift Visual (Top of Pedestal) */}
                      <div
                        className={`relative z-10 w-13 h-13 flex items-center justify-center transition-transform duration-200 group-hover:scale-105 group-active:scale-95 ${
                          slot.isLit ? '' : 'grayscale opacity-50 brightness-75'
                        }`}
                      >
                        {slot.imageUrl ? (
                          <img
                            src={slot.imageUrl}
                            alt={slot.name}
                            onError={() => markSlotBroken(slot.id)}
                            className="w-12 h-12 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
                          />
                        ) : slot.videoUrl ? (
                          <video
                            src={slot.videoUrl}
                            autoPlay={slot.isLit}
                            loop
                            muted
                            playsInline
                            preload="auto"
                            onError={() => markSlotBroken(slot.id)}
                            className="w-12 h-12 rounded-xl object-cover shadow-md border border-sky-300/30 pointer-events-none"
                          />
                        ) : null}
                      </div>

                      {/* Circular Gifter DP Badge at Bottom of Shield Pedestal */}
                      <div className="relative z-10 mt-1.5 mb-1">
                        {slot.isLit ? (
                          slot.badgeAvatar ? (
                            <img
                              src={slot.badgeAvatar}
                              alt={slot.badgeName || 'Gifter'}
                              className="w-7 h-7 rounded-full object-cover border-[1.5px] border-sky-200/85 bg-[#04153d] shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full border-[1.5px] border-sky-200/85 bg-gradient-to-br from-sky-400 to-blue-700 flex items-center justify-center text-[11px] font-black text-white shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
                              {slot.badgeName?.trim()?.[0]?.toUpperCase() || '★'}
                            </div>
                          )
                        ) : (
                          <div className="w-7 h-7 rounded-full border border-sky-400/20 bg-[#03102b]/85 flex items-center justify-center text-sky-300/35">
                            <Lock className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rules / Help Popup Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-[170] bg-black/60 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-gradient-to-b from-[#0b3b88] to-[#051b47] border border-sky-400/35 p-4 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-sky-400/20">
              <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#22d3ee]" />
                <span>Gift Wall Rules</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs text-sky-100/90 leading-relaxed">
              <p>
                • <strong className="text-[#22d3ee]">Light Up:</strong> Whenever you receive a gift in any chatroom, that gift lights up on your Gift Wall in real time.
              </p>
              <p>
                • <strong className="text-[#22d3ee]">First Gifter &amp; Light Up:</strong> Records the very first user who sent and lit up that gift for you.
              </p>
              <p>
                • <strong className="text-[#22d3ee]">Top Gifter:</strong> The supporter who has sent you the highest quantity of that specific gift.
              </p>
              <p>
                • <strong className="text-[#22d3ee]">All Records:</strong> Tap any gift on the wall to view every sender, date, and quantity received.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
