import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Trophy,
  Heart,
  Gem,
  Radio,
  Calendar,
  Copy,
  Trash2,
  Edit3,
  Check,
  Upload,
  Sparkles,
  Crown,
  Gift,
  Eye,
  Power,
  Layers,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { User } from '../../types';
import { mockGifts } from '../../data/mockData';
import {
  getAllVaultFrames,
  getAllVaultEntries,
  getAnyVaultFrameById,
  getVaultEntryById,
} from '../../config/adminFrameVault';
import {
  LiveEventCampaign,
  EventTemplateType,
  EventThemePreset,
  EventRewardPackage,
  EventMilestoneTier,
  EVENT_THEME_CONFIGS,
  subscribeToLiveEventCampaigns,
  saveLiveEventCampaign,
  toggleLiveEventCampaignStatus,
  cloneLiveEventCampaign,
  deleteLiveEventCampaign,
  formatMsToIstInput,
  parseIstDateTimeToMs,
  isLiveEventActiveNow,
} from '../../services/liveEventCampaignService';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { GiftVisualIcon } from '../room/GiftVisualIcon';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface AdminMasterEventBuilderSectionProps {
  currentUser: User;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onPreviewCampaign?: (campaign: LiveEventCampaign) => void;
}

const TEMPLATE_MODES: Array<{
  type: EventTemplateType;
  title: string;
  subtitle: string;
  badge: string;
  defaultTheme: EventThemePreset;
  icon: React.ReactNode;
}> = [
  {
    type: 'gifting_leaderboard',
    title: '1. Gifting Leaderboard',
    subtitle: 'Tracks diamonds sent/received with Top 3 Crown Podium & Top 20 list',
    badge: 'CROWN PODIUM',
    defaultTheme: 'royal_purple_gold',
    icon: <Trophy className="w-4 h-4 text-amber-500" />,
  },
  {
    type: 'couple_journey',
    title: '2. Couple Journey & Mystery Box',
    subtitle: 'Mutual event-gift pairing, + Find Partner, Likes Me / I Like & Mystery Chest',
    badge: 'COUPLE CP',
    defaultTheme: 'pastel_couple_gold',
    icon: <Heart className="w-4 h-4 text-pink-500" />,
  },
  {
    type: 'luxury_recharge',
    title: '3. Luxury Recharge Offer',
    subtitle: 'Weekly Offer + Special Offer tabs, LV0–LV4 Milestone Track & Recharge Ranking',
    badge: 'LV0–LV4 TRACK',
    defaultTheme: 'emerald_luxury_green',
    icon: <Gem className="w-4 h-4 text-emerald-500" />,
  },
  {
    type: 'room_party',
    title: '4. Room Party Event',
    subtitle: 'Tracks active voice chatroom gifts & host stage activity',
    badge: 'ROOM STAGE',
    defaultTheme: 'royal_purple_gold',
    icon: <Radio className="w-4 h-4 text-purple-500" />,
  },
];

const BANNER_PRESETS = [
  {
    id: 'preset-royal-crown',
    label: 'Royal Purple-Gold Crown',
    url: makePosterSvgDataUri('ROYAL GIFTING CROWN', '#3B0764', '#7E22CE', '#F59E0B'),
  },
  {
    id: 'preset-couple-gold',
    label: 'Pastel Couple Journey',
    url: makePosterSvgDataUri('COUPLE JOURNEY', '#831843', '#DB2777', '#FDE047'),
  },
  {
    id: 'preset-emerald-recharge',
    label: 'Emerald Luxury Recharge',
    url: makePosterSvgDataUri('LUXURY RECHARGE LV0-LV4', '#064E3B', '#059669', '#FBBF24'),
  },
  {
    id: 'preset-room-party',
    label: 'Voice Room Party War',
    url: makePosterSvgDataUri('ROOM PARTY WAR', '#311042', '#9333EA', '#FACC15'),
  },
];

function createDefaultDraft(adminUniqueId: string): LiveEventCampaign {
  const now = Date.now();
  const end = now + 7 * 24 * 60 * 60 * 1000;
  return {
    id: `evt-custom-${now.toString(36)}`,
    title: 'Royal Gifting Crown Carnival',
    subtitle: 'Send Event Gifts in Voice Rooms to Conquer the Top 3 Crown Podium!',
    rulesText:
      '1. Send designated Event Gifts in any voice chatroom to earn Live Event Points (1 Coin = 1 Pt).\n2. Top 1st, 2nd & 3rd Winners unlock Sovereign Avatar Frames, Supercar Entry Effects, VIP Days & Coins.\n3. Tap Claim Reward anytime to credit unlocked milestone & rank prizes directly to your wallet and inventory.',
    templateType: 'gifting_leaderboard',
    themePreset: 'royal_purple_gold',
    bannerImage: BANNER_PRESETS[0].url,
    startDateTimeIst: formatMsToIstInput(now),
    endDateTimeIst: formatMsToIstInput(end),
    startTimeMs: now,
    endTimeMs: end,
    isLive: true,
    eventGiftIds: [
      'gift-official-holy-kaaba-150k',
      'gift-official-golden-temple-150k',
      'gift-official-ram-mandir-150k',
      'gift-birthday-angel-cake-100k',
      'gift-airoplain-heart-45k',
    ],
    giftingTrackMode: 'both',
    mysteryChestThreshold: 30000,
    mysteryChestReward: {
      coins: 50000,
      diamonds: 10000,
      vipDays: 15,
      frameId: 'vault-frame-38',
      frameName: 'Pink Starlight Wing Halo',
      frameValidityDays: 15,
      entryId: 'vault-entry-blazing-fire-lion',
      entryName: 'Blazing Fire Lion',
      entryValidityDays: 15,
      badgeTitle: 'MYSTERY GRAND CHEST',
    },
    rechargeMilestones: [
      {
        level: 1,
        label: 'LV1',
        title: 'LV1 Starter Chest',
        requiredPoints: 5000,
        offerTab: 'weekly',
        reward: {
          coins: 3000,
          diamonds: 600,
          vipDays: 3,
          frameId: 'vault-frame-06',
          frameName: 'Purple Gold Shipping Crown',
          frameValidityDays: 7,
          entryId: '',
          entryName: '',
          entryValidityDays: 7,
        },
      },
      {
        level: 2,
        label: 'LV2',
        title: 'LV2 Elite Chest',
        requiredPoints: 25000,
        offerTab: 'weekly',
        reward: {
          coins: 15000,
          diamonds: 3000,
          vipDays: 7,
          frameId: 'vault-frame-12',
          frameName: 'Purple Shield Super Admin',
          frameValidityDays: 15,
          entryId: 'vault-entry-celestial-white-lion',
          entryName: 'Celestial White Lion',
          entryValidityDays: 7,
        },
      },
      {
        level: 3,
        label: 'LV3',
        title: 'LV3 Royal Sovereign Chest',
        requiredPoints: 100000,
        offerTab: 'special',
        reward: {
          coins: 60000,
          diamonds: 12000,
          vipDays: 15,
          frameId: 'vault-frame-14',
          frameName: 'Royal Purple Gold Agency No.1',
          frameValidityDays: 30,
          entryId: 'vault-entry-pink-rose-helicopter',
          entryName: 'Pink Rose Helicopter',
          entryValidityDays: 15,
        },
      },
      {
        level: 4,
        label: 'LV4',
        title: 'LV4 Imperial Grand Chest',
        requiredPoints: 300000,
        offerTab: 'special',
        reward: {
          coins: 200000,
          diamonds: 45000,
          vipDays: 30,
          frameId: 'vault-frame-30',
          frameName: 'Imperial Laurel Supreme Admin',
          frameValidityDays: 30,
          entryId: 'vault-entry-inferno-cheetah-hypercar',
          entryName: 'Inferno Cheetah Hypercar',
          entryValidityDays: 30,
        },
      },
    ],
    winnerPrizes: {
      rank1: {
        coins: 500000,
        diamonds: 100000,
        vipDays: 30,
        frameId: 'vault-frame-14',
        frameName: 'Royal Purple Gold Agency No.1',
        frameValidityDays: 30,
        entryId: 'vault-entry-volcanic-inferno-lion',
        entryName: 'Volcanic Inferno Lion King',
        entryValidityDays: 30,
        badgeTitle: '1ST WINNER CHAMPION',
      },
      rank2: {
        coins: 250000,
        diamonds: 50000,
        vipDays: 15,
        frameId: 'vault-frame-10',
        frameName: 'Royal Sapphire BD Lion',
        frameValidityDays: 15,
        entryId: 'vault-entry-crimson-corvette',
        entryName: 'Crimson Corvette Supercar',
        entryValidityDays: 15,
        badgeTitle: '2ND WINNER RUNNER-UP',
      },
      rank3: {
        coins: 100000,
        diamonds: 25000,
        vipDays: 7,
        frameId: 'vault-frame-06',
        frameName: 'Purple Gold Shipping Crown',
        frameValidityDays: 7,
        entryId: 'vault-entry-neon-cyber-superbike',
        entryName: 'Neon Cyber Superbike',
        entryValidityDays: 7,
        badgeTitle: '3RD WINNER ELITE',
      },
    },
    createdByAdminId: adminUniqueId,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export const AdminMasterEventBuilderSection: React.FC<AdminMasterEventBuilderSectionProps> = ({
  currentUser,
  showToast,
  onPreviewCampaign,
}) => {
  const adminId = currentUser.uniqueId || '78350001';
  const [campaigns, setCampaigns] = useState<LiveEventCampaign[]>([]);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingMode, setEditingMode] = useState<'create' | 'edit'>('create');
  const [draft, setDraft] = useState<LiveEventCampaign>(() => createDefaultDraft(adminId));
  const [activePrizeTab, setActivePrizeTab] = useState<'rank1' | 'rank2' | 'rank3' | 'milestones'>('rank1');
  const [isSaving, setIsSaving] = useState(false);
  const [showGiftSelector, setShowGiftSelector] = useState(false);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  const allVaultFrames = useMemo(() => getAllVaultFrames(), []);
  const allVaultEntries = useMemo(() => getAllVaultEntries(), []);
  const availableGifts = useMemo(
    () =>
      mockGifts.slice(0, 32).map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.icon || '🎁',
        thumbnailUrl: g.thumbnailUrl || g.imageUrl || '',
        videoUrl: g.videoUrl || '',
        animationUrl: g.animationUrl || '',
        coinPrice: g.coinPrice || 100,
        cpOnly: Boolean(g.cpOnly),
      })),
    []
  );

  useEffect(() => {
    const unsub = subscribeToLiveEventCampaigns((list) => {
      setCampaigns(list);
    });
    return unsub;
  }, []);

  const handleOpenCreateNew = () => {
    soundEngine.playClick();
    setEditingMode('create');
    setDraft(createDefaultDraft(adminId));
    setIsBuilderOpen(true);
  };

  const handleOpenEdit = (evt: LiveEventCampaign) => {
    soundEngine.playClick();
    setEditingMode('edit');
    setDraft(JSON.parse(JSON.stringify(evt)));
    setIsBuilderOpen(true);
  };

  const handleSelectTemplate = (mode: EventTemplateType) => {
    soundEngine.playClick();
    const meta = TEMPLATE_MODES.find((m) => m.type === mode);
    const defaultBanner =
      mode === 'couple_journey'
        ? BANNER_PRESETS[1].url
        : mode === 'luxury_recharge'
        ? BANNER_PRESETS[2].url
        : mode === 'room_party'
        ? BANNER_PRESETS[3].url
        : BANNER_PRESETS[0].url;

    setDraft((prev) => ({
      ...prev,
      templateType: mode,
      themePreset: meta?.defaultTheme || prev.themePreset,
      bannerImage: prev.bannerImage.startsWith('data:image/svg') ? defaultBanner : prev.bannerImage,
      title:
        editingMode === 'create'
          ? mode === 'couple_journey'
            ? 'Sweet Couple Journey & Mystery Box'
            : mode === 'luxury_recharge'
            ? 'Emerald Luxury Recharge Offer'
            : mode === 'room_party'
            ? 'Voice Room Party Mega War'
            : 'Royal Gifting Crown Championship'
          : prev.title,
      subtitle:
        editingMode === 'create'
          ? mode === 'couple_journey'
            ? 'Pair with Your Partner, Send Event Gifts & Unlock the Locked Mystery Chest!'
            : mode === 'luxury_recharge'
            ? 'Weekly & Special Offer LV0–LV4 Milestone Track + Top Recharge Ranking!'
            : mode === 'room_party'
            ? 'Active Chatroom Gifting & Host Activity Leaderboard!'
            : 'Send Event Gifts in Voice Rooms to Conquer the Top 3 Crown Podium!'
          : prev.subtitle,
    }));
  };

  const handleBannerFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 720;
        const maxH = 320;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setDraft((prev) => ({ ...prev, bannerImage: dataUrl }));
          showToast('Banner image uploaded & optimized!', 'success');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleGiftInDraft = (giftId: string) => {
    soundEngine.playClick();
    setDraft((prev) => {
      const exists = prev.eventGiftIds.includes(giftId);
      const next = exists
        ? prev.eventGiftIds.filter((id) => id !== giftId)
        : [...prev.eventGiftIds, giftId];
      return { ...prev, eventGiftIds: next };
    });
  };

  const updateWinnerPrize = (
    rankKey: 'rank1' | 'rank2' | 'rank3',
    updates: Partial<EventRewardPackage>
  ) => {
    setDraft((prev) => ({
      ...prev,
      winnerPrizes: {
        ...prev.winnerPrizes,
        [rankKey]: {
          ...prev.winnerPrizes[rankKey],
          ...updates,
        },
      },
    }));
  };

  const updateMilestoneTier = (
    levelIdx: number,
    updates: Partial<EventMilestoneTier>,
    rewardUpdates?: Partial<EventRewardPackage>
  ) => {
    setDraft((prev) => {
      const nextList = prev.rechargeMilestones.map((m, idx) => {
        if (idx !== levelIdx) return m;
        return {
          ...m,
          ...updates,
          reward: rewardUpdates ? { ...m.reward, ...rewardUpdates } : m.reward,
        };
      });
      return { ...prev, rechargeMilestones: nextList };
    });
  };

  const handleSaveCampaign = async () => {
    if (!draft.title.trim()) {
      showToast('Please enter an Event Title', 'error');
      return;
    }
    setIsSaving(true);
    soundEngine.playGiftFanfare();
    try {
      const startMs = parseIstDateTimeToMs(draft.startDateTimeIst, Date.now());
      const endMs = parseIstDateTimeToMs(
        draft.endDateTimeIst,
        Date.now() + 7 * 24 * 60 * 60 * 1000
      );
      await saveLiveEventCampaign({
        ...draft,
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim(),
        rulesText: draft.rulesText.trim(),
        startTimeMs: startMs,
        endTimeMs: endMs,
      });
      showToast(
        editingMode === 'create'
          ? `Launched "${draft.title}" across Home Carousel & All Chatrooms!`
          : `Updated "${draft.title}" live configuration!`,
        'success'
      );
      setIsBuilderOpen(false);
    } catch (err) {
      console.error('Save event campaign error:', err);
      showToast('Failed to save event campaign', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const renderRewardEditorCard = (
    label: string,
    pkg: EventRewardPackage,
    onChange: (updates: Partial<EventRewardPackage>) => void
  ) => {
    const selectedFrame = getAnyVaultFrameById(pkg.frameId);
    const selectedEntry = getVaultEntryById(pkg.entryId);

    return (
      <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-500" />
            <span>{label}</span>
          </span>
          {/* Live Frame & Entry Mini Preview */}
          <div className="flex items-center gap-2">
            {selectedFrame && (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[9.5px] font-bold">
                <div className="w-6 h-6 shrink-0">
                  <AvatarWithFrame
                    avatarUrl={currentUser.avatar}
                    name={currentUser.name}
                    frameId={selectedFrame.id}
                    size="xs"
                  />
                </div>
                <span className="truncate max-w-[100px]">{selectedFrame.name}</span>
              </div>
            )}
            {selectedEntry && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[9.5px] font-bold">
                {selectedEntry.videoUrl && (
                  <video
                    src={selectedEntry.videoUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    className="w-5 h-5 rounded object-cover shrink-0 bg-black"
                  />
                )}
                <span className="truncate max-w-[110px]">{selectedEntry.name}</span>
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[10px] font-bold text-[#475569] mb-1">
              Bonus Coins 🪙
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={pkg.coins}
              onChange={(e) => onChange({ coins: Math.max(0, Number(e.target.value || 0)) })}
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#475569] mb-1">
              Bonus Diamonds 💎
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={pkg.diamonds}
              onChange={(e) => onChange({ diamonds: Math.max(0, Number(e.target.value || 0)) })}
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#475569] mb-1">
              VIP Validity (Days) 👑
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={pkg.vipDays}
              onChange={(e) => onChange({ vipDays: Math.max(0, Number(e.target.value || 0)) })}
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums"
            />
          </div>
        </div>

        {/* Pull from Frames & Entry Catalog */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-indigo-700">
                Avatar Frame (From Vault Catalog)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={pkg.frameValidityDays || 15}
                  onChange={(e) =>
                    onChange({ frameValidityDays: Math.max(1, Number(e.target.value || 15)) })
                  }
                  className="w-12 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-bold text-center tabular-nums"
                />
                <span className="text-[9.5px] text-[#64748B] font-bold">days</span>
              </div>
            </div>
            <select
              value={pkg.frameId || ''}
              onChange={(e) => {
                const f = allVaultFrames.find((item) => item.id === e.target.value);
                onChange({
                  frameId: f ? f.id : '',
                  frameName: f ? f.name : '',
                });
              }}
              className="w-full px-2 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A]"
            >
              <option value="">— None —</option>
              {allVaultFrames.map((f) => (
                <option key={f.id} value={f.id}>
                  [{f.rarity}] {f.name} ({f.badgeText || f.sourceGroup})
                </option>
              ))}
            </select>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-amber-700">
                Entry Effect (From Vault Catalog)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={pkg.entryValidityDays || 15}
                  onChange={(e) =>
                    onChange({ entryValidityDays: Math.max(1, Number(e.target.value || 15)) })
                  }
                  className="w-12 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-bold text-center tabular-nums"
                />
                <span className="text-[9.5px] text-[#64748B] font-bold">days</span>
              </div>
            </div>
            <select
              value={pkg.entryId || ''}
              onChange={(e) => {
                const ent = allVaultEntries.find((item) => item.id === e.target.value);
                onChange({
                  entryId: ent ? ent.id : '',
                  entryName: ent ? ent.name : '',
                });
              }}
              className="w-full px-2 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A]"
            >
              <option value="">— None —</option>
              {allVaultEntries.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  [{ent.rarity}] {ent.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & + Create New Event CTA */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#2A0952] via-[#4C1D95] to-[#1E1B4B] text-white border border-amber-400/50 shadow-lg flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="text-xs font-black tracking-wide text-amber-200 uppercase">
              Master Event Builder &amp; Live Campaign System
            </h3>
          </div>
          <p className="text-[10.5px] text-purple-100/90 mt-0.5">
            Operator ID: {adminId} • Create, clone &amp; toggle 4-template live events without code
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateNew}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#FFF59D] via-[#F59E0B] to-[#B45309] hover:brightness-110 active:scale-95 text-[#2A0845] text-[11px] font-black flex items-center gap-1.5 shadow-md cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ Create New Event</span>
        </button>
      </div>

      {/* EVENT BUILDER DRAWER / FORM */}
      {isBuilderOpen && (
        <div className="p-4 rounded-2xl bg-white border-2 border-[#6366F1] shadow-xl space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <div>
              <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                {editingMode === 'create'
                  ? '✨ + Create New Live Event Campaign'
                  : `✏️ Edit Event: ${draft.title}`}
              </h4>
              <p className="text-[10px] text-[#64748B]">
                Choose template mode, branding, GMT+5.5 schedule, event gifts &amp; 1st/2nd/3rd vault prizes
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsBuilderOpen(false)}
              className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[10.5px] font-bold cursor-pointer"
            >
              Close
            </button>
          </div>

          {/* 1. TEMPLATE SELECTOR (4 DYNAMIC MODES) */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
              1. Template Selector (4 Dynamic Modes)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATE_MODES.map((m) => {
                const selected = draft.templateType === m.type;
                return (
                  <button
                    key={m.type}
                    type="button"
                    onClick={() => handleSelectTemplate(m.type)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                      selected
                        ? 'bg-indigo-50/90 border-[#6366F1] ring-2 ring-indigo-500/20'
                        : 'bg-[#F8FAFC] hover:bg-white border-[#E2E8F0]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {m.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-black text-[#0F172A] truncate">
                          {m.title}
                        </span>
                        <span className="text-[8.5px] font-black px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-indigo-700 shrink-0">
                          {m.badge}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-[#64748B] leading-snug mt-0.5">
                        {m.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. CUSTOM BRANDING & SCHEDULE (GMT+5.5) */}
          <div className="space-y-3 pt-1 border-t border-[#E2E8F0]">
            <label className="block text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
              2. Custom Branding, Theme Preset &amp; Schedule (GMT+5.5 IST)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-[#475569] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Royal Gifting Crown Championship"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#475569] mb-1">
                  Subtitle / Hook Copy
                </label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
                  placeholder="e.g. Win Top 3 Sovereign Frames & Supercar Entries!"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                />
              </div>
            </div>

            {/* Theme Preset Selector */}
            <div>
              <label className="block text-[10px] font-bold text-[#475569] mb-1">
                Theme Preset (Royal Purple-Gold • Pastel Couple Gold • Emerald Luxury Green)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(EVENT_THEME_CONFIGS) as EventThemePreset[]).map((presetKey) => {
                  const cfg = EVENT_THEME_CONFIGS[presetKey];
                  const isSelected = draft.themePreset === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, themePreset: presetKey }))
                      }
                      className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-indigo-500 border-[#6366F1]'
                          : 'border-[#E2E8F0] opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div
                        className={`h-6 rounded-lg bg-gradient-to-r ${cfg.heroBg} border ${cfg.borderClass} mb-1 flex items-center justify-center text-[8.5px] font-black text-amber-200`}
                      >
                        {cfg.badge}
                      </div>
                      <div className="text-[10px] font-black text-[#0F172A] truncate">
                        {cfg.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Banner Image URL / Upload / Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-[#475569]">
                  Banner Image (Upload from Gallery or Paste URL or Select Preset)
                </label>
                <button
                  type="button"
                  onClick={() => bannerFileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload Banner Image</span>
                </button>
                <input
                  ref={bannerFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFileUpload}
                  className="hidden"
                />
              </div>

              <input
                type="text"
                value={draft.bannerImage}
                onChange={(e) => setDraft((prev) => ({ ...prev, bannerImage: e.target.value }))}
                placeholder="Banner image URL or uploaded data URI"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-mono text-[#0F172A]"
              />

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {BANNER_PRESETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, bannerImage: b.url }))}
                    className={`relative h-11 rounded-lg overflow-hidden border cursor-pointer ${
                      draft.bannerImage === b.url
                        ? 'border-[#6366F1] ring-2 ring-indigo-500/30'
                        : 'border-[#E2E8F0]'
                    }`}
                  >
                    <img
                      src={b.url}
                      alt={b.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 text-[8px] font-bold text-white truncate px-1">
                      {b.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Start / End Date-Time (GMT+5.5) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-[#475569] mb-1">
                  Start Date-Time (GMT+5.5 IST)
                </label>
                <input
                  type="datetime-local"
                  value={draft.startDateTimeIst}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      startDateTimeIst: e.target.value,
                      startTimeMs: parseIstDateTimeToMs(e.target.value, prev.startTimeMs),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#475569] mb-1">
                  End Date-Time (GMT+5.5 IST • Auto-Expires)
                </label>
                <input
                  type="datetime-local"
                  value={draft.endDateTimeIst}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      endDateTimeIst: e.target.value,
                      endTimeMs: parseIstDateTimeToMs(e.target.value, prev.endTimeMs),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#475569] mb-1">
                Event Rules &amp; Scoring Guide
              </label>
              <textarea
                rows={2}
                value={draft.rulesText}
                onChange={(e) => setDraft((prev) => ({ ...prev, rulesText: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
              />
            </div>
          </div>

          {/* 3. TRIGGER & MILESTONE CONFIGURATOR */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
            <label className="block text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
              3. Trigger &amp; Milestone Configurator
            </label>

            {/* Gifting / Couple / Room Party: Select Event Gifts from Gift Tray */}
            {draft.templateType !== 'luxury_recharge' && (
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-indigo-600" />
                      <span>
                        Event Gifts from Gift Tray ({draft.eventGiftIds.length} selected)
                      </span>
                    </div>
                    <p className="text-[9.5px] text-[#64748B]">
                      {draft.eventGiftIds.length === 0
                        ? 'All gifts in the Gift Tray count towards this event'
                        : 'Only selected gifts count as official Event Gifts'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGiftSelector((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[10px] font-black text-indigo-700 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{showGiftSelector ? 'Hide Gift Tray' : 'Select Event Gifts'}</span>
                    {showGiftSelector ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {showGiftSelector && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            eventGiftIds: availableGifts.map((g) => g.id),
                          }))
                        }
                        className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9.5px] font-bold cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, eventGiftIds: [] }))}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[9.5px] font-bold cursor-pointer"
                      >
                        Clear (All Gifts Count)
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto p-1">
                      {availableGifts.map((g) => {
                        const checked = draft.eventGiftIds.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleGiftInDraft(g.id)}
                            className={`p-1.5 rounded-lg border text-left flex items-center gap-1.5 cursor-pointer transition ${
                              checked
                                ? 'bg-indigo-50 border-[#6366F1] text-indigo-950'
                                : 'bg-white border-[#E2E8F0] text-[#475569]'
                            }`}
                          >
                            <div className="w-6 h-6 rounded-md overflow-hidden shrink-0 flex items-center justify-center bg-slate-900/90">
                              {g.thumbnailUrl &&
                              !g.thumbnailUrl.toLowerCase().includes('.mp4') &&
                              !g.thumbnailUrl.toLowerCase().includes('.webm') &&
                              !g.thumbnailUrl.toLowerCase().startsWith('data:image/svg+xml') &&
                              (g.thumbnailUrl.startsWith('/') ||
                                g.thumbnailUrl.startsWith('http') ||
                                g.thumbnailUrl.startsWith('data:image/') ||
                                g.thumbnailUrl.startsWith('blob:')) ? (
                                <img
                                  src={g.thumbnailUrl}
                                  alt={g.name}
                                  className="w-full h-full object-contain"
                                />
                              ) : g.videoUrl ||
                                (g.animationUrl &&
                                  (g.animationUrl.toLowerCase().includes('.mp4') ||
                                    g.animationUrl.toLowerCase().includes('.webm'))) ? (
                                <video
                                  src={`${g.videoUrl || g.animationUrl}#t=0.1`}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover pointer-events-none"
                                />
                              ) : (
                                <GiftVisualIcon id={g.id} name={g.name} icon={g.icon} size={22} />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[9.5px] font-bold truncate">{g.name}</div>
                              <div className="text-[8.5px] text-amber-700 font-mono tabular-nums">
                                {g.coinPrice.toLocaleString()}
                              </div>
                            </div>
                            {checked && <Check className="w-3 h-3 text-[#6366F1] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Couple Journey: Mystery Chest Unlock Threshold */}
            {draft.templateType === 'couple_journey' && (
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-black text-rose-900">
                      Locked Mystery Chest Unlock Threshold (Couple Points)
                    </div>
                    <p className="text-[9.5px] text-rose-700">
                      Once a paired couple reaches this point threshold, both unlock the Mystery Chest!
                    </p>
                  </div>
                  <input
                    type="number"
                    min={100}
                    step={1000}
                    value={draft.mysteryChestThreshold}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        mysteryChestThreshold: Math.max(100, Number(e.target.value || 1000)),
                      }))
                    }
                    className="w-28 px-2.5 py-1.5 rounded-xl bg-white border border-rose-300 text-xs font-black text-rose-900 tabular-nums text-right"
                  />
                </div>
                {renderRewardEditorCard('Mystery Chest Unlock Package', draft.mysteryChestReward, (u) =>
                  setDraft((prev) => ({
                    ...prev,
                    mysteryChestReward: { ...prev.mysteryChestReward, ...u },
                  }))
                )}
              </div>
            )}
          </div>

          {/* 4. DYNAMIC PRIZE SHOWCASE BUILDER (1st, 2nd, 3rd Winners + LV1-LV4 Milestones) */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
                4. Dynamic Prize Showcase Builder (Frames &amp; Entry Catalog + Coins + VIP)
              </label>
              <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl">
                {(
                  [
                    { key: 'rank1', label: '🥇 1st Winner' },
                    { key: 'rank2', label: '🥈 2nd Winner' },
                    { key: 'rank3', label: '🥉 3rd Winner' },
                    { key: 'milestones', label: '🎯 LV1–LV4 Milestones' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActivePrizeTab(t.key)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer whitespace-nowrap ${
                      activePrizeTab === t.key
                        ? 'bg-white text-[#0F172A] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {activePrizeTab === 'rank1' &&
              renderRewardEditorCard('🥇 1st Place Champion Prize Package', draft.winnerPrizes.rank1, (u) =>
                updateWinnerPrize('rank1', u)
              )}
            {activePrizeTab === 'rank2' &&
              renderRewardEditorCard('🥈 2nd Place Runner-Up Prize Package', draft.winnerPrizes.rank2, (u) =>
                updateWinnerPrize('rank2', u)
              )}
            {activePrizeTab === 'rank3' &&
              renderRewardEditorCard('🥉 3rd Place Podium Prize Package', draft.winnerPrizes.rank3, (u) =>
                updateWinnerPrize('rank3', u)
              )}

            {activePrizeTab === 'milestones' && (
              <div className="space-y-2.5">
                {draft.rechargeMilestones.map((m, idx) => (
                  <div
                    key={m.level}
                    className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[9.5px] font-black text-indigo-700">
                          {m.label} Milestone Title
                        </label>
                        <input
                          type="text"
                          value={m.title}
                          onChange={(e) => updateMilestoneTier(idx, { title: e.target.value })}
                          className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-black text-amber-700">
                          Required Points ({m.label})
                        </label>
                        <input
                          type="number"
                          min={100}
                          step={1000}
                          value={m.requiredPoints}
                          onChange={(e) =>
                            updateMilestoneTier(idx, {
                              requiredPoints: Math.max(100, Number(e.target.value || 1000)),
                            })
                          }
                          className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-black text-emerald-700">
                          Offer Tab Assignment
                        </label>
                        <select
                          value={m.offerTab}
                          onChange={(e) =>
                            updateMilestoneTier(idx, {
                              offerTab: e.target.value as 'weekly' | 'special' | 'both',
                            })
                          }
                          className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold"
                        >
                          <option value="weekly">Weekly Offer Tab</option>
                          <option value="special">Special Offer Tab</option>
                          <option value="both">Both Tabs</option>
                        </select>
                      </div>
                    </div>
                    {renderRewardEditorCard(
                      `${m.label} Milestone Reward`,
                      m.reward,
                      (rUpdates) => updateMilestoneTier(idx, {}, rUpdates)
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Save / Launch Campaign Action Bar */}
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsBuilderOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveCampaign}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-amber-200" />
              <span>
                {isSaving
                  ? 'Saving...'
                  : editingMode === 'create'
                  ? 'Launch Live Event Campaign'
                  : 'Save Event Changes'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* LIVE CAMPAIGNS LIST WITH ON/OFF TOGGLE, EDIT, CLONE & DELETE */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
            Configured Event Campaigns ({campaigns.length})
          </span>
          <span className="text-[10px] font-bold text-emerald-700 tabular-nums">
            {campaigns.filter((c) => isLiveEventActiveNow(c)).length} Active ON Carousel &amp; Rooms
          </span>
        </div>

        {campaigns.map((evt) => {
          const themeCfg = EVENT_THEME_CONFIGS[evt.themePreset] || EVENT_THEME_CONFIGS.royal_purple_gold;
          const isExpired = evt.endTimeMs > 0 && Date.now() > evt.endTimeMs;
          const isActiveOn = evt.isLive && !isExpired;
          const templateMeta =
            TEMPLATE_MODES.find((m) => m.type === evt.templateType) || TEMPLATE_MODES[0];

          return (
            <div
              key={evt.id}
              className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_16px_rgba(15,23,42,0.05)] space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="relative w-16 h-12 rounded-xl overflow-hidden border border-[#E2E8F0] shrink-0 bg-slate-900">
                    <img
                      src={evt.bannerImage}
                      alt={evt.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded border ${
                          isActiveOn
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : isExpired
                            ? 'bg-rose-50 border-rose-300 text-rose-700'
                            : 'bg-slate-100 border-slate-300 text-slate-600'
                        }`}
                      >
                        {isActiveOn ? 'ON • LIVE' : isExpired ? 'EXPIRED' : 'OFF • PAUSED'}
                      </span>
                      <span className="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700">
                        {templateMeta.badge}
                      </span>
                      <span className="text-[8.5px] font-bold text-[#64748B]">
                        {themeCfg.name}
                      </span>
                    </div>
                    <h4 className="text-xs font-black text-[#0F172A] truncate mt-0.5">
                      {evt.title}
                    </h4>
                    <p className="text-[10px] text-[#64748B] truncate">{evt.subtitle}</p>
                  </div>
                </div>

                {/* Live ON / OFF Switch */}
                <button
                  type="button"
                  onClick={async () => {
                    soundEngine.playClick();
                    const nextState = !evt.isLive;
                    await toggleLiveEventCampaignStatus(evt.id, nextState);
                    showToast(
                      `${evt.title} is now ${nextState ? 'ON (Live in Carousel & Rooms)' : 'OFF (Hidden)'}`,
                      nextState ? 'success' : 'info'
                    );
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black flex items-center gap-1 cursor-pointer transition shrink-0 ${
                    evt.isLive
                      ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                      : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]'
                  }`}
                  title="Toggle event ON/OFF"
                >
                  <Power className="w-3 h-3" />
                  <span>{evt.isLive ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {/* Schedule & Winner Prizes Summary Strip */}
              <div className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2 text-[9.5px] text-[#475569] flex-wrap">
                <div className="flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                  <span>
                    {evt.startDateTimeIst.replace('T', ' ')} → {evt.endDateTimeIst.replace('T', ' ')}{' '}
                    (GMT+5.5)
                  </span>
                </div>
                <div className="font-bold text-amber-800 truncate">
                  🥇 {evt.winnerPrizes.rank1.coins.toLocaleString()}🪙
                  {evt.winnerPrizes.rank1.frameName
                    ? ` + ${evt.winnerPrizes.rank1.frameName}`
                    : ''}
                  {evt.winnerPrizes.rank1.entryName
                    ? ` + ${evt.winnerPrizes.rank1.entryName}`
                    : ''}
                </div>
              </div>

              {/* Manage Actions: Preview, Edit, Clone Event, Delete */}
              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                {onPreviewCampaign && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onPreviewCampaign(evt);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Open Event Center</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenEdit(evt)}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    soundEngine.playClick();
                    const cloned = await cloneLiveEventCampaign(evt, adminId);
                    showToast(`Cloned "${cloned.title}" for quick reuse!`, 'success');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                  title="Clone Event template for future weeks/months"
                >
                  <Copy className="w-3 h-3" />
                  <span>Clone Event</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    soundEngine.playClick();
                    await deleteLiveEventCampaign(evt.id);
                    showToast(`Deleted "${evt.title}"`, 'info');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
