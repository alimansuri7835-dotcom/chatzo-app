import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  X,
  Heart,
  Mic,
  MicOff,
  Share2,
  Music,
  Gift,
  UserPlus,
  ShoppingBag,
  LayoutGrid,
  MoreHorizontal,
  Cake,
  Sparkles,
  Trophy,
  Flame,
  Send,
  Volume2,
  VolumeX,
  Crown,
  Check,
  Search,
  Copy,
  Play,
  Pause,
  Dice5,
  RotateCcw,
  Sliders,
  Radio,
  Smile,
  QrCode,
  PartyPopper,
  MessageCircle,
  Gamepad2,
} from 'lucide-react';
import { BirthdayPartyDetails } from './BirthdayPartyApplyModal';
import { RoomAdminSettingsModal } from './RoomAdminSettingsModal';
import { RoomCoinGamesModal } from './RoomCoinGamesModal';
import { RoomGameHubModal, FunGameId } from './RoomGameHubModal';
import { LudoChatRoomView } from './LudoChatRoomView';
import {
  RoyalLudoLiveSession,
  LUDO_TURN_ORDER,
  subscribeRoomLudoSession,
  openOrJoinRoomLudoSession,
  closeRoomLudoSession,
} from '../../services/ludoLiveService';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';
import { ChatzoModuleGuard } from '../../utils/chatzoStabilityGuard';

interface BirthdayPartyRoomProps {
  isOpen: boolean;
  onClose: () => void;
  partyDetails: BirthdayPartyDetails;
  onUpdateDetails?: (newDetails: BirthdayPartyDetails) => void;
  onOpenApplyModal?: () => void;
}

interface BirthdaySeat {
  index: number;
  name: string;
  avatar: string;
  hearts: string;
  isMuted?: boolean;
  isOccupied: boolean;
  isCurrentUser?: boolean;
}

const INITIAL_SEATS: BirthdaySeat[] = [
  { index: 1, name: 'Rahul', avatar: PRESET_AVATAR_DATA_URIS[1], hearts: '54.2K', isOccupied: true },
  { index: 2, name: 'Neha', avatar: PRESET_AVATAR_DATA_URIS[0], hearts: '48.7K', isOccupied: true },
  { index: 3, name: 'Pooja', avatar: PRESET_AVATAR_DATA_URIS[2], hearts: '32.1K', isOccupied: true },
  { index: 4, name: 'Arjun', avatar: PRESET_AVATAR_DATA_URIS[3], hearts: '28.5K', isOccupied: true },
  { index: 5, name: 'Simran', avatar: PRESET_AVATAR_DATA_URIS[4], hearts: '18.9K', isOccupied: true },
  { index: 6, name: 'Ayaan', avatar: PRESET_AVATAR_DATA_URIS[5], hearts: '16.2K', isOccupied: true },
  { index: 7, name: 'Khushee', avatar: PRESET_AVATAR_DATA_URIS[6], hearts: '14.8K', isOccupied: true },
  { index: 8, name: 'Vikram', avatar: PRESET_AVATAR_DATA_URIS[7], hearts: '12.6K', isOccupied: true },
  { index: 9, name: 'Meera', avatar: PRESET_AVATAR_DATA_URIS[8], hearts: '10.5K', isOccupied: true },
  { index: 10, name: 'Rohan', avatar: PRESET_AVATAR_DATA_URIS[1], hearts: '9.8K', isOccupied: true },
  { index: 11, name: 'Tanvi', avatar: PRESET_AVATAR_DATA_URIS[0], hearts: '8.4K', isOccupied: true },
  { index: 12, name: 'Kunal', avatar: PRESET_AVATAR_DATA_URIS[3], hearts: '7.9K', isOccupied: true },
  { index: 13, name: 'Seat 13', avatar: '', hearts: '0', isOccupied: false },
  { index: 14, name: 'Seat 14', avatar: '', hearts: '0', isOccupied: false },
  { index: 15, name: 'Seat 15', avatar: '', hearts: '0', isOccupied: false },
  { index: 16, name: 'Seat 16', avatar: '', hearts: '0', isOccupied: false },
  { index: 17, name: 'Seat 17', avatar: '', hearts: '0', isOccupied: false },
  { index: 18, name: 'Seat 18', avatar: '', hearts: '0', isOccupied: false },
  { index: 19, name: 'Seat 19', avatar: '', hearts: '0', isOccupied: false },
  { index: 20, name: 'Seat 20', avatar: '', hearts: '0', isOccupied: false },
];

const BIRTHDAY_GIFTS = [
  { id: 'bg-1', name: 'Birthday Cake', price: 4000, icon: '🎂', category: 'Birthday Gifts' },
  { id: 'bg-2', name: 'Crown Cake', price: 9000, icon: '👑🎂', category: 'Birthday Gifts' },
  { id: 'bg-3', name: 'Balloon Party', price: 12000, icon: '🎈💖', category: 'Birthday Gifts' },
  { id: 'bg-4', name: 'Dream Castle', price: 25000, icon: '🏰✨', category: 'Birthday Gifts' },
  { id: 'bg-5', name: 'Love Fireworks', price: 35000, icon: '🎆❤️', category: 'Birthday Gifts' },
  { id: 'bg-6', name: 'Star Car', price: 45000, icon: '🏎️⭐', category: 'Birthday Gifts' },
];

const PRESET_WISHES = [
  '🎂 Happy Birthday to our beloved star! May all your wishes come true! ✨',
  '🎉 Wishing you endless joy, love & blessings on your royal celebration! 💖',
  '👑 Royal salute to the birthday queen/king! You make this room sparkle! 🎈',
  '🍰 Sweetest birthday wishes! Enjoy the grand celebration with cake & beats! 🎁',
  '❤️ Sending lots of love and happiness to the birthday star! Have a blast! 🌟',
];

const ONLINE_FRIENDS = [
  { id: 'f-1', name: 'Zoya Khan', avatar: PRESET_AVATAR_DATA_URIS[0], status: 'In Lobby' },
  { id: 'f-2', name: 'Dev Patel', avatar: PRESET_AVATAR_DATA_URIS[1], status: 'Listening' },
  { id: 'f-3', name: 'Ayesha Roy', avatar: PRESET_AVATAR_DATA_URIS[2], status: 'Online' },
  { id: 'f-4', name: 'Kabir Singh', avatar: PRESET_AVATAR_DATA_URIS[3], status: 'Online' },
];

export const BirthdayPartyRoom: React.FC<BirthdayPartyRoomProps> = ({
  isOpen,
  onClose,
  partyDetails,
  onOpenApplyModal,
}) => {
  const { user, showToast, liveGifts, spendCoins, awardGameWin } = useApp();

  // Room & Seats State
  const [seatCount, setSeatCount] = useState<8 | 12 | 16 | 20>(partyDetails.seatCapacity || 12);
  const [seats, setSeats] = useState<BirthdaySeat[]>(INITIAL_SEATS);
  const [selectedSeat, setSelectedSeat] = useState<BirthdaySeat | null>(null);

  // Bottom Icon Flow Modals
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showLuckyBagModal, setShowLuckyBagModal] = useState(false);
  const [showToolsModal, setShowToolsModal] = useState(false);
  const [showWishModal, setShowWishModal] = useState(false);
  const [isRoomAdminSettingsOpen, setIsRoomAdminSettingsOpen] = useState(false);
  const [isCoinGamesModalOpen, setIsCoinGamesModalOpen] = useState(false);
  const [isGameHubOpen, setIsGameHubOpen] = useState(false);
  const [liveLudoSession, setLiveLudoSession] = useState<RoyalLudoLiveSession | null>(null);
  const [dismissedLudoSessionId, setDismissedLudoSessionId] = useState<string | null>(null);
  const [, setActiveFunGame] = useState<FunGameId | null>(null);
  const [arcadeInitialTab, setArcadeInitialTab] = useState<'crazy_zoo' | 'animal' | 'rocket' | 'diamond_hunt' | 'slots' | 'dice' | 'wheel' | 'cards'>('diamond_hunt');

  const birthdayLudoRoomId = partyDetails.ticketId || 'birthday-party-room';
  const isBirthdayLudoHostOrAdmin = Boolean(
    user?.isAdmin ||
      user?.isOfficialAdmin ||
      user?.role === 'superadmin' ||
      user?.role === 'chatzo_official_admin' ||
      String(user?.uniqueId || '').trim() === '78350001' ||
      (partyDetails.starName &&
        String(partyDetails.starName).trim().toLowerCase() ===
          String(user?.name || '').trim().toLowerCase())
  );
  const isLudoModeOpen = Boolean(
    liveLudoSession?.isActive && dismissedLudoSessionId !== liveLudoSession.sessionId
  );

  // Atmosphere & Animations
  const [isFollowing, setIsFollowing] = useState(false);
  const [showEntranceAnimation, setShowEntranceAnimation] = useState(true);
  const [cakeCuttingActive, setCakeCuttingActive] = useState(false);
  const [showFireworksOverlay, setShowFireworksOverlay] = useState(false);
  const [selectedMultiplier, setSelectedMultiplier] = useState<number>(1);

  // Scores
  const [starCharisma, setStarCharisma] = useState(125600);
  const [roomHearts, setRoomHearts] = useState('12.8K');

  // Music Flow State
  const [isPlayingMusic, setIsPlayingMusic] = useState(true);
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const partySongs = [
    { title: 'Happy Birthday EDM Royal Remix', artist: 'DJ Chatzo Club', duration: '3:24' },
    { title: 'Celebration Confetti Beats', artist: 'Star Night Records', duration: '2:56' },
    { title: 'Birthday Acoustic Melody', artist: 'Acoustic Stars', duration: '3:12' },
  ];

  // Game Flow State
  const [diceNumber, setDiceNumber] = useState(6);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [luckySpinDegree, setLuckySpinDegree] = useState(0);
  const [isSpinningWheel, setIsSpinningWheel] = useState(false);

  // Lucky Bag Drop State
  const [roomLuckyCoins, setRoomLuckyCoins] = useState(15000);
  const [invitedFriends, setInvitedFriends] = useState<string[]>([]);

  // Combo card
  const [activeGiftCombo, setActiveGiftCombo] = useState<{
    sender: string;
    giftName: string;
    icon: string;
    count: number;
  } | null>({
    sender: 'Riya',
    giftName: 'Birthday Cake',
    icon: '🏰🎂',
    count: 1,
  });

  // Chat stream
  const [messages, setMessages] = useState<Array<{ id: string; level: number; user: string; text: string }>>([
    { id: '1', level: 35, user: 'Riya', text: 'Happy Birthday 🎂🎁' },
    { id: '2', level: 28, user: 'Sameer', text: 'Amazing room ❤️' },
    { id: '3', level: 22, user: 'Pooja', text: 'So beautiful 😍' },
    { id: '4', level: 30, user: 'Arjun', text: 'Happy Birthday Queen 👑' },
    { id: '5', level: 18, user: 'Simran', text: '❤️❤️❤️' },
  ]);
  const [chatInput, setChatInput] = useState('');

  // Floating ambient balloons
  const [balloons, setBalloons] = useState<Array<{ id: number; left: number; delay: number }>>([]);

  useEffect(() => {
    if (isOpen) {
      soundEngine.playVipEntranceFanfare('crown');
      setShowEntranceAnimation(true);
      const timer = setTimeout(() => setShowEntranceAnimation(false), 3800);

      const newBalloons = Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: Math.random() * 92 + 4,
        delay: Math.random() * 3.5,
      }));
      setBalloons(newBalloons);

      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !birthdayLudoRoomId) {
      setLiveLudoSession(null);
      setDismissedLudoSessionId(null);
      setActiveFunGame(null);
      return;
    }
    const unsub = subscribeRoomLudoSession(birthdayLudoRoomId, (sess) => {
      setLiveLudoSession(sess);
      if (!sess?.isActive) {
        setDismissedLudoSessionId(null);
      }
    });
    const unsubRoom = onSnapshot(
      doc(db, 'rooms', birthdayLudoRoomId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { activeFunGame?: FunGameId | null };
          setActiveFunGame(data?.activeFunGame ?? null);
        }
      },
      () => {}
    );
    return () => {
      unsub();
      unsubRoom();
    };
  }, [birthdayLudoRoomId, isOpen]);

  if (!isOpen) return null;

  // =========================================================================
  // ACTIONS & FLOW HANDLERS
  // =========================================================================

  // 1. Mic Flow
  const handleToggleMic = () => {
    soundEngine.playClick();
    const next = !isMicMuted;
    setIsMicMuted(next);
    showToast(next ? 'Microphone Muted 🔇' : 'Microphone Active 🎙️', next ? 'info' : 'success');
  };

  // 2. Chat Send
  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim()) return;

    soundEngine.playClick();
    const newMsg = {
      id: Date.now().toString(),
      level: user.level || 42,
      user: user.name,
      text: chatInput.trim(),
    };
    setMessages((prev) => [...prev.slice(-9), newMsg]);
    setChatInput('');
  };

  // 3. Gift Send Flow
  const handleSendBirthdayGift = (gift: any) => {
    soundEngine.playVipEntranceFanfare('crown');
    const price = gift.coinPrice || gift.diamondPrice || gift.price || 100;
    const totalGained = price * selectedMultiplier;
    setStarCharisma((prev) => prev + totalGained);

    showToast(
      `🎁 Sent ${gift.name} x${selectedMultiplier} (+${totalGained.toLocaleString()} hearts) to ${partyDetails.starName}!`,
      'success'
    );

    setActiveGiftCombo({
      sender: user.name,
      giftName: gift.name,
      icon: gift.icon || '🎁',
      count: (activeGiftCombo?.count || 1) + selectedMultiplier,
    });

    setMessages((prev) => [
      ...prev.slice(-9),
      {
        id: Date.now().toString(),
        level: user.level || 45,
        user: user.name,
        text: `Sent ${gift.name} ${gift.icon || '🎁'} x${selectedMultiplier} to Birthday Star! 🎉`,
      },
    ]);

    setShowFireworksOverlay(true);
    setTimeout(() => setShowFireworksOverlay(false), 2500);
  };

  // 4. Cake Cut Flow
  const handleCutCake = () => {
    soundEngine.playSuccess();
    setCakeCuttingActive(true);
    showToast(`🎂 Happy Birthday ${partyDetails.starName}! Cake ceremony started! 🍰✨`, 'success');
    setMessages((prev) => [
      ...prev.slice(-9),
      {
        id: Date.now().toString(),
        level: 50,
        user: 'Chatzo Birthday Bot',
        text: `🎂✨ Happy Birthday to our beloved ${partyDetails.starName}! Cake is served to everyone! 🎉🎈`,
      },
    ]);
    setTimeout(() => setCakeCuttingActive(false), 4000);
  };

  // 5. Dice Roll Game Flow
  const handleRollDice = () => {
    if (isRollingDice) return;
    soundEngine.playDiceRoll();
    setIsRollingDice(true);
    let count = 0;
    const interval = setInterval(() => {
      setDiceNumber(Math.floor(Math.random() * 6) + 1);
      count++;
      if (count > 8) {
        clearInterval(interval);
        const finalNum = Math.floor(Math.random() * 6) + 1;
        setDiceNumber(finalNum);
        setIsRollingDice(false);
        soundEngine.playCoinReward();
        showToast(`🎲 Rolled a ${finalNum}! +${finalNum * 100} Party Exp!`, 'success');
      }
    }, 80);
  };

  // 6. Lucky Spin Game Flow
  const handleSpinWheel = () => {
    if (isSpinningWheel) return;
    soundEngine.playSlotSpin();
    setIsSpinningWheel(true);
    const extraDeg = 1440 + Math.floor(Math.random() * 360);
    setLuckySpinDegree((prev) => prev + extraDeg);
    setTimeout(() => {
      setIsSpinningWheel(false);
      soundEngine.playMegaWinFanfare();
      showToast('🎡 Lucky Wheel Reward: 5,000 Birthday Diamonds & Crown Badge!', 'success');
    }, 3200);
  };

  // 7. Lucky Bag Drop & Grab Flow
  const handleDropLuckyBag = (coins: number) => {
    soundEngine.playCoinReward();
    setRoomLuckyCoins((prev) => prev + coins);
    showToast(`🧧 Dropped ${coins.toLocaleString()} Diamonds into the Party Lucky Bag!`, 'success');
    setMessages((prev) => [
      ...prev.slice(-9),
      {
        id: Date.now().toString(),
        level: user.level || 42,
        user: user.name,
        text: `🧧 Dropped a Lucky Bag of ${coins.toLocaleString()} Diamonds! Tap Bag to grab!`,
      },
    ]);
  };

  const handleGrabLuckyBag = () => {
    if (roomLuckyCoins <= 0) {
      showToast('Lucky bag is empty! Drop more diamonds to celebrate!', 'info');
      return;
    }
    soundEngine.playCoinReward();
    const won = Math.min(roomLuckyCoins, Math.floor(Math.random() * 800) + 200);
    setRoomLuckyCoins((prev) => Math.max(0, prev - won));
    showToast(`🎉 You grabbed ${won} Birthday Diamonds from the Lucky Bag!`, 'success');
  };

  // 8. Seat Action Flow: Take or Leave Round Seat
  const handleSeatClick = (seat: BirthdaySeat) => {
    soundEngine.playClick();
    setSelectedSeat(seat);
  };

  const handleTakeSeat = (seatIndex: number) => {
    soundEngine.playSuccess();
    setSeats((prev) =>
      prev.map((s) =>
        s.index === seatIndex
          ? {
              ...s,
              isOccupied: true,
              isCurrentUser: true,
              name: user.name,
              avatar: user.avatar,
              hearts: '1.2K',
            }
          : s.isCurrentUser
          ? { ...s, isOccupied: false, isCurrentUser: false, name: `Seat ${s.index}`, avatar: '' }
          : s
      )
    );
    showToast(`You took Round Seat NO.${seatIndex}! 🎙️`, 'success');
    setSelectedSeat(null);
  };

  const handleLeaveSeat = (seatIndex: number) => {
    soundEngine.playClick();
    setSeats((prev) =>
      prev.map((s) =>
        s.index === seatIndex
          ? { ...s, isOccupied: false, isCurrentUser: false, name: `Seat ${s.index}`, avatar: '' }
          : s
      )
    );
    showToast(`You left Round Seat NO.${seatIndex}`, 'info');
    setSelectedSeat(null);
  };

  // Sliced seats based on capacity (8, 12, 16, 20)
  const visibleSeats = seats.slice(0, seatCount);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#EEF2FF] via-[#F8FAFC] to-[#FDF2F8] text-[#0F172A] select-none overflow-hidden font-sans">
      {/* =======================================================================
          FIREWORKS & CELEBRATION FULLSCREEN OVERLAY
         ======================================================================= */}
      {showFireworksOverlay && (
        <div className="fixed inset-0 pointer-events-none z-70 flex items-center justify-center animate-in fade-in zoom-in duration-300">
          <div className="text-center space-y-2 bg-white/85 backdrop-blur-md px-6 py-4 rounded-3xl border border-amber-200 shadow-xl">
            <div className="text-7xl animate-bounce">🎆✨🎂✨🎆</div>
            <div className="text-xl font-black text-amber-600 uppercase tracking-widest">
              ROYAL BIRTHDAY GIFT!
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          ROYAL BIRTHDAY ENTRANCE OVERLAY
         ======================================================================= */}
      <AnimatePresence>
        {showEntranceAnimation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="fixed inset-0 z-60 pointer-events-none flex flex-col items-center justify-center p-6 bg-slate-900/45 backdrop-blur-md"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center space-y-3 bg-white/95 border border-[#E2E8F0] rounded-3xl px-8 py-6 shadow-[0_20px_50px_rgba(15,23,42,0.18)]"
            >
              <div className="relative inline-block">
                <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-amber-400 via-rose-500 to-pink-500 shadow-lg mx-auto">
                  <img
                    src={partyDetails.starAvatar}
                    alt={partyDetails.starName}
                    className="w-full h-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-3xl animate-bounce">
                  👑
                </div>
              </div>

              <div className="space-y-1">
                <span className="px-3 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs uppercase tracking-wider shadow-sm">
                  LUXURY BIRTHDAY PARTY
                </span>
                <h2 className="text-2xl font-black text-[#0F172A]">
                  Welcome to {partyDetails.title}!
                </h2>
                <p className="text-xs text-rose-600 font-bold">
                  {partyDetails.role}: {partyDetails.starName}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Ambient Balloons */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {balloons.map((b) => (
          <div
            key={b.id}
            className="absolute -bottom-10 text-2xl opacity-70 animate-bounce"
            style={{
              left: `${b.left}%`,
              animationDuration: `${3.5 + (b.id % 3)}s`,
              animationDelay: `${b.delay}s`,
            }}
          >
            🎈
          </div>
        ))}
      </div>

      {/* =======================================================================
          TOP BAR: HEADER & ROOM INFO
         ======================================================================= */}
      <div className="relative z-10 pt-2 pb-1.5 px-3 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="flex items-center justify-between">
          {/* Left: Avatar + Title + ID & Hearts */}
          <div className="flex items-center space-x-2">
            <div className="relative w-10 h-10 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 to-pink-500 shadow-sm">
              <img
                src={partyDetails.starAvatar}
                alt="Room"
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
              <span className="absolute -top-1 -right-1 text-xs">👑</span>
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h2 className="text-xs font-black text-[#0F172A] truncate max-w-[130px]">
                  {partyDetails.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsFollowing(!isFollowing)}
                  className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide transition active:scale-95 cursor-pointer ${
                    isFollowing
                      ? 'bg-[#EEF2FF] text-[#6366F1] border border-indigo-200'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
              <div className="flex items-center space-x-1.5 text-[9.5px] text-[#64748B] font-medium">
                <span>ID {partyDetails.ticketId?.replace('B-PARTY-', '') || '123456'}</span>
                <span>|</span>
                <span className="text-rose-500 flex items-center space-x-0.5 font-bold">
                  <span>💖</span>
                  <span>{roomHearts}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Top Audience Avatars + 1.2K Counter + Close Button */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center -space-x-1.5">
              {[
                PRESET_AVATAR_DATA_URIS[1],
                PRESET_AVATAR_DATA_URIS[0],
                PRESET_AVATAR_DATA_URIS[3],
              ].map((av, idx) => (
                <div
                  key={idx}
                  className="w-6 h-6 rounded-full border-2 border-white overflow-hidden shadow-xs"
                >
                  <img src={av} alt="Viewer" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
              ))}
            </div>
            <span className="text-[11px] font-black text-[#0F172A] tabular-nums">1.2K</span>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Room Category Tags & Ranking Row */}
        <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-[#E2E8F0] text-[9.5px]">
          <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 font-bold flex items-center space-x-1">
              <span>🎂</span>
              <span>Birthday</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-violet-200 text-[#8B5CF6] font-bold flex items-center space-x-1">
              <span>🎉</span>
              <span>Party</span>
            </span>
            <button
              type="button"
              onClick={() => setShowMusicModal(true)}
              className="px-2 py-0.5 rounded-full bg-[#EEF2FF] border border-indigo-200 text-[#6366F1] font-bold flex items-center space-x-1 hover:brightness-95 cursor-pointer"
            >
              <span>🎵</span>
              <span>Music: {isPlayingMusic ? 'Playing' : 'Paused'}</span>
            </button>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold flex items-center space-x-1">
              <span>🔥</span>
              <span>Top 50</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowToolsModal(true)}
            className="flex items-center space-x-1 text-amber-600 font-bold shrink-0 ml-2 hover:underline cursor-pointer"
          >
            <Trophy className="w-3 h-3 text-amber-500" />
            <span>Room Ranking</span>
          </button>
        </div>
      </div>

      {/* =======================================================================
          MAIN BODY: LUXURY BIRTHDAY STAGE + CENTER BIRTHDAY SEAT + ROUND SEATS
         ======================================================================= */}
      <div className="relative flex-1 overflow-y-auto no-scrollbar px-3 pt-1 pb-2 flex flex-col justify-between">
        <div className="relative flex flex-col items-center justify-center pt-0.5 pb-2">
          {/* Admin Seat Quick Indicator Pill (8, 12, 16, 20 Seats - No Level Limit) */}
          <div className="mb-2 flex items-center space-x-1 bg-white/95 border border-[#E2E8F0] rounded-full px-2.5 py-0.5 shadow-sm">
            <span className="text-[9px] font-black text-amber-600 uppercase">
              👑 Admin Seats:
            </span>
            {([8, 12, 16, 20] as const).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSeatCount(num);
                  showToast(`🪑 Set to ${num} Round Seats (No Level Limit)`, 'info');
                }}
                className={`px-1.5 py-0.2 rounded-md text-[9px] font-black transition cursor-pointer ${
                  seatCount === num
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {num}
              </button>
            ))}
          </div>

          {/* =====================================================================
              CENTER SEAT: ONLY FOR THE BIRTHDAY PERSON (AS PER PHOTO & BRIEF)
             ===================================================================== */}
          <div
            onClick={() => {
              soundEngine.playClick();
              showToast(`👑 ${partyDetails.role}: ${partyDetails.starName}! Tap Gift to send blessings!`, 'info');
            }}
            className="relative flex flex-col items-center z-20 cursor-pointer group hover:scale-105 transition-transform"
          >
            {/* Glowing Golden Crown above head */}
            <div className="text-3xl text-amber-500 -mb-1 animate-pulse">
              👑
            </div>

            {/* Center VIP Round Seat with Glowing Border & Ambient Pedestal */}
            <div className="relative w-20 h-20 rounded-full p-[3px] bg-gradient-to-tr from-amber-400 via-rose-500 to-pink-500 shadow-lg">
              <img
                src={partyDetails.starAvatar}
                alt={partyDetails.starName}
                className="w-full h-full rounded-full object-cover bg-white"
                referrerPolicy="no-referrer"
              />

              {/* Center Seat Mic Indicator */}
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#10B981] border-2 border-white flex items-center justify-center shadow-sm">
                <Mic className="w-3 h-3 text-white stroke-[3]" />
              </div>

              {/* VIP Star Ring Halo */}
              <div className="absolute -inset-1 rounded-full border-2 border-[#10B981]/50 pointer-events-none animate-ping opacity-40" />
            </div>

            {/* Birthday Queen / King Banner */}
            <div className="mt-1 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-sm">
              <span className="text-[10px] font-black text-white tracking-wide uppercase">
                {partyDetails.role}
              </span>
            </div>

            {/* Heart Charisma Score */}
            <div className="flex items-center space-x-1 text-[10px] font-black text-rose-600 mt-0.5 tabular-nums">
              <span>❤️</span>
              <span>{(starCharisma / 1000).toFixed(1)}K</span>
            </div>
          </div>

          {/* =====================================================================
              CENTER STAGE: GLOWING "Happy Birthday" SCRIPT & 3D CAKE
             ===================================================================== */}
          <div className="relative w-full max-w-xs text-center -mt-2">
            <h1
              className="text-2xl font-black italic tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600"
              style={{ fontFamily: 'Brush Script MT, cursive, sans-serif' }}
            >
              Happy Birthday
            </h1>

            {/* 3D Birthday Cake with Lit Candles */}
            <div
              onClick={handleCutCake}
              className="relative w-28 h-18 mx-auto -mt-1 flex items-center justify-center cursor-pointer transition hover:scale-105 active:scale-95"
              title="Tap to Cut Cake!"
            >
              <div className="text-5xl animate-pulse">
                🎂
              </div>
              {cakeCuttingActive && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/95 border border-amber-300 rounded-2xl shadow-md">
                  <span className="text-xs font-black text-amber-600 animate-bounce">
                    🎉 Cake Cut! 🍰
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* =====================================================================
              SURROUNDING ROUND SEATS (ROUND SEAT PE USER RHEGA - AS REQUESTED)
             ===================================================================== */}
          <div className="w-full mt-2">
            <LayoutGroup id={`birthday-seats-${partyDetails.starName || 'bday'}`}>
              <motion.div
                layout
                className={`grid gap-2.5 items-center justify-items-center ${
                  seatCount === 8
                    ? 'grid-cols-4'
                    : seatCount === 12
                    ? 'grid-cols-4 sm:grid-cols-6'
                    : seatCount === 16
                    ? 'grid-cols-4'
                    : 'grid-cols-5'
                }`}
              >
                {visibleSeats.map((s) => {
                  const isCurrent = s.isCurrentUser;
                  return (
                    <motion.div
                      key={s.index}
                      layout
                      transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                      onClick={() => handleSeatClick(s)}
                      className="flex flex-col items-center group cursor-pointer active:scale-95 transition"
                    >
                      {/* ROUND SEAT PEDESTAL WITH ILLUMINATED RING */}
                      <motion.div
                        layout
                        layoutId={s.isOccupied ? `bday-seat-avatar-${s.name}` : `bday-seat-empty-${s.index}`}
                        className={`relative w-12 h-12 rounded-full p-[2px] shadow-[0_4px_14px_rgba(15,23,42,0.08)] transition-transform group-hover:scale-105 bg-white ${
                          isCurrent
                            ? 'ring-2 ring-[#10B981]'
                            : s.isOccupied
                            ? 'bg-gradient-to-tr from-[#6366F1] via-pink-500 to-amber-400'
                            : 'border border-dashed border-[#CBD5E1]'
                        }`}
                      >
                        {/* Inside Round Seat: User Avatar or Empty Seat Slot */}
                        {s.isOccupied ? (
                          <img
                            src={s.avatar}
                            alt={s.name}
                            className="w-full h-full rounded-full object-cover bg-white"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center text-[#94A3B8] group-hover:text-[#6366F1]">
                            <span className="text-sm font-black">+</span>
                          </div>
                        )}

                        {/* Number Coin Badge on Top Left */}
                        <div className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-500 text-amber-950 text-[8px] font-black flex items-center justify-center shadow-xs border border-white">
                          {s.index}
                        </div>

                        {/* Mic Indicator Badge on Bottom Right */}
                        <div
                          className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center shadow-xs ${
                            s.isOccupied
                              ? isCurrent && isMicMuted
                                ? 'bg-rose-500 text-white'
                                : 'bg-[#10B981] text-white'
                              : 'bg-[#E2E8F0] text-[#94A3B8]'
                          }`}
                        >
                          {isCurrent && isMicMuted ? (
                            <MicOff className="w-2.5 h-2.5" />
                          ) : (
                            <Mic className="w-2.5 h-2.5 stroke-[2.5]" />
                          )}
                        </div>
                      </motion.div>

                      {/* Seat User Name */}
                      <motion.span
                        layout
                        className="text-[10px] font-bold text-[#0F172A] mt-1 max-w-[56px] truncate text-center"
                      >
                        {s.isOccupied ? s.name : 'Take Seat'}
                      </motion.span>

                      {/* Seat Charisma Hearts Count */}
                      <motion.div
                        layout
                        className="flex items-center space-x-0.5 text-[8.5px] font-black text-rose-500 tabular-nums"
                      >
                        <span>❤️</span>
                        <span>{s.hearts}</span>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </LayoutGroup>

            {liveLudoSession?.isActive && dismissedLudoSessionId === liveLudoSession.sessionId && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDismissedLudoSessionId(null);
                }}
                className="mt-2 w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2e1065] via-[#4c1d95] to-[#7e22ce] border border-amber-300/70 shadow-md flex items-center justify-between text-left cursor-pointer hover:brightness-110 transition"
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="text-sm animate-bounce">🎲</span>
                  <span className="text-[10px] font-black text-[#fde047] truncate">
                    Royal Ludo Live ({LUDO_TURN_ORDER.filter((c) => liveLudoSession.seats?.[c]?.occupantType === 'human').length}/4 Players)
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-300 text-[#1e0b36] text-[9px] font-black shrink-0">
                  Join Ludo
                </span>
              </button>
            )}
          </div>
        </div>

        {/* =======================================================================
            RIGHT-SIDE QUICK ACTION BUTTONS (Wish, Birthday Gift, Cake, Effects)
           ======================================================================= */}
        <div className="absolute right-2 top-28 flex flex-col space-y-3 z-30">
          {/* 1. Wish Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playSuccess();
              setShowWishModal(true);
            }}
            className="flex flex-col items-center group cursor-pointer active:scale-90 transition"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-pink-500 to-rose-500 p-0.5 shadow-md flex items-center justify-center border-2 border-white">
              <span className="text-base">💌</span>
            </div>
            <span className="text-[8.5px] font-black text-[#0F172A] mt-0.5">Wish</span>
          </button>

          {/* 2. Birthday Gift Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowGiftDrawer(true);
            }}
            className="flex flex-col items-center group cursor-pointer active:scale-90 transition"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 p-0.5 shadow-md flex items-center justify-center border-2 border-white">
              <span className="text-base">🎁</span>
            </div>
            <span className="text-[8.5px] font-black text-[#0F172A] mt-0.5">Gift</span>
          </button>

          {/* 3. Cake Button */}
          <button
            type="button"
            onClick={handleCutCake}
            className="flex flex-col items-center group cursor-pointer active:scale-90 transition"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] p-0.5 shadow-md flex items-center justify-center border-2 border-white">
              <span className="text-base">🎂</span>
            </div>
            <span className="text-[8.5px] font-black text-[#0F172A] mt-0.5">Cake</span>
          </button>

          {/* 4. Effects Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playVipEntranceFanfare('crown');
              setShowFireworksOverlay(true);
              setTimeout(() => setShowFireworksOverlay(false), 2500);
              showToast('🎆 Fireworks & Confetti burst launched!', 'success');
            }}
            className="flex flex-col items-center group cursor-pointer active:scale-90 transition"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-500 p-0.5 shadow-md flex items-center justify-center border-2 border-white">
              <span className="text-base">✨</span>
            </div>
            <span className="text-[8.5px] font-black text-[#0F172A] mt-0.5">Effects</span>
          </button>
        </div>

        {/* =======================================================================
            BOTTOM ROW: LIVE CHAT STREAM (LEFT) & GIFT COMBO CARD (RIGHT)
           ======================================================================= */}
        <div className="relative flex items-end justify-between gap-2 pt-2 pb-1 z-20">
          {/* Live Birthday Chat Messages with Star Level Badges */}
          <div className="flex-1 max-w-[220px] space-y-1 overflow-hidden pointer-events-auto">
            {messages.slice(-5).map((m) => (
              <div
                key={m.id}
                className="flex items-center space-x-1.5 text-[10.5px] bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full border border-[#E2E8F0] shadow-xs truncate"
              >
                <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-[8px] shrink-0">
                  ★ {m.level}
                </span>
                <span className="font-bold text-[#0F172A] shrink-0">{m.user}:</span>
                <span className="text-[#1E293B] truncate">{m.text}</span>
              </div>
            ))}
          </div>

          {/* Gift Combo Card */}
          {activeGiftCombo && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="p-2 rounded-2xl bg-white/95 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.08)] flex items-center space-x-2 shrink-0 pointer-events-auto"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-500 flex items-center justify-center text-2xl shadow-sm">
                {activeGiftCombo.icon}
              </div>
              <div>
                <p className="text-[9px] text-[#64748B] font-bold leading-tight">
                  {activeGiftCombo.sender} sent
                </p>
                <p className="text-[10.5px] font-black text-[#0F172A] leading-tight">
                  {activeGiftCombo.giftName}
                </p>
              </div>
              <span className="text-base font-black text-amber-500 italic pl-1">
                x{activeGiftCombo.count}
              </span>
            </motion.div>
          )}
        </div>
      </div>

      {/* =======================================================================
          BOTTOM ACTION BAR (MIC, SHARE, MUSIC, GAME, GIANT GIFT, INVITE, BAG, TOOLS)
         ======================================================================= */}
      <div className="relative z-30 px-3 py-2 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-1">
          {/* 1. Mic Button */}
          <button
            type="button"
            onClick={handleToggleMic}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                isMicMuted
                  ? 'bg-rose-50 border-rose-200 text-rose-500'
                  : 'bg-emerald-50 border-emerald-200 text-[#10B981]'
              }`}
            >
              {isMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 stroke-[2.5]" />}
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">{isMicMuted ? 'Muted' : 'Mic'}</span>
          </button>

          {/* 2. Share Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowShareModal(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center hover:bg-[#E2E8F0] text-[#0F172A]">
              <Share2 className="w-4 h-4" />
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">Share</span>
          </button>

          {/* 3. Music Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowMusicModal(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center hover:bg-[#E2E8F0] text-[#0F172A] relative">
              <Music className="w-4 h-4" />
              {isPlayingMusic && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#10B981] animate-ping" />
              )}
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">Music</span>
          </button>

          {/* 5. GIANT PINK & GOLD GIFT BUTTON */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowGiftDrawer(true);
            }}
            className="relative -mt-3 w-13 h-13 rounded-full bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 p-[2.5px] shadow-lg shadow-rose-500/25 flex items-center justify-center transition active:scale-90 hover:scale-105 cursor-pointer"
          >
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-pink-500 to-rose-600 flex items-center justify-center text-white">
              <Gift className="w-6 h-6 stroke-[2.5]" />
            </div>
          </button>

          {/* 6. Invite Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowInviteModal(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center hover:bg-[#E2E8F0] text-[#0F172A]">
              <UserPlus className="w-4 h-4" />
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">Invite</span>
          </button>

          {/* 7. Bag Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playCoinReward();
              setShowLuckyBagModal(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center hover:bg-[#E2E8F0] text-[#0F172A] relative">
              <ShoppingBag className="w-4 h-4" />
              {roomLuckyCoins > 0 && (
                <span className="absolute -top-1 -right-1 px-1 rounded-full bg-rose-500 text-white text-[7px] font-black">
                  HOT
                </span>
              )}
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">Bag</span>
          </button>

          {/* Games Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsGameHubOpen(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Gamepad2 className="w-4 h-4 text-white" />
            </div>
            <span className="text-[8.5px] mt-0.5 font-bold text-[#6366F1]">Games</span>
          </button>

          {/* 8. Tools Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowToolsModal(true);
            }}
            className="flex flex-col items-center text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center hover:bg-[#E2E8F0] text-[#0F172A]">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <span className="text-[8.5px] mt-0.5 font-semibold">Tools</span>
          </button>
        </div>

        {/* Inline Quick Chat Input */}
        <form onSubmit={handleSendChat} className="flex items-center space-x-2 mt-2 pt-1.5 border-t border-[#E2E8F0]">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={`Say Happy Birthday to @${partyDetails.starName}...`}
            className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-full px-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
          />
          <button
            type="submit"
            className="w-8 h-8 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center transition active:scale-90 cursor-pointer shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* =======================================================================
          MODAL 1: SHARE BIRTHDAY PARTY MODAL
         ======================================================================= */}
      <AnimatePresence>
        {showShareModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowShareModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <Share2 className="w-4 h-4 text-[#6366F1]" />
                  <span>Share Birthday Party</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
                <div className="w-12 h-12 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 to-pink-500 mx-auto">
                  <img
                    src={partyDetails.starAvatar}
                    alt={partyDetails.starName}
                    className="w-full h-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <h5 className="text-xs font-black text-[#0F172A]">{partyDetails.title}</h5>
                <p className="text-[10px] text-[#64748B]">
                  Invite friends to join {partyDetails.starName}&apos;s royal birthday stage!
                </p>
              </div>

              {/* Quick Copy Link */}
              <div className="flex items-center space-x-1.5 p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] truncate flex-1 font-mono">
                  https://chatzo.live/bday/{partyDetails.ticketId}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    navigator.clipboard?.writeText(`https://chatzo.live/bday/${partyDetails.ticketId}`);
                    showToast('Party invite link copied to clipboard! 📋', 'success');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-bold text-[10px] flex items-center space-x-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </button>
              </div>

              {/* Social Share Buttons */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    showToast('Sharing to WhatsApp! 📲', 'info');
                    setShowShareModal(false);
                  }}
                  className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    showToast('Sharing to Instagram Story! 📸', 'info');
                    setShowShareModal(false);
                  }}
                  className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-600 hover:bg-rose-100"
                >
                  Instagram
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess();
                    showToast('Direct Party Invite Sent! 💌', 'info');
                    setShowShareModal(false);
                  }}
                  className="p-2 rounded-xl bg-[#EEF2FF] border border-indigo-200 text-[10px] font-bold text-[#6366F1] hover:bg-indigo-100"
                >
                  Direct DM
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 2: INTERACTIVE MUSIC PLAYER MODAL
         ======================================================================= */}
      <AnimatePresence>
        {showMusicModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowMusicModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <Music className="w-4 h-4 text-[#6366F1]" />
                  <span>Birthday Party Music</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowMusicModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Now Playing Album Artwork & Equalizer */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] border border-[#E2E8F0] text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#6366F1] via-[#8B5CF6] to-pink-500 mx-auto flex items-center justify-center text-3xl shadow-md">
                  🎧
                </div>
                <h5 className="text-xs font-black text-[#0F172A]">
                  {partySongs[currentSongIndex].title}
                </h5>
                <p className="text-[10px] text-[#64748B]">{partySongs[currentSongIndex].artist}</p>

                {/* Animated Equalizer Bars */}
                <div className="flex items-center justify-center space-x-1 h-6 pt-1">
                  {[40, 80, 60, 100, 75, 90, 50, 85].map((h, i) => (
                    <div
                      key={i}
                      className="w-1 bg-gradient-to-t from-[#6366F1] to-[#8B5CF6] rounded-full transition-all duration-300"
                      style={{
                        height: isPlayingMusic ? `${h}%` : '20%',
                        animation: isPlayingMusic ? `bounce 0.6s infinite ${i * 0.1}s` : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Controls: Play/Pause, Next Track */}
              <div className="flex items-center justify-center space-x-4 py-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCurrentSongIndex((prev) => (prev === 0 ? partySongs.length - 1 : prev - 1));
                  }}
                  className="text-[#64748B] hover:text-[#0F172A] text-sm cursor-pointer"
                >
                  ⏮️
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsPlayingMusic(!isPlayingMusic);
                    showToast(isPlayingMusic ? 'Music Paused ⏸️' : 'Music Playing 🎵', 'info');
                  }}
                  className="w-12 h-12 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md shadow-indigo-500/20 cursor-pointer active:scale-95"
                >
                  {isPlayingMusic ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCurrentSongIndex((prev) => (prev + 1) % partySongs.length);
                  }}
                  className="text-[#64748B] hover:text-[#0F172A] text-sm cursor-pointer"
                >
                  ⏭️
                </button>
              </div>

              {/* Song List */}
              <div className="space-y-1 pt-1 max-h-32 overflow-y-auto no-scrollbar">
                {partySongs.map((s, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSongIndex(idx);
                      setIsPlayingMusic(true);
                    }}
                    className={`p-2 rounded-xl text-left flex items-center justify-between text-[10px] cursor-pointer transition ${
                      currentSongIndex === idx
                        ? 'bg-[#EEF2FF] border border-indigo-200 text-[#6366F1]'
                        : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#1E293B]'
                    }`}
                  >
                    <span className="font-bold truncate">{s.title}</span>
                    <span className="text-[9px] text-[#64748B] shrink-0 ml-2">{s.duration}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 4: EXCLUSIVE BIRTHDAY GIFTS DRAWER (WITH MULTIPLIER x1, x5, x10...)
         ======================================================================= */}
      <AnimatePresence>
        {showGiftDrawer && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 280 }}
            className="fixed inset-x-0 bottom-0 z-60 bg-white border-t border-[#E2E8F0] rounded-t-3xl p-4 shadow-[0_-10px_40px_rgba(15,23,42,0.14)]"
          >
            {/* Drawer Header Tabs */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  className="px-3 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-xs"
                >
                  🎂 Birthday Gifts
                </button>
                <button type="button" className="px-3 py-1 text-xs text-[#64748B] hover:text-[#0F172A] font-bold">
                  Popular
                </button>
                <button type="button" className="px-3 py-1 text-xs text-[#64748B] hover:text-[#0F172A] font-bold">
                  Luxury
                </button>
                <button type="button" className="px-3 py-1 text-xs text-[#64748B] hover:text-[#0F172A] font-bold">
                  Animation
                </button>
                <button type="button" className="px-3 py-1 text-xs text-[#64748B] hover:text-[#0F172A] font-bold">
                  Special
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowGiftDrawer(false)}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Gifts Grid */}
            {liveGifts.length === 0 ? (
              <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center text-2xl mb-2">
                  🎁
                </div>
                <h4 className="text-xs text-[#0F172A] font-black tracking-wide">No Gifts in Send Gift Section</h4>
                <p className="text-[10px] text-[#64748B] mt-1 max-w-xs leading-relaxed">
                  All default gifts have been removed. Add custom gifts in Gift Management!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 py-3 max-h-56 overflow-y-auto no-scrollbar">
                {liveGifts.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSendBirthdayGift(g)}
                    className="p-2 rounded-2xl bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] hover:border-[#6366F1] flex flex-col items-center text-center transition active:scale-95 cursor-pointer group"
                  >
                    <div className="text-3xl mb-1 group-hover:scale-110 transition-transform flex items-center justify-center">
                      {g.thumbnailUrl ? (
                        <img src={g.thumbnailUrl} alt={g.name} className="w-9 h-9 object-contain rounded-md" />
                      ) : (g.videoUrl || g.animationUrl) && (g.videoUrl || g.animationUrl || '').match(/\.(mp4|webm)/i) ? (
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 border border-indigo-200/70">
                          <video
                            src={`${g.videoUrl || g.animationUrl}#t=0.1`}
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        </div>
                      ) : (
                        <span>{g.icon || '🎁'}</span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-[#0F172A] truncate w-full">
                      {g.name}
                    </span>
                    <div className="flex items-center space-x-1 text-[9.5px] font-black text-amber-600 mt-0.5 tabular-nums">
                      <span>💎</span>
                      <span>{(g.coinPrice || g.diamondPrice || 100).toLocaleString()}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Bottom Bar: Multiplier Selector & Target Star */}
            <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
              {/* Multiplier Pills */}
              <div className="flex items-center space-x-1">
                <span className="text-[9.5px] text-[#64748B] font-bold mr-1">Count:</span>
                {[1, 5, 10, 99, 520].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedMultiplier(m);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black transition cursor-pointer ${
                      selectedMultiplier === m
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                        : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    x{m}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowGiftDrawer(false)}
                className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs"
              >
                Close
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 5: INVITE FRIENDS MODAL
         ======================================================================= */}
      <AnimatePresence>
        {showInviteModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowInviteModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <UserPlus className="w-4 h-4 text-[#6366F1]" />
                  <span>Invite Friends to Party</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Online Friends List */}
              <div className="space-y-2 py-1 max-h-52 overflow-y-auto no-scrollbar">
                {ONLINE_FRIENDS.map((f) => {
                  const isInvited = invitedFriends.includes(f.id);
                  return (
                    <div
                      key={f.id}
                      className="p-2 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-[#E2E8F0]">
                          <img src={f.avatar} alt={f.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#0F172A] truncate max-w-[110px]">{f.name}</p>
                          <span className="text-[9px] text-[#10B981] font-medium">● {f.status}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playSuccess();
                          setInvitedFriends((prev) => [...prev, f.id]);
                          showToast(`Party invite sent to ${f.name}! 📨`, 'success');
                        }}
                        className={`px-3 py-1 rounded-full text-[10px] font-black transition active:scale-95 cursor-pointer ${
                          isInvited
                            ? 'bg-[#EEF2FF] text-[#6366F1] border border-indigo-200'
                            : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                        }`}
                      >
                        {isInvited ? 'Invited ✓' : 'Invite'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playVipEntranceFanfare('gold');
                  setInvitedFriends(ONLINE_FRIENDS.map((f) => f.id));
                  showToast('Invited all online friends to the party room! 🎉', 'success');
                }}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md transition active:scale-95 cursor-pointer"
              >
                Invite All Online Friends
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 6: BIRTHDAY LUCKY BAG (RED PACKET) MODAL
         ======================================================================= */}
      <AnimatePresence>
        {showLuckyBagModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowLuckyBagModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span>🧧</span>
                  <span>Birthday Lucky Bag</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowLuckyBagModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Lucky Bag Status Card */}
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                <span className="text-4xl animate-bounce inline-block">🧧</span>
                <h5 className="text-xs font-black text-[#0284C7] tabular-nums">
                  Total Bag Diamonds: {roomLuckyCoins.toLocaleString()}
                </h5>
                <p className="text-[10px] text-[#64748B]">
                  Tap &apos;Grab Lucky Diamonds&apos; to claim celebratory diamonds!
                </p>
                <button
                  type="button"
                  onClick={handleGrabLuckyBag}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white font-black text-xs shadow-sm active:scale-95 transition"
                >
                  Grab Lucky Diamonds 💎
                </button>
              </div>

              {/* Drop More Diamonds to Room */}
              <div>
                <span className="text-[10px] font-bold text-[#64748B] block mb-1">
                  Drop Party Diamonds for Everyone:
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[5000, 10000, 50000].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleDropLuckyBag(c)}
                      className="py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-black text-[10px] active:scale-95 transition tabular-nums"
                    >
                      +{c.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 7: ROOM TOOLS & ADMIN SEAT CAPACITY (8, 12, 16, 20 SEATS)
         ======================================================================= */}
      <AnimatePresence>
        {showToolsModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowToolsModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1">
                  <span>👑</span>
                  <span>Room Tools &amp; Admin Controls</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowToolsModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Seat Capacity Selector (8, 12, 16, 20 - ZERO Level Requirement) */}
              <div>
                <label className="text-[11px] font-black text-[#0F172A] block mb-1 flex items-center justify-between">
                  <span>Admin Round Seat Capacity:</span>
                  <span className="text-[9px] text-[#10B981] font-bold">★ No Level Needed</span>
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {([8, 12, 16, 20] as const).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSeatCount(num);
                        showToast(`Round seats updated to ${num}!`, 'success');
                      }}
                      className={`py-2 rounded-xl border font-black text-xs transition cursor-pointer ${
                        seatCount === num
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sound FX Triggers */}
              <div>
                <label className="text-[10px] font-bold text-[#64748B] block mb-1">
                  Play Room Celebrations:
                </label>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playDjAirhornStinger();
                      showToast('📢 Airhorn blasted!', 'info');
                    }}
                    className="p-1.5 rounded-xl bg-[#EEF2FF] border border-indigo-200 text-[9.5px] font-bold text-[#6366F1]"
                  >
                    Airhorn 📢
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMegaWinFanfare();
                      showToast('🎺 Royal Trumpet Fanfare!', 'info');
                    }}
                    className="p-1.5 rounded-xl bg-[#EEF2FF] border border-indigo-200 text-[9.5px] font-bold text-[#6366F1]"
                  >
                    Fanfare 🎺
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSuccess();
                      showToast('🎉 Crowd Cheer!', 'info');
                    }}
                    className="p-1.5 rounded-xl bg-[#EEF2FF] border border-indigo-200 text-[9.5px] font-bold text-[#6366F1]"
                  >
                    Cheer 🎉
                  </button>
                </div>
              </div>

              {/* Chatroom Admin Settings */}
              <button
                type="button"
                onClick={() => {
                  setShowToolsModal(false);
                  setIsRoomAdminSettingsOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-xs font-black text-white hover:brightness-105 shadow-sm cursor-pointer transition active:scale-95 flex items-center justify-center space-x-1.5"
              >
                <span>👑</span>
                <span>Chatroom Admin Settings</span>
              </button>

              {/* Edit Birthday Star Details */}
              <button
                type="button"
                onClick={() => {
                  setShowToolsModal(false);
                  onOpenApplyModal?.();
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-xs font-black text-white hover:brightness-105 shadow-sm cursor-pointer transition active:scale-95"
              >
                👑 Edit Birthday Star / Apply Details
              </button>

              <button
                type="button"
                onClick={() => setShowToolsModal(false)}
                className="w-full py-2 rounded-full bg-[#F1F5F9] text-xs font-bold text-[#64748B] hover:text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 8: QUICK BIRTHDAY WISHES PICKER (RIGHT BUTTON 💌)
         ======================================================================= */}
      <AnimatePresence>
        {showWishModal && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setShowWishModal(false)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span>💌</span>
                  <span>Send Birthday Wish</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowWishModal(false)}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Preset Wish Cards */}
              <div className="space-y-1.5 py-1">
                {PRESET_WISHES.map((w, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      soundEngine.playSuccess();
                      setMessages((prev) => [
                        ...prev.slice(-9),
                        {
                          id: Date.now().toString(),
                          level: user.level || 42,
                          user: user.name,
                          text: w,
                        },
                      ]);
                      showToast('Birthday wish sent to room chat! 💖', 'success');
                      setShowWishModal(false);
                    }}
                    className="p-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] text-[10.5px] text-[#1E293B] cursor-pointer active:scale-95 transition"
                  >
                    {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* =======================================================================
          MODAL 9: SEAT ACTION POPUP (TAKE SEAT, LEAVE SEAT, SEND GIFT, MUTE)
         ======================================================================= */}
      <AnimatePresence>
        {selectedSeat && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
            onClick={() => setSelectedSeat(null)}
          >
            <div
              className="relative w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-3 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-[#6366F1] via-rose-500 to-amber-400 mx-auto shadow-md">
                {selectedSeat.isOccupied ? (
                  <img
                    src={selectedSeat.avatar}
                    alt={selectedSeat.name}
                    className="w-full h-full rounded-full object-cover bg-white"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#EEF2FF] flex items-center justify-center text-[#6366F1] font-bold text-xl">
                    +
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-black text-[#0F172A]">
                  Round Seat NO.{selectedSeat.index}: {selectedSeat.name}
                </h4>
                <p className="text-[10.5px] text-rose-500 font-bold mt-0.5 tabular-nums">
                  Charisma: {selectedSeat.hearts} Hearts
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {!selectedSeat.isOccupied ? (
                  <button
                    type="button"
                    onClick={() => handleTakeSeat(selectedSeat.index)}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#10B981] to-teal-500 text-white font-black text-xs shadow-sm transition active:scale-95"
                  >
                    Sit on this Round Seat 🎙️
                  </button>
                ) : selectedSeat.isCurrentUser ? (
                  <button
                    type="button"
                    onClick={() => handleLeaveSeat(selectedSeat.index)}
                    className="w-full py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 font-black text-xs transition active:scale-95"
                  >
                    Leave Seat
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSeat(null);
                      setShowGiftDrawer(true);
                    }}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-sm transition active:scale-95"
                  >
                    Send Birthday Gift 🎁
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedSeat(null)}
                  className="w-full py-2 rounded-full bg-[#F1F5F9] text-xs font-bold text-[#64748B] hover:text-[#0F172A]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <RoomAdminSettingsModal
        roomId={partyDetails.ticketId || 'birthday-party-room'}
        isOpen={isRoomAdminSettingsOpen}
        onClose={() => setIsRoomAdminSettingsOpen(false)}
      />

      <RoomGameHubModal
        isOpen={isGameHubOpen}
        onClose={() => setIsGameHubOpen(false)}
        onSelectFunGame={async (funGameId: FunGameId) => {
          const isHostOrAdmin = Boolean(isBirthdayLudoHostOrAdmin);
          if (!isHostOrAdmin) {
            setIsGameHubOpen(false);
            showToast('⚠️ Only the Room Host or Room Admin can start or play Fun Games!', 'error');
            return;
          }
          if (funGameId === 'ludo') {
            setIsGameHubOpen(false);
            setDismissedLudoSessionId(null);
            if (user?.id) {
              const sess = await openOrJoinRoomLudoSession(birthdayLudoRoomId, user);
              setLiveLudoSession(sess);
            }
            setActiveFunGame('ludo');
            setDoc(
              doc(db, 'rooms', birthdayLudoRoomId),
              {
                activeFunGame: 'ludo',
                activeFunGameLabel: 'Royal Ludo',
                lastActivityAtMs: Date.now(),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            ).catch(() => {});
            showToast('🎲 Royal Ludo is now LIVE in this room!', 'success');
            return;
          }
          const labels: Record<FunGameId, string> = {
            ludo: 'Royal Ludo',
            sheep_fight: 'Sheep Fight',
            fruit_cut: 'Fruit Cut',
            pool_game: 'Pool Game',
            bubble_shooter: 'Bubble Shooter',
          };
          setIsGameHubOpen(false);
          const label = labels[funGameId];
          setActiveFunGame(funGameId);
          setDoc(
            doc(db, 'rooms', birthdayLudoRoomId),
            {
              activeFunGame: funGameId,
              activeFunGameLabel: label,
              lastActivityAtMs: Date.now(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
          showToast(`🎮 ${label} is now LIVE in this room!`, 'success');
        }}
        onSelectGame={(gameId) => {
          setArcadeInitialTab(gameId);
          setIsGameHubOpen(false);
          setIsCoinGamesModalOpen(true);
        }}
      />

      {isLudoModeOpen && liveLudoSession && (
        <ChatzoModuleGuard
          moduleName="Ludo Royale Arena"
          onClose={() => setDismissedLudoSessionId(liveLudoSession.sessionId)}
        >
          <div className="pointer-events-none fixed inset-0 z-85 flex items-center justify-center px-2 pt-13 pb-16">
            <div className="pointer-events-auto w-full max-w-[390px] max-h-full flex flex-col">
              <LudoChatRoomView
                roomId={birthdayLudoRoomId || 'room-1024'}
                roomTitle={partyDetails?.title || 'Ludo Royale Arena'}
                diamondBalance={Math.max(0, Number(user?.diamonds ?? 0))}
                currentUser={{
                  uid: user?.id || 'guest',
                  uniqueId: user?.uniqueId || '',
                  name: user?.name || 'Chatzo Player',
                  avatar: user?.avatar || '',
                }}
                isRoomHost={isBirthdayLudoHostOrAdmin}
                isRoomAdmin={isBirthdayLudoHostOrAdmin}
                voiceSeats={seats.slice(0, 8).map((s) => ({
                  seatNumber: s.index,
                  uid: s.isOccupied ? (s.isCurrentUser ? user?.id : `bseat_${s.index}`) : undefined,
                  name: s.isOccupied ? s.name : undefined,
                  avatar: s.isOccupied ? s.avatar : undefined,
                  avatarFrame: s.isCurrentUser ? user?.activeAvatarFrame || user?.avatarFrame : undefined,
                  isMuted: Boolean(s.isMuted || (s.isCurrentUser && isMicMuted)),
                  isSpeaking: Boolean(s.isOccupied && !s.isMuted && !(s.isCurrentUser && isMicMuted)),
                  isHost: s.index === 1,
                  isCurrentUser: Boolean(s.isCurrentUser),
                }))}
                myVoiceSeatIndex={(() => {
                  const found = seats.slice(0, 8).findIndex((s) => s.isCurrentUser);
                  return found >= 0 ? found : null;
                })()}
                isVoiceMicOn={!isMicMuted}
                onJoinVoiceSeat={(seatNumber) => {
                  const target = seats.find((s) => s.index === seatNumber);
                  if (!target) return;
                  if (!target.isOccupied) {
                    handleTakeSeat(seatNumber);
                  } else if (target.isCurrentUser) {
                    setIsMicMuted((m) => !m);
                  } else {
                    handleSeatClick(target);
                  }
                }}
                onLeaveVoiceSeat={() => {
                  const mine = seats.find((s) => s.isCurrentUser);
                  if (mine) handleLeaveSeat(mine.index);
                }}
                onToggleVoiceMic={() => setIsMicMuted((m) => !m)}
                onSpendDiamonds={(amount, reason) => spendCoins(amount, reason)}
                onRewardDiamonds={(amount, reason) => awardGameWin(amount, reason)}
                onClose={() => setDismissedLudoSessionId(liveLudoSession.sessionId)}
                onCloseForAll={
                  isBirthdayLudoHostOrAdmin || liveLudoSession.hostUid === user?.id
                    ? () => {
                        closeRoomLudoSession(birthdayLudoRoomId, user.id).catch(() => {});
                        setActiveFunGame(null);
                        setDismissedLudoSessionId(null);
                        setDoc(
                          doc(db, 'rooms', birthdayLudoRoomId),
                          {
                            activeFunGame: null,
                            activeFunGameLabel: null,
                            updatedAt: serverTimestamp(),
                          },
                          { merge: true }
                        ).catch(() => {});
                      }
                    : undefined
                }
                onSwitchGame={() => {
                  setDismissedLudoSessionId(liveLudoSession.sessionId);
                  setIsGameHubOpen(true);
                }}
              />
            </div>
          </div>
        </ChatzoModuleGuard>
      )}

      <RoomCoinGamesModal
        isOpen={isCoinGamesModalOpen}
        onClose={() => setIsCoinGamesModalOpen(false)}
        initialGameTab={arcadeInitialTab}
      />
    </div>
  );
};
