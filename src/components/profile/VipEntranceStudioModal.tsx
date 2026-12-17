import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Sparkles,
  Upload,
  Music,
  Play,
  Pause,
  Trash2,
  Volume2,
  Check,
  X,
  Zap,
  Flame,
  Gem,
  Radio,
  Sliders,
  CheckCircle2,
  FileAudio,
  Eye,
  ChevronRight,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { CinematicArrivalAnimationId, VipTier } from '../../types';
import { CINEMATIC_ANIMATIONS, CinematicArrivalConfig } from '../room/VipEntranceOverlay';
import { VipBadge } from '../common/VipBadge';
import { DEFAULT_FEMALE_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface VipEntranceStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SoundPreset {
  id: string;
  name: string;
  type: string;
  badge: string;
  playFn: () => void;
}

export const VipEntranceStudioModal: React.FC<VipEntranceStudioModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, updateUser, showToast, activeRoom, rooms, triggerVipEntrance } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local editing states
  const [selectedAnimation, setSelectedAnimation] = useState<CinematicArrivalAnimationId>(
    user.customArrivalAnimation || 'dragon-chariot'
  );
  const [customSoundUrl, setCustomSoundUrl] = useState<string | undefined>(
    user.customEntranceSoundUrl
  );
  const [customSoundName, setCustomSoundName] = useState<string | undefined>(
    user.customEntranceSoundName
  );
  const [customSoundSize, setCustomSoundSize] = useState<string | undefined>(
    user.customEntranceSoundSize
  );
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(
    user.isCustomEntranceSoundEnabled !== false
  );

  // Audio preview playing state
  const [isPlayingCustomAudio, setIsPlayingCustomAudio] = useState(false);
  const [activePlayingPresetId, setActivePlayingPresetId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'sound' | 'animation' | 'preview' | 'viplevel'>('viplevel');
  const [isDragging, setIsDragging] = useState(false);

  // VIP Level & Tier Admin Configuration States
  const [adminVipTier, setAdminVipTier] = useState<VipTier>(user.vipTier || 'SVIP');
  const [adminVipLevel, setAdminVipLevel] = useState<number>(user.vipLevel || 3);

  // Stop any audio when modal closes or unmounts
  useEffect(() => {
    return () => {
      soundEngine.stopCustomAudio();
    };
  }, []);

  if (!isOpen) return null;

  // Sound Presets Library for instant preview
  const SOUND_PRESETS: SoundPreset[] = [
    {
      id: 'imperial-brass',
      name: 'Imperial Sovereign Anthem',
      type: 'Regal Fanfare',
      badge: 'SVIP',
      playFn: () => soundEngine.playVipEntranceCrown(),
    },
    {
      id: 'cyber-drop',
      name: 'Cyber Laser Bass Drop',
      type: 'Sub-Bass Drop',
      badge: 'Electro',
      playFn: () => soundEngine.playSynthBassDrop(),
    },
    {
      id: 'crystal-cascade',
      name: 'Prismatic Crystal Cascade',
      type: 'Celestial Chimes',
      badge: 'Diamond',
      playFn: () => soundEngine.playVipEntranceDiamond(),
    },
    {
      id: 'phoenix-flare',
      name: 'Phoenix Sunflare Roar',
      type: 'Fiery Arpeggio',
      badge: 'Mythic',
      playFn: () => soundEngine.playPhoenixFlareSound(),
    },
    {
      id: 'galaxy-vortex',
      name: 'Cosmic Wormhole Singularity',
      type: 'Deep Space Vortex',
      badge: 'Cosmic',
      playFn: () => soundEngine.playGalaxyVortexSound(),
    },
    {
      id: 'celestial-bells',
      name: 'Holy Angelic Light Pillar',
      type: 'Sacred Cathedral',
      badge: 'Divine',
      playFn: () => soundEngine.playCelestialBellSound(),
    },
    {
      id: 'dj-stinger',
      name: 'DJ Club Airhorn & Hype Stinger',
      type: 'Party Bass Hype',
      badge: 'Trending',
      playFn: () => soundEngine.playDjAirhornStinger(),
    },
  ];

  // Handle MP3 file reading
  const handleFileProcess = (file: File) => {
    if (!file) return;

    // Validate audio file type
    const validTypes = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/m4a', 'audio/x-m4a'];
    const isAudio = validTypes.some((t) => file.type.includes(t)) || file.name.match(/\.(mp3|wav|ogg|m4a)$/i);

    if (!isAudio) {
      showToast('Please upload a valid audio file (MP3, WAV, M4A, or OGG)', 'error');
      return;
    }

    // Validate size (max 8MB)
    const sizeInMb = file.size / (1024 * 1024);
    if (sizeInMb > 8) {
      showToast('Audio file size exceeds 8MB limit. Please upload a shorter audio clip', 'error');
      return;
    }

    const formattedSize =
      sizeInMb >= 1 ? `${sizeInMb.toFixed(1)} MB` : `${(file.size / 1024).toFixed(0)} KB`;

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setCustomSoundUrl(dataUrl);
      setCustomSoundName(file.name);
      setCustomSoundSize(formattedSize);
      setIsSoundEnabled(true);
      showToast(`Uploaded custom entrance audio: ${file.name}`, 'success');

      // Auto audition the uploaded sound
      soundEngine.playCustomAudioUrl(dataUrl, 'gold');
      setIsPlayingCustomAudio(true);
      setTimeout(() => setIsPlayingCustomAudio(false), 3800);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileProcess(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileProcess(file);
  };

  // Toggle play/pause custom sound
  const togglePlayCustomAudio = () => {
    if (isPlayingCustomAudio) {
      soundEngine.stopCustomAudio();
      setIsPlayingCustomAudio(false);
    } else {
      if (customSoundUrl) {
        soundEngine.playCustomAudioUrl(customSoundUrl, 'gold');
        setIsPlayingCustomAudio(true);
        setTimeout(() => setIsPlayingCustomAudio(false), 4500);
      }
    }
  };

  // Clear uploaded audio
  const handleRemoveCustomAudio = () => {
    soundEngine.stopCustomAudio();
    setIsPlayingCustomAudio(false);
    setCustomSoundUrl(undefined);
    setCustomSoundName(undefined);
    setCustomSoundSize(undefined);
    showToast('Custom entrance sound cleared', 'info');
  };

  // Play Sound Preset
  const handlePlayPreset = (preset: SoundPreset) => {
    soundEngine.stopCustomAudio();
    setIsPlayingCustomAudio(false);
    setActivePlayingPresetId(preset.id);
    preset.playFn();
    setTimeout(() => {
      setActivePlayingPresetId(null);
    }, 1800);
  };

  // Save changes to User Profile
  const handleSaveAndApply = () => {
    soundEngine.playClick();
    updateUser({
      vipTier: adminVipTier,
      vipLevel: adminVipLevel,
      customArrivalAnimation: selectedAnimation,
      customEntranceSoundUrl: customSoundUrl,
      customEntranceSoundName: customSoundName,
      customEntranceSoundSize: customSoundSize,
      isCustomEntranceSoundEnabled: isSoundEnabled,
    });
    showToast(`VIP Tier ${adminVipTier} (Lv.${adminVipLevel}) & Studio settings saved!`, 'success');
    onClose();
  };

  // Test full in-room entrance simulation
  const handleSimulateInRoomEntrance = () => {
    soundEngine.playClick();
    // Temporarily update user state for the simulation
    const updatedMockUser = {
      ...user,
      vipTier: adminVipTier,
      vipLevel: adminVipLevel,
      customArrivalAnimation: selectedAnimation,
      customEntranceSoundUrl: customSoundUrl,
      customEntranceSoundName: customSoundName,
      customEntranceSoundSize: customSoundSize,
      isCustomEntranceSoundEnabled: isSoundEnabled,
    };

    updateUser({
      vipTier: adminVipTier,
      vipLevel: adminVipLevel,
      customArrivalAnimation: selectedAnimation,
      customEntranceSoundUrl: customSoundUrl,
      customEntranceSoundName: customSoundName,
      customEntranceSoundSize: customSoundSize,
      isCustomEntranceSoundEnabled: isSoundEnabled,
    });

    const targetRoom = activeRoom || rooms[0];
    triggerVipEntrance(updatedMockUser, targetRoom);
    onClose();
    showToast('🎬 VIP Entrance effect launched in room!', 'success');
  };

  const selectedConfig =
    CINEMATIC_ANIMATIONS[selectedAnimation as Exclude<CinematicArrivalAnimationId, 'default'>] ||
    CINEMATIC_ANIMATIONS['dragon-chariot'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] overflow-hidden relative">
        {/* ━━━━━━━━━━━━━━━━━━━━ HEADER ━━━━━━━━━━━━━━━━━━━━ */}
        <div
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between shrink-0 relative z-10"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 via-yellow-400 to-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <Crown className="w-5 h-5 fill-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-black text-[#0F172A] tracking-wide">
                  VIP Entrance Studio
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-black text-[9px] uppercase shadow-2xs">
                  Exclusive
                </span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Custom MP3 entrance sound &amp; cinematic arrival animation
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              soundEngine.stopCustomAudio();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer shadow-2xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ VIP STATUS PRIVILEGE BANNER ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="px-4 py-2.5 bg-gradient-to-r from-amber-50 via-white to-indigo-50 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <div className="relative">
              <img
                src={user.avatar || DEFAULT_FEMALE_AVATAR_DATA_URI}
                alt={user.name}
                className="w-7 h-7 rounded-full object-cover ring-2 ring-amber-400"
                referrerPolicy="no-referrer"
              />
              <span className="absolute -bottom-1 -right-1 text-[10px]">👑</span>
            </div>
            <div>
              <span className="text-xs font-bold text-[#0F172A]">
                {user.name}
              </span>
              <div className="flex items-center space-x-1.5">
                <VipBadge level={user.level || 18} vipLevel={user.vipLevel} size="xs" />
                <span className="text-[10px] text-amber-700 font-semibold">VIP Privilege Active</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            <span>In-Room Broadcast</span>
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ TABS NAVIGATION ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC] shrink-0">
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('viplevel');
            }}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer border-b-2 ${
              activeTab === 'viplevel'
                ? 'border-[#6366F1] text-[#6366F1] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Crown className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            <span>VIP Level</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('sound');
            }}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer border-b-2 ${
              activeTab === 'sound'
                ? 'border-[#6366F1] text-[#6366F1] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span>Studio Audio</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('animation');
            }}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer border-b-2 ${
              activeTab === 'animation'
                ? 'border-[#6366F1] text-[#6366F1] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>3D Mounts</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('preview');
            }}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer border-b-2 ${
              activeTab === 'preview'
                ? 'border-[#6366F1] text-[#6366F1] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Simulator</span>
          </button>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ SCROLLABLE BODY ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#F8FAFC]">
          {/* TAB 0: VIP LEVEL & PRIVILEGES */}
          {activeTab === 'viplevel' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* VIP Tier Selector */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-white border border-amber-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-amber-800 uppercase tracking-wider flex items-center space-x-1.5">
                    <Crown className="w-4 h-4 fill-amber-400 text-amber-500" />
                    <span>Select VIP Privilege Tier</span>
                  </h4>
                  <span className="text-[10px] text-amber-700 font-bold">Admin Level Control</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['none', 'VIP', 'SVIP'] as VipTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setAdminVipTier(tier);
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer flex flex-col items-center justify-center space-y-1 ${
                        adminVipTier === tier
                          ? tier === 'SVIP'
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-amber-950 ring-2 ring-amber-300 shadow-md'
                            : tier === 'VIP'
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white ring-2 ring-indigo-300 shadow-md'
                            : 'bg-[#0F172A] text-white ring-2 ring-slate-300'
                          : 'bg-white text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                      }`}
                    >
                      <span className="text-sm">
                        {tier === 'SVIP' ? '👑' : tier === 'VIP' ? '✨' : '👤'}
                      </span>
                      <span>{tier === 'none' ? 'Standard' : tier}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* VIP Level Selector (1 to 9) */}
              {adminVipTier !== 'none' && (
                <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#0F172A] flex items-center space-x-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>{adminVipTier} Level Progression (Lv.1 - Lv.9)</span>
                    </h4>
                    <span className="text-xs font-black text-amber-700 tabular-nums">
                      Current: Lv.{adminVipLevel}
                    </span>
                  </div>

                  <div className="grid grid-cols-9 gap-1.5">
                    {Array.from({ length: 9 }, (_, i) => i + 1).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setAdminVipLevel(lvl);
                        }}
                        className={`py-2 rounded-lg text-xs font-black transition active:scale-95 cursor-pointer tabular-nums ${
                          adminVipLevel === lvl
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white ring-2 ring-indigo-300 shadow-sm'
                            : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0] border border-[#E2E8F0]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>

                  {/* Privilege Badge Preview */}
                  <div className="mt-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-amber-400">
                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#0F172A] block">{user.name}</span>
                        <div className="flex items-center space-x-1.5 mt-0.5">
                          {adminVipTier === 'SVIP' ? (
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 flex items-center space-x-0.5 tabular-nums">
                              <Crown className="w-2.5 h-2.5 fill-amber-950" />
                              <span>SVIP.{adminVipLevel}</span>
                            </span>
                          ) : (
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center space-x-0.5 tabular-nums">
                              <Sparkles className="w-2.5 h-2.5 fill-white" />
                              <span>VIP.{adminVipLevel}</span>
                            </span>
                          )}
                          <span className="text-[10px] text-emerald-600 font-bold">Privilege Unlocked</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveAndApply}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-amber-950 text-xs font-black shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
                    >
                      Save VIP
                    </button>
                  </div>
                </div>
              )}

              {/* VIP Perks List */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] space-y-2 shadow-2xs">
                <h5 className="text-[11px] font-bold text-[#6366F1]">VIP Privileges Included:</h5>
                <ul className="text-[10.5px] text-[#64748B] space-y-1.5 list-disc list-inside">
                  <li>Full Access to Studio Audio (Custom MP3 upload up to 8MB)</li>
                  <li>All 3D Cinematic Arrival Mounts (Phantom Dragon, Cyber Jet, Celestial Portal)</li>
                  <li>In-Room Top Banner Broadcast when entering any chatroom</li>
                  <li>Exclusive VIP Avatar Frame, Medal, and Chat Bubble</li>
                </ul>
              </div>
            </div>
          )}
          {/* TAB 1: CUSTOM MP3 SOUND EFFECT */}
          {activeTab === 'sound' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* File Upload Zone */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5 flex items-center justify-between">
                  <span className="flex items-center space-x-1.5">
                    <FileAudio className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Upload Custom MP3 Sound Effect</span>
                  </span>
                  <span className="text-[10px] text-[#64748B] font-normal">
                    Supports MP3, WAV, M4A (Max 8MB)
                  </span>
                </label>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center space-y-2.5 ${
                    isDragging
                      ? 'border-[#6366F1] bg-indigo-50'
                      : customSoundUrl
                      ? 'border-amber-400 bg-amber-50/40 hover:border-amber-500'
                      : 'border-[#CBD5E1] bg-white hover:border-[#6366F1] hover:bg-indigo-50/30'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/m4a,.mp3,.wav,.ogg,.m4a"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />

                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1] shadow-xs">
                    <Upload className="w-6 h-6 animate-pulse" />
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">
                      {customSoundName ? 'Click to Replace MP3 Track' : 'Click or Drag & Drop MP3 Audio'}
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Upload your hype entrance drop, theme anthem, or custom voiceover
                    </p>
                  </div>
                </div>
              </div>

              {/* Uploaded Audio Playback Card */}
              {customSoundUrl && (
                <div className="p-3.5 rounded-2xl bg-white border border-amber-300 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-[#0F172A] truncate">
                          {customSoundName || 'Custom_VIP_Entrance.mp3'}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {customSoundSize || 'Audio File'} • Loaded into memory
                        </p>
                      </div>
                    </div>

                    {/* Audio Controls */}
                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        onClick={togglePlayCustomAudio}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs flex items-center space-x-1.5 shadow-sm active:scale-95 transition cursor-pointer"
                        title="Audition Sound"
                      >
                        {isPlayingCustomAudio ? (
                          <>
                            <Pause className="w-3.5 h-3.5 fill-white" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>Play MP3</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={handleRemoveCustomAudio}
                        className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition active:scale-95 cursor-pointer"
                        title="Remove Audio"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Equalizer Visualizer Bars Simulation */}
                  <div className="h-4 flex items-end justify-center space-x-1 py-0.5">
                    {Array.from({ length: 18 }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-1 rounded-full bg-gradient-to-t from-[#6366F1] to-[#8B5CF6] transition-all duration-150 ${
                          isPlayingCustomAudio ? 'animate-pulse' : 'h-1.5 opacity-40'
                        }`}
                        style={{
                          height: isPlayingCustomAudio ? `${Math.floor(Math.random() * 12) + 4}px` : '4px',
                        }}
                      />
                    ))}
                  </div>

                  {/* Active Toggle Switch */}
                  <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#0F172A] block">
                        Broadcast Custom MP3 on Entry
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        Plays this MP3 to all users when you step into any room
                      </span>
                    </div>

                    <input
                      type="checkbox"
                      checked={isSoundEnabled}
                      onChange={(e) => {
                        setIsSoundEnabled(e.target.checked);
                        showToast(
                          e.target.checked ? 'Custom MP3 broadcast enabled' : 'Default fanfare will play',
                          'info'
                        );
                      }}
                      className="w-5 h-5 accent-[#6366F1] rounded cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Preset Sound Effect Library */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wide flex items-center space-x-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Instant Sound Effect Audition Library</span>
                  </h4>
                  <span className="text-[10px] text-[#64748B]">
                    Test or use without upload
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SOUND_PRESETS.map((preset) => {
                    const isCurrentPlaying = activePlayingPresetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#6366F1] flex items-center justify-between transition group shadow-2xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-xs font-bold text-[#0F172A] group-hover:text-[#6366F1] truncate">
                              {preset.name}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#64748B]">
                            {preset.type} •{' '}
                            <span className="text-amber-700 font-semibold">{preset.badge}</span>
                          </p>
                        </div>

                        <button
                          onClick={() => handlePlayPreset(preset)}
                          className={`p-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 shrink-0 transition active:scale-95 cursor-pointer ${
                            isCurrentPlaying
                              ? 'bg-[#6366F1] text-white'
                              : 'bg-[#F1F5F9] hover:bg-indigo-50 text-[#6366F1]'
                          }`}
                          title="Listen to Sound Preset"
                        >
                          {isCurrentPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-white animate-pulse" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-[#6366F1]" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CINEMATIC ARRIVAL ANIMATIONS */}
          {activeTab === 'animation' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black text-[#0F172A] uppercase tracking-wide">
                    Select Cinematic Arrival Animation
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Your avatar and mount will swoop into the room using this visual effect
                  </p>
                </div>

                <div className="text-[10px] text-amber-800 font-bold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 tabular-nums">
                  {Object.keys(CINEMATIC_ANIMATIONS).length} Animations Available
                </div>
              </div>

              {/* Animation Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.values(CINEMATIC_ANIMATIONS) as CinematicArrivalConfig[]).map((anim) => {
                  const isEquipped = selectedAnimation === anim.id;
                  return (
                    <div
                      key={anim.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedAnimation(anim.id);
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between space-y-2.5 ${
                        isEquipped
                          ? 'bg-gradient-to-b from-indigo-50 to-white border-[#6366F1] shadow-md ring-1 ring-[#6366F1]'
                          : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                      }`}
                    >
                      {/* Top ribbon if equipped */}
                      {isEquipped && (
                        <div className="absolute top-2 right-2 flex items-center space-x-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[9px] font-black uppercase shadow-xs">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          <span>Equipped</span>
                        </div>
                      )}

                      <div className="flex items-start space-x-3">
                        {/* Vehicle Icon Sphere */}
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-2xs border ${
                            isEquipped
                              ? 'bg-indigo-100 border-[#6366F1]'
                              : 'bg-[#F1F5F9] border-[#E2E8F0]'
                          }`}
                        >
                          <span>{anim.vehicleIcon}</span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center space-x-1.5">
                            <h4
                              className={`text-xs font-black truncate ${
                                isEquipped ? 'text-[#6366F1]' : 'text-[#0F172A]'
                              }`}
                            >
                              {anim.name}
                            </h4>
                          </div>

                          <span className="inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]">
                            {anim.badge}
                          </span>
                        </div>
                      </div>

                      <p className="text-[10px] text-[#64748B] leading-relaxed line-clamp-2">
                        {anim.description}
                      </p>

                      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[10px]">
                        <span className="text-[#64748B]">
                          Sound pairing: <strong className="text-amber-700">{anim.soundPresetHint}</strong>
                        </span>

                        <span
                          className={`font-black ${
                            isEquipped ? 'text-[#6366F1]' : 'text-[#64748B]'
                          }`}
                        >
                          {isEquipped ? 'Selected' : 'Tap to Select'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SIMULATOR & LIVE PREVIEW */}
          {activeTab === 'preview' && (
            <div className="space-y-4 animate-in fade-in duration-200 text-center">
              <div
                style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
                className="p-4 rounded-3xl border border-[#E2E8F0] relative overflow-hidden shadow-sm space-y-3"
              >
                {/* Floating Preview Mount Badge */}
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                  <span>Configured Arrival Preview</span>
                </div>

                {/* Animated Vehicle Stage */}
                <div className="py-2 flex flex-col items-center">
                  <div className="w-20 h-20 rounded-3xl bg-white border-2 border-[#6366F1] flex items-center justify-center text-4xl shadow-md animate-bounce">
                    <span>{selectedConfig.vehicleIcon}</span>
                  </div>

                  <h3 className="mt-3 text-sm font-black text-[#0F172A] tracking-wide">
                    {selectedConfig.title}
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    {selectedConfig.vehicleName}
                  </p>

                  {/* Equipped Sound Display */}
                  <div className="mt-3 inline-flex items-center space-x-2 px-3 py-1 rounded-xl bg-white border border-[#E2E8F0] text-xs shadow-2xs">
                    <Music className="w-3.5 h-3.5 text-[#6366F1] animate-pulse" />
                    <span className="text-[11px] text-[#1E293B]">
                      Audio:{' '}
                      <strong>
                        {customSoundName && isSoundEnabled
                          ? `Custom (${customSoundName})`
                          : 'Tier Royal Fanfare'}
                      </strong>
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed max-w-sm mx-auto">
                  {selectedConfig.description}
                </p>
              </div>

              {/* Action: Test in Live Room */}
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-left flex items-start space-x-2.5">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  Launching this test will immediately trigger the full-screen cinematic overlay
                  and broadcast fanfare just as room guests experience it when you enter!
                </p>
              </div>

              <button
                onClick={handleSimulateInRoomEntrance}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-sm flex items-center justify-center space-x-2 shadow-lg shadow-indigo-500/25 active:scale-95 transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Launch Full In-Room VIP Entrance Test</span>
              </button>
            </div>
          )}
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ ACTION FOOTER ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="p-3.5 sm:p-4 border-t border-[#E2E8F0] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                soundEngine.playClick();
                soundEngine.stopCustomAudio();
                onClose();
              }}
              className="py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#1E293B] transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                soundEngine.stopCustomAudio();
                updateUser({
                  customArrivalAnimation: undefined,
                  entranceEffect: undefined,
                  isCustomEntranceSoundEnabled: false,
                });
                showToast('Entry removed! 👤 Silent room entry activated', 'info');
                onClose();
              }}
              className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-600 transition cursor-pointer flex items-center space-x-1"
              title="Remove entry (हटाएँ)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Entry</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleSimulateInRoomEntrance}
              className="py-2.5 px-3.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] border border-[#E2E8F0] text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#6366F1]" />
              <span>Test Effect</span>
            </button>

            <button
              onClick={handleSaveAndApply}
              className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs shadow-md shadow-indigo-500/25 active:scale-95 transition cursor-pointer flex items-center space-x-1.5"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Save VIP Entrance</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
