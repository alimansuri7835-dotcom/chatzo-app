import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { BAG_CATEGORIES, INITIAL_BAG_ITEMS } from '../../data/bagItems';
import { BagCategory, BagItem, CinematicArrivalAnimationId } from '../../types';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { getAllVaultFrames, getAllVaultEntries } from '../../config/adminFrameVault';
import { claimEligibleEventEntryGrantsForUser } from '../../services/entryStudioService';
import {
  findUserBackpackItem,
  getRemainingDaysLabel,
  isInventoryItemExpired,
  resolveValidUserAvatarFrame,
  resolveValidUserEntryEffect,
} from '../../utils/inventoryHelper';
import {
  ChevronLeft,
  Check,
  Sparkles,
  Crown,
  Volume2,
  Mic,
  Rocket,
  Heart,
  MessageSquare,
  Shield,
  Layers,
  Palette,
  Eye,
  X,
  Play,
  Trash2,
  ShoppingBag,
} from 'lucide-react';

interface FloBagScreenProps {
  onClose?: () => void;
  isModal?: boolean;
}

export const FloBagScreen: React.FC<FloBagScreenProps> = ({ onClose, isModal = false }) => {
  const { user, updateUser, showToast, navigateBack, setCurrentScreen } = useApp();

  const [activeCategory, setActiveCategory] = useState<BagCategory>('avatar-frame');
  const [testMicActive, setTestMicActive] = useState(false);
  const [previewEntranceItem, setPreviewEntranceItem] = useState<BagItem | null>(null);

  useEffect(() => {
    claimEligibleEventEntryGrantsForUser(user).catch(() => {});
  }, [user?.id, user?.vipLevel]);
  const [previewCoupleItem, setPreviewCoupleItem] = useState<BagItem | null>(null);
  const [, setBagVersion] = useState(0);

  useEffect(() => {
    const handleUpdate = () => setBagVersion((v) => v + 1);
    window.addEventListener('chatzo-bag-items-updated', handleUpdate);
    return () => window.removeEventListener('chatzo-bag-items-updated', handleUpdate);
  }, []);

  const handleBack = () => {
    soundEngine.playClick();
    if (onClose) {
      onClose();
    } else {
      navigateBack();
    }
  };

  // Build Vault-backed BagItems unlocked or equipped for this user
  const vaultBagItems: BagItem[] = React.useMemo(() => {
    const ownedIds = new Set<string>();
    (user.unlockedFrames || []).forEach((id) => ownedIds.add(id));
    (user.unlockedItems || []).forEach((id) => ownedIds.add(id));
    (user.backpackItems || []).forEach((b) => {
      if (b.itemId) ownedIds.add(b.itemId);
      if (b.id) ownedIds.add(b.id);
    });
    if (user.activeAvatarFrame) ownedIds.add(user.activeAvatarFrame);
    if (user.avatarFrame) ownedIds.add(user.avatarFrame);
    if (user.activeEntryEffect) ownedIds.add(user.activeEntryEffect);
    if (user.entranceEffect) ownedIds.add(user.entranceEffect);

    const existingIds = new Set(INITIAL_BAG_ITEMS.map((i) => i.id));
    const extras: BagItem[] = [];

    getAllVaultFrames().forEach((vf) => {
      if (!existingIds.has(vf.id) && ownedIds.has(vf.id)) {
        existingIds.add(vf.id);
        extras.push({
          id: vf.id,
          name: vf.name,
          category: 'avatar-frame',
          rarity: vf.rarity === 'Common' ? 'Rare' : vf.rarity,
          icon: vf.imageUrl || '🖼️',
          customIconUrl: vf.imageUrl,
          videoUrl: vf.videoUrl,
          accentColor: vf.accentGradient,
          description: vf.subtitle || 'Master Admin Granted Avatar Frame',
          expiresIn: 'Permanent',
          isAnimated: true,
          distributionMethod: 'event',
          bonusTargetRequirement: 'Master Admin Grant',
        });
      }
    });

    getAllVaultEntries().forEach((ve) => {
      if (!existingIds.has(ve.id) && ownedIds.has(ve.id)) {
        existingIds.add(ve.id);
        extras.push({
          id: ve.id,
          name: ve.name,
          category: 'entrance-effect',
          rarity: ve.rarity,
          icon: ve.icon,
          videoUrl: ve.videoUrl,
          animationUrl: ve.videoUrl,
          accentColor: ve.accentGradient,
          description: ve.description,
          expiresIn: 'Permanent',
          isAnimated: true,
          distributionMethod: 'event',
          bonusTargetRequirement: 'Master Admin Grant',
        });
      }
    });

    return [...INITIAL_BAG_ITEMS, ...extras];
  }, [
    user.unlockedFrames,
    user.unlockedItems,
    user.backpackItems,
    user.activeAvatarFrame,
    user.avatarFrame,
    user.activeEntryEffect,
    user.entranceEffect,
  ]);

  // Get current active items for this category
  const categoryItems = vaultBagItems.filter((item) => item.category === activeCategory);

  // Check if an item is equipped
  const isEquipped = (item: BagItem): boolean => {
    const bpRecord = findUserBackpackItem(user, item.id);
    if (bpRecord && isInventoryItemExpired(bpRecord)) {
      return false;
    }
    switch (item.category) {
      case 'avatar-frame':
        return (user.activeAvatarFrame || user.avatarFrame) === item.id;
      case 'medal-wear':
        return (user.wornMedals || []).includes(item.id);
      case 'entrance-effect':
        return (user.activeEntryEffect || user.entranceEffect) === item.id;
      case 'chat-bubble':
        return user.chatBubble === item.id;
      case 'sound-wave':
        return user.soundWave === item.id;
      case 'couple-entrance':
        return user.coupleEntrance === item.id;
      case 'profile-decoration':
        return user.profileDecoration === item.id;
      case 'unique-id':
        return user.uniqueId === item.id;
      case 'name-plate':
        return user.namePlate === item.id;
      default:
        return false;
    }
  };

  const hasCompletedFirstRecharge = Boolean(
    user.hasClaimedFirstRecharge ||
      (user.totalRechargeInr || 0) > 0 ||
      (user.vipLevel || 0) >= 1 ||
      findUserBackpackItem(user, 'cyber_car_entry') ||
      user.isAdmin
  );

  // Toggle equipping an item
  const handleToggleEquip = (item: BagItem) => {
    soundEngine.playClick();
    const bpRecord = findUserBackpackItem(user, item.id);
    if (bpRecord && isInventoryItemExpired(bpRecord)) {
      showToast('⏰ This 1-Week First Recharge item has expired!', 'error');
      return;
    }

    const alreadyEquipped = isEquipped(item);

    if (
      !alreadyEquipped &&
      (item.id === 'cyber_car_entry' ||
        item.id === 'frame-first-recharge' ||
        item.distributionMethod === 'recharge') &&
      !hasCompletedFirstRecharge
    ) {
      showToast('💎 Complete your 1st Recharge to unlock this 1-Week Bonus reward!', 'error');
      return;
    }

    if (item.category === 'medal-wear') {
      const currentMedals = user.wornMedals || [];
      if (alreadyEquipped) {
        // Unequip medal
        const nextMedals = currentMedals.filter((id) => id !== item.id);
        updateUser({ wornMedals: nextMedals });
        showToast(`Unequipped ${item.name}`);
      } else {
        // Equip medal (max 3)
        if (currentMedals.length >= 3) {
          showToast('You can only wear up to 3 medals! Unequip one first.', 'info');
          return;
        }
        const nextMedals = [...currentMedals, item.id];
        updateUser({ wornMedals: nextMedals });
        soundEngine.playSuccess();
        showToast(`Equipped medal: ${item.name} 🏅`);
      }
      return;
    }

    // Single-slot categories
    if (alreadyEquipped) {
      // Unequip
      switch (item.category) {
        case 'avatar-frame':
          updateUser({ avatarFrame: undefined, activeAvatarFrame: undefined });
          break;
        case 'entrance-effect':
          updateUser({
            entranceEffect: undefined,
            activeEntryEffect: undefined,
            customArrivalAnimation: undefined,
          });
          showToast('Entry removed! 👤 Normal silent room entry activated.', 'info');
          return;
        case 'chat-bubble':
          updateUser({ chatBubble: undefined });
          break;
        case 'sound-wave':
          updateUser({ soundWave: undefined });
          break;
        case 'couple-entrance':
          updateUser({ coupleEntrance: undefined });
          break;
        case 'profile-decoration':
          updateUser({ profileDecoration: undefined });
          break;
        case 'unique-id':
          updateUser({ uniqueId: undefined });
          break;
        case 'name-plate':
          updateUser({ namePlate: undefined });
          break;
      }
      showToast(`Unequipped ${item.name}`);
    } else {
      // Equip
      soundEngine.playSuccess();
      switch (item.category) {
        case 'avatar-frame':
          updateUser({ avatarFrame: item.id, activeAvatarFrame: item.id });
          break;
        case 'entrance-effect': {
          let arrivalAnim: CinematicArrivalAnimationId = 'aurora-supercar';
          if (item.id === 'ent-golden-dragon') arrivalAnim = 'dragon-chariot';
          else if (item.id === 'ent-private-jet') arrivalAnim = 'cyber-jet';
          else if (item.id === 'ent-cyber-car' || item.id === 'cyber_car_entry') arrivalAnim = 'aurora-supercar';
          else if (item.id === 'ent-royal-carriage') arrivalAnim = 'golden-phoenix';

          updateUser({
            entranceEffect: item.id,
            activeEntryEffect: item.id,
            customArrivalAnimation: arrivalAnim,
          });
          setPreviewEntranceItem(item);
          showToast(`Equipped entry: ${item.name}! 🚀 Will show when joining rooms`, 'success');
          return;
        }
        case 'chat-bubble':
          updateUser({ chatBubble: item.id });
          break;
        case 'sound-wave':
          updateUser({ soundWave: item.id });
          setTestMicActive(true);
          setTimeout(() => setTestMicActive(false), 3000);
          break;
        case 'couple-entrance':
          updateUser({ coupleEntrance: item.id });
          setPreviewCoupleItem(item);
          break;
        case 'profile-decoration':
          updateUser({ profileDecoration: item.id });
          break;
        case 'unique-id':
          updateUser({ uniqueId: item.id });
          break;
        case 'name-plate':
          updateUser({ namePlate: item.id });
          break;
      }
      showToast(`✨ Equipped: ${item.name}!`);
    }
  };

  // Find currently equipped items to show on preview stage
  const validEquippedFrameId = resolveValidUserAvatarFrame(user);
  const validEquippedEntryId = resolveValidUserEntryEffect(user);
  const equippedFrame = vaultBagItems.find((i) => i.category === 'avatar-frame' && i.id === validEquippedFrameId);
  const equippedMedals = vaultBagItems.filter(
    (i) => i.category === 'medal-wear' && (user.wornMedals || []).includes(i.id)
  );
  const equippedBubble = vaultBagItems.find((i) => i.category === 'chat-bubble' && i.id === user.chatBubble);
  const equippedWave = vaultBagItems.find((i) => i.category === 'sound-wave' && i.id === user.soundWave);
  const equippedUniqueId = vaultBagItems.find((i) => i.category === 'unique-id' && i.id === user.uniqueId);
  const equippedNamePlate = vaultBagItems.find((i) => i.category === 'name-plate' && i.id === user.namePlate);
  const equippedProfileDeco = vaultBagItems.find(
    (i) => i.category === 'profile-decoration' && i.id === user.profileDecoration
  );

  return (
    <div
      id="screen-flo-bag"
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-24 max-w-md mx-auto flex flex-col font-sans select-none relative overflow-x-hidden"
    >
      {/* 1. TOP STICKY HEADER */}
      <header
        className="sticky top-0 z-40 px-4 py-3 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between shadow-sm"
        style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
      >
        <div className="flex items-center space-x-2.5">
          <button
            id="btn-flo-bag-back"
            onClick={handleBack}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] shadow-xs transition active:scale-95 cursor-pointer"
            title="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-1.5">
              <h1 className="text-base font-black text-[#0F172A] tracking-tight flex items-center space-x-1">
                <span>Flo Bag</span>
                <span className="text-xs px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-extrabold shadow-xs">
                  WARDROBE
                </span>
              </h1>
            </div>
            <p className="text-[10px] text-[#64748B]">Equip luxury frames, effects &amp; nameplates</p>
          </div>
        </div>

        {/* Diamonds balance and Store shortcut */}
        <div className="flex items-center space-x-2">
          <button
            id="btn-flo-bag-to-store"
            onClick={() => {
              soundEngine.playClick();
              if (onClose) onClose();
              setCurrentScreen('store');
            }}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white shadow-xs active:scale-95 transition cursor-pointer"
            title="Open Store Mall"
          >
            <ShoppingBag className="w-3 h-3" />
            <span>Store</span>
          </button>
          <div className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white border border-sky-200 text-xs font-bold text-sky-700 shadow-xs tabular-nums">
            <span>💎</span>
            <span>{user.diamonds.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* 2. DRESS-UP PREVIEW STAGE (Live Character Showcase) */}
      <div className="p-4 relative">
        {/* Background Profile Cover Card Preview */}
        <div
          className="rounded-3xl p-5 border border-[#E2E8F0] relative overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.06)] transition-all"
          style={{
            backgroundImage: equippedProfileDeco
              ? `url(${equippedProfileDeco.effectTheme})`
              : 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {equippedProfileDeco && (
            <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px] pointer-events-none"></div>
          )}

          {/* Top Stage Controls: Mic Test & Entrance Preview */}
          <div className="relative z-10 flex items-center justify-between text-xs mb-3">
            <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#E2E8F0] text-[10px] font-bold text-[#4338CA] shadow-xs">
              ✨ Live Avatar Mirror
            </span>

            <div className="flex items-center space-x-1.5">
              {/* Test Mic Wave Button */}
              <button
                id="btn-test-mic-wave"
                onClick={() => {
                  soundEngine.playClick();
                  setTestMicActive(!testMicActive);
                }}
                className={`px-2.5 py-1 rounded-full border text-[10px] font-bold flex items-center space-x-1 transition active:scale-95 cursor-pointer ${
                  testMicActive
                    ? 'bg-[#10B981] text-white border-emerald-400 shadow-sm animate-pulse'
                    : 'bg-white/90 text-[#0F172A] border-[#E2E8F0] hover:bg-white'
                }`}
              >
                <Mic className="w-3 h-3" />
                <span>{testMicActive ? 'Speaking...' : 'Test Mic'}</span>
              </button>

              {/* Test Entrance Effect Button */}
              {validEquippedEntryId && (
                <button
                  id="btn-test-entrance-effect"
                  onClick={() => {
                    const item = vaultBagItems.find((i) => i.id === validEquippedEntryId);
                    if (item) {
                      soundEngine.playVipEntranceByTier(user.vipTier === 'SVIP' ? 'crown' : 'gold');
                      setPreviewEntranceItem(item);
                    }
                  }}
                  className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-black text-[10px] flex items-center space-x-1 shadow-xs active:scale-95 transition cursor-pointer"
                >
                  <Rocket className="w-3 h-3" />
                  <span>Entrance</span>
                </button>
              )}

              {/* Test Couple Entrance Button */}
              {user.coupleEntrance && (
                <button
                  id="btn-test-couple-entrance"
                  onClick={() => {
                    const item = INITIAL_BAG_ITEMS.find((i) => i.id === user.coupleEntrance);
                    if (item) setPreviewCoupleItem(item);
                  }}
                  className="px-2 py-1 rounded-full bg-[#F43F5E] text-white font-bold text-[10px] flex items-center space-x-1 shadow-xs active:scale-95 transition cursor-pointer"
                >
                  <Heart className="w-3 h-3 fill-white" />
                  <span>CP</span>
                </button>
              )}
            </div>
          </div>

          {/* Central Avatar Stage */}
          <div className="relative z-10 flex flex-col items-center justify-center py-2">
            {/* Avatar Container with Animated Avatar Frame & Sound Wave */}
            <div className="relative flex items-center justify-center">
              {/* Animated Sound Wave Visualizer when Speaking on Mic */}
              {testMicActive && (
                <div className="absolute -inset-4 rounded-full pointer-events-none flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full border-2 border-[#10B981] animate-ping opacity-75"></span>
                  <span className="absolute -inset-2 rounded-full border border-cyan-400 animate-pulse opacity-80"></span>
                  {equippedWave?.id === 'wave-rgb-pulse' && (
                    <span className="absolute -inset-3 rounded-full border-2 border-fuchsia-400 animate-spin opacity-80 duration-1000"></span>
                  )}
                  {equippedWave?.id === 'wave-golden-aura' && (
                    <span className="absolute -inset-3 rounded-full border-2 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.9)] animate-pulse"></span>
                  )}
                </div>
              )}

              {/* Avatar Frame Wrapper - dark vignette backing keeps screen-blended frames vivid */}
              <div className="relative p-2.5 rounded-full bg-slate-900/90 shadow-md ring-2 ring-white/80">
                <AvatarWithFrame
                  avatarUrl={user.avatar}
                  name={user.name}
                  frameItem={equippedFrame}
                  size="xl"
                />

                {/* VIP level badge */}
                <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-[9px] px-1.5 py-0.5 rounded-full border border-black shadow-md z-30">
                  VIP.{user.vipLevel ?? 0}
                </div>
              </div>
            </div>

            {/* Username with Name Plate Styling */}
            <div className="mt-3 flex items-center space-x-1.5">
              <h2
                className={`text-base font-black text-center tracking-wide ${
                  equippedNamePlate?.effectTheme || (equippedProfileDeco ? 'text-white drop-shadow-md' : 'text-[#0F172A]')
                }`}
              >
                {user.name}
              </h2>
            </div>

            {/* Unique ID Badge Plate */}
            <div className="mt-1 flex items-center space-x-1">
              {equippedUniqueId ? (
                <div className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 flex items-center space-x-1 shadow-xs">
                  <span className="text-xs">{equippedUniqueId.icon}</span>
                  <span className="text-[11px] font-black text-amber-800 tracking-wider tabular-nums">
                    ID: {equippedUniqueId.vanityId || user.id}
                  </span>
                  <span className="text-[8px] bg-[#F59E0B] text-white font-black px-1 rounded-xs ml-0.5">
                    VANITY
                  </span>
                </div>
              ) : (
                <span className={`text-[11px] font-medium tabular-nums ${equippedProfileDeco ? 'text-white/90' : 'text-[#64748B]'}`}>
                  ID: {user.id}
                </span>
              )}
            </div>

            {/* Worn Medals Row */}
            <div className="mt-2.5 flex items-center justify-center space-x-1.5">
              {equippedMedals.length > 0 ? (
                equippedMedals.map((medal) => (
                  <div
                    key={medal.id}
                    className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-white/95 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] shadow-xs"
                    title={medal.name}
                  >
                    <span>{medal.icon}</span>
                    <span className="truncate max-w-[80px]">{medal.name}</span>
                  </div>
                ))
              ) : (
                <span className={`text-[10px] italic ${equippedProfileDeco ? 'text-white/75' : 'text-[#64748B]'}`}>
                  No medals worn (Wear up to 3)
                </span>
              )}
            </div>

            {/* Chat Bubble Preview Strip */}
            {equippedBubble && (
              <div className="mt-3 w-full max-w-xs relative animate-in fade-in">
                <div
                  className={`p-2.5 rounded-2xl text-xs flex items-center justify-between ${
                    equippedBubble.effectTheme || 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                  }`}
                >
                  <div className="flex items-center space-x-1.5">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span className="font-semibold text-[11px]">
                      {user.name}: Hello everyone in the party room! ✨
                    </span>
                  </div>
                  <span className="text-[8px] px-1 rounded-sm bg-black/30 text-white uppercase shrink-0 ml-2">
                    Bubble
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. HORIZONTAL SCROLLABLE CATEGORY NAVIGATION */}
      <div className="px-4 py-1">
        <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar py-2 -mx-1 px-1">
          {BAG_CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                id={`tab-bag-${cat.id}`}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveCategory(cat.id);
                }}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition active:scale-95 cursor-pointer relative shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm border border-transparent'
                    : 'bg-white text-[#1E293B] hover:bg-[#F1F5F9] border border-[#E2E8F0]'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
                {cat.badge && (
                  <span className="text-[7px] px-1 rounded-sm bg-amber-400 text-black font-black uppercase ml-0.5">
                    {cat.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. CATEGORY HEADER INFO */}
      <div className="px-4 py-2 flex items-center justify-between text-xs">
        <div>
          <h3 className="font-bold text-[#0F172A] flex items-center space-x-1.5">
            <span>
              {BAG_CATEGORIES.find((c) => c.id === activeCategory)?.icon}{' '}
              {BAG_CATEGORIES.find((c) => c.id === activeCategory)?.name}
            </span>
            <span className="text-[10px] text-[#64748B] font-normal">
              ({categoryItems.length} items)
            </span>
          </h3>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            {BAG_CATEGORIES.find((c) => c.id === activeCategory)?.description}
          </p>
        </div>

        {activeCategory === 'medal-wear' && (
          <div className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
            Worn: {(user.wornMedals || []).length}/3
          </div>
        )}
      </div>

      {/* SPECIAL ENTRANCE EFFECT MANAGEMENT BANNER (Entery set karein ya hatayein) */}
      {activeCategory === 'entrance-effect' && (
        <div
          className="mx-4 mb-2 p-3 rounded-2xl border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border overflow-hidden ${
                  validEquippedEntryId
                    ? 'bg-slate-900 border-amber-300'
                    : 'bg-white border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                {(() => {
                  const equippedEntryObj = validEquippedEntryId
                    ? vaultBagItems.find((i) => i.id === validEquippedEntryId)
                    : null;
                  if (equippedEntryObj?.videoUrl) {
                    return (
                      <video
                        src={`${equippedEntryObj.videoUrl}#t=0.3`}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    );
                  }
                  return validEquippedEntryId ? '✨' : '🚫';
                })()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5 flex-wrap">
                  <span className="text-xs font-black text-[#0F172A] truncate">
                    {validEquippedEntryId ? 'Entry Effect Equipped' : 'No Entry Set (Silent Entry)'}
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                      validEquippedEntryId
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                    }`}
                  >
                    {validEquippedEntryId ? 'ACTIVE' : 'OFF'}
                  </span>
                </div>
                <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                  {validEquippedEntryId ? (
                    <>
                      {vaultBagItems.find((i) => i.id === validEquippedEntryId)?.name} (Room join par show hogi)
                    </>
                  ) : (
                    'Koi entry set nahi hai. Set karne par hi room me show hogi.'
                  )}
                </p>
              </div>
            </div>

            {/* Actions for Entry */}
            <div className="flex items-center space-x-1.5 shrink-0">
              {validEquippedEntryId ? (
                <>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      const item = vaultBagItems.find((i) => i.id === validEquippedEntryId);
                      if (item) {
                        soundEngine.playVipEntranceByTier(user.vipTier === 'SVIP' ? 'crown' : 'gold');
                        setPreviewEntranceItem(item);
                      }
                    }}
                    className="px-2 py-1 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#6366F1] text-[10px] font-bold flex items-center space-x-1 cursor-pointer transition active:scale-95"
                    title="Preview Animation"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>Test</span>
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      updateUser({
                        entranceEffect: undefined,
                        activeEntryEffect: undefined,
                        customArrivalAnimation: undefined,
                      });
                      showToast('Entry remove kar di gayi! 👤 Silent room entry active.', 'info');
                    }}
                    className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#F43F5E] text-[10px] font-bold flex items-center space-x-1 cursor-pointer transition active:scale-95 shadow-xs"
                    title="Remove Entry (हटाएँ)"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                    <span>Hataen / Remove</span>
                  </button>
                </>
              ) : (
                <span className="text-[9.5px] text-[#64748B] bg-white px-2 py-1 rounded-lg border border-[#E2E8F0] font-medium">
                  Select Below ↓
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. ITEMS GRID */}
      <div className="flex-1 px-4 py-2">
        {categoryItems.length === 0 ? (
          <div className="py-12 px-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col items-center justify-center text-center shadow-xs">
            <span className="text-3xl mb-2 opacity-75">
              {BAG_CATEGORIES.find((c) => c.id === activeCategory)?.icon || '🎒'}
            </span>
            <p className="text-xs font-bold text-[#0F172A]">
              No items in {BAG_CATEGORIES.find((c) => c.id === activeCategory)?.name} yet
            </p>
            <p className="text-[10px] text-[#64748B] mt-0.5">
              New items added to this section will appear here.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-3">
          {categoryItems.map((item) => {
            const equipped = isEquipped(item);
            const bpRecord = findUserBackpackItem(user, item.id);
            const isExpired = bpRecord ? isInventoryItemExpired(bpRecord) : false;
            const expiryBadgeLabel = bpRecord?.expiresAt
              ? getRemainingDaysLabel(bpRecord.expiresAt)
              : item.expiresIn;

            return (
              <div
                key={item.id}
                className={`rounded-2xl p-3 border transition-all relative flex flex-col justify-between bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                  isExpired
                    ? 'border-rose-200 opacity-65'
                    : equipped
                    ? 'border-[#6366F1] ring-2 ring-indigo-500/20'
                    : 'border-[#E2E8F0] hover:border-indigo-300'
                }`}
              >
                {/* Rarity & Live Expiry Countdown Pill */}
                <div className="flex items-center justify-between text-[9px] mb-2">
                  <span
                    className={`font-black px-1.5 py-0.2 rounded-full border ${
                      item.rarity === 'SVIP'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : item.rarity === 'Mythic'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : item.rarity === 'Legend'
                        ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                        : 'bg-indigo-50 text-[#6366F1] border-indigo-200'
                    }`}
                  >
                    {item.rarity}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full font-black border ${
                      isExpired
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : bpRecord?.expiresAt
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'text-[#64748B] border-transparent font-medium'
                    }`}
                  >
                    {expiryBadgeLabel}
                  </span>
                </div>

                {/* Visual Thumbnail */}
                <div className="flex flex-col items-center text-center my-1.5">
                  {item.category === 'avatar-frame' ? (
                    <div className="relative my-0.5 p-2 rounded-full bg-slate-900/90 shadow-xs">
                      <AvatarWithFrame
                        avatarUrl={user.avatar}
                        name={user.name}
                        frameItem={item}
                        size="md"
                      />
                      {equipped && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-black flex items-center justify-center text-[10px] font-black border border-white shadow-xs z-30">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  ) : item.videoUrl ? (
                    <div className="w-full h-24 rounded-xl bg-black/80 flex items-center justify-center shadow-md border border-amber-500/30 relative overflow-hidden">
                      <video
                        src={item.videoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      {equipped && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-black flex items-center justify-center text-[10px] font-black border border-white shadow-xs z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-tr ${item.accentColor || 'from-purple-600 to-pink-600'} flex items-center justify-center text-2xl shadow-md border border-white/20 relative overflow-hidden`}
                    >
                      {item.customIconUrl || item.icon.startsWith('data:') || item.icon.startsWith('http') ? (
                        <img
                          src={item.customIconUrl || item.icon}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{item.icon}</span>
                      )}
                      {equipped && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-black flex items-center justify-center text-[10px] font-black border border-white shadow-xs z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  )}

                  <h4 className="text-xs font-bold text-[#0F172A] mt-2 line-clamp-1">{item.name}</h4>
                  <p className="text-[10px] text-[#64748B] mt-0.5 line-clamp-2 leading-tight">
                    {item.description}
                  </p>

                  {/* Distribution / Bonus Requirement badge if present */}
                  {item.bonusTargetRequirement && (
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-bold line-clamp-1">
                      {item.distributionMethod === 'event' && '🏆 '}
                      {item.distributionMethod === 'recharge' && '💎 '}
                      {item.distributionMethod === 'gift_bonus' && '🎁 '}
                      {item.bonusTargetRequirement}
                    </div>
                  )}

                  {item.vanityId && (
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black tabular-nums">
                      ID: {item.vanityId}
                    </div>
                  )}
                </div>

                {/* Bottom Action: Equip / Unequip Button */}
                <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex items-center space-x-1.5">
                  <button
                    id={`btn-equip-${item.id}`}
                    onClick={() => handleToggleEquip(item)}
                    className={`w-full py-1.5 rounded-xl font-bold text-xs flex items-center justify-center space-x-1 transition active:scale-95 cursor-pointer shadow-xs ${
                      equipped
                        ? 'bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#F43F5E]'
                        : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <X className="w-3 h-3" />
                        <span>{item.category === 'entrance-effect' ? 'Hataen (Remove)' : 'Take Off'}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{item.category === 'entrance-effect' ? 'Set Entry (Equip)' : 'Wear / Equip'}</span>
                      </>
                    )}
                  </button>

                  {/* Preview Trigger for Entrance & Couple effects */}
                  {(item.category === 'entrance-effect' || item.category === 'couple-entrance') && (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        if (item.category === 'entrance-effect') {
                          soundEngine.playVipEntranceByTier(user.vipTier === 'SVIP' ? 'crown' : 'gold');
                          setPreviewEntranceItem(item);
                        } else {
                          soundEngine.playHarpChime();
                          setPreviewCoupleItem(item);
                        }
                      }}
                      className="p-1.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 border border-[#E2E8F0] text-[#6366F1] transition active:scale-90 cursor-pointer"
                      title="Preview Animation"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* 6. FULL-SCREEN ENTRANCE EFFECT CINEMATIC PREVIEW MODAL */}
      {previewEntranceItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl p-6 bg-white border border-amber-300 text-center relative overflow-hidden shadow-2xl space-y-4 text-[#0F172A]">
            {/* Close Button */}
            <button
              onClick={() => setPreviewEntranceItem(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Sparkle Header */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black uppercase">
              <Sparkles className="w-3 h-3 text-[#F59E0B] animate-spin" />
              <span>Room Entrance Preview</span>
            </div>

            {/* Animated Entrance Banner Simulator */}
            <div className="py-2 relative flex flex-col items-center">
              {previewEntranceItem.videoUrl ? (
                <div className="w-full rounded-2xl overflow-hidden border border-amber-300 shadow-lg bg-black">
                  <video
                    src={previewEntranceItem.videoUrl}
                    autoPlay
                    loop
                    playsInline
                    className="w-full max-h-64 object-cover"
                  />
                </div>
              ) : (
                <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-[#F59E0B] via-indigo-500 to-[#8B5CF6] flex items-center justify-center text-5xl shadow-lg animate-bounce">
                  <span>{previewEntranceItem.icon}</span>
                </div>
              )}

              <div className="mt-3 w-full p-3 rounded-2xl bg-amber-50 border border-amber-200 shadow-xs">
                <div className="flex items-center justify-center space-x-2">
                  <span className="text-base">{previewEntranceItem.icon}</span>
                  <h4 className="text-xs font-black text-amber-800 tracking-wide">
                    👑 SVIP Lord {user.name}
                  </h4>
                </div>
                <p className="text-[10px] text-amber-700 mt-1">
                  entered on {previewEntranceItem.name}!
                </p>
              </div>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              {previewEntranceItem.description}
            </p>

            <button
              onClick={() => {
                handleToggleEquip(previewEntranceItem);
                setPreviewEntranceItem(null);
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md active:scale-95 transition cursor-pointer"
            >
              {isEquipped(previewEntranceItem) ? 'Currently Equipped' : 'Equip This Entrance Effect'}
            </button>
          </div>
        </div>
      )}

      {/* 7. FULL-SCREEN COUPLE ENTRANCE CINEMATIC PREVIEW MODAL */}
      {previewCoupleItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl p-6 bg-white border border-rose-200 text-center relative overflow-hidden shadow-2xl space-y-4 text-[#0F172A]">
            <button
              onClick={() => setPreviewCoupleItem(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black uppercase">
              <Heart className="w-3 h-3 text-[#F43F5E] fill-[#F43F5E] animate-pulse" />
              <span>Couple Dual Entrance Preview</span>
            </div>

            <div className="py-4 relative flex flex-col items-center">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-[#F43F5E] via-pink-500 to-[#8B5CF6] flex items-center justify-center text-5xl shadow-lg animate-bounce">
                <span>{previewCoupleItem.icon}</span>
              </div>

              <div className="mt-4 w-full p-3 rounded-2xl bg-rose-50 border border-rose-200 shadow-xs">
                <div className="flex items-center justify-center space-x-2">
                  <span className="text-base">{previewCoupleItem.icon}</span>
                  <h4 className="text-xs font-black text-rose-800 tracking-wide">
                    ❤️ {user.name} &amp; Zara Khan
                  </h4>
                </div>
                <p className="text-[10px] text-rose-700 mt-1">
                  arrived together on {previewCoupleItem.name}!
                </p>
              </div>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              {previewCoupleItem.description}
            </p>

            <button
              onClick={() => {
                handleToggleEquip(previewCoupleItem);
                setPreviewCoupleItem(null);
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md active:scale-95 transition cursor-pointer"
            >
              {isEquipped(previewCoupleItem) ? 'Currently Equipped' : 'Equip Couple Entrance'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
