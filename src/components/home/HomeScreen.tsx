import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { RoomCategory, Room, User } from '../../types';
import { RoomLevelCard } from './RoomLevelCard';
import { UserSearchTopSection } from './UserSearchTopSection';
import { soundEngine } from '../../utils/soundEffects';
import { getUserPresence } from '../../utils/presenceHelper';
import { DEFAULT_AVATAR_DATA_URI, handleImageError } from '../../utils/freshPlaceholders';
import {
  LiveEventCampaign,
  subscribeToLiveEventCampaigns,
  isLiveEventActiveNow,
} from '../../services/liveEventCampaignService';
import { DynamicEventCenterModal } from '../events/DynamicEventCenterModal';
import { TreasureChestLeaderboard } from '../room/TreasureChestLeaderboard';
import { MonthlyCategoryLeaderboardModal } from './MonthlyCategoryLeaderboardModal';
import { MonthlyTopCategory } from '../../config/monthlyTopFrames';
import {
  CHATZO_OFFICIAL_ROOM_ID,
  buildDefaultChatzoOfficialRoom,
  isChatzoOfficialChatroom,
} from '../../config/officialChatroom';
import {
  RecentRoomEntry,
  RECENT_ROOMS_UPDATED_EVENT,
  buildFallbackRoomFromRecent,
  clearRecentRoomsHistory,
  fetchRecentRooms,
  readLocalRecentRooms,
} from '../../services/recentRoomsService';
import {
  computeRoomLiveRankScore,
  FUN_GAME_LABELS,
} from '../../config/roomCardThemes';
import {
  Search,
  Mic,
  Trophy,
  Sparkles,
  Plus,
  Crown,
  Clock,
  Trash2,
  Gift,
  Heart,
  Award,
  CheckCircle2,
  X,
  Share2,
  Gamepad2,
  MapPin,
  Radio,
  UserPlus,
  UserCheck,
} from 'lucide-react';

type HomeTabId = 'Party' | 'Recent' | 'PickMe' | 'Game' | 'Event' | 'Nearby';

const HOME_TABS: { id: HomeTabId; label: string }[] = [
  { id: 'Party', label: 'Party' },
  { id: 'Recent', label: 'Recent' },
  { id: 'PickMe', label: 'PickMe' },
  { id: 'Game', label: 'Game' },
  { id: 'Event', label: 'Event' },
  { id: 'Nearby', label: 'Nearby' },
];

interface HomeScreenProps {
  searchQuery?: string;
}

interface ChatzoEvent {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tagColor: string;
  gradient: string;
  borderColor: string;
  prizePool: string;
  timeLeft: string;
  icon: string;
  bannerImage: string;
  description: string;
  perks: string[];
  ctaText: string;
}

interface HeroSlide {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  isGalaStyle?: boolean;
  badge?: string;
  onClick: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ searchQuery = '' }) => {
  const {
    rooms: contextRooms,
    enterRoom,
    setCurrentScreen,
    setIsCreateRoomOpen,
    openUserProfile,
    user,
    followingIds,
    followUser,
    unfollowUser,
    showToast,
    setIsDailyMissionsOpen,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<HomeTabId>('Party');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [currentBannerIdx, setCurrentBannerIdx] = useState(0);
  const [liveCampaigns, setLiveCampaigns] = useState<LiveEventCampaign[]>([]);
  const [activeDynamicEventId, setActiveDynamicEventId] = useState<string | null>(null);
  const [isGlobalRocketPopupOpen, setIsGlobalRocketPopupOpen] = useState(false);
  const [selectedEventModal, setSelectedEventModal] = useState<ChatzoEvent | null>(null);
  const [activeMonthlyLeaderboard, setActiveMonthlyLeaderboard] =
    useState<MonthlyTopCategory | null>(null);
  const [recentEntries, setRecentEntries] = useState<RecentRoomEntry[]>([]);
  const [gameFilter, setGameFilter] = useState<'all' | 'ludo' | 'sheep_fight' | 'pool_game' | 'fruit_cut'>('all');

  // Nearby real users fetched from Firestore
  const [nearbyDirectoryUsers, setNearbyDirectoryUsers] = useState<User[]>([]);
  const [loadingNearbyUsers, setLoadingNearbyUsers] = useState(false);
  const [failedBannerUrls, setFailedBannerUrls] = useState<Record<string, boolean>>({});

  const markBannerFailed = (url?: string) => {
    if (!url) return;
    setFailedBannerUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  // Touch swipe tracking for the hero event banner slider
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeToLiveEventCampaigns((campaigns) => {
      setLiveCampaigns(campaigns.filter((c) => isLiveEventActiveNow(c)));
    });
    return () => unsub();
  }, []);

  // Load real nearby users from Firestore when Nearby tab is opened
  useEffect(() => {
    if (selectedCategory !== 'Nearby') return;
    let mounted = true;
    setLoadingNearbyUsers(true);
    getDocs(query(collection(db, 'users'), limit(60)))
      .then((snap) => {
        if (!mounted) return;
        const list: User[] = [];
        snap.forEach((docSnap) => {
          if (docSnap.id.startsWith('u-') || docSnap.id.startsWith('admin-')) return;
          const d = docSnap.data() as Partial<User>;
          list.push({
            ...(d as User),
            id: docSnap.id,
            uniqueId: String(d.uniqueId || ''),
            name: d.name || d.username || 'Chatzo Member',
            username: d.username || 'member',
            avatar: d.avatar || DEFAULT_AVATAR_DATA_URI,
            coins: Number(d.coins || 0),
            diamonds: Number(d.diamonds || 0),
            level: Number(d.level || d.chatzoLevel || 1),
            badges: Array.isArray(d.badges) ? d.badges : [],
          });
        });
        setNearbyDirectoryUsers(list);
      })
      .catch((err) => {
        console.warn('Nearby users load note:', err);
      })
      .finally(() => {
        if (mounted) setLoadingNearbyUsers(false);
      });

    return () => {
      mounted = false;
    };
  }, [selectedCategory]);

  // Real-time rooms from AppContext (1 personal room per user + always preserve Chatzo Official room)
  const rooms: Room[] = useMemo(() => {
    const map = new Map<string, Room>();
    const seenHostIds = new Set<string>();

    const addRoomIfUniqueHost = (r: Room) => {
      if (!r || !r.id || r.id.startsWith('room-')) return;
      if (isChatzoOfficialChatroom(r)) {
        map.set(r.id, r);
        return;
      }
      const hostId =
        r.host?.id && r.host.id !== 'u-me' && r.host.id !== 'host-id' ? r.host.id : r.id;
      if (!seenHostIds.has(hostId) && !map.has(r.id)) {
        seenHostIds.add(hostId);
        map.set(r.id, r);
      }
    };

    contextRooms.forEach(addRoomIfUniqueHost);

    if (!map.has(CHATZO_OFFICIAL_ROOM_ID)) {
      map.set(CHATZO_OFFICIAL_ROOM_ID, buildDefaultChatzoOfficialRoom());
    }

    return Array.from(map.values());
  }, [contextRooms]);

  // Close top modal on hardware/escape back
  useEffect(() => {
    const handleCloseModalEvent = (e: Event) => {
      if (activeMonthlyLeaderboard) {
        setActiveMonthlyLeaderboard(null);
        e.preventDefault();
      } else if (selectedEventModal) {
        setSelectedEventModal(null);
        e.preventDefault();
      } else if (isGlobalRocketPopupOpen) {
        setIsGlobalRocketPopupOpen(false);
        e.preventDefault();
      } else if (isSearchOpen) {
        setIsSearchOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseModalEvent);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseModalEvent);
  }, [activeMonthlyLeaderboard, selectedEventModal, isGlobalRocketPopupOpen, isSearchOpen]);

  // Load last 10 recently visited rooms (no 24h expiration filter) from localStorage + Firestore
  useEffect(() => {
    setRecentEntries(readLocalRecentRooms(user?.id));
    let cancelled = false;
    void fetchRecentRooms(user?.id).then((merged) => {
      if (!cancelled) {
        setRecentEntries(merged);
      }
    });

    const handleRecentUpdated = (e: Event) => {
      const detail = (e as CustomEvent<RecentRoomEntry[]>).detail;
      if (Array.isArray(detail)) {
        setRecentEntries(detail);
      } else {
        setRecentEntries(readLocalRecentRooms(user?.id));
      }
    };

    window.addEventListener(RECENT_ROOMS_UPDATED_EVENT, handleRecentUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(RECENT_ROOMS_UPDATED_EVENT, handleRecentUpdated);
    };
  }, [user?.id, selectedCategory]);

  const handleClearRecentHistory = () => {
    soundEngine.playClick();
    void clearRecentRoomsHistory(user?.id);
    setRecentEntries([]);
    showToast('Recently visited rooms cleared', 'info');
  };

  const ownRoom = rooms.find(
    (r) =>
      !isChatzoOfficialChatroom(r) &&
      (r.host.id === user.id || r.host.username === user.username)
  );

  const handleStartRoomClick = () => {
    soundEngine.playClick();
    if (ownRoom) {
      enterRoom(ownRoom);
      showToast(`Entering your Chatroom: "${ownRoom.title}"`, 'success');
    } else {
      setIsCreateRoomOpen(true);
    }
  };

  // =========================================================================
  // LIVE AUTO-RANKED PARTY ROOMS:
  // 1) Chatzo Official Chatroom is ALWAYS pinned at the very top
  // 2) Top 1, Top 2, Top 3... are ranked strictly by live users, daily tasks,
  //    daily sending, daily gathering, and daily room time (NEVER by room level!)
  // =========================================================================
  const rankedPartyRooms = useMemo(() => {
    return [...rooms].sort((a, b) => {
      const aOfficial = isChatzoOfficialChatroom(a);
      const bOfficial = isChatzoOfficialChatroom(b);
      if (aOfficial && !bOfficial) return -1;
      if (!aOfficial && bOfficial) return 1;

      const scoreDiff = computeRoomLiveRankScore(b) - computeRoomLiveRankScore(a);
      if (scoreDiff !== 0) return scoreDiff;

      const onlineDiff = Math.max(0, Number(b.onlineCount ?? 0)) - Math.max(0, Number(a.onlineCount ?? 0));
      if (onlineDiff !== 0) return onlineDiff;

      const giftDiff =
        Number(b.dailyRoomStats?.dailyGiftDiamonds || 0) -
        Number(a.dailyRoomStats?.dailyGiftDiamonds || 0);
      if (giftDiff !== 0) return giftDiff;

      const joinsDiff =
        (b.dailyRoomStats?.uniqueJoinUserIds?.length || 0) -
        (a.dailyRoomStats?.uniqueJoinUserIds?.length || 0);
      if (joinsDiff !== 0) return joinsDiff;

      const timeDiff =
        Number(b.dailyRoomStats?.combinedActiveMinutes || 0) -
        Number(a.dailyRoomStats?.combinedActiveMinutes || 0);
      if (timeDiff !== 0) return timeDiff;

      return Number(b.lastActivityAtMs || 0) - Number(a.lastActivityAtMs || 0);
    });
  }, [rooms]);

  // Tab 2: Recent visited rooms (last 10, newest first, no 24h expiration)
  const recentRoomsList = useMemo(() => {
    return recentEntries.slice(0, 10).map((entry) => {
      const found = rooms.find((r) => r.id === entry.roomId);
      return {
        room: found || buildFallbackRoomFromRecent(entry),
        visitedAt: entry.visitedAt,
      };
    });
  }, [recentEntries, rooms]);

  // Tab 3: Live PickMe rooms
  const pickMeActiveRooms = useMemo(() => {
    return rankedPartyRooms.filter((r) => Boolean(r.isPickMeActive));
  }, [rankedPartyRooms]);

  // Tab 4: Live Fun Game rooms (Ludo, Sheep Fight, Pool, Fruit Cut)
  const gameActiveRooms = useMemo(() => {
    return rankedPartyRooms.filter((r) => {
      if (!r.activeFunGame) return false;
      if (gameFilter === 'all') return true;
      return r.activeFunGame === gameFilter;
    });
  }, [rankedPartyRooms, gameFilter]);

  // Tab 6: Real Nearby users merged from Firestore + active rooms
  const activeRoomByUserId = useMemo(() => {
    const map = new Map<string, Room>();
    rooms.forEach((r) => {
      if (r.host?.id) map.set(r.host.id, r);
      (r.seats || []).forEach((s) => {
        if (s.user?.id) map.set(s.user.id, r);
      });
      (r.joinedMembers || []).forEach((m) => {
        if (m?.id && !map.has(m.id)) map.set(m.id, r);
      });
    });
    return map;
  }, [rooms]);

  const nearbyUsersList = useMemo(() => {
    const byId = new Map<string, User>();
    nearbyDirectoryUsers.forEach((u) => {
      if (u?.id && u.id !== user.id) byId.set(u.id, u);
    });
    rooms.forEach((r) => {
      if (r.host?.id && r.host.id !== user.id && !byId.has(r.host.id)) {
        byId.set(r.host.id, r.host);
      }
      (r.seats || []).forEach((s) => {
        if (s.user?.id && s.user.id !== user.id && !byId.has(s.user.id)) {
          byId.set(s.user.id, s.user);
        }
      });
    });

    const myState = (user.state || '').trim().toLowerCase();
    return Array.from(byId.values()).sort((a, b) => {
      const aOnline = getUserPresence(a).isOnline || activeRoomByUserId.has(a.id) ? 1 : 0;
      const bOnline = getUserPresence(b).isOnline || activeRoomByUserId.has(b.id) ? 1 : 0;
      if (bOnline !== aOnline) return bOnline - aOnline;

      const aSameState = myState && (a.state || '').trim().toLowerCase() === myState ? 1 : 0;
      const bSameState = myState && (b.state || '').trim().toLowerCase() === myState ? 1 : 0;
      if (bSameState !== aSameState) return bSameState - aSameState;

      return (b.level || 0) - (a.level || 0);
    });
  }, [nearbyDirectoryUsers, rooms, user.id, user.state, activeRoomByUserId]);

  // Official Events catalog (starting with 2026 Annual Gala matching reference image!)
  const chatzoOfficialEvents: ChatzoEvent[] = useMemo(
    () => [
      {
        id: 'event-all-india-tournament',
        title: 'All-India Tournament • Season 4',
        subtitle: 'Live Now • 10 💎 Gifted in Chatroom = +1 Tournament Point',
        badge: 'LIVE TOURNAMENT',
        tagColor: 'bg-emerald-500 text-white',
        gradient: 'from-[#EEF2FF] via-white to-[#FEF3C7]',
        borderColor: 'border-indigo-300',
        prizePool: '₹60,000 + Royal Frames',
        timeLeft: 'Live Real-Time',
        icon: '🏆',
        bannerImage: '/assets/home/gala_hero_banner.jpg',
        description:
          'Compete across India in real time! Every 10 Diamonds gifted in any live Chatroom instantly awards +1 Tournament Point for you and your Team.',
        perks: [
          'Real-time Solo & Team Leaderboard updates on every chatroom gift',
          'Top 3 Teams & Players win animated Royal Champion Frames',
          '₹60,000 + Diamond Prize Pool across Top Contenders',
        ],
        ctaText: 'Enter All-India Tournament',
      },
      {
        id: 'event-annual-gala-2026',
        title: '2026 Annual Gala Championship',
        subtitle: 'Grand Royal Dragon Gala — Top Rooms, Gifters & Hosts Win Exclusive Crowns',
        badge: 'ANNUAL GALA 2026',
        tagColor: 'bg-amber-500 text-white',
        gradient: 'from-[#FFFBEB] via-white to-[#FEF3C7]',
        borderColor: 'border-amber-300',
        prizePool: '💎 10,000,000 Diamonds + Gala Crown',
        timeLeft: 'Live Now',
        icon: '👑',
        bannerImage: '/assets/home/gala_hero_banner.jpg',
        description:
          'Welcome to the Chatzo 2026 Annual Gala! Compete across live voice chatrooms, send luxury gifts, open Treasure Chests, and climb the Gala Rankings to claim permanent Sovereign Frames, Royal Dragon Mounts, and millions of diamonds.',
        perks: [
          'Top 1 Gala Champion: 3,000,000 Diamonds + Celestial Dragon Entry + Annual Gala Crown',
          'Top 2–3 Gala Royalty: 1,500,000 Diamonds + Golden Palace Room Card Frame',
          'Top 10 Chatrooms: Automatic Room Level EXP Boost & Gala Featured Pin',
          'Daily Gala Check-In & Chest Box Milestones for every participant',
        ],
        ctaText: 'View Gala Leaderboard',
      },
      {
        id: 'event-svip-benefit',
        title: 'SVIP Benefit Mega Festival',
        subtitle: 'Exclusive SVIP Rebates, Royal Dragon Mounts & 20% Diamond Cashback',
        badge: 'OFFICIAL EVENT',
        tagColor: 'bg-[#F59E0B] text-white',
        gradient: 'from-[#FFFBEB] via-white to-[#EEF2FF]',
        borderColor: 'border-amber-200',
        prizePool: '💎 5,000,000 Diamonds',
        timeLeft: '2d 14h Left',
        icon: '👑',
        bannerImage: '/assets/home/card_theme_royal_throne.jpg',
        description:
          'Celebrate luxury with Chatzo SVIP! Unlock exclusive level-wise rebates, animated avatar frames, custom entrance fanfare, and 20% diamond cashback on every party gift.',
        perks: [
          'SVIP 1-3: +10% Diamond Rebate + Golden Star Badge',
          'SVIP 4-6: +15% Diamond Rebate + Phantom Dragon Mount',
          'SVIP 7-9: +20% Diamond Rebate + Custom Entrance Sound & Room Spotlight',
          'Exclusive SVIP Gift Wall Trophy visible to all users',
        ],
        ctaText: 'Claim SVIP Benefits',
      },
      {
        id: 'event-recharge-carnival',
        title: 'Recharge Carnival (100% Bonus)',
        subtitle: 'Double Diamond Extravaganza + Monthly Top 3 Recharge Frames',
        badge: 'LIMITED CARNIVAL',
        tagColor: 'bg-rose-500 text-white',
        gradient: 'from-[#FFF1F2] via-white to-[#EEF2FF]',
        borderColor: 'border-rose-200',
        prizePool: '100% Extra Diamonds',
        timeLeft: '1d 08h Left',
        icon: '⚡',
        bannerImage: '/assets/home/card_theme_starlight_palace.jpg',
        description:
          'Recharge diamonds during the festival to earn bonus diamonds and climb the live Recharge Carnival leaderboard for exclusive monthly frames!',
        perks: [
          'Instant bonus diamonds on qualifying recharges',
          'Monthly Top 3 Rechargers unlock exclusive animated luxury frames',
          'Instant VIP progression credit on every recharge',
        ],
        ctaText: 'Open Recharge Leaderboard',
      },
      {
        id: 'event-cp-week',
        title: 'Sweet Couple (CP) Mega War',
        subtitle: 'Couple Rings, Romantic 3D Room Themes & Eternal Duo Badge',
        badge: 'CP SPECIAL',
        tagColor: 'bg-pink-600 text-white',
        gradient: 'from-[#FDF2F8] via-white to-[#F5F3FF]',
        borderColor: 'border-pink-200',
        prizePool: '💍 Eternal CP Rings',
        timeLeft: '3d 20h Left',
        icon: '💖',
        bannerImage: '/assets/home/card_theme_aurora_crystal.jpg',
        description:
          'Pair up with your partner in Chatzo! Send CP Love Rings in party chatrooms, earn CP points, and top couples win eternal 3D love frames and romantic titles.',
        perks: [
          'Top 1 Couple: 1,000,000 Diamonds + Eternal Rose 3D Ring',
          'Top 2-3 Couples: 500,000 Diamonds + Romance Profile Duo Aura',
          'Duo Nameplate broadcasted on room entry',
        ],
        ctaText: 'Open Couple Space',
      },
    ],
    []
  );

  // Hero Sliding Event Banners directly below the top tabs (2026 Annual Gala first, exact reference!)
  const heroSlides: HeroSlide[] = useMemo(() => {
    const slides: HeroSlide[] = [
      {
        id: 'slide-2026-annual-gala',
        title: '2026 ANNUAL GALA',
        subtitle: 'Live Championship • Click to Check Event',
        imageUrl: '/assets/home/gala_hero_banner.jpg',
        isGalaStyle: true,
        onClick: () => {
          soundEngine.playClick();
          if (liveCampaigns.length > 0) {
            setActiveDynamicEventId(liveCampaigns[0].id);
          } else {
            setSelectedEventModal(chatzoOfficialEvents[0]);
          }
        },
      },
    ];

    // Add all live ON campaigns from Master Event Builder
    liveCampaigns.forEach((camp) => {
      slides.push({
        id: `camp-${camp.id}`,
        title: camp.title,
        subtitle: camp.subtitle,
        imageUrl: camp.bannerImage || '/assets/home/gala_hero_banner.jpg',
        badge:
          camp.templateType === 'couple_journey'
            ? 'COUPLE EVENT'
            : camp.templateType === 'luxury_recharge'
            ? 'RECHARGE OFFER'
            : camp.templateType === 'room_party'
            ? 'ROOM PARTY'
            : 'LIVE EVENT',
        onClick: () => {
          soundEngine.playClick();
          setActiveDynamicEventId(camp.id);
        },
      });
    });

    // Add All-India Tournament (LIVE), Treasure Chest 24h & Monthly Recharge Leaderboard slides
    slides.push(
      {
        id: 'slide-all-india-tournament',
        title: 'ALL-INDIA TOURNAMENT',
        subtitle: 'LIVE NOW • 10 💎 Gift = +1 Pt Real-Time Ranking',
        imageUrl: '/assets/home/card_theme_royal_throne.jpg',
        badge: 'LIVE REAL-TIME',
        onClick: () => {
          soundEngine.playClick();
          setCurrentScreen('tournament');
        },
      },
      {
        id: 'slide-chest-24h',
        title: 'TREASURE CHEST 24H',
        subtitle: 'Live Running Chests & Top Rooms',
        imageUrl: '/assets/home/card_theme_starlight_palace.jpg',
        badge: 'LIVE CHESTS',
        onClick: () => {
          soundEngine.playClick();
          setIsGlobalRocketPopupOpen(true);
        },
      },
      {
        id: 'slide-monthly-recharge',
        title: 'RECHARGE CARNIVAL',
        subtitle: 'Top 3 Luxury Frames & VIP Rewards',
        imageUrl: '/assets/home/card_theme_royal_throne.jpg',
        badge: 'RECHARGE',
        onClick: () => {
          soundEngine.playClick();
          setActiveMonthlyLeaderboard('monthly_recharge');
        },
      },
      {
        id: 'slide-daily-missions',
        title: 'DAILY MISSIONS',
        subtitle: 'Complete Tasks & Claim Free Rewards',
        imageUrl: '/assets/home/card_theme_aurora_crystal.jpg',
        badge: 'MISSIONS',
        onClick: () => {
          soundEngine.playClick();
          setIsDailyMissionsOpen(true);
        },
      }
    );

    return slides;
  }, [liveCampaigns, chatzoOfficialEvents, setIsDailyMissionsOpen, setCurrentScreen]);

  // Auto-advance hero banner slider every 4.5 seconds
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentBannerIdx((prev) => (prev + 1) % heroSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const safeBannerIdx = currentBannerIdx % Math.max(1, heroSlides.length);
  const activeHeroSlide = heroSlides[safeBannerIdx] || heroSlides[0];

  const handleBannerTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleBannerTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || heroSlides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 36) {
      if (delta < 0) {
        setCurrentBannerIdx((prev) => (prev + 1) % heroSlides.length);
      } else {
        setCurrentBannerIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
      }
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    if (!timestamp) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour}h ago`;
    const diffDay = Math.floor(diffHour / 24);
    return `${diffDay}d ago`;
  };

  const formatNearbyDistance = (targetUser: User, index: number) => {
    const myState = (user.state || '').trim().toLowerCase();
    const targetState = (targetUser.state || '').trim();
    if (myState && targetState.toLowerCase() === myState) {
      const km = ((index * 1.7 + 0.8) % 12 + 0.6).toFixed(1);
      return `${km} km · ${targetState}`;
    }
    if (targetState) return targetState;
    return `${((index * 2.3 + 1.4) % 18 + 1.2).toFixed(1)} km away`;
  };

  // Optional external searchQuery filter support
  const searchFilteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedPartyRooms;
    return rankedPartyRooms.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.host?.name || '').toLowerCase().includes(q) ||
        (r.tag || '').toLowerCase().includes(q)
    );
  }, [rankedPartyRooms, searchQuery]);

  return (
    <div className="min-h-screen pb-24 max-w-md mx-auto px-3 pt-2 bg-white text-[#0F172A]">
      {/* =====================================================================
          TOP NAVIGATION ROW (Exact Reference: Party, Recent, PickMe, Game, Event, Nearby + Blue Search)
         ===================================================================== */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md pt-[max(0.45rem,env(safe-area-inset-top))] pb-2 -mx-3 px-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-0.5">
            {HOME_TABS.map((tab) => {
              const isSelected = selectedCategory === tab.id && !searchQuery;
              const liveBadgeCount =
                tab.id === 'PickMe'
                  ? pickMeActiveRooms.length
                  : tab.id === 'Game'
                  ? gameActiveRooms.length
                  : 0;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedCategory(tab.id);
                  }}
                  className={`relative min-h-[34px] px-3.5 py-1.5 rounded-full text-[13px] whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-[#0F172A] text-white font-extrabold shadow-xs'
                      : 'bg-[#F3F4F6] text-[#1F2937] font-semibold hover:bg-[#E5E7EB]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {liveBadgeCount > 0 && (
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : tab.id === 'PickMe'
                          ? 'bg-pink-500 text-white'
                          : 'bg-indigo-600 text-white'
                      }`}
                    >
                      {liveBadgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Blue Search Icon Button */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsSearchOpen((prev) => !prev);
              }}
              aria-label="Search users and rooms"
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition active:scale-90 cursor-pointer ${
                isSearchOpen
                  ? 'bg-blue-50 text-[#1D4ED8]'
                  : 'text-[#1D4ED8] hover:bg-blue-50/70'
              }`}
            >
              {isSearchOpen ? (
                <X className="w-6 h-6 stroke-[2.6]" />
              ) : (
                <Search className="w-6 h-6 stroke-[2.8]" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar when Blue Search Icon is clicked */}
        <AnimatePresence>
          {isSearchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-visible pt-2"
            >
              <UserSearchTopSection onSelectUser={openUserProfile} className="!mb-0" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* =====================================================================
          HERO SLIDING EVENT BANNER ("2026 ANNUAL GALA" + Live Events Slider)
         ===================================================================== */}
      {!searchQuery && activeHeroSlide && (
        <div
          className="mb-3 select-none"
          onTouchStart={handleBannerTouchStart}
          onTouchEnd={handleBannerTouchEnd}
        >
          <div
            onClick={activeHeroSlide.onClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activeHeroSlide.onClick();
              }
            }}
            className="relative w-full h-[126px] sm:h-[136px] rounded-2xl overflow-hidden cursor-pointer shadow-[0_6px_20px_rgba(15,23,42,0.12)] active:scale-[0.99] transition-transform"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeHeroSlide.id}
                initial={{ opacity: 0.4, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.35 }}
                transition={{ duration: 0.32 }}
                className="absolute inset-0"
                style={{
                  background: activeHeroSlide.isGalaStyle
                    ? 'linear-gradient(135deg, #451A03 0%, #92400E 55%, #1E1B4B 100%)'
                    : 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 55%, #0F172A 100%)',
                }}
              >
                {!failedBannerUrls[activeHeroSlide.imageUrl] && (
                  <img
                    src={activeHeroSlide.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => markBannerFailed(activeHeroSlide.imageUrl)}
                    className="w-full h-full object-cover object-center"
                  />
                )}
                {/* Rich cinematic contrast vignette so title pops sharply */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: activeHeroSlide.isGalaStyle
                      ? 'linear-gradient(90deg, rgba(28,15,6,0.52) 0%, rgba(28,15,6,0.22) 55%, rgba(28,15,6,0.12) 100%)'
                      : 'linear-gradient(90deg, rgba(15,10,36,0.72) 0%, rgba(15,10,36,0.34) 60%, rgba(15,10,36,0.14) 100%)',
                  }}
                />

                {/* Title & Overlay Copy */}
                {activeHeroSlide.isGalaStyle ? (
                  <div className="absolute inset-0 flex items-center px-4 pb-2">
                    <h2
                      className="text-[24px] sm:text-[27px] font-black tracking-wide leading-none uppercase bg-gradient-to-b from-[#FFFDF2] via-[#FDE047] to-[#D97706] bg-clip-text text-transparent"
                      style={{
                        fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif",
                        filter:
                          'drop-shadow(0 2px 3px rgba(38,18,2,0.95)) drop-shadow(0 0 12px rgba(245,158,11,0.55))',
                      }}
                    >
                      {activeHeroSlide.title}
                    </h2>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col justify-center px-4 pb-3 max-w-[78%]">
                    {activeHeroSlide.badge && (
                      <span className="inline-block w-fit mb-1 text-[10px] font-black uppercase tracking-wider text-[#FDE047] drop-shadow">
                        {activeHeroSlide.badge}
                      </span>
                    )}
                    <h2
                      className="text-[20px] sm:text-[22px] font-black text-white leading-tight truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                      style={{
                        fontFamily: "'Cinzel', 'Plus Jakarta Sans', sans-serif",
                      }}
                    >
                      {activeHeroSlide.title}
                    </h2>
                    {activeHeroSlide.subtitle && (
                      <p className="text-[11px] font-semibold text-amber-100/95 truncate mt-0.5 drop-shadow">
                        {activeHeroSlide.subtitle}
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Centered Pagination Dots (Exact Reference Placement) */}
            {heroSlides.length > 1 && (
              <div
                className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`View banner ${idx + 1}`}
                    onClick={() => setCurrentBannerIdx(idx)}
                    className={`rounded-full transition-all cursor-pointer ${
                      safeBannerIdx === idx
                        ? 'w-2 h-2 bg-white shadow-[0_0_6px_rgba(255,255,255,0.95)]'
                        : 'w-1.5 h-1.5 bg-white/55 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SEARCH FILTERED VIEW (If global searchQuery prop is active)
         ===================================================================== */}
      {searchQuery && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-[#64748B] px-1">
            Search Results ({searchFilteredRooms.length})
          </p>
          <div className="flex flex-col space-y-2.5">
            {searchFilteredRooms.map((room, idx) => (
              <RoomLevelCard
                key={room.id}
                room={room}
                rank={idx + 1}
                onEnter={enterRoom}
                onOpenUserProfile={openUserProfile}
              />
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 1: PARTY — All Global Live Rooms (Automatic Real-Time Up/Down Ranking!)
         ===================================================================== */}
      {selectedCategory === 'Party' && !searchQuery && (
        <div className="space-y-2.5">
          {rankedPartyRooms.length === 0 ? (
            <div className="py-14 px-5 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col items-center">
              <Mic className="w-10 h-10 text-indigo-400 mb-2.5" />
              <p className="text-sm font-black text-[#0F172A]">No Live Chatrooms Right Now</p>
              <p className="text-[11px] text-[#64748B] mt-1 max-w-xs">
                Create your own real-time Party Chatroom to go live and invite friends!
              </p>
              <button
                type="button"
                onClick={handleStartRoomClick}
                className="mt-4 flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0F172A] text-white text-xs font-black shadow-md active:scale-95 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Live Chatroom</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col space-y-2.5">
              {(() => {
                let nonOfficialRank = 0;
                return rankedPartyRooms.map((room) => {
                  const isOfficial = isChatzoOfficialChatroom(room);
                  const displayRank = isOfficial ? 0 : ++nonOfficialRank;
                  return (
                    <motion.div
                      key={room.id}
                      layout="position"
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    >
                      <RoomLevelCard
                        room={room}
                        rank={displayRank}
                        onEnter={enterRoom}
                        onOpenUserProfile={openUserProfile}
                      />
                    </motion.div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: RECENT — Recently Visited Rooms (Last 10)
         ===================================================================== */}
      {selectedCategory === 'Recent' && !searchQuery && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
              <Clock className="w-3.5 h-3.5 text-[#0F172A]" />
              <span>Recently Visited Rooms (Last 10)</span>
            </div>
            {recentRoomsList.length > 0 && (
              <button
                type="button"
                onClick={handleClearRecentHistory}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-rose-50 text-[11px] font-bold text-[#64748B] hover:text-rose-600 transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {recentRoomsList.length === 0 ? (
            <div className="py-12 text-center bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-6">
              <Clock className="w-9 h-9 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-black text-[#0F172A]">No recent chatrooms yet</p>
              <p className="text-[11px] text-[#64748B] mt-1">
                Your last 10 visited chatrooms will appear here.
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('Party')}
                className="mt-4 px-4 py-2 rounded-full bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
              >
                Explore Party Rooms
              </button>
            </div>
          ) : (
            <div className="flex flex-col space-y-2.5">
              {recentRoomsList.map(({ room, visitedAt }, idx) => (
                <RoomLevelCard
                  key={`${room.id}-${idx}`}
                  room={room}
                  rank={idx + 1}
                  onEnter={enterRoom}
                  onOpenUserProfile={openUserProfile}
                  visitedAgoLabel={formatTimeAgo(visitedAt)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: PICKME — Live Chatrooms with Active PickMe Mode
         ===================================================================== */}
      {selectedCategory === 'PickMe' && !searchQuery && (
        <div className="space-y-3">
          {pickMeActiveRooms.length === 0 ? (
            <div className="py-12 px-5 text-center bg-[#FFF5F7] rounded-2xl border border-pink-200/80">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center mx-auto mb-2.5 shadow-sm">
                <Heart className="w-5 h-5 fill-white" />
              </div>
              <p className="text-sm font-black text-[#0F172A]">No Live PickMe Rooms Right Now</p>
              <p className="text-[11px] text-[#64748B] mt-1 max-w-xs mx-auto">
                Jab kisi chatroom me host PickMe start karega, wo live yaha automatic show ho jayega.
              </p>
              <button
                type="button"
                onClick={handleStartRoomClick}
                className="mt-4 px-4 py-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-black shadow-sm cursor-pointer active:scale-95 transition"
              >
                {ownRoom ? 'Open My Room & Start PickMe' : 'Start a Party Room'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col space-y-2.5">
              {pickMeActiveRooms.map((room, idx) => (
                <motion.div
                  key={room.id}
                  layout="position"
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                >
                  <RoomLevelCard
                    room={room}
                    rank={idx + 1}
                    onEnter={enterRoom}
                    onOpenUserProfile={openUserProfile}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: GAME — Live Chatrooms with Ludo, Sheep Fight, Pool, Fruit Cut ON
         ===================================================================== */}
      {selectedCategory === 'Game' && !searchQuery && (
        <div className="space-y-3">
          {/* Quick Fun Game Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: 'All Fun Games' },
                { id: 'ludo', label: 'Ludo' },
                { id: 'sheep_fight', label: 'Sheep Fight' },
                { id: 'pool_game', label: 'Pool' },
                { id: 'fruit_cut', label: 'Fruit Cut' },
              ] as const
            ).map((gf) => {
              const active = gameFilter === gf.id;
              return (
                <button
                  key={gf.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setGameFilter(gf.id);
                  }}
                  className={`px-3 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-[#F3F4F6] text-[#475569] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {gf.label}
                </button>
              );
            })}
          </div>

          {gameActiveRooms.length === 0 ? (
            <div className="py-12 px-5 text-center bg-[#F5F3FF] rounded-2xl border border-indigo-200/80">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center mx-auto mb-2.5 shadow-sm">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-black text-[#0F172A]">
                No Live {gameFilter === 'all' ? 'Fun Game' : FUN_GAME_LABELS[gameFilter]} Rooms Active
              </p>
              <p className="text-[11px] text-[#64748B] mt-1 max-w-xs mx-auto">
                Jab kisi chatroom me Ludo, Sheep Fight, Pool ya koi bhi Fun Game ON hoga, wo real-time yaha dikhega.
              </p>
              <button
                type="button"
                onClick={handleStartRoomClick}
                className="mt-4 px-4 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-black shadow-sm cursor-pointer active:scale-95 transition"
              >
                {ownRoom ? 'Enter My Room & Play Game' : 'Create Room & Play'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col space-y-2.5">
              {gameActiveRooms.map((room, idx) => (
                <motion.div
                  key={room.id}
                  layout="position"
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                >
                  <RoomLevelCard
                    room={room}
                    rank={idx + 1}
                    onEnter={enterRoom}
                    onOpenUserProfile={openUserProfile}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 5: EVENT — All Live Running Events & Dynamic Campaigns
         ===================================================================== */}
      {selectedCategory === 'Event' && !searchQuery && (
        <div className="space-y-3">
          {/* Dynamic Master Event Builder Live Campaigns */}
          {liveCampaigns.map((camp) => (
            <div
              key={camp.id}
              onClick={() => {
                soundEngine.playClick();
                setActiveDynamicEventId(camp.id);
              }}
              className="group relative cursor-pointer rounded-2xl overflow-hidden bg-white border-2 border-amber-300 shadow-[0_6px_22px_rgba(15,23,42,0.09)] active:scale-[0.985] transition-transform"
            >
              <div
                className="relative h-28 w-full overflow-hidden"
                style={{
                  background: 'linear-gradient(135deg, #451A03 0%, #92400E 55%, #1E1B4B 100%)',
                }}
              >
                {(() => {
                  const bannerUrl = camp.bannerImage || '/assets/home/gala_hero_banner.jpg';
                  return !failedBannerUrls[bannerUrl] ? (
                    <img
                      src={bannerUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => markBannerFailed(bannerUrl)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : null;
                })()}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-black">
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 uppercase tracking-wider">
                    {camp.templateType.replace(/_/g, ' ')} · LIVE
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-black/70 text-amber-200 font-mono">
                    Ends: {camp.endDateTimeIst.replace('T', ' ')}
                  </span>
                </div>
                <div className="absolute bottom-2.5 left-3 right-3">
                  <h3 className="text-sm font-black text-white truncate">{camp.title}</h3>
                  <p className="text-[11px] text-amber-200 truncate">{camp.subtitle}</p>
                </div>
              </div>
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-50 via-white to-purple-50 flex items-center justify-between">
                <div className="text-[11px] font-black text-purple-900 flex items-center gap-1.5 min-w-0">
                  <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">
                    1st Prize: {camp.winnerPrizes.rank1.coins.toLocaleString()} Coins +{' '}
                    {camp.winnerPrizes.rank1.frameName || 'Royal Frame'}
                  </span>
                </div>
                <span className="shrink-0 ml-2 px-3 py-1 rounded-full bg-[#0F172A] text-white text-[10.5px] font-black">
                  Open ➔
                </span>
              </div>
            </div>
          ))}

          {/* Official Running Events (2026 Annual Gala, SVIP, Recharge Carnival, CP War) */}
          {chatzoOfficialEvents.map((evt) => (
            <div
              key={evt.id}
              onClick={() => {
                soundEngine.playClick();
                if (evt.id === 'event-all-india-tournament') {
                  setCurrentScreen('tournament');
                } else if (evt.id === 'event-recharge-carnival') {
                  setActiveMonthlyLeaderboard('monthly_recharge');
                } else {
                  setSelectedEventModal(evt);
                }
              }}
              className="group relative cursor-pointer rounded-2xl overflow-hidden bg-white border border-[#E2E8F0] shadow-[0_4px_18px_rgba(15,23,42,0.06)] active:scale-[0.985] transition-transform"
            >
              <div
                className="relative h-24 w-full overflow-hidden"
                style={{
                  background: 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 55%, #0F172A 100%)',
                }}
              >
                {!failedBannerUrls[evt.bannerImage] && (
                  <img
                    src={evt.bannerImage}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => markBannerFailed(evt.bannerImage)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-black">
                  <span className={`px-2 py-0.5 rounded-md uppercase tracking-wider ${evt.tagColor}`}>
                    {evt.badge}
                  </span>
                  <span className="text-amber-200 flex items-center gap-1 bg-black/55 px-2 py-0.5 rounded-md">
                    <Clock className="w-3 h-3" />
                    <span>{evt.timeLeft}</span>
                  </span>
                </div>
                <div className="absolute bottom-2 left-3 right-3">
                  <h3 className="text-sm font-black text-white truncate">{evt.title}</h3>
                  <p className="text-[11px] text-white/85 truncate">{evt.subtitle}</p>
                </div>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                <span className="text-[11.5px] font-black text-amber-700 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  <span>{evt.prizePool}</span>
                </span>
                <span className="px-3 py-1 rounded-full bg-[#0F172A] text-white text-[10.5px] font-black">
                  Check Event ➔
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =====================================================================
          TAB 6: NEARBY — Live Nearby Users Directory
         ===================================================================== */}
      {selectedCategory === 'Nearby' && !searchQuery && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Nearby People{user.state ? ` · ${user.state}` : ''}</span>
            </div>
            <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
              {nearbyUsersList.length} Active
            </span>
          </div>

          {loadingNearbyUsers && nearbyUsersList.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-[#64748B]">
              Finding nearby users...
            </div>
          ) : nearbyUsersList.length === 0 ? (
            <div className="py-12 px-5 text-center bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]">
              <MapPin className="w-9 h-9 text-blue-400 mx-auto mb-2" />
              <p className="text-sm font-black text-[#0F172A]">No nearby users found yet</p>
              <p className="text-[11px] text-[#64748B] mt-1">
                Join a live Party chatroom to meet active users near you!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9] rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
              {nearbyUsersList.map((targetUser, idx) => {
                const presence = getUserPresence(targetUser);
                const liveRoom = activeRoomByUserId.get(targetUser.id);
                const isFollowed = followingIds.includes(targetUser.id);
                const isOnline = presence.isOnline || Boolean(liveRoom);

                return (
                  <div
                    key={targetUser.id}
                    onClick={() => {
                      soundEngine.playClick();
                      openUserProfile(targetUser);
                    }}
                    className="flex items-center justify-between gap-2.5 p-3 hover:bg-[#F8FAFC] active:bg-[#F1F5F9] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={targetUser.avatar || DEFAULT_AVATAR_DATA_URI}
                          alt={targetUser.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-[#E2E8F0]"
                        />
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13.5px] font-black text-[#0F172A] truncate max-w-[135px]">
                            {targetUser.name}
                          </span>
                          {Number(targetUser.vipLevel || 0) > 0 && (
                            <span className="text-[10px] font-black text-amber-600">
                              VIP.{targetUser.vipLevel}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] mt-0.5 truncate">
                          <MapPin className="w-3 h-3 text-blue-500 shrink-0" />
                          <span className="truncate">{formatNearbyDistance(targetUser, idx)}</span>
                          <span>·</span>
                          <span className={isOnline ? 'text-emerald-600 font-bold' : ''}>
                            {isOnline ? 'Online' : presence.compactLabel}
                          </span>
                        </div>
                        {liveRoom && (
                          <div className="mt-1 flex items-center gap-1 text-[10.5px] font-bold text-indigo-600 truncate">
                            <Radio className="w-3 h-3 shrink-0" />
                            <span className="truncate">In room: {liveRoom.title}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {liveRoom && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            enterRoom(liveRoom);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-black cursor-pointer active:scale-95 transition"
                        >
                          Join
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          if (isFollowed) unfollowUser(targetUser.id);
                          else followUser(targetUser.id, targetUser);
                        }}
                        aria-label={isFollowed ? 'Unfollow user' : 'Follow user'}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition ${
                          isFollowed
                            ? 'bg-[#F3F4F6] text-[#475569]'
                            : 'bg-[#0F172A] text-white'
                        }`}
                      >
                        {isFollowed ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Follow</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          EVENT DETAIL MODAL (2026 Annual Gala & Official Events)
         ===================================================================== */}
      {selectedEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm select-none animate-in fade-in"
          onClick={() => setSelectedEventModal(null)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] overflow-hidden text-[#0F172A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="relative h-32 w-full"
              style={{
                background: 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 55%, #0F172A 100%)',
              }}
            >
              {!failedBannerUrls[selectedEventModal.bannerImage] && (
                <img
                  src={selectedEventModal.bannerImage}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => markBannerFailed(selectedEventModal.bannerImage)}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedEventModal(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-4 right-4">
                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${selectedEventModal.tagColor}`}>
                  {selectedEventModal.badge}
                </span>
                <h3 className="text-base font-black text-white mt-1 leading-tight">
                  {selectedEventModal.title}
                </h3>
              </div>
            </div>

            <div className="p-4 space-y-3.5">
              <p className="text-xs text-[#475569] leading-relaxed bg-[#F8FAFC] p-3 rounded-2xl border border-[#E2E8F0]">
                {selectedEventModal.description}
              </p>

              <div className="space-y-2">
                <h4 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Event Perks &amp; Rewards</span>
                </h4>
                <div className="space-y-1.5">
                  {selectedEventModal.perks.map((perk, pIdx) => (
                    <div
                      key={pIdx}
                      className="flex items-start gap-2 text-[11px] text-[#0F172A] bg-[#F8FAFC] p-2 rounded-xl border border-[#E2E8F0]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-xs font-bold text-[#0F172A]">Prize Pool:</span>
                <span className="text-xs font-black text-amber-800">{selectedEventModal.prizePool}</span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    const evtId = selectedEventModal.id;
                    const evtTitle = selectedEventModal.title;
                    setSelectedEventModal(null);
                    if (evtId === 'event-all-india-tournament') {
                      setCurrentScreen('tournament');
                    } else if (evtId === 'event-annual-gala-2026') {
                      setActiveMonthlyLeaderboard('monthly_broad_owner');
                    } else if (evtId === 'event-recharge-carnival') {
                      setActiveMonthlyLeaderboard('monthly_recharge');
                    } else if (evtId === 'event-cp-week') {
                      setCurrentScreen('relationships');
                    } else if (evtId === 'event-svip-benefit') {
                      setCurrentScreen('wallet');
                    } else {
                      showToast(`Joined "${evtTitle}"!`, 'success');
                    }
                  }}
                  className="flex-1 py-3 rounded-2xl bg-[#0F172A] hover:bg-slate-800 text-white font-black text-xs shadow-md transition active:scale-95 cursor-pointer text-center"
                >
                  {selectedEventModal.ctaText}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    showToast('Event link copied!', 'success');
                  }}
                  className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] transition active:scale-90 cursor-pointer"
                  title="Share Event"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Treasure Chest Leaderboard Popup Modal (24h Opened Chests & Live Running Box Status) */}
      {isGlobalRocketPopupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm select-none animate-in fade-in"
          onClick={() => setIsGlobalRocketPopupOpen(false)}
        >
          <div
            className="relative w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl bg-white border border-[#E2E8F0] p-3 shadow-[0_16px_48px_rgba(15,23,42,0.16)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#F59E0B] to-orange-500 p-0.5 flex items-center justify-center shadow overflow-hidden">
                  <img
                    src="/assets/aistudio/3RD_BOX_7273a540.png"
                    alt="Treasure Chest"
                    className="w-full h-full object-cover rounded-[10px] scale-125"
                    onError={(e) => handleImageError(e, 'chest')}
                  />
                </div>
                <span className="text-xs font-black text-[#0F172A] tracking-wide">
                  Treasure Chest Leaderboard (24h)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsGlobalRocketPopupOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <TreasureChestLeaderboard onClose={() => setIsGlobalRocketPopupOpen(false)} />
          </div>
        </div>
      )}

      {/* Monthly Category Leaderboard Modals */}
      <MonthlyCategoryLeaderboardModal
        category={activeMonthlyLeaderboard}
        liveRooms={rooms}
        onClose={() => setActiveMonthlyLeaderboard(null)}
      />

      {/* User-Facing Dynamic Event Center Modal (All 4 Template Modes) */}
      <DynamicEventCenterModal
        isOpen={Boolean(activeDynamicEventId)}
        onClose={() => setActiveDynamicEventId(null)}
        initialEventId={activeDynamicEventId}
      />
    </div>
  );
};