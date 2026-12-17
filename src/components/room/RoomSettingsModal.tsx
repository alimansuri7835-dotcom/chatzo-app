import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp, serializeUserForSeat, sanitizeCharismaContributors } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { Room, RoomLockMode, RoomAdminMember, Seat, User } from '../../types';
import { RoomPasswordUnlockModal } from './RoomPasswordUnlockModal';
import {
  CHATZO_OFFICIAL_MAIN_ADMIN_ID,
  CHATZO_OFFICIAL_SEAT_COUNT,
  isChatzoOfficialChatroom,
  isMainOfficialRoomAdmin,
} from '../../config/officialChatroom';
import { clampRoomLevel, getRoomLevelConfig } from '../../config/roomLevels';
import {
  PARTY_CARD_THEMES,
  getDefaultCardThemeForLevel,
  getPartyCardThemeById,
  resolveRoomCardTheme,
} from '../../config/roomCardThemes';
import { RoomLevelEmblem } from '../common/RoomLevelBadge';
import {
  ROOM_BACKGROUNDS_CATALOG,
  getAvailableRoomBackgrounds,
  getRoomBackgroundFallbackGradient,
  isOfficialOnlyBackground,
  sanitizeRoomWallpaperUrl,
} from '../../data/roomBackgroundsData';
import { SafeAssetImage, clearFailedAssetMark } from '../../utils/chatzoStabilityGuard';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Sparkles,
  Crown,
  Image as ImageIcon,
  UploadCloud,
  CheckCircle2,
  Lock,
  Unlock,
  KeyRound,
  Shield,
  ShieldCheck,
  UserPlus,
  UserX,
  LogOut,
  Music,
  Users,
  Eye,
  EyeOff,
  Radio,
  RefreshCw,
  Trash2,
  Sliders,
  AlertCircle,
  Edit3,
  Palette,
  Armchair,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInvite?: () => void;
}

type SubView =
  | 'main'
  | 'room-name'
  | 'room-theme'
  | 'party-card-theme'
  | 'room-background'
  | 'room-lock'
  | 'room-seats'
  | 'room-admin';

// Preset Room Wallpapers sourced from the new uploaded room background collection
export const BACKGROUND_PRESETS = ROOM_BACKGROUNDS_CATALOG.map((bg) => ({
  id: bg.id,
  name: bg.name,
  url: bg.thumbnail,
  tag: bg.tag,
  tier: bg.tier,
  colors: bg.colors,
}));

// Rich Room Themes paired directly with the new room backgrounds
export const ROOM_THEMES_PRESETS = ROOM_BACKGROUNDS_CATALOG.map((bg) => ({
  id: bg.id,
  name: bg.name,
  description: bg.description,
  wallpaper: bg.thumbnail,
  accent: bg.accent,
  tag: bg.tag,
  textColor: bg.textColor,
  colors: bg.colors,
}));

const ROOM_TITLE_SUGGESTIONS = [
  'Royal VIP Lounge 👑',
  'Night Owls & Beats 🎧',
  'Friendship & Fun Club 🔥',
  'Dil Se Dil Tak - Shayari ❤️',
  'Bollywood Musical Hangout 💃',
  'Starlight Chill Zone ✨',
  'Gala Stage & Games 🚀',
];

export const RoomSettingsModal: React.FC<RoomSettingsModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    activeRoom,
    setActiveRoom,
    updateChatroomName,
    assignRoomAdmin,
    removeRoomAdmin,
    sendRoomMessage,
    showToast,
  } = useApp();

  // Navigation inside the settings modal
  const [currentSubView, setCurrentSubView] = useState<SubView>('main');

  // Room Name State
  const [roomTitleInput, setRoomTitleInput] = useState<string>('');
  const [isSavingRoomName, setIsSavingRoomName] = useState<boolean>(false);
  const lastInitializedModalKeyRef = React.useRef<string>('');

  // Selected Theme
  const [selectedThemeId, setSelectedThemeId] = useState<string>(ROOM_THEMES_PRESETS[0].id);

  // Selected Home Party Box Theme ('auto' = automatic by Room Level, or explicit theme ID)
  const [selectedCardThemeId, setSelectedCardThemeId] = useState<string>('auto');

  // Currently selected Wallpaper URL
  const [selectedBgUrl, setSelectedBgUrl] = useState<string>(BACKGROUND_PRESETS[0].url);
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);

  // Room Lock States
  const [lockMode, setLockMode] = useState<RoomLockMode>('public');
  const [lockPasswordInput, setLockPasswordInput] = useState<string>('1234');
  const [showPasswordDigits, setShowPasswordDigits] = useState<boolean>(false);
  const [isTestingUnlockModal, setIsTestingUnlockModal] = useState<boolean>(false);

  // Seat Setup States
  const [seatCapacityChoice, setSeatCapacityChoice] = useState<number>(8);
  const [seatModeChoice, setSeatModeChoice] = useState<'free' | 'request'>('free');
  const [autoMuteOnSeat, setAutoMuteOnSeat] = useState<boolean>(false);

  // Admin Setting States
  const [adminOnlyMusic, setAdminOnlyMusic] = useState<boolean>(true);
  const [strictAdminSeatControl, setStrictAdminSeatControl] = useState<boolean>(true);
  const [adminMembers, setAdminMembers] = useState<RoomAdminMember[]>([]);
  const [isAddAdminPickerOpen, setIsAddAdminPickerOpen] = useState<boolean>(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState<string>('');
  const [directoryUsers, setDirectoryUsers] = useState<User[]>([]);
  const [loadingDirectoryUsers, setLoadingDirectoryUsers] = useState<boolean>(false);

  const isChatzoOfficial = isChatzoOfficialChatroom(activeRoom);
  const isOfficialMainAdmin = isMainOfficialRoomAdmin(user);
  const canManageOfficialAdmins = !isChatzoOfficial || isOfficialMainAdmin;

  const availableBackgroundCatalog = getAvailableRoomBackgrounds(
    isChatzoOfficial,
    isOfficialMainAdmin
  );
  const availableBackgroundPresets = availableBackgroundCatalog.map((bg) => ({
    id: bg.id,
    name: bg.name,
    url: bg.thumbnail,
    tag: bg.tag,
    tier: bg.tier,
    colors: bg.colors,
  }));
  const availableThemePresets = availableBackgroundCatalog.map((bg) => ({
    id: bg.id,
    name: bg.name,
    description: bg.description,
    wallpaper: bg.thumbnail,
    accent: bg.accent,
    tag: bg.tag,
    textColor: bg.textColor,
    colors: bg.colors,
  }));
  const selectedBgPreset = availableBackgroundPresets.find((p) => p.url === selectedBgUrl);
  const selectedBgFallbackGradient = getRoomBackgroundFallbackGradient(selectedBgPreset?.colors);

  // Sync state with activeRoom when modal opens (without overwriting user typing on background snapshots)
  useEffect(() => {
    if (!isOpen) {
      lastInitializedModalKeyRef.current = '';
      return;
    }
    if (activeRoom && isOpen) {
      const modalInitKey = `${activeRoom.id}:open`;
      const isInitialOpenForRoom = lastInitializedModalKeyRef.current !== modalInitKey;
      if (isInitialOpenForRoom) {
        lastInitializedModalKeyRef.current = modalInitKey;
        setRoomTitleInput(activeRoom.title || '');
      }
      setSelectedBgUrl(
        sanitizeRoomWallpaperUrl(
          activeRoom.wallpaper,
          availableBackgroundPresets[0]?.url || BACKGROUND_PRESETS[0].url
        )
      );

      // Theme
      const matchingTheme = availableThemePresets.find(
        (t) => t.name === activeRoom.theme || t.id === activeRoom.theme || t.wallpaper === activeRoom.wallpaper
      );
      if (matchingTheme) {
        setSelectedThemeId(matchingTheme.id);
      }

      // Party Box Theme (Home card box theme; badge always stays automatic by Room Level)
      setSelectedCardThemeId(
        activeRoom.cardThemeId && activeRoom.cardThemeId !== 'auto'
          ? activeRoom.cardThemeId
          : 'auto'
      );

      // Lock mode
      setLockMode(activeRoom.lockMode || 'public');
      if (isInitialOpenForRoom) {
        setLockPasswordInput(activeRoom.lockPassword || '1234');
      }

      // Seats
      setSeatCapacityChoice(
        isChatzoOfficialChatroom(activeRoom)
          ? CHATZO_OFFICIAL_SEAT_COUNT
          : activeRoom.seatCapacity || (activeRoom.seats ? activeRoom.seats.length : 8)
      );
      setSeatModeChoice(activeRoom.seatMode || 'free');
      setAutoMuteOnSeat(!!activeRoom.autoMuteOnSeat);

      // Admin settings
      setAdminOnlyMusic(activeRoom.adminOnlyMusic !== false);
      if (activeRoom.roomAdmins && activeRoom.roomAdmins.length > 0) {
        setAdminMembers(activeRoom.roomAdmins);
      } else {
        setAdminMembers([]);
      }
    }
  }, [activeRoom, isOpen]);

  // Fetch real Firestore users when Add Admin picker opens so ID 78350001 can appoint any real user
  useEffect(() => {
    if (!isAddAdminPickerOpen) return;
    let active = true;
    setLoadingDirectoryUsers(true);
    getDocs(query(collection(db, 'users'), limit(100)))
      .then((snap) => {
        if (!active) return;
        const usersList: User[] = [];
        snap.forEach((docSnap) => {
          if (docSnap.id.startsWith('u-') || docSnap.id.startsWith('admin-')) return;
          const d = docSnap.data() as Partial<User>;
          usersList.push({
            ...(d as User),
            id: docSnap.id,
            uniqueId: String(d.uniqueId || ''),
            name: d.name || d.username || 'Chatzo User',
            avatar:
              d.avatar ||
              DEFAULT_AVATAR_DATA_URI,
          });
        });
        setDirectoryUsers(usersList);
      })
      .catch(console.warn)
      .finally(() => {
        if (active) setLoadingDirectoryUsers(false);
      });
    return () => {
      active = false;
    };
  }, [isAddAdminPickerOpen]);

  if (!isOpen || !activeRoom) return null;

  const persistRoomPatch = (patch: Record<string, any>) => {
    if (!activeRoom?.id) return;
    setDoc(
      doc(db, 'rooms', activeRoom.id),
      {
        ...patch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(console.warn);
  };

  // =======================================================================
  // 1. ROOM NAME SAVE HANDLER
  // =======================================================================
  const handleSaveRoomName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSavingRoomName) return;
    const newTitle = roomTitleInput.trim();
    if (!newTitle) {
      showToast('Room name cannot be empty', 'error');
      return;
    }
    setIsSavingRoomName(true);
    try {
      const ok = await updateChatroomName(activeRoom.id, newTitle);
      if (ok) {
        soundEngine.playSuccess();
        try {
          localStorage.setItem(`chatzo_room_title_${activeRoom.id}`, newTitle);
        } catch {
          // ignore
        }
        setCurrentSubView('main');
      }
    } finally {
      setIsSavingRoomName(false);
    }
  };

  // =======================================================================
  // 2. ROOM THEME APPLY HANDLER
  // =======================================================================
  const handleApplyTheme = (theme: typeof ROOM_THEMES_PRESETS[0]) => {
    if (
      (isOfficialOnlyBackground(theme.id) || isOfficialOnlyBackground(theme.wallpaper)) &&
      !(isChatzoOfficial && isOfficialMainAdmin)
    ) {
      showToast('Yeh background sirf Chatzo Official Room (ID: 78350001) ke liye hai!', 'error');
      return;
    }
    soundEngine.playSuccess();
    setSelectedThemeId(theme.id);
    setSelectedBgUrl(theme.wallpaper);

    setActiveRoom((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        theme: theme.name,
        wallpaper: theme.wallpaper,
        themeAccent: theme.accent,
      };
    });
    persistRoomPatch({
      theme: theme.name,
      wallpaper: theme.wallpaper,
      themeAccent: theme.accent,
    });

    try {
      localStorage.setItem(`chatzo_room_theme_${activeRoom.id}`, theme.name);
      localStorage.setItem(`chatzo_room_wallpaper_${activeRoom.id}`, theme.wallpaper);
    } catch {
      // ignore
    }

    showToast(`Theme "${theme.name}" applied! 🎨✨`, 'success');
    setCurrentSubView('main');
  };

  // =======================================================================
  // 2B. PARTY BOX THEME APPLY HANDLER (Home Card Box Theme — Badge Stays Auto)
  // =======================================================================
  const handleApplyCardTheme = (cardThemeChoiceId: string) => {
    soundEngine.playSuccess();
    const normalized =
      cardThemeChoiceId && cardThemeChoiceId !== 'auto' ? cardThemeChoiceId : 'auto';
    setSelectedCardThemeId(normalized);

    setActiveRoom((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        cardThemeId: normalized,
      };
    });
    persistRoomPatch({
      cardThemeId: normalized,
      lastActivityAtMs: Date.now(),
    });

    const chosenTheme =
      normalized === 'auto'
        ? getDefaultCardThemeForLevel(activeRoom.level ?? 0)
        : getPartyCardThemeById(normalized);
    showToast(
      normalized === 'auto'
        ? `Party Box Theme set to Auto (By Room Level • ${chosenTheme?.name || 'Default'}) ✨`
        : `Party Box Theme "${chosenTheme?.name || normalized}" applied live! ✨`,
      'success'
    );
    setCurrentSubView('main');
  };

  // =======================================================================
  // 3. ROOM BACKGROUND APPLY HANDLER
  // =======================================================================
  const handleApplyWallpaper = (urlToApply: string) => {
    if (isOfficialOnlyBackground(urlToApply) && !(isChatzoOfficial && isOfficialMainAdmin)) {
      showToast('Yeh background sirf Chatzo Official Room (ID: 78350001) ke liye hai!', 'error');
      return;
    }
    soundEngine.playSuccess();
    setActiveRoom((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        wallpaper: urlToApply,
      };
    });
    persistRoomPatch({ wallpaper: urlToApply });

    try {
      localStorage.setItem(`chatzo_room_wallpaper_${activeRoom.id}`, urlToApply);
    } catch {
      // ignore
    }

    showToast('Room Background applied successfully! 🎨✨', 'success');
    setCurrentSubView('main');
  };

  const handleCustomUrlApply = () => {
    const trimmed = customImageUrl.trim();
    if (!trimmed) {
      showToast('Please enter a valid image URL', 'error');
      return;
    }
    clearFailedAssetMark(trimmed);
    setSelectedBgUrl(trimmed);
    handleApplyWallpaper(trimmed);
  };

  // =======================================================================
  // 4. ROOM LOCK SAVE HANDLER
  // =======================================================================
  const handleSaveLockSettings = () => {
    soundEngine.playSuccess();
    if (lockMode === 'password' && lockPasswordInput.length !== 4) {
      showToast('Password must be exactly 4 digits', 'error');
      return;
    }

    setActiveRoom((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        lockMode,
        lockPassword: lockPasswordInput,
      };
    });
    persistRoomPatch({
      lockMode,
      lockPassword: lockMode === 'password' ? lockPasswordInput : '',
      isLocked: lockMode !== 'public',
    });

    try {
      localStorage.setItem(`chatzo_room_lock_${activeRoom.id}`, lockMode);
      if (lockMode === 'password') {
        localStorage.setItem(`chatzo_room_lock_pwd_${activeRoom.id}`, lockPasswordInput);
      }
    } catch {
      // ignore
    }

    const lockLabels: Record<RoomLockMode, string> = {
      public: 'Room is now Public (Open) 🌐',
      password: `Room locked with 4-digit PIN (${lockPasswordInput}) 🔒🔢`,
      followers: 'Room locked: Only Room Followers can enter 👥',
      private: 'Room locked: Private 🔐',
    };

    showToast(lockLabels[lockMode], 'success');
    setCurrentSubView('main');
  };

  // =======================================================================
  // 5. SEAT SETUP APPLY HANDLER
  // =======================================================================
  const handleApplySeatSetup = () => {
    soundEngine.playSuccess();
    const effectiveSeatCap = isChatzoOfficial ? CHATZO_OFFICIAL_SEAT_COUNT : seatCapacityChoice;
    const currentSeats = activeRoom.seats || [];
    const newSeats: Seat[] = [];

    for (let i = 0; i < effectiveSeatCap; i++) {
      if (currentSeats[i]) {
        newSeats.push({
          ...currentSeats[i],
          index: i,
        });
      } else {
        newSeats.push({
          index: i,
          user: null,
          isLocked: false,
          isMuted: autoMuteOnSeat,
          charisma: 0,
        });
      }
    }

    setActiveRoom((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        seatCapacity: effectiveSeatCap,
        seats: newSeats,
        seatMode: seatModeChoice,
        autoMuteOnSeat,
      };
    });

    persistRoomPatch({
      seatCapacity: effectiveSeatCap,
      seatMode: seatModeChoice,
      autoMuteOnSeat,
      seats: newSeats.map((s) => ({
        index: s.index,
        user: serializeUserForSeat(s.user),
        isMuted: Boolean(s.isMuted),
        isLocked: Boolean(s.isLocked),
        charisma: Number(s.charisma || 0),
        charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
      })),
    });

    try {
      localStorage.setItem(`chatzo_room_seat_cap_${activeRoom.id}`, effectiveSeatCap.toString());
      localStorage.setItem(`chatzo_room_seat_mode_${activeRoom.id}`, seatModeChoice);
    } catch {
      // ignore
    }

    showToast(`Seat Setup applied: ${effectiveSeatCap} Seats (${seatModeChoice === 'free' ? 'Free to sit' : 'Admin approval only'}) 💺✨`, 'success');
    setCurrentSubView('main');
  };

  const handleLockAllEmptySeats = () => {
    soundEngine.playClick();
    const updatedSeats = (activeRoom.seats || []).map((s) => ({
      ...s,
      isLocked: s.user ? s.isLocked : true,
    }));
    setActiveRoom((prev) => (prev ? { ...prev, seats: updatedSeats } : null));
    persistRoomPatch({
      seats: updatedSeats.map((s) => ({
        index: s.index,
        user: serializeUserForSeat(s.user),
        isMuted: Boolean(s.isMuted),
        isLocked: Boolean(s.isLocked),
        charisma: Number(s.charisma || 0),
        charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
      })),
    });
    showToast('All empty seats have been locked! 🔒', 'info');
  };

  const handleUnlockAllSeats = () => {
    soundEngine.playClick();
    const updatedSeats = (activeRoom.seats || []).map((s) => ({
      ...s,
      isLocked: false,
    }));
    setActiveRoom((prev) => (prev ? { ...prev, seats: updatedSeats } : null));
    persistRoomPatch({
      seats: updatedSeats.map((s) => ({
        index: s.index,
        user: serializeUserForSeat(s.user),
        isMuted: Boolean(s.isMuted),
        isLocked: Boolean(s.isLocked),
        charisma: Number(s.charisma || 0),
        charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
      })),
    });
    showToast('All seats unlocked! 🔓', 'success');
  };

  // =======================================================================
  // 6. ADMIN SETTING HANDLERS
  // =======================================================================
  const handleToggleAdminMusic = () => {
    if (!canManageOfficialAdmins) {
      showToast(`Only Main Admin ID ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} can change this.`, 'error');
      return;
    }
    soundEngine.playClick();
    const nextVal = !adminOnlyMusic;
    setAdminOnlyMusic(nextVal);
    setActiveRoom((prev) => (prev ? { ...prev, adminOnlyMusic: nextVal } : null));
    persistRoomPatch({ adminOnlyMusic: nextVal });
    showToast(
      nextVal
        ? '🎵 Sirf Admin music play kar sakta hai (Admin-Only Music On)'
        : '🎵 Everyone can play music (Public Music On)',
      'info'
    );
  };

  const handleRemoveAdmin = (targetUserId: string, name: string) => {
    if (!canManageOfficialAdmins) {
      showToast(
        `Only Main Admin ID ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} can remove admins here.`,
        'error'
      );
      return;
    }
    soundEngine.playClick();
    const removedAdmin = adminMembers.find(
      (a) => a.userId === targetUserId || a.uniqueId === targetUserId
    );
    const updated = adminMembers.filter(
      (a) => a.userId !== targetUserId && a.uniqueId !== targetUserId
    );
    setAdminMembers(updated);
    setActiveRoom((prev) => (prev ? { ...prev, roomAdmins: updated } : null));
    removeRoomAdmin(activeRoom.id, targetUserId);
    if (removedAdmin?.uniqueId && removedAdmin.uniqueId !== targetUserId) {
      removeRoomAdmin(activeRoom.id, removedAdmin.uniqueId);
    }
    persistRoomPatch({ roomAdmins: updated });
    sendRoomMessage(`🛡️ ${name} was removed from Room Admins.`, 'action');
    showToast(`Removed "${name}" from Room Admins`, 'info');
  };

  const handleAddAdmin = (targetUser: User) => {
    if (!canManageOfficialAdmins) {
      showToast(
        `Only Main Admin ID ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} can assign admins here.`,
        'error'
      );
      return;
    }
    soundEngine.playSuccess();
    const newAdmin: RoomAdminMember = {
      userId: targetUser.id,
      uniqueId: targetUser.uniqueId || '',
      name: targetUser.name || 'Admin',
      avatar: targetUser.avatar || '',
      roleTitle: 'Room Admin',
      vipTier: targetUser.vipTier || 'VIP',
      addedAt: Date.now(),
      permissions: {
        canPlayMusic: true,
        canKick: true,
        canRemoveFromSeat: true,
        canTakeToSeat: true,
        canMuteMic: true,
      },
    };

    const updated = [
      ...adminMembers.filter(
        (a) =>
          a.userId !== targetUser.id &&
          !(Boolean(targetUser.uniqueId) && a.uniqueId === targetUser.uniqueId)
      ),
      newAdmin,
    ];
    setAdminMembers(updated);
    setActiveRoom((prev) => (prev ? { ...prev, roomAdmins: updated } : null));
    assignRoomAdmin(activeRoom.id, targetUser.id);
    persistRoomPatch({ roomAdmins: updated });
    sendRoomMessage(`👑 ${targetUser.name} was appointed as Room Admin!`, 'action');
    setIsAddAdminPickerOpen(false);
    showToast(`"${targetUser.name}" is now a Room Admin! 🛡️✨`, 'success');
  };

  // Active theme definition
  const currentThemeObj =
    availableThemePresets.find((t) => t.id === selectedThemeId) || availableThemePresets[0];

  const modalNode = (
    <>
      <div className="fixed inset-0 z-[999] isolate pointer-events-auto flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md select-none font-sans animate-in fade-in duration-200">
        <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh] transition-all border border-purple-100">
          {/* =======================================================================
              HEADER
             ======================================================================= */}
          <header className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between shrink-0 bg-white">
            {currentSubView !== 'main' ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCurrentSubView('main');
                }}
                className="w-8 h-8 rounded-full hover:bg-gray-100 active:scale-95 flex items-center justify-center text-gray-700 transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-full bg-purple-50 flex items-center justify-center text-purple-600">
                <Sliders className="w-4 h-4" />
              </div>
            )}

            <h1 className="text-base font-black text-gray-900 tracking-tight">
              {currentSubView === 'main' && 'Chatroom Settings'}
              {currentSubView === 'room-name' && 'Room Name'}
              {currentSubView === 'room-theme' && 'Room Theme'}
              {currentSubView === 'party-card-theme' && 'Party Box Theme'}
              {currentSubView === 'room-background' && 'Room Background'}
              {currentSubView === 'room-lock' && 'Enter Room'}
              {currentSubView === 'room-seats' && 'Seat Setup'}
              {currentSubView === 'room-admin' && 'Admin Settings'}
            </h1>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-900 transition cursor-pointer"
            >
              <X className="w-5 h-5 stroke-[2]" />
            </button>
          </header>

          {/* =======================================================================
              BODY
             ======================================================================= */}
          <div className="flex-1 overflow-y-auto no-scrollbar bg-[#fbfbfe]">
            {/* ━━━━━━━━━━━━━━━━━━━━ MAIN MENU: ALL 6 CHATROOM SETTINGS ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'main' && (
              <div className="p-3.5 space-y-3">
                {/* 1. ROOM CARD SUMMARY BANNER */}
                <div className="relative rounded-2xl overflow-hidden p-3.5 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] text-[#0F172A] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
                  <div
                    className="absolute inset-0 bg-cover bg-center opacity-15"
                    style={{ backgroundImage: `url(${selectedBgUrl})` }}
                  />
                  <div className="relative z-10 flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-xl border-2 border-indigo-200 shadow-sm shrink-0 bg-white flex items-center justify-center">
                      <RoomLevelEmblem
                        level={clampRoomLevel(Number(activeRoom.level ?? activeRoom.roomLevel ?? 0))}
                        size={44}
                        showLabel={true}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-sm font-black text-[#0F172A] truncate block">
                          {activeRoom.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] font-medium truncate">
                        Host: {activeRoom.host.name} • Lv.{clampRoomLevel(Number(activeRoom.level ?? activeRoom.roomLevel ?? 0))} · {getRoomLevelConfig(Number(activeRoom.level ?? activeRoom.roomLevel ?? 0)).name}
                      </p>
                      {/* Status Badges */}
                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded-md bg-white/90 border border-[#E2E8F0] text-[9px] font-black text-[#4F46E5]">
                          🎨 {activeRoom.theme || currentThemeObj.name}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black border ${
                          lockMode === 'public'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : lockMode === 'password'
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}>
                          {lockMode === 'public' && '🌐 Public'}
                          {lockMode === 'password' && '🔒 6-Digit PIN'}
                          {lockMode === 'followers' && '👥 Followers'}
                          {lockMode === 'private' && '🔐 Private'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[9px] font-black text-blue-700">
                          💺 {seatCapacityChoice} Seats
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-pink-50 border border-pink-200 text-[9px] font-black text-pink-700">
                          🛡️ {adminMembers.length} Admins
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. FLAT LIST SETTINGS MENU (NO BOX CARDS, CLEAN DIVIDERS) */}
                <div className="bg-white border-y border-gray-100 divide-y divide-gray-100">
                  {/* 1. ROOM NAME */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-name');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Room Name</span>
                    <div className="flex items-center space-x-1.5 text-gray-400">
                      <span className="text-xs text-gray-500 max-w-[140px] truncate">{activeRoom.title}</span>
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>

                  {/* 2. ANNOUNCEMENT */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      showToast('Announcement settings opened 📢', 'info');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Announcement</span>
                    <div className="flex items-center space-x-1.5 text-gray-400">
                      <span className="text-xs text-gray-400 truncate max-w-[140px]">
                        {activeRoom.notice || 'بسم الله الرحمن الرحيم ...'}
                      </span>
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>

                  {/* 3. ROOM BACKGROUND */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-background');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Room Background</span>
                    <div className="flex items-center space-x-2 text-gray-400">
                      <div
                        className="w-6 h-6 rounded-md overflow-hidden border border-gray-200"
                        style={{ background: selectedBgFallbackGradient }}
                      >
                        <SafeAssetImage
                          src={selectedBgUrl}
                          alt=""
                          fallbackGradient={selectedBgFallbackGradient}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>

                  {/* 4. ROOM CARD */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('party-card-theme');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-bold text-gray-900">Room Card</span>
                      <span className="px-1.5 py-0.2 rounded bg-pink-100 text-pink-600 text-[10px] font-black uppercase">
                        New
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 text-gray-400">
                      {(() => {
                        const cardPreviewObj = getPartyCardThemeById(selectedCardThemeId);
                        const cardThumbUrl = cardPreviewObj?.imageUrl || selectedBgUrl;
                        return (
                          <div
                            className="w-6 h-6 rounded-md overflow-hidden border border-pink-200"
                            style={{
                              background:
                                cardPreviewObj?.fallbackGradient || selectedBgFallbackGradient,
                            }}
                          >
                            <SafeAssetImage
                              src={cardThumbUrl}
                              alt=""
                              fallbackGradient={
                                cardPreviewObj?.fallbackGradient || selectedBgFallbackGradient
                              }
                              className="w-full h-full object-cover"
                            />
                          </div>
                        );
                      })()}
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>

                  {/* 5. LOCK ROOM */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-lock');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Lock Room</span>
                    <div className="flex items-center space-x-1.5 text-gray-400">
                      <span className="text-xs font-bold text-indigo-600">
                        {lockMode === 'public' && 'Free Mode'}
                        {lockMode === 'followers' && 'Only room members can enter'}
                        {lockMode === 'password' && `Password Required (${lockPasswordInput})`}
                        {lockMode === 'private' && 'Private Room'}
                      </span>
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>

                  {/* 6. ADMIN SETTINGS */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-admin');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Admin settings</span>
                    <ChevronRight className="w-4 h-4 stroke-[2] text-gray-400" />
                  </div>

                  {/* 7. MEMBER MANAGEMENT */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-admin');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Member Management</span>
                    <ChevronRight className="w-4 h-4 stroke-[2] text-gray-400" />
                  </div>

                  {/* 8. MEMBER JOINING REQUIREMENTS */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-lock');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Member Joining Requirements</span>
                    <ChevronRight className="w-4 h-4 stroke-[2] text-gray-400" />
                  </div>

                  {/* 9. TEXT RESTRICTION */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      showToast('Text restriction settings opened 💬', 'info');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Text Restriction</span>
                    <ChevronRight className="w-4 h-4 stroke-[2] text-gray-400" />
                  </div>

                  {/* 10. BLOCK LIST SETTINGS */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      showToast('Block list settings opened 🚫', 'info');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Block List Settings</span>
                    <ChevronRight className="w-4 h-4 stroke-[2] text-gray-400" />
                  </div>

                  {/* 11. NUMBER OF SEATS */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentSubView('room-seats');
                    }}
                    className="px-4 py-3.5 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-bold text-gray-900">Number of Seats</span>
                      <span className="px-1.5 py-0.2 rounded bg-pink-100 text-pink-600 text-[10px] font-black uppercase">
                        New
                      </span>
                    </div>
                    <div className="flex items-center space-x-1.5 text-gray-400">
                      <span className="text-xs font-bold text-gray-700">{seatCapacityChoice}</span>
                      <ChevronRight className="w-4 h-4 stroke-[2]" />
                    </div>
                  </div>
                </div>

                {/* Bottom Toggle Switches (Flat rows) */}
                <div className="bg-white border-y border-gray-100 divide-y divide-gray-100 mt-3">
                  <div className="px-4 py-3.5 flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">Skip Entrance Effects of Other Users</span>
                    <input
                      type="checkbox"
                      className="w-5 h-5 accent-purple-600 cursor-pointer"
                      onChange={(e) => soundEngine.playClick()}
                    />
                  </div>
                  <div className="px-4 py-3.5 flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">Disable In-game Bullet Screen</span>
                    <input
                      type="checkbox"
                      className="w-5 h-5 accent-purple-600 cursor-pointer"
                      onChange={(e) => soundEngine.playClick()}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 1. SUB-VIEW: ROOM NAME ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'room-name' && (
              <form onSubmit={handleSaveRoomName} className="p-4 space-y-4">
                <div className="p-3 rounded-2xl bg-white border border-gray-100 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-gray-700">Chatroom Name</label>
                    <span className="text-[10px] font-bold text-gray-400">
                      {roomTitleInput.length}/36 chars
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      maxLength={36}
                      value={roomTitleInput}
                      onChange={(e) => setRoomTitleInput(e.target.value)}
                      placeholder="Enter chatroom name..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-bold text-gray-900 focus:outline-hidden focus:border-purple-500 focus:bg-white transition"
                    />
                    {roomTitleInput && (
                      <button
                        type="button"
                        onClick={() => setRoomTitleInput('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Suggestions */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-gray-500 block">
                    Quick Suggestions:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ROOM_TITLE_SUGGESTIONS.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setRoomTitleInput(sug);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 hover:border-purple-300 hover:bg-purple-50/50 text-[11px] font-medium text-gray-700 active:scale-95 transition cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingRoomName}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isSavingRoomName ? 'Saving...' : 'Save Name'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 2. SUB-VIEW: ROOM THEME ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'room-theme' && (
              <div className="p-4 space-y-3.5">
                <p className="text-[11px] text-gray-500 font-medium">
                  Select a stylized room theme. Themes configure ambient background lighting, stage mood, and room badges.
                </p>

                <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-0.5 no-scrollbar">
                  {availableThemePresets.map((theme) => {
                    const isSelected = selectedThemeId === theme.id;
                    return (
                      <div
                        key={theme.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedThemeId(theme.id);
                        }}
                        className={`relative rounded-2xl overflow-hidden border-2 transition-all p-3 cursor-pointer group ${
                          isSelected
                            ? 'border-purple-600 bg-purple-50/60 shadow-md ring-2 ring-purple-200'
                            : 'border-gray-200 bg-white hover:border-purple-300 shadow-xs'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className="w-14 h-14 rounded-xl overflow-hidden shrink-0 relative"
                            style={{ background: getRoomBackgroundFallbackGradient(theme.colors) }}
                          >
                            <SafeAssetImage
                              src={theme.wallpaper}
                              alt=""
                              fallbackGradient={getRoomBackgroundFallbackGradient(theme.colors)}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-gray-900 truncate">
                                {theme.name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded-md bg-purple-100 text-purple-700 text-[9px] font-black">
                                {theme.tag}
                              </span>
                            </div>
                            <p className="text-[10px] text-gray-500 line-clamp-2 mt-0.5 leading-snug">
                              {theme.description}
                            </p>
                            <div className="flex items-center space-x-1 mt-1.5">
                              <span className={`h-1.5 w-12 rounded-full bg-gradient-to-r ${theme.accent}`} />
                              <span className="text-[9px] text-gray-400 font-bold">Ambient Accent</span>
                            </div>
                          </div>

                          {isSelected && (
                            <div className="w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const t = availableThemePresets.find((x) => x.id === selectedThemeId);
                      if (t) handleApplyTheme(t);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Apply Theme</span>
                  </button>
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 2B. SUB-VIEW: PARTY BOX THEME (HOME CARD) ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'party-card-theme' && (() => {
              const effectiveLevel = clampRoomLevel(activeRoom.level ?? 0);
              const autoTheme = getDefaultCardThemeForLevel(effectiveLevel);
              const previewTheme =
                selectedCardThemeId === 'auto'
                  ? autoTheme
                  : getPartyCardThemeById(selectedCardThemeId) ||
                    resolveRoomCardTheme(activeRoom);
              const previewModeLabel = activeRoom.activeFunGame
                ? 'Game'
                : activeRoom.isPickMeActive
                ? 'Pick Me'
                : 'Chat';
              const isDarkPreview = previewTheme.isDark;

              return (
                <div className="p-4 space-y-3.5">
                  {/* Live Miniature Home Party Card Preview */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-black text-gray-700 uppercase tracking-wider">
                        Live Home Party Card Preview
                      </span>
                      <span className="text-[10px] font-bold text-indigo-600">
                        Badge: Auto LV.{effectiveLevel}
                      </span>
                    </div>
                    <div
                      className="relative w-full h-[108px] rounded-[16px] overflow-hidden select-none shadow-md"
                      style={{
                        border: `2px solid ${previewTheme.borderColor}`,
                        background: previewTheme.fallbackGradient,
                      }}
                    >
                      <SafeAssetImage
                        src={previewTheme.imageUrl}
                        alt=""
                        fallbackGradient={previewTheme.fallbackGradient}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div
                        className="absolute inset-0"
                        style={{ background: previewTheme.scrimGradient }}
                      />
                      <div className="relative z-10 h-full px-3 py-2.5 flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0 h-full flex flex-col justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 shadow-xs">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  previewModeLabel === 'Game'
                                    ? 'bg-sky-500'
                                    : previewModeLabel === 'Pick Me'
                                    ? 'bg-pink-500'
                                    : 'bg-cyan-500'
                                }`}
                              />
                              <span className="text-[11px] font-black text-[#111827] leading-none">
                                {previewModeLabel}
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13px] leading-none shrink-0">🇮🇳</span>
                            <span
                              className={`text-[13.5px] font-black truncate ${previewTheme.titleClass}`}
                              style={{
                                textShadow: isDarkPreview
                                  ? '0 1px 4px rgba(0,0,0,0.65)'
                                  : '0 1px 3px rgba(255,255,255,0.9)',
                              }}
                            >
                              {activeRoom.title}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] font-black tabular-nums ${previewTheme.countClass}`}
                          >
                            ılıl {Math.max(0, Number(activeRoom.onlineCount ?? 0))}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center justify-center">
                          <RoomLevelEmblem level={effectiveLevel} size={72} />
                        </div>
                      </div>
                    </div>
                    <p className="text-[10.5px] text-gray-500 mt-1.5 leading-snug">
                      Home screen ke Party box ka theme yahan se change hoga. Room Level Badge (LV.1–LV.20) room ke level ke hisab se hamesha automatic update hota hai.
                    </p>
                  </div>

                  {/* Auto Option + 8 Curated Box Themes */}
                  <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-0.5 no-scrollbar">
                    {/* Auto By Room Level */}
                    <div
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedCardThemeId('auto');
                      }}
                      className={`rounded-2xl border-2 p-2.5 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        selectedCardThemeId === 'auto'
                          ? 'border-purple-600 bg-purple-50/70 shadow-sm ring-2 ring-purple-200'
                          : 'border-gray-200 bg-white hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-16 h-10 rounded-xl overflow-hidden border border-purple-200 shrink-0 relative"
                          style={{ background: autoTheme.fallbackGradient }}
                        >
                          <SafeAssetImage
                            src={autoTheme.imageUrl}
                            alt=""
                            fallbackGradient={autoTheme.fallbackGradient}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-gray-900">
                              Auto (By Room Level)
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-[9px] font-black">
                              Recommended
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 truncate mt-0.5">
                            Currently uses {autoTheme.name} for LV.{effectiveLevel}
                          </p>
                        </div>
                      </div>
                      {selectedCardThemeId === 'auto' && (
                        <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* All Manual Party Box Themes */}
                    {PARTY_CARD_THEMES.map((boxTheme) => {
                      const isPicked = selectedCardThemeId === boxTheme.id;
                      return (
                        <div
                          key={boxTheme.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedCardThemeId(boxTheme.id);
                          }}
                          className={`rounded-2xl border-2 p-2.5 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                            isPicked
                              ? 'border-purple-600 bg-purple-50/70 shadow-sm ring-2 ring-purple-200'
                              : 'border-gray-200 bg-white hover:border-purple-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-16 h-10 rounded-xl overflow-hidden shrink-0 relative"
                              style={{
                                border: `1.5px solid ${boxTheme.borderColor}`,
                                background: boxTheme.fallbackGradient,
                              }}
                            >
                              <SafeAssetImage
                                src={boxTheme.imageUrl}
                                alt=""
                                fallbackGradient={boxTheme.fallbackGradient}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-gray-900 truncate">
                                  {boxTheme.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-black shrink-0">
                                  {boxTheme.tierTag}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-500 truncate mt-0.5">
                                {boxTheme.subtitle}
                              </p>
                            </div>
                          </div>
                          {isPicked && (
                            <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCurrentSubView('main')}
                      className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCardTheme(selectedCardThemeId)}
                      className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Apply Box Theme</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* ━━━━━━━━━━━━━━━━━━━━ 3. SUB-VIEW: ROOM BACKGROUND ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'room-background' && (
              <div className="p-4 space-y-4">
                {/* 1. Live Interactive Preview */}
                <div
                  className="relative rounded-2xl overflow-hidden border-2 border-purple-500/40 shadow-lg h-40 flex flex-col justify-between p-3"
                  style={{ background: selectedBgFallbackGradient }}
                >
                  <SafeAssetImage
                    src={selectedBgUrl}
                    alt=""
                    fallbackGradient={selectedBgFallbackGradient}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/75" />

                  {/* Top preview header */}
                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <img
                        src={activeRoom.host.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={activeRoom.host.name}
                        onError={(e) => {
                          e.currentTarget.src = DEFAULT_AVATAR_DATA_URI;
                        }}
                        className="w-7 h-7 rounded-full border border-white/60 object-cover"
                      />
                      <div>
                        <span className="text-xs font-black text-white drop-shadow-sm block leading-tight truncate max-w-[120px]">
                          {activeRoom.title}
                        </span>
                        <span className="text-[9px] font-bold text-amber-300">
                          Lvl {clampRoomLevel(activeRoom.level ?? 0)} · {getRoomLevelConfig(activeRoom.level ?? 0).name}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/80 text-white text-[9px] font-black uppercase tracking-wider backdrop-blur-xs">
                      Live Preview
                    </span>
                  </div>

                  {/* Seats preview */}
                  <div className="relative z-10 flex items-center justify-center space-x-2 pb-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <div
                        key={s}
                        className="w-6 h-6 rounded-full bg-white/20 border border-white/30 backdrop-blur-sm flex items-center justify-center text-[10px]"
                      >
                        💺
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Mode Selector: Presets vs Custom Image URL */}
                <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-gray-100 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setIsCustomMode(false)}
                    className={`flex-1 py-1.5 rounded-lg transition text-center cursor-pointer ${
                      !isCustomMode
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Preset Wallpapers
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustomMode(true)}
                    className={`flex-1 py-1.5 rounded-lg transition text-center cursor-pointer ${
                      isCustomMode
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Custom Image URL
                  </button>
                </div>

                {/* 3. Presets Grid */}
                {!isCustomMode ? (
                  <div className="grid grid-cols-2 gap-2.5 max-h-52 overflow-y-auto pr-0.5 no-scrollbar">
                    {availableBackgroundPresets.map((preset) => {
                      const isSelected = selectedBgUrl === preset.url;
                      return (
                        <div
                          key={preset.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedBgUrl(preset.url);
                          }}
                          className={`relative rounded-xl overflow-hidden cursor-pointer border-2 transition active:scale-95 group ${
                            isSelected
                              ? 'border-purple-600 ring-2 ring-purple-300 shadow-md'
                              : 'border-transparent hover:border-gray-300 shadow-xs'
                          }`}
                        >
                          <div
                            className="h-20 w-full relative overflow-hidden"
                            style={{ background: getRoomBackgroundFallbackGradient(preset.colors) }}
                          >
                            <SafeAssetImage
                              src={preset.url}
                              alt=""
                              fallbackGradient={getRoomBackgroundFallbackGradient(preset.colors)}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />
                            <span className="absolute top-1.5 left-1.5 z-10 max-w-[calc(100%-2.25rem)] truncate px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-xs text-[8.5px] font-black text-white leading-tight shadow-xs">
                              {preset.tag}
                            </span>
                            {isSelected && (
                              <div className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-md">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            )}
                          </div>
                          <div className="p-1.5 bg-white flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-gray-800 truncate">
                              {preset.name}
                            </span>
                            <span className="text-[9px] font-black text-purple-600 shrink-0">
                              {preset.tier}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3 p-3 rounded-2xl bg-gray-50 border border-gray-200">
                    <label className="text-xs font-bold text-gray-700 block">
                      Paste Image Link (JPG / PNG / WebP)
                    </label>
                    <input
                      type="url"
                      value={customImageUrl}
                      onChange={(e) => setCustomImageUrl(e.target.value)}
                      placeholder="https://example.com/room-cover.jpg"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-purple-500"
                    />
                    <button
                      type="button"
                      onClick={handleCustomUrlApply}
                      className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition active:scale-98 cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Load &amp; Apply Image</span>
                    </button>
                  </div>
                )}

                {/* 4. Action Buttons */}
                <div className="flex items-center space-x-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyWallpaper(selectedBgUrl)}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Apply Wallpaper</span>
                  </button>
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 4. SUB-VIEW: ENTER ROOM / ROOM LOCK ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'room-lock' && (
              <div className="p-4 space-y-4">
                <div className="bg-white border-y border-gray-100 divide-y divide-gray-100 -mx-4">
                  {/* Option 1: Free Mode */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setLockMode('public');
                    }}
                    className="px-4 py-4 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Free Mode</span>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${lockMode === 'public' ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-300'}`}>
                      {lockMode === 'public' && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>

                  {/* Option 2: Only room members can enter */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setLockMode('followers');
                    }}
                    className="px-4 py-4 flex items-center justify-between hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <span className="text-sm font-bold text-gray-900">Only room members can enter</span>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${lockMode === 'followers' ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-300'}`}>
                      {lockMode === 'followers' && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>

                  {/* Option 3: Password Required */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setLockMode('password');
                    }}
                    className="px-4 py-4 flex flex-col space-y-3 hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-gray-900">Password Required</span>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${lockMode === 'password' ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-300'}`}>
                        {lockMode === 'password' && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>

                    {/* PIN Config inputs if password required selected */}
                    {lockMode === 'password' && (
                      <div className="pt-3 border-t border-purple-100 space-y-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between text-xs font-bold text-gray-700">
                          <span>Set 4-Digit PIN:</span>
                          <button
                            type="button"
                            onClick={() => setShowPasswordDigits(!showPasswordDigits)}
                            className="text-purple-600 hover:text-purple-800 flex items-center gap-1 cursor-pointer"
                          >
                            {showPasswordDigits ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{showPasswordDigits ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>

                        {/* 4 Digit Display Boxes */}
                        <div className="flex items-center justify-center gap-2 py-1">
                          {[0, 1, 2, 3].map((idx) => (
                            <div
                              key={idx}
                              className="w-11 h-12 rounded-xl border-2 border-purple-300 bg-white flex items-center justify-center text-xl font-black text-purple-900 shadow-2xs"
                            >
                              {lockPasswordInput[idx] !== undefined
                                ? showPasswordDigits
                                  ? lockPasswordInput[idx]
                                  : '●'
                                : '-'}
                            </div>
                          ))}
                        </div>

                        {/* Numeric input field */}
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={lockPasswordInput}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                            setLockPasswordInput(digits);
                          }}
                          placeholder="Enter 4 digits (e.g. 1234)"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-purple-200 text-xs font-bold text-center tracking-widest text-purple-900 focus:outline-hidden focus:border-purple-500"
                        />

                        {/* Test Unlock Dialog Button */}
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setIsTestingUnlockModal(true);
                          }}
                          className="w-full py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer border border-purple-200"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Test 4-Digit Unlock Dialog (Visitor View)</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLockSettings}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save Lock Settings</span>
                  </button>
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 5. SUB-VIEW: SEAT SETUP ━━━━━━━━━━━━━━━━━━━━ */}
            {currentSubView === 'room-seats' && (
              <div className="p-4 space-y-4">
                {/* 1. Seat Capacity Options */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-gray-900 block">
                      1. Number of Seats (Capacity)
                    </label>
                    {isChatzoOfficial && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                        Fixed 20 Seats (Official)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[5, 8, 10, 16, 20].map((cap) => {
                      const isSelected = seatCapacityChoice === cap;
                      const isDisabled = isChatzoOfficial && cap !== CHATZO_OFFICIAL_SEAT_COUNT;
                      return (
                        <button
                          key={cap}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            if (isDisabled) return;
                            soundEngine.playClick();
                            setSeatCapacityChoice(cap);
                          }}
                          className={`py-2 rounded-xl text-center border-2 transition ${
                            isDisabled
                              ? 'border-gray-100 bg-gray-100 text-gray-400 opacity-50 cursor-not-allowed'
                              : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-900 font-black shadow-xs ring-2 ring-blue-200 active:scale-95 cursor-pointer'
                              : 'border-gray-200 bg-white text-gray-700 font-bold hover:border-gray-300 active:scale-95 cursor-pointer'
                          }`}
                        >
                          <span className="text-sm block">{cap}</span>
                          <span className="text-[9px] text-gray-400 block -mt-0.5">Seats</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Mini Stage Layout Visualizer */}
                <div className="p-3 rounded-2xl bg-gradient-to-b from-[#F1F5F9] to-[#EEF2FF] border border-[#E2E8F0] text-[#0F172A]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black text-[#4F46E5] uppercase tracking-wider">
                      Stage Layout Preview ({seatCapacityChoice} Seats)
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[8.5px] font-bold">
                      {seatCapacityChoice <= 8 ? '2 Rows' : 'Multi Rows'}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 justify-items-center">
                    {Array.from({ length: seatCapacityChoice }).map((_, idx) => (
                      <div
                        key={idx}
                        className="w-10 h-10 rounded-full bg-white border border-[#E2E8F0] flex flex-col items-center justify-center text-[9px] shadow-xs"
                      >
                        <span>💺</span>
                        <span className="text-[8px] font-bold text-[#64748B] -mt-0.5 tabular-nums">
                          #{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Take Seat Permission Mode */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-gray-900 block">
                    2. Take Seat Permission
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSeatModeChoice('free');
                      }}
                      className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                        seatModeChoice === 'free'
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <span className="text-xs font-black text-gray-900 block">
                        Free to Sit (Open)
                      </span>
                      <span className="text-[9.5px] text-gray-500 block leading-tight mt-0.5">
                        Anyone can tap empty seat to speak
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSeatModeChoice('request');
                      }}
                      className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                        seatModeChoice === 'request'
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <span className="text-xs font-black text-gray-900 block">
                        Admin Approval Only
                      </span>
                      <span className="text-[9.5px] text-gray-500 block leading-tight mt-0.5">
                        Admin must invite or approve
                      </span>
                    </button>
                  </div>
                </div>

                {/* 4. Quick Seat Controls: Lock All / Unlock All */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-gray-900 block">
                    3. Quick Seat Actions
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleLockAllEmptySeats}
                      className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Lock Empty Seats</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleUnlockAllSeats}
                      className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Unlock All Seats</span>
                    </button>
                  </div>
                </div>

                {/* 5. Auto Mute on Seat Toggle */}
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                      <VolumeX className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-900 block leading-tight">
                        Auto-Mute on Take Seat
                      </span>
                      <span className="text-[10px] text-gray-500">
                        Microphone starts muted when taking a seat
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoMuteOnSeat}
                    onChange={(e) => setAutoMuteOnSeat(e.target.checked)}
                    className="w-4 h-4 accent-purple-600 cursor-pointer"
                  />
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApplySeatSetup}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Apply Seats</span>
                  </button>
                </div>
              </div>
            )}

            {/* ━━━━━━━━━━━━━━━━━━━━ 6. SUB-VIEW: ADMIN SETTING ━━━━━━━━━━━━━━━━━━━━ */}
            {/* User requirement: "Admin setting, jo user admin hoga wo sirf music play karskta, kik kar skta, user ko seat se remove and seat pe le skta" */}
            {currentSubView === 'room-admin' && (
              <div className="p-4 space-y-4">
                {/* 1. ADMIN PERMISSIONS EXPLAINER CARDS */}
                <div className="p-3 rounded-2xl bg-gradient-to-br from-pink-500/10 via-purple-500/10 to-indigo-500/10 border border-purple-200 space-y-2.5">
                  <div className="flex items-center space-x-2 text-purple-900">
                    <ShieldCheck className="w-4 h-4 text-pink-600" />
                    <span className="text-xs font-black tracking-tight">
                      Room Admin Capabilities (अधिकार)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Permission 1: Music Play */}
                    <div className="p-2 rounded-xl bg-white/80 border border-purple-100 flex items-start space-x-2 shadow-2xs">
                      <div className="w-6 h-6 rounded-lg bg-pink-100 text-pink-600 flex items-center justify-center shrink-0 mt-0.5">
                        <Music className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="text-[11px] font-black text-gray-900 block leading-tight">
                          Music Play
                        </span>
                        <span className="text-[9.5px] text-gray-500 leading-tight block">
                          Sirf admin music play kar sakta hai
                        </span>
                      </div>
                    </div>

                    {/* Permission 2: Kick User */}
                    <div className="p-2 rounded-xl bg-white/80 border border-purple-100 flex items-start space-x-2 shadow-2xs">
                      <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                        <UserX className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="text-[11px] font-black text-gray-900 block leading-tight">
                          Kik User
                        </span>
                        <span className="text-[9.5px] text-gray-500 leading-tight block">
                          User ko room se kick kar sakta hai
                        </span>
                      </div>
                    </div>

                    {/* Permission 3: Seat Remove */}
                    <div className="p-2 rounded-xl bg-white/80 border border-purple-100 flex items-start space-x-2 shadow-2xs">
                      <div className="w-6 h-6 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                        <LogOut className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="text-[11px] font-black text-gray-900 block leading-tight">
                          Seat se Remove
                        </span>
                        <span className="text-[9.5px] text-gray-500 leading-tight block">
                          User ko seat se hata sakta hai
                        </span>
                      </div>
                    </div>

                    {/* Permission 4: Take to Seat */}
                    <div className="p-2 rounded-xl bg-white/80 border border-purple-100 flex items-start space-x-2 shadow-2xs">
                      <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                        <UserPlus className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="text-[11px] font-black text-gray-900 block leading-tight">
                          Seat pe Le Sakta
                        </span>
                        <span className="text-[9.5px] text-gray-500 leading-tight block">
                          User ko seat pe bitha sakta hai
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. RULE TOGGLES */}
                <div className="space-y-2">
                  {/* Strict Music rule toggle */}
                  <div
                    onClick={handleToggleAdminMusic}
                    className="p-3 rounded-xl bg-white border border-gray-200 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                        <Music className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-gray-900 block leading-tight">
                          Strict Admin-Only Music
                        </span>
                        <span className="text-[10px] text-gray-500">
                          {adminOnlyMusic
                            ? 'Sirf Host aur Admin music play kar sakte hain'
                            : 'Koyi bhi music play kar sakta hai'}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out ${
                        adminOnlyMusic ? 'bg-purple-600' : 'bg-gray-300'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform duration-200 ease-in-out shadow-xs ${
                          adminOnlyMusic ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. APPOINTED ADMINS LIST */}
                <div className="space-y-2">
                  {isChatzoOfficial && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[10.5px] font-bold text-amber-900 flex items-center justify-between gap-2">
                      <span>
                        👑 Official Main Admin ID: <strong className="font-mono">{CHATZO_OFFICIAL_MAIN_ADMIN_ID}</strong>
                      </span>
                      <span className="text-[9.5px] text-amber-700">
                        {isOfficialMainAdmin ? 'You have full control' : 'Only 78350001 grants admin'}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-gray-900">
                      Room Admins List ({adminMembers.length})
                    </span>
                    {canManageOfficialAdmins && (
                      <button
                        type="button"
                        onClick={() => setIsAddAdminPickerOpen(true)}
                        className="px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black flex items-center gap-1 transition active:scale-95 shadow-2xs cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Add Admin</span>
                      </button>
                    )}
                  </div>

                  {/* Host / Main Admin Row */}
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <div className="relative">
                        <img
                          src={activeRoom.host.avatar}
                          alt={activeRoom.host.name}
                          className="w-8 h-8 rounded-full border border-amber-400 object-cover"
                        />
                        <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[7px] font-black">
                          👑
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-black text-gray-900 block leading-tight">
                          {activeRoom.host.name}
                        </span>
                        <span className="text-[10px] text-amber-700 font-bold">
                          {isChatzoOfficial
                            ? `Main Admin ID: ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} (Full Control)`
                            : 'Room Owner / Host (Full Control)'}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-amber-200 text-amber-900 text-[9px] font-black uppercase">
                      Main Admin
                    </span>
                  </div>

                  {/* Appointed Admins */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5 no-scrollbar">
                    {adminMembers.map((admin) => (
                      <div
                        key={admin.userId}
                        className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-center justify-between hover:bg-gray-50/80 transition shadow-2xs"
                      >
                        <div className="flex items-center space-x-2.5">
                          <img
                            src={admin.avatar}
                            alt={admin.name}
                            className="w-8 h-8 rounded-full border border-purple-300 object-cover"
                          />
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-xs font-bold text-gray-900">
                                {admin.name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded-md bg-purple-100 text-purple-700 text-[8.5px] font-black">
                                ADMIN
                              </span>
                              {admin.uniqueId && (
                                <span className="text-[9px] text-gray-400 font-mono">
                                  ID:{admin.uniqueId}
                                </span>
                              )}
                            </div>
                            <span className="text-[9.5px] text-emerald-600 font-bold block">
                              🎵 Music • 🥾 Kick • 💺 Seats
                            </span>
                          </div>
                        </div>

                        {canManageOfficialAdmins && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(admin.userId, admin.name)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                            title="Remove Admin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setCurrentSubView('main')}
                    className="w-full py-2.5 rounded-xl bg-purple-600 text-white text-xs font-black shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Done Admin Settings</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =======================================================================
          ADD ADMIN MEMBER PICKER MODAL
         ======================================================================= */}
      {isAddAdminPickerOpen && (
        <div className="fixed inset-0 z-[1005] isolate pointer-events-auto flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-md select-none">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <div className="flex items-center space-x-2">
                <Shield className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-black text-gray-900">Assign Room Admin</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddAdminPickerOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-gray-500">
              Select a member to grant Admin permissions: Music Play, Kik User, Seat Remove &amp; Seat Invite.
            </p>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={adminSearchQuery}
                onChange={(e) => setAdminSearchQuery(e.target.value)}
                placeholder="Search user by ID (7835...) or name..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-purple-500"
              />
            </div>

            {/* Members List (Seated Room Participants + Real Firestore Users) */}
            <div className="space-y-1.5 max-h-56 overflow-y-auto no-scrollbar">
              {(() => {
                const seatedUsers: User[] = (activeRoom.seats || [])
                  .map((s) => s.user)
                  .filter((u): u is User => Boolean(u && u.id));
                const combinedPool: User[] = [...seatedUsers, ...directoryUsers];
                const dedupedPool = combinedPool.filter(
                  (u, i, arr) =>
                    u.id !== activeRoom.host.id &&
                    !isMainOfficialRoomAdmin(u) &&
                    arr.findIndex((x) => x.id === u.id) === i
                );

                const q = adminSearchQuery.trim().toLowerCase();
                const realCandidates = dedupedPool.filter((u) => {
                  if (!q) return true;
                  return (
                    (u.name || '').toLowerCase().includes(q) ||
                    (u.uniqueId || '').toLowerCase().includes(q) ||
                    (u.username || '').toLowerCase().includes(q)
                  );
                });

                if (loadingDirectoryUsers && realCandidates.length === 0) {
                  return (
                    <div className="py-6 text-center text-xs text-gray-400">
                      Loading Chatzo users...
                    </div>
                  );
                }

                if (realCandidates.length === 0) {
                  return (
                    <div className="py-6 text-center text-xs text-gray-400">
                      No matching Chatzo users found.
                    </div>
                  );
                }

                return realCandidates.map((candidate) => {
                  const isAlreadyAdmin = adminMembers.some(
                    (a) =>
                      a.userId === candidate.id ||
                      (Boolean(candidate.uniqueId) && a.uniqueId === candidate.uniqueId)
                  );
                  return (
                    <div
                      key={candidate.id}
                      className="p-2 rounded-xl border border-gray-100 flex items-center justify-between hover:bg-purple-50/40 transition"
                    >
                      <div className="flex items-center space-x-2.5">
                        <img
                          src={candidate.avatar}
                          alt={candidate.name}
                          className="w-8 h-8 rounded-full border border-gray-200 object-cover"
                        />
                        <div>
                          <span className="text-xs font-bold text-gray-900 block leading-tight">
                            {candidate.name}
                          </span>
                          <span className="text-[10px] text-gray-400 font-medium">
                            {candidate.uniqueId ? `ID:${candidate.uniqueId} • ` : ''}
                            {candidate.gender === 'male' ? 'Male' : 'Female'} • LV.{candidate.level || 5}
                          </span>
                        </div>
                      </div>

                      {isAlreadyAdmin ? (
                        <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">
                          Current Admin
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddAdmin(candidate)}
                          className="px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition active:scale-95 cursor-pointer shadow-xs"
                        >
                          + Make Admin
                        </button>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          TEST 6-DIGIT PASSWORD UNLOCK DIALOG (VISITOR VIEW PREVIEW)
         ======================================================================= */}
      {isTestingUnlockModal && (
        <RoomPasswordUnlockModal
          isOpen={isTestingUnlockModal}
          room={{
            ...activeRoom,
            lockMode: 'password',
            lockPassword: lockPasswordInput || '123456',
          }}
          onSuccess={() => {
            showToast('Test Password Verified! Unlock succeeded 🎉', 'success');
            setIsTestingUnlockModal(false);
          }}
          onCancel={() => setIsTestingUnlockModal(false)}
          isTestMode={true}
        />
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
