import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowLeft, Swords, Cake, Trophy, Sparkles, Heart, ShieldAlert, Radio } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CouplePickMe } from './tools/CouplePickMe';
import { soundEngine } from '../../utils/soundEffects';

interface RoomToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOwner?: boolean;
  isAdmin?: boolean;
  onOpenSettings?: () => void;
  onOpenMusic?: () => void;
  onOpenBirthdayParty?: () => void;
  onOpenInvite?: () => void;
  onLeaveRoom?: () => void;
  onOpenRoomManagement?: () => void;
  onOpenAvatarCustomization?: () => void;
  initialTab?: string;
}

export type ToolTab = 'pick-me' | 'birthday-party' | 'lucky-bag' | 'room-pk' | 'charisma' | 'settings' | 'music';

/* =======================================================================
   HIGH FIDELITY 3D ICONS MATCHING THE REFERENCE IMAGE
   ======================================================================= */

// 1. PICK ME ICON: 3D Pink Heart-Planet with Saturn rings & cute happy expression
const PickMeIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <radialGradient id="pickme-sphere" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#ff94c2" />
        <stop offset="45%" stopColor="#ff2d78" />
        <stop offset="85%" stopColor="#c7004f" />
        <stop offset="100%" stopColor="#7a002e" />
      </radialGradient>
      <linearGradient id="pickme-ring" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffe680" />
        <stop offset="40%" stopColor="#ffd11a" />
        <stop offset="70%" stopColor="#00f2fe" />
        <stop offset="100%" stopColor="#4facfe" />
      </linearGradient>
      <filter id="pickme-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    {/* Planetary Ring (Back part) */}
    <ellipse
      cx="50"
      cy="53"
      rx="44"
      ry="14"
      fill="none"
      stroke="url(#pickme-ring)"
      strokeWidth="7"
      transform="rotate(-18 50 53)"
      opacity="0.85"
    />
    {/* 3D Heart-Planet Body */}
    <circle cx="50" cy="48" r="32" fill="url(#pickme-sphere)" filter="url(#pickme-glow)" />
    {/* Planet Specular Highlight */}
    <ellipse cx="40" cy="32" rx="12" ry="7" fill="#ffffff" opacity="0.45" transform="rotate(-25 40 32)" />
    {/* Planetary Ring (Front part with depth gap) */}
    <path
      d="M 12 60 C 22 75 75 75 88 47"
      fill="none"
      stroke="url(#pickme-ring)"
      strokeWidth="7"
      strokeLinecap="round"
      transform="rotate(-18 50 53)"
    />
    {/* Cute smiling face / heart on planet */}
    <circle cx="43" cy="44" r="3" fill="#ffffff" />
    <circle cx="57" cy="44" r="3" fill="#ffffff" />
    <path d="M 46 51 Q 50 56 54 51" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
    {/* Floating tiny heart */}
    <path
      d="M 24 22 C 24 18 20 16 18 19 C 16 16 12 18 12 22 C 12 26 18 30 18 30 C 18 30 24 26 24 22 Z"
      fill="#ff6ba3"
    />
  </svg>
);

// 2. BIRTHDAY PARTY ICON: Multi-tiered celebration cake with lit candles & golden trim
const BirthdayPartyIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <linearGradient id="cake-base" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fff8eb" />
        <stop offset="50%" stopColor="#faecd0" />
        <stop offset="100%" stopColor="#e3c794" />
      </linearGradient>
      <linearGradient id="cake-icing" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#ffe6ea" />
      </linearGradient>
      <linearGradient id="gold-platter" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#d4af37" />
        <stop offset="50%" stopColor="#fff2a3" />
        <stop offset="100%" stopColor="#aa7c11" />
      </linearGradient>
      <radialGradient id="flame" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="35%" stopColor="#ffe600" />
        <stop offset="85%" stopColor="#ff4800" />
        <stop offset="100%" stopColor="#c40000" />
      </radialGradient>
    </defs>
    {/* Platter Stand */}
    <ellipse cx="50" cy="84" rx="42" ry="7" fill="url(#gold-platter)" />
    <path d="M 40 84 L 44 91 L 56 91 L 60 84 Z" fill="#aa7c11" />
    <ellipse cx="50" cy="91" rx="20" ry="3.5" fill="url(#gold-platter)" />
    {/* Bottom Cake Tier */}
    <path d="M 20 62 L 20 78 C 20 84 80 84 80 78 L 80 62 Z" fill="url(#cake-base)" />
    <ellipse cx="50" cy="62" rx="30" ry="8" fill="url(#cake-icing)" />
    {/* Bottom Tier Frosting drips */}
    <path
      d="M 20 62 C 25 70 30 63 35 69 C 40 64 45 70 50 64 C 55 70 60 63 65 69 C 70 63 75 70 80 62"
      fill="none"
      stroke="#ffffff"
      strokeWidth="4"
      strokeLinecap="round"
    />
    {/* Top Cake Tier */}
    <path d="M 30 44 L 30 56 C 30 61 70 61 70 56 L 70 44 Z" fill="url(#cake-base)" />
    <ellipse cx="50" cy="44" rx="20" ry="6" fill="url(#cake-icing)" />
    {/* Strawberries / Berries */}
    <circle cx="34" cy="59" r="3" fill="#ff1f4b" />
    <circle cx="50" cy="61" r="3.2" fill="#ff1f4b" />
    <circle cx="66" cy="59" r="3" fill="#ff1f4b" />
    {/* Candles */}
    {/* Left Candle */}
    <rect x="38" y="29" width="3" height="12" fill="#ff6b9d" rx="1.5" />
    <ellipse cx="39.5" cy="23" rx="2.5" ry="4" fill="url(#flame)" />
    {/* Center Candle (Taller) */}
    <rect x="48.5" y="24" width="3.5" height="16" fill="#ffe066" rx="1.5" />
    <ellipse cx="50.2" cy="18" rx="3" ry="5" fill="url(#flame)" />
    {/* Right Candle */}
    <rect x="59" y="29" width="3" height="12" fill="#4dabf7" rx="1.5" />
    <ellipse cx="60.5" cy="23" rx="2.5" ry="4" fill="url(#flame)" />
    {/* Sparkles */}
    <circle cx="24" cy="26" r="1.5" fill="#ffe066" />
    <circle cx="76" cy="28" r="2" fill="#ffe066" />
  </svg>
);

// 3. LUCKY BAG ICON: 3D Red Silk Chinese Lucky Pouch with gold cords, knot & tassels
const LuckyBagIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <radialGradient id="bag-body" cx="42%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#ff4d66" />
        <stop offset="35%" stopColor="#e60026" />
        <stop offset="75%" stopColor="#a80017" />
        <stop offset="100%" stopColor="#54000b" />
      </radialGradient>
      <linearGradient id="gold-knot" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fff3a1" />
        <stop offset="40%" stopColor="#ffcc00" />
        <stop offset="80%" stopColor="#cc9900" />
        <stop offset="100%" stopColor="#7a5c00" />
      </linearGradient>
      <radialGradient id="coin-gold" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="30%" stopColor="#ffe666" />
        <stop offset="70%" stopColor="#ffb300" />
        <stop offset="100%" stopColor="#b37700" />
      </radialGradient>
    </defs>
    {/* Gold coins spilling from top */}
    <circle cx="43" cy="22" r="7" fill="url(#coin-gold)" stroke="#aa7c11" strokeWidth="1" />
    <circle cx="58" cy="21" r="6" fill="url(#coin-gold)" stroke="#aa7c11" strokeWidth="1" />
    {/* Ruffled Top Neck */}
    <path
      d="M 32 30 C 26 22 40 18 50 20 C 60 18 74 22 68 30 C 62 33 38 33 32 30 Z"
      fill="#d40022"
    />
    {/* Main Round Pouch Body */}
    <path
      d="M 34 32 C 16 42 12 76 34 87 C 44 92 56 92 66 87 C 88 76 84 42 66 32 Z"
      fill="url(#bag-body)"
    />
    {/* Highlight sheen */}
    <path
      d="M 28 45 C 22 55 24 72 35 80"
      fill="none"
      stroke="#ffffff"
      strokeWidth="3.5"
      strokeLinecap="round"
      opacity="0.35"
    />
    {/* Gold Tied Rope Neck */}
    <ellipse cx="50" cy="33" rx="16" ry="4" fill="none" stroke="url(#gold-knot)" strokeWidth="4.5" />
    {/* Center Gold Medallion / Coin */}
    <circle cx="50" cy="58" r="13" fill="url(#coin-gold)" stroke="#805500" strokeWidth="1.5" />
    <rect x="46" y="54" width="8" height="8" fill="#805500" rx="1" />
    {/* Gold Knot Ribbon & Tassels */}
    <circle cx="50" cy="35" r="4.5" fill="url(#gold-knot)" />
    <path d="M 44 37 L 36 50 L 39 51 L 47 38 Z" fill="url(#gold-knot)" />
    <path d="M 56 37 L 64 50 L 61 51 L 53 38 Z" fill="url(#gold-knot)" />
    {/* Sparkle Stars */}
    <polygon points="20,38 22,43 27,45 22,47 20,52 18,47 13,45 18,43" fill="#ffe066" />
    <polygon points="80,48 81.5,52 85,53 81.5,55 80,59 78.5,55 75,53 78.5,52" fill="#ffe066" />
  </svg>
);

// 4. ROOM PK ICON: 3D Metallic Diamond Crest Shield with Wings & bold "PK"
const RoomPkIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <linearGradient id="shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ff007f" />
        <stop offset="50%" stopColor="#b000b5" />
        <stop offset="100%" stopColor="#0077ff" />
      </linearGradient>
      <linearGradient id="wing-gold" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fff2a3" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
      <linearGradient id="pk-text" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="40%" stopColor="#fff176" />
        <stop offset="80%" stopColor="#ff9800" />
        <stop offset="100%" stopColor="#e65100" />
      </linearGradient>
      <filter id="pk-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000000" floodOpacity="0.6" />
      </filter>
    </defs>
    {/* Left Metallic Wings */}
    <path
      d="M 28 35 C 16 30 8 36 6 48 C 14 46 22 48 26 55 C 16 57 12 65 14 72 C 22 68 28 66 33 67 Z"
      fill="url(#wing-gold)"
    />
    {/* Right Metallic Wings */}
    <path
      d="M 72 35 C 84 30 92 36 94 48 C 86 46 78 48 74 55 C 84 57 88 65 86 72 C 78 68 72 66 67 67 Z"
      fill="url(#wing-gold)"
    />
    {/* Center Diamond Shield Badge */}
    <path
      d="M 50 14 L 74 26 L 70 64 L 50 86 L 30 64 L 26 26 Z"
      fill="url(#shield-grad)"
      stroke="#ffe082"
      strokeWidth="2.5"
      filter="url(#pk-shadow)"
    />
    {/* Shield inner bevel line */}
    <path
      d="M 50 19 L 69 29 L 66 61 L 50 79 L 34 61 L 31 29 Z"
      fill="none"
      stroke="#ffffff"
      strokeWidth="1.2"
      opacity="0.6"
    />
    {/* Big 3D Bold "PK" Letters */}
    <text
      x="50"
      y="58"
      textAnchor="middle"
      fill="url(#pk-text)"
      stroke="#4a001a"
      strokeWidth="2.5"
      fontSize="30"
      fontWeight="900"
      fontFamily="Impact, Arial Black, sans-serif"
      letterSpacing="1"
      filter="url(#pk-shadow)"
    >
      PK
    </text>
    {/* Yellow Star at top */}
    <polygon
      points="50,11 52,16 57,17 53,20 54,25 50,22 46,25 47,20 43,17 48,16"
      fill="#ffe066"
    />
  </svg>
);

// 5. SETTING ICON: High-detail 3D Metallic Golden-Cyan Cogwheel Gear
const SettingIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <linearGradient id="gear-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fff3b0" />
        <stop offset="35%" stopColor="#f59e0b" />
        <stop offset="70%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </linearGradient>
      <radialGradient id="gear-core" cx="45%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#22d3ee" />
        <stop offset="60%" stopColor="#0891b2" />
        <stop offset="100%" stopColor="#083344" />
      </radialGradient>
      <filter id="gear-glow">
        <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#f59e0b" floodOpacity="0.4" />
      </filter>
    </defs>
    {/* Outer 3D Cog Wheel with 8 Teeth */}
    <path
      d="M 45 10 L 55 10 L 57 18 C 61 19.5 65 22 68 25 L 76 22 L 83 29 L 80 37 C 83 40 85 44 86.5 48 L 94 50 L 94 60 L 86.5 62 C 85 66 83 70 80 73 L 83 81 L 76 88 L 68 85 C 65 88 61 90.5 57 92 L 55 100 L 45 100 L 43 92 C 39 90.5 35 88 32 85 L 24 88 L 17 81 L 20 73 C 17 70 15 66 13.5 62 L 6 60 L 6 50 L 13.5 48 C 15 44 17 40 20 37 L 17 29 L 24 22 L 32 25 C 35 22 39 19.5 43 18 Z"
      fill="url(#gear-gold)"
      filter="url(#gear-glow)"
    />
    {/* Inner Circular Rim */}
    <circle cx="50" cy="55" r="24" fill="#1b122e" stroke="#fcd34d" strokeWidth="2.5" />
    {/* Cyan Core Indicator */}
    <circle cx="50" cy="55" r="14" fill="url(#gear-core)" stroke="#67e8f9" strokeWidth="2" />
    {/* Center Axle Dot */}
    <circle cx="50" cy="55" r="5" fill="#ffffff" />
    {/* Gear Highlights */}
    <circle cx="45" cy="50" r="2" fill="#ffffff" opacity="0.8" />
  </svg>
);

// 6. MUSIC ICON: Circular Sky-Blue Music Player Icon with White Double Beamed Note (Matching User Reference)
export const MusicIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <filter id="music-blue-glow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#29b6f6" floodOpacity="0.45" />
      </filter>
    </defs>
    {/* Soft Outer Ring */}
    <circle cx="50" cy="50" r="46" fill="#d8eefb" opacity="0.85" filter="url(#music-blue-glow)" />
    {/* Main Sky-Blue Circle */}
    <circle cx="50" cy="50" r="42.5" fill="#2cb5f8" />
    {/* White Double Beamed Eighth Note (♫) matching reference image */}
    <path
      d="M 41 25.5 L 68.5 20.5 L 68.5 64 C 68.5 70.5 62.5 75.5 55.5 75 C 49.5 74.5 45.5 70 46 64.5 C 46.5 58.5 52.5 54.5 58.5 55 C 60 55.1 61.4 55.5 62.5 56.2 L 62.5 32.5 L 44.5 36 L 44.5 68.5 C 44.5 75 38.5 80 31.5 79.5 C 25.5 79 21.5 74.5 22 69 C 22.5 63 28.5 59 34.5 59.5 C 36 59.6 37.4 60 38.5 60.7 L 41 25.5 Z"
      fill="#ffffff"
    />
  </svg>
);

// 7. CHARISMA ICON: 3D Glowing Gift & Flame Trophy Counter Badge
const CharismaIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 100 100" className={className}>
    <defs>
      <radialGradient id="charisma-orb" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#ff9de6" />
        <stop offset="45%" stopColor="#d946ef" />
        <stop offset="80%" stopColor="#7e22ce" />
        <stop offset="100%" stopColor="#3b0764" />
      </radialGradient>
      <linearGradient id="charisma-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
      <filter id="charisma-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#e879f9" floodOpacity="0.6" />
      </filter>
    </defs>
    {/* Outer Golden Ring */}
    <circle
      cx="50"
      cy="50"
      r="43"
      fill="url(#charisma-orb)"
      stroke="url(#charisma-gold)"
      strokeWidth="4"
      filter="url(#charisma-glow)"
    />
    {/* Specular Highlight */}
    <ellipse cx="38" cy="30" rx="14" ry="7" fill="#ffffff" opacity="0.35" transform="rotate(-22 38 30)" />
    {/* Crown / Gift Heart Emblem in Center */}
    <path
      d="M 50 74 C 26 57 22 37 35 28 C 43 22 50 32 50 32 C 50 32 57 22 65 28 C 78 37 74 57 50 74 Z"
      fill="url(#charisma-gold)"
      stroke="#ffffff"
      strokeWidth="2"
    />
    {/* Sparkle Stars */}
    <polygon points="50,14 52,20 58,22 52,24 50,30 48,24 42,22 48,20" fill="#ffffff" />
    <circle cx="24" cy="44" r="2.2" fill="#fef08a" />
    <circle cx="76" cy="44" r="2.2" fill="#fef08a" />
  </svg>
);

/* =======================================================================
   ROOM TOOLS MODAL COMPONENT (ACTIVITIES & TEMPLATES)
   ======================================================================= */

export const RoomToolsModal: React.FC<RoomToolsModalProps> = ({
  isOpen,
  onClose,
  isOwner = false,
  isAdmin = false,
  onOpenSettings,
  onOpenMusic,
  onOpenBirthdayParty,
  onOpenRoomManagement,
  onOpenAvatarCustomization,
}) => {
  const {
    activeRoom,
    sendRoomMessage,
    openSendLuckyBagModal,
    showToast,
    setPickMeMode,
    isCharismaCounterOn,
    setRoomCharismaCounterMode,
    resetRoomCharismaCounter,
  } = useApp();

  // Sub-feature states (Pick Me, Lucky Bag, Room PK, Birthday Party, Charisma)
  const [activeSubView, setActiveSubView] = useState<'pick-me' | 'room-pk' | 'birthday-party' | 'charisma' | null>(null);

  // Room PK State
  const [pkActive, setPkActive] = useState(false);
  const [blueScore, setBlueScore] = useState(1240);
  const [redScore, setRedScore] = useState(980);

  // Birthday Party State
  const [birthdayActive, setBirthdayActive] = useState(false);

  if (!isOpen || !activeRoom) return null;

  const isOwnerOrAdmin = Boolean(isOwner || isAdmin);

  const toolItems = [
    {
      id: 'pick-me',
      label: 'Pick Me',
      icon: <PickMeIcon className="w-14 h-14" />,
      onClick: () => {
        soundEngine.playClick();
        if (!isOwnerOrAdmin) {
          showToast('Only Room Host and Admin can start Pick Me!', 'error');
          return;
        }
        onClose();
        setPickMeMode(true);
        showToast('💗 PickMe Mode On! Tap a user to Pick', 'info');
      },
    },
    {
      id: 'birthday-party',
      label: 'Birthday Party',
      icon: <BirthdayPartyIcon className="w-14 h-14" />,
      isHold: true,
      onClick: () => {
        soundEngine.playClick();
        onClose();
        if (onOpenBirthdayParty) {
          onOpenBirthdayParty();
        } else {
          showToast('🎂 Birthday Party is currently on hold and not active right now.', 'info');
        }
      },
    },
    {
      id: 'lucky-bag',
      label: 'Lucky Bag',
      icon: <LuckyBagIcon className="w-14 h-14" />,
      onClick: () => {
        soundEngine.playCoinReward();
        onClose();
        openSendLuckyBagModal();
      },
    },
    {
      id: 'room-pk',
      label: 'Room PK',
      icon: <RoomPkIcon className="w-14 h-14" />,
      onClick: () => {
        soundEngine.playClick();
        setActiveSubView('room-pk');
      },
    },
    ...(isOwnerOrAdmin
      ? [
          {
            id: 'charisma',
            label: 'Charisma',
            icon: <CharismaIcon className="w-14 h-14" />,
            onClick: () => {
              soundEngine.playClick();
              setActiveSubView('charisma');
            },
          },
          {
            id: 'management',
            label: 'Room Manage',
            icon: (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 flex items-center justify-center shadow-lg shadow-amber-950/60 border border-amber-300/40">
                <ShieldAlert className="w-8 h-8 text-white filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
              </div>
            ),
            onClick: () => {
              soundEngine.playClick();
              onClose();
              onOpenRoomManagement?.();
            },
          },
        ]
      : []),
    {
      id: 'avatar-frames',
      label: 'Frames & Badges',
      icon: (
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 via-rose-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-950/60 border border-pink-300/40 relative">
          <Sparkles className="w-8 h-8 text-amber-300 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] animate-pulse" />
          <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-amber-400 text-black text-[7.5px] font-black uppercase">
            VIP
          </span>
        </div>
      ),
      onClick: () => {
        soundEngine.playClick();
        onClose();
        onOpenAvatarCustomization?.();
      },
    },
    ...(isOwnerOrAdmin
      ? [
          {
            id: 'settings',
            label: 'Setting',
            icon: <SettingIcon className="w-14 h-14" />,
            onClick: () => {
              soundEngine.playClick();
              onClose();
              onOpenSettings?.();
            },
          },
        ]
      : []),
    {
      id: 'music',
      label:
        isOwnerOrAdmin || activeRoom?.adminOnlyMusic === false
          ? 'Music Control'
          : 'Listen Music',
      icon: <MusicIcon className="w-14 h-14" />,
      onClick: () => {
        soundEngine.playClick();
        onClose();
        onOpenMusic?.();
      },
    },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center select-none pointer-events-auto">
        {/* Soft Dim Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-md cursor-pointer z-0"
        />

        {/* Bottom Sheet Container */}
        <motion.div
          initial={{ y: '100%', opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative w-full max-w-md bg-white border-t border-[#E2E8F0] rounded-t-[32px] pt-3 pb-6 px-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] z-10 flex flex-col overflow-hidden max-h-[85vh]"
        >
          {/* Top Pill Handle */}
          <div className="w-10 h-1 bg-[#E2E8F0] rounded-full mx-auto mb-2" />

          {/* Header */}
          <div className="flex items-center justify-between px-2 pb-3 border-b border-[#E2E8F0]">
            {activeSubView ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveSubView(null);
                }}
                className="flex items-center space-x-1.5 text-xs font-black text-[#6366F1] hover:text-[#4F46E5] transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Tools</span>
              </button>
            ) : (
              <h3 className="text-base font-black text-[#0F172A] tracking-wide">
                Activities &amp; Templates
              </h3>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer transition active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* =======================================================================
              SUBVIEW 1: PICK ME (COUPLE MATCHING)
             ======================================================================= */}
          {activeSubView === 'pick-me' && (
            <div className="py-3 overflow-y-auto no-scrollbar">
              <CouplePickMe />
            </div>
          )}

          {/* =======================================================================
              SUBVIEW 2: ROOM PK BATTLE
             ======================================================================= */}
          {activeSubView === 'room-pk' && (
            <div className="py-4 space-y-4 text-center animate-in fade-in">
              <div className="flex items-center justify-center space-x-2">
                <RoomPkIcon className="w-16 h-16 animate-pulse" />
              </div>
              <div>
                <h4 className="text-lg font-black text-[#0F172A] flex items-center justify-center space-x-2">
                  <Swords className="w-5 h-5 text-rose-500" />
                  <span>Room PK Challenge</span>
                </h4>
                <p className="text-xs text-[#64748B] mt-1">
                  Battle between Red &amp; Blue teams for gift supremacy!
                </p>
              </div>

              {/* PK Score Progress Bar */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between text-xs font-black tabular-nums">
                  <span className="text-blue-600">BLUE TEAM: {blueScore}</span>
                  <span className="text-rose-600">RED TEAM: {redScore}</span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#E2E8F0] overflow-hidden flex border border-[#CBD5E1]">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all duration-500"
                    style={{
                      width: `${(blueScore / (blueScore + redScore || 1)) * 100}%`,
                    }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-pink-500 to-rose-600 transition-all duration-500"
                    style={{
                      width: `${(redScore / (blueScore + redScore || 1)) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playCoinReward();
                    setBlueScore((prev) => prev + 500);
                    showToast('💙 +500 Cheer for Blue Team!', 'info');
                    sendRoomMessage('⚔️ Blue team cheered with +500 PK Points!');
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-black text-xs transition active:scale-95 cursor-pointer shadow-md"
                >
                  Cheer Blue (+500)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playCoinReward();
                    setRedScore((prev) => prev + 500);
                    showToast('❤️ +500 Cheer for Red Team!', 'error');
                    sendRoomMessage('⚔️ Red team cheered with +500 PK Points!');
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:brightness-110 text-white font-black text-xs transition active:scale-95 cursor-pointer shadow-md"
                >
                  Cheer Red (+500)
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSuccess();
                  setPkActive(!pkActive);
                  showToast(
                    !pkActive ? '🔥 Room PK Battle Started!' : '🏁 Room PK Battle Ended!',
                    'success'
                  );
                  sendRoomMessage(
                    !pkActive
                      ? '⚔️ Room PK Battle has officially begun! Support your side!'
                      : '🏆 Room PK Battle completed! Thank you all for participating!'
                  );
                }}
                className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-wider transition active:scale-95 cursor-pointer shadow-md ${
                  pkActive
                    ? 'bg-rose-50 border border-rose-300 text-rose-700 hover:bg-rose-100'
                    : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:brightness-105'
                }`}
              >
                {pkActive ? 'End PK Battle' : 'Start 5-Minute Room PK'}
              </button>
            </div>
          )}

          {/* =======================================================================
              SUBVIEW 3: BIRTHDAY PARTY CELEBRATION
             ======================================================================= */}
          {activeSubView === 'birthday-party' && (
            <div className="py-4 space-y-4 text-center animate-in fade-in">
              <div className="flex items-center justify-center space-x-2">
                <BirthdayPartyIcon className="w-20 h-20 animate-bounce" />
              </div>
              <div>
                <h4 className="text-lg font-black text-[#0F172A] flex items-center justify-center space-x-2">
                  <Cake className="w-5 h-5 text-amber-500" />
                  <span>Birthday Party Celebration</span>
                </h4>
                <p className="text-xs text-[#64748B] mt-1">
                  Activate special birthday effects, confetti, and room announcements!
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 text-left space-y-2 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                <div className="flex items-center space-x-2 text-amber-700 font-black text-xs">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Party Room Theme: Birthday Mode</span>
                </div>
                <p className="text-[11px] text-[#475569]">
                  Turns room into a vibrant birthday stage with birthday song chimes, cake drops, and congratulations banners!
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSuccess();
                  setBirthdayActive(true);
                  showToast('🎂 Happy Birthday Party activated in room!', 'success');
                  sendRoomMessage('🎉🎂 HAPPY BIRTHDAY! Wishing our room star a wonderful birthday filled with joy and love! 🎈✨');
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-sm tracking-wide shadow-md transition active:scale-95 cursor-pointer"
              >
                🎂 Launch Birthday Celebration
              </button>
            </div>
          )}

          {/* =======================================================================
              SUBVIEW 4: CHARISMA COUNTER CONTROLS (COUNTER ON, COUNTER OFF, COUNTER RESET)
             ======================================================================= */}
          {activeSubView === 'charisma' && (
            <div className="py-4 space-y-4 text-center animate-in fade-in overflow-y-auto no-scrollbar">
              <div className="flex flex-col items-center space-y-2">
                <CharismaIcon className="w-16 h-16" />
                <div>
                  <h4 className="text-lg font-black text-[#0F172A] flex items-center justify-center space-x-2">
                    <span>Seat Charisma Counter</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        isCharismaCounterOn
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                          : 'bg-rose-50 border border-rose-200 text-rose-700'
                      }`}
                    >
                      {isCharismaCounterOn ? 'ON' : 'OFF'}
                    </span>
                  </h4>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Control seat gifting charisma display and reset seat counters anytime
                  </p>
                </div>
              </div>

              {/* 3 Main Action Buttons: Counter ON, Counter OFF, Counter Reset */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRoomCharismaCounterMode(true);
                  }}
                  className={`py-3 px-2 rounded-2xl font-black text-xs flex flex-col items-center justify-center space-y-1 border transition active:scale-95 cursor-pointer shadow-sm ${
                    isCharismaCounterOn
                      ? 'bg-emerald-500 text-white border-emerald-600 ring-2 ring-emerald-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <span className="text-base leading-none">✅</span>
                  <span>Counter ON</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRoomCharismaCounterMode(false);
                  }}
                  className={`py-3 px-2 rounded-2xl font-black text-xs flex flex-col items-center justify-center space-y-1 border transition active:scale-95 cursor-pointer shadow-sm ${
                    !isCharismaCounterOn
                      ? 'bg-rose-500 text-white border-rose-600 ring-2 ring-rose-200'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                  }`}
                >
                  <span className="text-base leading-none">🚫</span>
                  <span>Counter OFF</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    resetRoomCharismaCounter();
                  }}
                  className="py-3 px-2 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs flex flex-col items-center justify-center space-y-1 border border-amber-200 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <span className="text-base leading-none">🔄</span>
                  <span>Counter Reset</span>
                </button>
              </div>

              {/* Seated Users Live Charisma List */}
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-left space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                <div className="flex items-center justify-between text-[11px] font-black text-[#475569] border-b border-[#E2E8F0] pb-1.5">
                  <span>SEATED USERS CHARISMA</span>
                  <span className="text-[#D97706] tabular-nums">
                    Total:{' '}
                    {(activeRoom.seats || [])
                      .reduce((sum, s) => sum + Number(s?.charisma || 0), 0)
                      .toLocaleString()}{' '}
                    🎁
                  </span>
                </div>
                {(activeRoom.seats || []).some((s) => s?.user) ? (
                  (activeRoom.seats || []).map((s, idx) => {
                    if (!s?.user) return null;
                    const seatPoints = Number(s.charisma || 0);
                    return (
                      <div
                        key={`charisma-seat-${idx}`}
                        className="flex items-center justify-between py-1.5 px-2 rounded-xl bg-white border border-[#E2E8F0]"
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="text-[10px] font-black text-[#6366F1] w-5 tabular-nums">
                            #{idx + 1}
                          </span>
                          <img
                            src={s.user.avatar}
                            alt={s.user.name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                          />
                          <span className="text-xs font-bold text-[#0F172A] truncate max-w-[120px]">
                            {s.user.name}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] text-[11px] font-black tabular-nums">
                            🎁 {seatPoints.toLocaleString()}
                          </span>
                          {seatPoints > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                resetRoomCharismaCounter(idx);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-700 cursor-pointer transition"
                              title={`Reset Seat #${idx + 1} Charisma`}
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-[#64748B] text-center py-2">
                    No users currently seated on mic
                  </p>
                )}
              </div>
            </div>
          )}

          {/* =======================================================================
              MAIN VIEW: TOOLS & ACTIVITIES GRID
             ======================================================================= */}
          {!activeSubView && (
            <div className="pt-3 pb-1">
              <div className="grid grid-cols-3 gap-y-4 gap-x-2">
                {toolItems.map((tool: any) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={tool.onClick}
                    className="relative flex flex-col items-center justify-center p-2 rounded-2xl hover:bg-[#EEF2FF] transition active:scale-95 cursor-pointer group"
                  >
                    {tool.isHold && (
                      <span className="absolute top-0 right-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black uppercase tracking-wider shadow-sm z-10 animate-pulse">
                        Hold
                      </span>
                    )}
                    {/* 3D Icon Container with hover zoom effect */}
                    <div className={`relative w-16 h-16 flex items-center justify-center group-hover:scale-110 transition-transform duration-200 drop-shadow-sm ${tool.isHold ? 'opacity-75 grayscale-[20%]' : ''}`}>
                      {tool.icon}
                    </div>

                    {/* Clean Label underneath */}
                    <span className="text-[11px] font-bold text-[#1E293B] group-hover:text-[#0F172A] mt-1.5 tracking-tight text-center">
                      {tool.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
