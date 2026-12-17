import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Trophy,
  Heart,
  Gem,
  Flame,
  Crown,
  Sparkles,
  Gift,
  Lock,
  Unlock,
  CheckCircle2,
  UserPlus,
  Clock,
  HelpCircle,
  Play,
  Coins,
  ShieldCheck,
  Search,
  Send,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { mockGifts } from '../../data/mockData';
import {
  LiveEventCampaign,
  EventParticipantScore,
  EventCoupleLikeRequest,
  EventRewardPackage,
  EVENT_THEME_CONFIGS,
  subscribeToLiveEventCampaigns,
  subscribeToEventRankings,
  subscribeToEventCoupleRequests,
  sendCoupleEventLikeOrPair,
  acceptCoupleEventRequest,
  claimEventRewardPackage,
  getClaimedEventRewardKeys,
  isLiveEventActiveNow,
} from '../../services/liveEventCampaignService';
import { getVaultEntryById } from '../../config/adminFrameVault';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { GiftVisualIcon } from '../room/GiftVisualIcon';
import { VipEntranceOverlay, VipEntranceEvent } from '../room/VipEntranceOverlay';
import { soundEngine } from '../../utils/soundEffects';
import { makeAvatarSvgDataUri } from '../../utils/freshPlaceholders';
import confetti from 'canvas-confetti';

interface DynamicEventCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEventId?: string | null;
  previewCampaign?: LiveEventCampaign | null;
}

export const DynamicEventCenterModal: React.FC<DynamicEventCenterModalProps> = ({
  isOpen,
  onClose,
  initialEventId,
  previewCampaign,
}) => {
  const { user: currentUser, updateUser, showToast } = useApp();
  const [campaigns, setCampaigns] = useState<LiveEventCampaign[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [rankings, setRankings] = useState<EventParticipantScore[]>([]);
  const [likesMe, setLikesMe] = useState<EventCoupleLikeRequest[]>([]);
  const [iLike, setILike] = useState<EventCoupleLikeRequest[]>([]);
  const [activePair, setActivePair] = useState<EventCoupleLikeRequest | null>(null);
  const [coupleSubTab, setCoupleSubTab] = useState<'ranking' | 'likes_me' | 'i_like'>('ranking');
  const [rechargeOfferTab, setRechargeOfferTab] = useState<'weekly' | 'special'>('weekly');
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isFindPartnerOpen, setIsFindPartnerOpen] = useState(false);
  const [partnerSearchQuery, setPartnerSearchQuery] = useState('');
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [claimedSet, setClaimedSet] = useState<Set<string>>(new Set());
  const [previewEntrance, setPreviewEntrance] = useState<VipEntranceEvent | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeToLiveEventCampaigns((all) => {
      const activeList = all.filter((c) => isLiveEventActiveNow(c));
      const finalList =
        previewCampaign && !activeList.some((c) => c.id === previewCampaign.id)
          ? [previewCampaign, ...activeList]
          : activeList.length > 0
          ? activeList
          : all;
      setCampaigns(finalList);
    });
    return () => unsub();
  }, [isOpen, previewCampaign]);

  useEffect(() => {
    if (!isOpen) return;
    if (previewCampaign?.id) {
      setSelectedEventId(previewCampaign.id);
      return;
    }
    if (initialEventId && campaigns.some((c) => c.id === initialEventId)) {
      setSelectedEventId(initialEventId);
      return;
    }
    if (campaigns.length > 0 && !campaigns.some((c) => c.id === selectedEventId)) {
      setSelectedEventId(campaigns[0].id);
    }
  }, [isOpen, initialEventId, previewCampaign, campaigns, selectedEventId]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isOpen]);

  const activeCampaign: LiveEventCampaign | null = useMemo(() => {
    if (previewCampaign && previewCampaign.id === selectedEventId) {
      return previewCampaign;
    }
    return campaigns.find((c) => c.id === selectedEventId) || campaigns[0] || previewCampaign || null;
  }, [campaigns, selectedEventId, previewCampaign]);

  useEffect(() => {
    if (!isOpen || !activeCampaign) return;
    const unsubRank = subscribeToEventRankings(activeCampaign, currentUser, (list) => {
      setRankings(list);
    });
    return () => unsubRank();
  }, [isOpen, activeCampaign, currentUser]);

  useEffect(() => {
    if (!isOpen || !activeCampaign || !currentUser?.id) return;
    setClaimedSet(getClaimedEventRewardKeys(currentUser.id));
    if (activeCampaign.templateType !== 'couple_journey') return;
    const unsubCouple = subscribeToEventCoupleRequests(
      activeCampaign.id,
      currentUser.id,
      ({ likesMe: lm, iLike: il, activePair: ap }) => {
        setLikesMe(lm);
        setILike(il);
        setActivePair(ap);
      }
    );
    return () => unsubCouple();
  }, [isOpen, activeCampaign, currentUser?.id]);

  // Event Gifts resolved from Gift Tray
  const resolvedEventGifts = useMemo(() => {
    const allGifts = mockGifts;
    if (!activeCampaign?.eventGiftIds || activeCampaign.eventGiftIds.length === 0) {
      return allGifts.slice(0, 6);
    }
    const matched = allGifts.filter((g) => activeCampaign.eventGiftIds.includes(g.id));
    return matched.length > 0 ? matched : allGifts.slice(0, 6);
  }, [activeCampaign?.eventGiftIds]);

  // Candidate partners for Couple Journey "+ Find Partner" modal
  const partnerCandidates = useMemo(() => {
    const q = partnerSearchQuery.trim().toLowerCase();
    return rankings
      .filter((r) => r && r.uid && r.uid !== currentUser?.id)
      .filter((r) => {
        if (!q) return true;
        return (
          (r.name || '').toLowerCase().includes(q) ||
          (r.uniqueId || '').toLowerCase().includes(q)
        );
      })
      .map((r) => ({
        id: r.uid,
        uniqueId: r.uniqueId,
        name: r.name,
        avatar: r.avatar,
        avatarFrame: r.avatarFrame,
        activeAvatarFrame: r.avatarFrame,
      }))
      .slice(0, 20);
  }, [rankings, currentUser?.id, partnerSearchQuery]);

  // Current user's live rank & score
  const myRankIndex = currentUser
    ? rankings.findIndex((r) => r.uid === currentUser.id)
    : -1;
  const myRankNumber = myRankIndex >= 0 ? myRankIndex + 1 : null;
  const myScoreEntry =
    myRankIndex >= 0
      ? rankings[myRankIndex]
      : currentUser
      ? {
          uid: currentUser.id,
          uniqueId: currentUser.uniqueId || '78350001',
          name: currentUser.name || 'You',
          avatar: currentUser.avatar || '',
          points:
            activeCampaign?.templateType === 'luxury_recharge'
              ? Number(currentUser.totalRechargeInr || 0) * 100 + Number(currentUser.diamonds || 0)
              : Number(currentUser.dailyCoinsSent || 0) +
                Number(currentUser.dailyCoinsReceived || 0) +
                Number(currentUser.charisma || 0),
        }
      : null;

  const pairedPartnerInfo = useMemo(() => {
    if (activePair && currentUser) {
      const isFromMe = activePair.fromUid === currentUser.id;
      return {
        uid: isFromMe ? activePair.toUid : activePair.fromUid,
        uniqueId: isFromMe ? activePair.toUniqueId : activePair.fromUniqueId,
        name: isFromMe ? activePair.toName : activePair.fromName,
        avatar: isFromMe ? activePair.toAvatar : activePair.fromAvatar,
      };
    }
    if (myScoreEntry && (myScoreEntry as EventParticipantScore).partnerName) {
      const s = myScoreEntry as EventParticipantScore;
      return {
        uid: s.partnerUid || '',
        uniqueId: s.partnerUniqueId || '78351000',
        name: s.partnerName || 'Partner',
        avatar: s.partnerAvatar || '',
      };
    }
    return null;
  }, [activePair, currentUser, myScoreEntry]);

  if (!isOpen || !activeCampaign) return null;

  const theme =
    EVENT_THEME_CONFIGS[activeCampaign.themePreset] || EVENT_THEME_CONFIGS.royal_purple_gold;

  // Compute countdown string (GMT+5.5)
  const remainingMs = Math.max(0, (activeCampaign.endTimeMs || nowMs + 86400000) - nowMs);
  const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((remainingMs / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((remainingMs / (1000 * 60)) % 60);
  const secs = Math.floor((remainingMs / 1000) % 60);

  // Top 3 & Top 20
  const top1 = rankings[0] || null;
  const top2 = rankings[1] || null;
  const top3 = rankings[2] || null;
  const top4To20 = rankings.slice(3, 20);

  const myPoints = Number(myScoreEntry?.points || 0);

  const handlePreviewEntryEffect = (entryId: string, entryName: string) => {
    const entryAsset = getVaultEntryById(entryId);
    if (!entryAsset) {
      showToast('No entry video configured for this tier.', 'info');
      return;
    }
    soundEngine.playClick();
    setPreviewEntrance({
      id: `preview-${Date.now()}`,
      user: currentUser,
      tier: 'gold',
      roomId: 'event-preview',
      roomTitle: activeCampaign.title,
      videoUrl: entryAsset.videoUrl,
      maxDurationSec: entryAsset.maxDurationSec,
      entryLabel: entryName || entryAsset.name,
      timestamp: Date.now(),
    });
  };

  const handleClaimReward = async (rewardKey: string, reward: EventRewardPackage) => {
    if (!currentUser) return;
    soundEngine.playClick();
    setClaimingKey(rewardKey);
    try {
      const res = await claimEventRewardPackage({
        eventId: activeCampaign.id,
        rewardKey,
        reward,
        user: currentUser,
        updateUserLocal: updateUser,
      });
      if (res.success) {
        setClaimedSet(getClaimedEventRewardKeys(currentUser.id));
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.7 },
          });
        } catch {}
        showToast(res.summaryText, 'success');
      } else {
        showToast(res.summaryText, res.alreadyClaimed ? 'info' : 'error');
      }
    } finally {
      setClaimingKey(null);
    }
  };

  // Determine what reward package the sticky bottom "Claim Reward" button unlocks
  const getPrimaryClaimableReward = (): {
    key: string;
    label: string;
    reward: EventRewardPackage;
    isEligible: boolean;
  } => {
    if (activeCampaign.templateType === 'couple_journey') {
      const threshold = Math.max(100, Number(activeCampaign.mysteryChestThreshold || 15000));
      const chestKey = 'mystery_chest';
      if (!claimedSet.has(`${activeCampaign.id}:${chestKey}`) && myPoints >= threshold) {
        return {
          key: chestKey,
          label: 'Claim Mystery Chest',
          reward: activeCampaign.mysteryChestReward,
          isEligible: true,
        };
      }
    }

    if (activeCampaign.templateType === 'luxury_recharge') {
      const milestones = activeCampaign.rechargeMilestones || [];
      for (const m of milestones) {
        const mKey = `milestone_lv${m.level}`;
        if (!claimedSet.has(`${activeCampaign.id}:${mKey}`) && myPoints >= m.requiredPoints) {
          return {
            key: mKey,
            label: `Claim ${m.label} Reward`,
            reward: m.reward,
            isEligible: true,
          };
        }
      }
    }

    if (myRankNumber === 1) {
      return {
        key: 'rank1',
        label: 'Claim 1st Winner Prize',
        reward: activeCampaign.winnerPrizes.rank1,
        isEligible: true,
      };
    }
    if (myRankNumber === 2) {
      return {
        key: 'rank2',
        label: 'Claim 2nd Winner Prize',
        reward: activeCampaign.winnerPrizes.rank2,
        isEligible: true,
      };
    }
    if (myRankNumber === 3) {
      return {
        key: 'rank3',
        label: 'Claim 3rd Winner Prize',
        reward: activeCampaign.winnerPrizes.rank3,
        isEligible: true,
      };
    }

    return {
      key: myRankNumber && myRankNumber <= 3 ? `rank${myRankNumber}` : 'rank1',
      label:
        myRankNumber && myRankNumber <= 3
          ? `Claim #${myRankNumber} Winner Prize`
          : 'Claim Event Prize',
      reward:
        myRankNumber === 2
          ? activeCampaign.winnerPrizes.rank2
          : myRankNumber === 3
          ? activeCampaign.winnerPrizes.rank3
          : activeCampaign.winnerPrizes.rank1,
      isEligible: Boolean(
        (myRankNumber && myRankNumber <= 3) ||
          currentUser?.uniqueId === '78350001' ||
          myPoints >= 1000
      ),
    };
  };

  const primaryClaim = getPrimaryClaimableReward();
  const isPrimaryAlreadyClaimed = claimedSet.has(`${activeCampaign.id}:${primaryClaim.key}`);

  return (
    <div className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center animate-fade-in">
      <div
        className={`relative w-full max-w-[480px] h-[94dvh] sm:h-[90dvh] sm:rounded-3xl rounded-t-3xl overflow-hidden flex flex-col border-t-2 sm:border-2 ${theme.borderClass} bg-gradient-to-b ${theme.heroBg} text-white shadow-[0_25px_70px_rgba(0,0,0,0.85)]`}
      >
        {/* ━━━━━━━━━━━━━━━━━━━━ TOP CAMPAIGN SWITCHER & CLOSE HEADER ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="px-3.5 pt-3 pb-2 bg-black/35 backdrop-blur-md border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-1">
            {campaigns.map((evt) => {
              const isSelected = evt.id === activeCampaign.id;
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedEventId(evt.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer border ${
                    isSelected
                      ? `bg-gradient-to-r ${theme.buttonGradient} border-amber-200 shadow-md`
                      : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/20'
                  }`}
                >
                  {evt.templateType === 'gifting_leaderboard' && <Trophy className="w-3 h-3 shrink-0" />}
                  {evt.templateType === 'couple_journey' && <Heart className="w-3 h-3 shrink-0" />}
                  {evt.templateType === 'luxury_recharge' && <Gem className="w-3 h-3 shrink-0" />}
                  {evt.templateType === 'room_party' && <Flame className="w-3 h-3 shrink-0" />}
                  <span className="truncate max-w-[130px]">{evt.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsRulesModalOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-black flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ SCROLLABLE EVENT BODY ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-28 space-y-4">
          {/* 1. HERO BANNER & COUNTDOWN TIMER (GMT+5.5) */}
          <div className="relative w-full h-44 overflow-hidden border-b border-amber-400/40">
            <img
              src={activeCampaign.bannerImage}
              alt={activeCampaign.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

            <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${theme.pillBg}`}
              >
                {theme.badge}
              </span>
              <div className="px-2.5 py-1 rounded-lg bg-black/75 border border-amber-400/50 flex items-center gap-1.5 text-[10px] font-mono font-black text-amber-300 tabular-nums">
                <Clock className="w-3 h-3 text-amber-400 animate-pulse" />
                <span>
                  {days}d : {String(hours).padStart(2, '0')}h : {String(mins).padStart(2, '0')}m :{' '}
                  {String(secs).padStart(2, '0')}s (GMT+5.5)
                </span>
              </div>
            </div>

            <div className="absolute bottom-3 left-3.5 right-3.5">
              <h2 className="text-lg font-black tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] leading-tight">
                {activeCampaign.title}
              </h2>
              <p className="text-xs font-semibold text-amber-200/95 line-clamp-2 mt-0.5 drop-shadow">
                {activeCampaign.subtitle}
              </p>
            </div>
          </div>

          <div className="px-3.5 space-y-4">
            {/* ━━━━━━━━━━━━━━━━━━━━ 2. DYNAMIC 1ST, 2ND, 3RD WINNER PRIZES SHOWCASE ━━━━━━━━━━━━━━━━━━━━ */}
            <div
              className={`p-3.5 rounded-2xl bg-gradient-to-b ${theme.cardBg} border ${theme.borderClass} shadow-xl space-y-3`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-200">
                    Official Top 1–3 Winner Grand Prizes
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-white/75">
                  Frames • Entries • Coins • VIP
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      rank: 1,
                      title: '1ST WINNER',
                      reward: activeCampaign.winnerPrizes.rank1,
                      badgeBg: 'from-amber-300 via-yellow-500 to-amber-600 text-amber-950',
                      border: 'border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.35)]',
                    },
                    {
                      rank: 2,
                      title: '2ND WINNER',
                      reward: activeCampaign.winnerPrizes.rank2,
                      badgeBg: 'from-slate-200 via-slate-300 to-slate-400 text-slate-950',
                      border: 'border-slate-300/70',
                    },
                    {
                      rank: 3,
                      title: '3RD WINNER',
                      reward: activeCampaign.winnerPrizes.rank3,
                      badgeBg: 'from-amber-600 via-orange-500 to-amber-700 text-white',
                      border: 'border-orange-400/70',
                    },
                  ] as const
                ).map(({ rank, title, reward, badgeBg, border }) => {
                  const entryObj = reward.entryId ? getVaultEntryById(reward.entryId) : undefined;
                  return (
                    <div
                      key={rank}
                      className={`p-2.5 rounded-xl bg-black/45 border ${border} flex flex-col items-center text-center justify-between space-y-2`}
                    >
                      <span
                        className={`px-2 py-0.5 rounded-md bg-gradient-to-r ${badgeBg} text-[9px] font-black tracking-wider uppercase shadow`}
                      >
                        {title}
                      </span>

                      {/* Live Frame Preview around Champion Avatar */}
                      <div className="relative py-1 flex flex-col items-center">
                        <AvatarWithFrame
                          avatarUrl={
                            currentUser?.avatar ||
                            makeAvatarSvgDataUri(`Top ${rank}`, `7835000${rank}`)
                          }
                          name={`Top ${rank}`}
                          size="md"
                          frameId={reward.frameId || 'emp_frame'}
                          showBadge={false}
                        />
                        {reward.frameName && (
                          <span className="mt-1.5 text-[9.5px] font-black text-amber-200 line-clamp-1">
                            {reward.frameName}
                          </span>
                        )}
                        {reward.frameValidityDays > 0 && (
                          <span className="text-[8.5px] font-bold text-white/65">
                            Frame: {reward.frameValidityDays}d
                          </span>
                        )}
                      </div>

                      {/* Coins / Diamonds / VIP Days pills */}
                      <div className="w-full space-y-1 text-[9.5px] font-black">
                        {reward.coins > 0 && (
                          <div className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 flex items-center justify-center gap-1 tabular-nums">
                            <Coins className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                            <span>{reward.coins.toLocaleString()}</span>
                          </div>
                        )}
                        {reward.diamonds > 0 && (
                          <div className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 flex items-center justify-center gap-1 tabular-nums">
                            <Gem className="w-2.5 h-2.5 text-sky-300 shrink-0" />
                            <span>{reward.diamonds.toLocaleString()}</span>
                          </div>
                        )}
                        {reward.vipDays > 0 && (
                          <div className="px-1.5 py-0.5 rounded bg-purple-500/25 border border-purple-300/40 text-purple-100 flex items-center justify-center gap-1 tabular-nums">
                            <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                            <span>VIP {reward.vipDays}d</span>
                          </div>
                        )}
                      </div>

                      {/* Entry Effect Preview Button */}
                      {reward.entryId && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePreviewEntryEffect(
                              reward.entryId,
                              reward.entryName || entryObj?.name || 'Winner Entry'
                            )
                          }
                          className="w-full py-1 px-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-amber-300/50 text-[9px] font-black text-amber-200 flex items-center justify-center gap-1 cursor-pointer transition"
                        >
                          <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                          <span className="truncate">
                            {reward.entryName || entryObj?.name || 'Entry'} ({reward.entryValidityDays || 15}d)
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ━━━━━━━━━━━━━━━━━━━━ 3A. DESIGNATED EVENT GIFTS STRIP (Gifting / Couple / Room Party) ━━━━━━━━━━━━━━━━━━━━ */}
            {activeCampaign.templateType !== 'luxury_recharge' && (
              <div
                className={`p-3 rounded-2xl bg-gradient-to-b ${theme.cardBg} border border-white/20 space-y-2.5`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-amber-300" />
                    <span className="text-[11px] font-black uppercase tracking-wider text-white">
                      Designated Event Gifts (1 Coin = 1 Event Point)
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-300">
                    {resolvedEventGifts.length} Gifts Active
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {resolvedEventGifts.slice(0, 6).map((g: any) => (
                    <div
                      key={g.id}
                      className="p-2 rounded-xl bg-black/40 border border-white/15 flex flex-col items-center text-center"
                    >
                      <GiftVisualIcon
                        id={g.id}
                        name={g.name}
                        icon={g.icon}
                        size={36}
                      />
                      <span className="text-[10px] font-black text-white truncate w-full mt-1">
                        {g.name}
                      </span>
                      <span className="text-[9.5px] font-mono font-bold text-amber-300 tabular-nums">
                        {Number(g.coinPrice || g.price || 0).toLocaleString()} 🪙
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 3B. TEMPLATE MODE 2: COUPLE JOURNEY & MYSTERY BOX ━━━━━━━━━━━━━━━━━━━━ */}
            {activeCampaign.templateType === 'couple_journey' && (
              <div className="space-y-3.5">
                {/* Partner Pairing Heart Stage + "+ Find Partner" */}
                <div
                  className={`p-4 rounded-2xl bg-gradient-to-b ${theme.cardBg} border-2 ${theme.borderClass} shadow-xl space-y-3`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Heart className="w-4 h-4 text-pink-300 fill-pink-400" />
                      <h4 className="text-xs font-black uppercase tracking-wider text-pink-100">
                        Couple Journey Pairing Stage
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIsFindPartnerOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-[10px] font-black flex items-center gap-1 shadow cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>+ Find Partner</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-around py-2 bg-black/35 rounded-2xl border border-pink-300/30">
                    {/* Current User */}
                    <div className="flex flex-col items-center text-center">
                      <AvatarWithFrame
                        avatarUrl={
                          currentUser?.avatar ||
                          makeAvatarSvgDataUri(currentUser?.name || 'You', currentUser?.uniqueId || '78350001')
                        }
                        name={currentUser?.name || 'You'}
                        size="md"
                        frameId={currentUser?.activeAvatarFrame || currentUser?.avatarFrame}
                        showBadge={false}
                      />
                      <span className="text-xs font-black text-white mt-1.5 truncate max-w-[110px]">
                        {currentUser?.name || 'You'}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-pink-200 tabular-nums">
                        ID: {currentUser?.uniqueId || '78350001'}
                      </span>
                    </div>

                    {/* Mutual Heart Link */}
                    <div className="flex flex-col items-center">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-pink-500 to-rose-600 border-2 border-amber-300 flex items-center justify-center shadow-[0_0_20px_rgba(244,114,182,0.7)] animate-pulse">
                        <Heart className="w-5 h-5 text-white fill-white" />
                      </div>
                      <span className="text-[10px] font-black text-amber-200 mt-1 tabular-nums">
                        {myPoints.toLocaleString()} Love Pts
                      </span>
                    </div>

                    {/* Partner Slot or "+ Find Partner" button */}
                    {pairedPartnerInfo ? (
                      <div className="flex flex-col items-center text-center">
                        <AvatarWithFrame
                          avatarUrl={
                            pairedPartnerInfo.avatar ||
                            makeAvatarSvgDataUri(pairedPartnerInfo.name, pairedPartnerInfo.uniqueId)
                          }
                          name={pairedPartnerInfo.name}
                          size="md"
                          frameId="cp_frame"
                          showBadge={false}
                        />
                        <span className="text-xs font-black text-white mt-1.5 truncate max-w-[110px]">
                          {pairedPartnerInfo.name}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-pink-200 tabular-nums">
                          ID: {pairedPartnerInfo.uniqueId}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setIsFindPartnerOpen(true);
                        }}
                        className="flex flex-col items-center text-center group cursor-pointer"
                      >
                        <div className="w-14 h-14 rounded-full bg-pink-500/20 border-2 border-dashed border-pink-300 group-hover:bg-pink-500/35 flex items-center justify-center transition">
                          <UserPlus className="w-6 h-6 text-pink-200" />
                        </div>
                        <span className="text-xs font-black text-pink-200 mt-1.5">
                          + Find Partner
                        </span>
                        <span className="text-[9.5px] text-white/65">Tap to pair</span>
                      </button>
                    )}
                  </div>

                  {/* Locked Mystery Chest Unlock Progress */}
                  {(() => {
                    const threshold = Math.max(
                      100,
                      Number(activeCampaign.mysteryChestThreshold || 15000)
                    );
                    const pct = Math.min(100, Math.round((myPoints / threshold) * 100));
                    const isUnlocked = myPoints >= threshold;
                    const chestClaimed = claimedSet.has(`${activeCampaign.id}:mystery_chest`);
                    const chestReward = activeCampaign.mysteryChestReward;

                    return (
                      <div className="p-3 rounded-xl bg-black/45 border border-amber-400/50 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-amber-950 shadow">
                              {isUnlocked ? (
                                <Unlock className="w-5 h-5" />
                              ) : (
                                <Lock className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                                <span>Couple Mystery Grand Chest</span>
                                <span className="px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-300/40 text-[9.5px] text-amber-300 tabular-nums">
                                  {pct}%
                                </span>
                              </div>
                              <p className="text-[10px] text-white/75 tabular-nums">
                                {myPoints.toLocaleString()} / {threshold.toLocaleString()} pts •{' '}
                                {chestReward.coins > 0
                                  ? `${chestReward.coins.toLocaleString()} Coins `
                                  : ''}
                                {chestReward.frameName ? `+ ${chestReward.frameName}` : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!isUnlocked || chestClaimed || claimingKey === 'mystery_chest'}
                            onClick={() =>
                              handleClaimReward('mystery_chest', activeCampaign.mysteryChestReward)
                            }
                            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black whitespace-nowrap transition cursor-pointer ${
                              chestClaimed
                                ? 'bg-emerald-600/40 border border-emerald-400/50 text-emerald-200'
                                : isUnlocked
                                ? 'bg-gradient-to-r from-amber-300 via-amber-500 to-orange-500 text-amber-950 shadow-md'
                                : 'bg-white/10 border border-white/15 text-white/50 cursor-not-allowed'
                            }`}
                          >
                            {chestClaimed
                              ? 'Unlocked ✓'
                              : isUnlocked
                              ? 'Unlock Chest'
                              : 'Locked'}
                          </button>
                        </div>

                        <div className="w-full h-2 rounded-full bg-black/60 overflow-hidden border border-white/10">
                          <div
                            className="h-full bg-gradient-to-r from-pink-400 via-amber-300 to-amber-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Couple Sub-Tabs: Couple Ranking | Likes Me | I Like */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCoupleSubTab('ranking');
                      }}
                      className={`py-2 rounded-xl text-[11px] font-black transition cursor-pointer ${
                        coupleSubTab === 'ranking'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow'
                          : 'bg-black/35 text-pink-200/80 border border-white/10'
                      }`}
                    >
                      Couple Ranking
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCoupleSubTab('likes_me');
                      }}
                      className={`py-2 rounded-xl text-[11px] font-black transition cursor-pointer ${
                        coupleSubTab === 'likes_me'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow'
                          : 'bg-black/35 text-pink-200/80 border border-white/10'
                      }`}
                    >
                      Likes Me ({likesMe.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCoupleSubTab('i_like');
                      }}
                      className={`py-2 rounded-xl text-[11px] font-black transition cursor-pointer ${
                        coupleSubTab === 'i_like'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow'
                          : 'bg-black/35 text-pink-200/80 border border-white/10'
                      }`}
                    >
                      I Like ({iLike.length})
                    </button>
                  </div>

                  {/* Likes Me / I Like Panels */}
                  {coupleSubTab !== 'ranking' && (
                    <div className="space-y-2 pt-1">
                      {(coupleSubTab === 'likes_me' ? likesMe : iLike).length === 0 ? (
                        <div className="p-4 rounded-xl bg-black/30 border border-white/10 text-center text-xs text-pink-100/80">
                          {coupleSubTab === 'likes_me'
                            ? 'No incoming Couple Likes yet. Send an Event Gift or tap "+ Find Partner" to pair!'
                            : 'You have not sent a Couple Like yet. Tap "+ Find Partner" to invite someone!'}
                        </div>
                      ) : (
                        (coupleSubTab === 'likes_me' ? likesMe : iLike).map((req) => {
                          const displayName =
                            coupleSubTab === 'likes_me' ? req.fromName : req.toName;
                          const displayAvatar =
                            coupleSubTab === 'likes_me' ? req.fromAvatar : req.toAvatar;
                          const displayId =
                            coupleSubTab === 'likes_me' ? req.fromUniqueId : req.toUniqueId;
                          return (
                            <div
                              key={req.id}
                              className="p-2.5 rounded-xl bg-black/45 border border-pink-300/30 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarWithFrame
                                  avatarUrl={
                                    displayAvatar || makeAvatarSvgDataUri(displayName, displayId)
                                  }
                                  name={displayName}
                                  size="sm"
                                  showBadge={false}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-white truncate">
                                    {displayName}
                                  </div>
                                  <div className="text-[10px] font-mono text-pink-200 tabular-nums">
                                    ID: {displayId} • +{req.pointsAdded.toLocaleString()} Love Pts
                                  </div>
                                </div>
                              </div>

                              {req.status === 'paired' ? (
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-black text-emerald-200">
                                  Paired ❤️
                                </span>
                              ) : coupleSubTab === 'likes_me' ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    soundEngine.playClick();
                                    await acceptCoupleEventRequest(activeCampaign.id, req);
                                    showToast(
                                      `Paired with ${req.fromName} (${req.fromUniqueId})!`,
                                      'success'
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-[10px] font-black shadow cursor-pointer"
                                >
                                  Accept &amp; Pair
                                </button>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-bold text-pink-200">
                                  Invite Sent
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 3C. TEMPLATE MODE 3: LUXURY RECHARGE OFFER (WEEKLY + SPECIAL & LV0-LV4 TRACK) ━━━━━━━━━━━━━━━━━━━━ */}
            {activeCampaign.templateType === 'luxury_recharge' && (
              <div
                className={`p-3.5 rounded-2xl bg-gradient-to-b ${theme.cardBg} border-2 ${theme.borderClass} shadow-xl space-y-3.5`}
              >
                {/* Weekly Offer vs Special Offer Tabs */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRechargeOfferTab('weekly');
                    }}
                    className={`py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      rechargeOfferTab === 'weekly'
                        ? `bg-gradient-to-r ${theme.buttonGradient} shadow-md`
                        : 'bg-black/40 border border-white/15 text-white/75'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Weekly Offer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRechargeOfferTab('special');
                    }}
                    className={`py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      rechargeOfferTab === 'special'
                        ? `bg-gradient-to-r ${theme.buttonGradient} shadow-md`
                        : 'bg-black/40 border border-white/15 text-white/75'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" />
                    <span>Special Offer</span>
                  </button>
                </div>

                {/* Horizontal Milestone Progress Track LV0 - LV4 */}
                {(() => {
                  const milestones = (activeCampaign.rechargeMilestones || []).slice(0, 4);
                  const maxPts = Math.max(
                    1000,
                    milestones[milestones.length - 1]?.requiredPoints || 150000
                  );
                  const trackPct = Math.min(100, Math.round((myPoints / maxPts) * 100));

                  return (
                    <div className="p-3 rounded-xl bg-black/45 border border-amber-400/40 space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-black">
                        <span className="text-amber-200 uppercase tracking-wider">
                          Milestone Progress Track (LV0 – LV4)
                        </span>
                        <span className="font-mono text-emerald-300 tabular-nums">
                          My Score: {myPoints.toLocaleString()} Pts
                        </span>
                      </div>

                      {/* Horizontal LV0 - LV4 Node Bar */}
                      <div className="relative pt-2 pb-1">
                        <div className="w-full h-2.5 rounded-full bg-black/70 border border-white/15 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-400 via-amber-300 to-amber-500 transition-all duration-500"
                            style={{ width: `${trackPct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 text-[9.5px] font-black flex items-center justify-center border border-amber-200 shadow">
                              LV0
                            </span>
                            <span className="text-[9px] font-mono text-white/70 mt-0.5 tabular-nums">
                              0
                            </span>
                          </div>

                          {milestones.map((m) => {
                            const reached = myPoints >= m.requiredPoints;
                            return (
                              <div key={m.level} className="flex flex-col items-center">
                                <span
                                  className={`w-7 h-7 rounded-full text-[9.5px] font-black flex items-center justify-center border shadow transition ${
                                    reached
                                      ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-white'
                                      : 'bg-black/70 text-white/60 border-white/20'
                                  }`}
                                >
                                  {m.label}
                                </span>
                                <span className="text-[9px] font-mono text-amber-200 mt-0.5 tabular-nums">
                                  {m.requiredPoints.toLocaleString()}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* LV1 - LV4 Milestone Reward Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {milestones.map((m) => {
                          const mKey = `milestone_lv${m.level}`;
                          const reached = myPoints >= m.requiredPoints;
                          const isClaimed = claimedSet.has(`${activeCampaign.id}:${mKey}`);
                          const multiplier = rechargeOfferTab === 'special' ? 1.25 : 1;
                          const displayCoins = Math.round(
                            Number(m.reward.coins || 0) * multiplier
                          );
                          const displayDiamonds = Math.round(
                            Number(m.reward.diamonds || 0) * multiplier
                          );

                          return (
                            <div
                              key={m.level}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                                reached
                                  ? 'bg-emerald-950/60 border-amber-400/70'
                                  : 'bg-black/40 border-white/15'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarWithFrame
                                  avatarUrl={
                                    currentUser?.avatar ||
                                    makeAvatarSvgDataUri(m.label, `7835000${m.level}`)
                                  }
                                  name={m.label}
                                  size="sm"
                                  frameId={m.reward.frameId || 'vip_frame'}
                                  showBadge={false}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.2 rounded bg-amber-400 text-amber-950 text-[9px] font-black">
                                      {m.label}
                                    </span>
                                    <span className="text-xs font-black text-white truncate">
                                      {m.title}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-amber-200 font-bold truncate tabular-nums">
                                    {displayCoins > 0
                                      ? `${displayCoins.toLocaleString()} Coins • `
                                      : ''}
                                    {displayDiamonds > 0
                                      ? `${displayDiamonds.toLocaleString()} 💎 • `
                                      : ''}
                                    {m.reward.frameName || `VIP ${m.reward.vipDays}d`}
                                  </div>
                                  <div className="text-[9.5px] font-mono text-white/65 tabular-nums">
                                    Req: {m.requiredPoints.toLocaleString()} Pts
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!reached || isClaimed || claimingKey === mKey}
                                onClick={() =>
                                  handleClaimReward(mKey, {
                                    ...m.reward,
                                    coins: displayCoins,
                                    diamonds: displayDiamonds,
                                  })
                                }
                                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black whitespace-nowrap cursor-pointer transition ${
                                  isClaimed
                                    ? 'bg-emerald-600/40 text-emerald-200 border border-emerald-400/40'
                                    : reached
                                    ? `bg-gradient-to-r ${theme.buttonGradient} shadow`
                                    : 'bg-white/10 text-white/45 border border-white/10 cursor-not-allowed'
                                }`}
                              >
                                {isClaimed ? 'Claimed ✓' : reached ? `Claim ${m.label}` : 'Locked'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 4. REAL-TIME TOP 3 CROWN PODIUM & TOP 20 LEADERBOARD ━━━━━━━━━━━━━━━━━━━━ */}
            {(activeCampaign.templateType !== 'couple_journey' ||
              coupleSubTab === 'ranking') && (
              <div
                className={`p-3.5 rounded-2xl bg-gradient-to-b ${theme.cardBg} border ${theme.borderClass} shadow-xl space-y-4`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-300" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-200">
                      {activeCampaign.templateType === 'couple_journey'
                        ? 'Live Couple Ranking (Top 3 & Top 20)'
                        : activeCampaign.templateType === 'luxury_recharge'
                        ? 'Live Recharge Ranking (Top 3 & Top 20)'
                        : activeCampaign.templateType === 'room_party'
                        ? 'Live Room Party Ranking (Top 3 & Top 20)'
                        : 'Live Gifting Leaderboard (Top 3 & Top 20)'}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>Real-Time IDs</span>
                  </span>
                </div>

                {/* TOP 3 CROWN PODIUM */}
                <div className="grid grid-cols-3 gap-2 items-end pt-3 pb-1">
                  {/* RANK 2 (LEFT) */}
                  <div className="p-2.5 rounded-2xl bg-black/45 border border-slate-300/60 flex flex-col items-center text-center relative">
                    <div className="-mt-5 mb-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-slate-200 to-slate-400 text-slate-950 text-[9.5px] font-black shadow">
                      TOP 2
                    </div>
                    <AvatarWithFrame
                      avatarUrl={
                        top2?.avatar ||
                        makeAvatarSvgDataUri(top2?.name || 'Rank 2', top2?.uniqueId || '78350002')
                      }
                      name={top2?.name || 'Waiting'}
                      size="md"
                      frameId={
                        top2?.avatarFrame || activeCampaign.winnerPrizes.rank2.frameId || 'vip_frame'
                      }
                      showBadge={false}
                    />
                    <div className="text-xs font-black text-white truncate w-full mt-1.5">
                      {top2?.name || 'Open Slot'}
                    </div>
                    <div className="text-[9.5px] font-mono font-bold text-slate-300 tabular-nums">
                      ID: {top2?.uniqueId || '7835----'}
                    </div>
                    <div className="mt-1 px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-mono font-black text-amber-300 tabular-nums">
                      {Number(top2?.points || 0).toLocaleString()}
                    </div>
                  </div>

                  {/* RANK 1 (CENTER ELEVATED) */}
                  <div
                    className={`p-3 rounded-2xl bg-gradient-to-b from-amber-500/30 via-black/60 to-black/75 border-2 border-amber-300 flex flex-col items-center text-center relative -translate-y-2 ${theme.podiumGlow}`}
                  >
                    <div className="-mt-6 mb-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 text-amber-950 text-[10px] font-black flex items-center gap-1 shadow-lg">
                      <Crown className="w-3 h-3 fill-amber-950" />
                      <span>NO.1 CHAMPION</span>
                    </div>
                    <AvatarWithFrame
                      avatarUrl={
                        top1?.avatar ||
                        makeAvatarSvgDataUri(top1?.name || 'Rank 1', top1?.uniqueId || '78350001')
                      }
                      name={top1?.name || 'Waiting'}
                      size="lg"
                      frameId={
                        top1?.avatarFrame || activeCampaign.winnerPrizes.rank1.frameId || 'emp_frame'
                      }
                      showBadge={false}
                    />
                    <div className="text-xs font-black text-amber-200 truncate w-full mt-1.5">
                      {top1?.name || 'Open Slot'}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-amber-100/90 tabular-nums">
                      ID: {top1?.uniqueId || '78350001'}
                    </div>
                    {top1?.partnerName && (
                      <div className="text-[9px] font-bold text-pink-200 truncate w-full">
                        ❤️ w/ {top1.partnerName}
                      </div>
                    )}
                    <div className="mt-1 px-2.5 py-0.5 rounded-md bg-amber-400/25 border border-amber-300/50 text-[11px] font-mono font-black text-amber-200 tabular-nums">
                      {Number(top1?.points || 0).toLocaleString()}
                    </div>
                  </div>

                  {/* RANK 3 (RIGHT) */}
                  <div className="p-2.5 rounded-2xl bg-black/45 border border-orange-400/60 flex flex-col items-center text-center relative">
                    <div className="-mt-5 mb-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-600 to-orange-500 text-white text-[9.5px] font-black shadow">
                      TOP 3
                    </div>
                    <AvatarWithFrame
                      avatarUrl={
                        top3?.avatar ||
                        makeAvatarSvgDataUri(top3?.name || 'Rank 3', top3?.uniqueId || '78350003')
                      }
                      name={top3?.name || 'Waiting'}
                      size="md"
                      frameId={
                        top3?.avatarFrame || activeCampaign.winnerPrizes.rank3.frameId || 'vip_frame'
                      }
                      showBadge={false}
                    />
                    <div className="text-xs font-black text-white truncate w-full mt-1.5">
                      {top3?.name || 'Open Slot'}
                    </div>
                    <div className="text-[9.5px] font-mono font-bold text-orange-200 tabular-nums">
                      ID: {top3?.uniqueId || '7835----'}
                    </div>
                    <div className="mt-1 px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-mono font-black text-amber-300 tabular-nums">
                      {Number(top3?.points || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* TOP 4 - TOP 20 LIST */}
                <div className="space-y-1.5 pt-1">
                  {top4To20.length === 0 ? (
                    <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-center text-[11px] text-white/70">
                      Send designated Event Gifts or recharge to climb into the Top 20 Leaderboard!
                    </div>
                  ) : (
                    top4To20.map((item, idx) => {
                      const rankNum = idx + 4;
                      const isMe = currentUser?.id === item.uid;
                      return (
                        <div
                          key={item.uid}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                            isMe
                              ? 'bg-amber-500/20 border-amber-300'
                              : 'bg-black/40 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 text-center font-mono text-xs font-black text-amber-200 tabular-nums shrink-0">
                              #{rankNum}
                            </span>
                            <AvatarWithFrame
                              avatarUrl={
                                item.avatar || makeAvatarSvgDataUri(item.name, item.uniqueId)
                              }
                              name={item.name}
                              size="sm"
                              frameId={item.avatarFrame}
                              showBadge={false}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{item.name}</span>
                                {item.partnerName && (
                                  <span className="text-[10px] text-pink-300 truncate">
                                    ❤️ {item.partnerName}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-white/75 tabular-nums">
                                ID: {item.uniqueId}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono font-black text-amber-300 tabular-nums">
                              {Number(item.points || 0).toLocaleString()}
                            </div>
                            <div className="text-[9.5px] text-white/60">
                              {item.secondaryLabel || 'Event Pts'}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ STICKY "MY RANK" BOTTOM BAR & INSTANT "CLAIM REWARD" BUTTON ━━━━━━━━━━━━━━━━━━━━ */}
        <div
          className={`absolute bottom-0 inset-x-0 z-30 px-3.5 py-2.5 bg-black/90 backdrop-blur-xl border-t-2 ${theme.borderClass} flex items-center justify-between gap-2.5 shadow-[0_-10px_30px_rgba(0,0,0,0.8)]`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-300/50 text-center shrink-0">
              <div className="text-[8.5px] font-black uppercase text-amber-200 leading-none">
                My Rank
              </div>
              <div className="text-xs font-mono font-black text-white tabular-nums mt-0.5">
                {myRankNumber ? `#${myRankNumber}` : 'Unranked'}
              </div>
            </div>

            <AvatarWithFrame
              avatarUrl={
                currentUser?.avatar ||
                makeAvatarSvgDataUri(currentUser?.name || 'You', currentUser?.uniqueId || '78350001')
              }
              name={currentUser?.name || 'You'}
              size="sm"
              frameId={currentUser?.activeAvatarFrame || currentUser?.avatarFrame}
              showBadge={false}
            />

            <div className="min-w-0">
              <div className="text-xs font-black text-white truncate">
                {currentUser?.name || 'Chatzo User'}
              </div>
              <div className="text-[10px] font-mono font-bold text-amber-300 tabular-nums truncate">
                ID: {currentUser?.uniqueId || '78350001'} • {myPoints.toLocaleString()} Pts
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isPrimaryAlreadyClaimed || claimingKey !== null}
            onClick={() => handleClaimReward(primaryClaim.key, primaryClaim.reward)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-black whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
              isPrimaryAlreadyClaimed
                ? 'bg-emerald-600/35 border border-emerald-400/50 text-emerald-200'
                : `bg-gradient-to-r ${theme.buttonGradient} shadow-[0_0_20px_rgba(245,158,11,0.5)] active:scale-95`
            }`}
          >
            {isPrimaryAlreadyClaimed ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Reward Claimed</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{primaryClaim.label}</span>
              </>
            )}
          </button>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ RULES MODAL DRAWER ━━━━━━━━━━━━━━━━━━━━ */}
        {isRulesModalOpen && (
          <div
            className="fixed inset-0 z-[240] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsRulesModalOpen(false)}
          >
            <div
              className={`w-full max-w-md rounded-2xl bg-gradient-to-b ${theme.cardBg} border-2 ${theme.borderClass} p-4 space-y-3 text-white shadow-2xl`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <h4 className="text-sm font-black">Official Event Rules &amp; Schedule</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRulesModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-white/90 whitespace-pre-line leading-relaxed max-h-72 overflow-y-auto space-y-2">
                {activeCampaign.rulesText}
              </div>

              <div className="p-2.5 rounded-xl bg-black/40 border border-white/15 text-[11px] font-mono text-amber-200 space-y-1">
                <div>Start (GMT+5.5): {activeCampaign.startDateTimeIst.replace('T', ' ')}</div>
                <div>End (GMT+5.5): {activeCampaign.endDateTimeIst.replace('T', ' ')}</div>
              </div>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━ COUPLE JOURNEY "+ FIND PARTNER" MODAL ━━━━━━━━━━━━━━━━━━━━ */}
        {isFindPartnerOpen && (
          <div
            className="fixed inset-0 z-[240] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsFindPartnerOpen(false)}
          >
            <div
              className={`w-full max-w-md rounded-2xl bg-gradient-to-b ${theme.cardBg} border-2 ${theme.borderClass} p-4 space-y-3 text-white shadow-2xl`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-pink-300 fill-pink-400" />
                  <h4 className="text-sm font-black">Find Couple Partner (8-Digit ID)</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFindPartnerOpen(false)}
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-white/60 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={partnerSearchQuery}
                  onChange={(e) => setPartnerSearchQuery(e.target.value)}
                  placeholder="Search by Name or 8-digit ID (7835xxxx)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/45 border border-white/20 text-xs text-white placeholder-white/50 outline-none focus:border-pink-300"
                />
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {partnerCandidates.map((u) => {
                  const uId =
                    u.uniqueId && /^7835\d{4}$/.test(u.uniqueId) ? u.uniqueId : '78351008';
                  return (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-xl bg-black/40 border border-white/15 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarWithFrame
                          avatarUrl={u.avatar || makeAvatarSvgDataUri(u.name, uId)}
                          name={u.name}
                          size="sm"
                          frameId={u.activeAvatarFrame || u.avatarFrame}
                          showBadge={false}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{u.name}</div>
                          <div className="text-[10px] font-mono text-pink-200 tabular-nums">
                            ID: {uId}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (!currentUser) return;
                          soundEngine.playClick();
                          const res = await sendCoupleEventLikeOrPair({
                            eventId: activeCampaign.id,
                            currentUser,
                            targetUser: {
                              uid: u.id,
                              uniqueId: uId,
                              name: u.name,
                              avatar: u.avatar || '',
                            },
                            pointsToAdd: 1000,
                          });
                          setIsFindPartnerOpen(false);
                          if (res.paired) {
                            showToast(`Mutual Match! Paired with ${u.name} (${uId}) ❤️`, 'success');
                          } else {
                            setCoupleSubTab('i_like');
                            showToast(
                              `Sent Couple Like & Partner Invite to ${u.name} (${uId})!`,
                              'success'
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-[10.5px] font-black flex items-center gap-1 shadow cursor-pointer shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send Like &amp; Pair</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Entry Effect Fullscreen Video Preview */}
        {previewEntrance && (
          <div onClick={(e) => e.stopPropagation()}>
            <VipEntranceOverlay
              entrance={previewEntrance}
              onDismiss={() => setPreviewEntrance(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
};
