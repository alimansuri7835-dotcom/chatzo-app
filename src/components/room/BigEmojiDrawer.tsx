import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Send,
  Lock,
  Flame,
  Heart,
  Smile,
  PartyPopper,
  Crown,
  ChevronDown,
  Image as ImageIcon,
} from 'lucide-react';
import { AnimatedEmojiItem, EmojiMode, User } from '../../types';
import { ANIMATED_EMOJIS, EMOJI_CATEGORIES } from '../../data/animatedEmojis';
import { BigAnimatedEmoji } from './BigAnimatedEmoji';
import { soundEngine } from '../../utils/soundEffects';

interface BigEmojiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEmoji: (emoji: AnimatedEmojiItem, accompanyingText?: string) => void;
  onTriggerSeatEmoji?: (
    emoji: AnimatedEmojiItem,
    direction?: 'center' | 'left' | 'right' | 'both' | 'travel',
    accompanyingText?: string,
    animationStyle?: 'floating' | 'travel' | 'kiss'
  ) => void;
  emojiMode: EmojiMode;
  onEmojiModeChange: (mode: EmojiMode) => void;
  user: User;
  onOpenPhotoPicker?: () => void;
}

export const BigEmojiDrawer: React.FC<BigEmojiDrawerProps> = ({
  isOpen,
  onClose,
  onSelectEmoji,
  onTriggerSeatEmoji,
  emojiMode,
  onEmojiModeChange,
  user,
  onOpenPhotoPicker,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedEmoji, setSelectedEmoji] = useState<AnimatedEmojiItem | null>(null);
  const [messageText, setMessageText] = useState('');
  const [quickSendOnTap, setQuickSendOnTap] = useState(true);

  const filteredEmojis =
    selectedCategory === 'all'
      ? ANIMATED_EMOJIS
      : ANIMATED_EMOJIS.filter((e) => e.category === selectedCategory);

  const userVipLvl = user.vipLevel || 0;
  const isUserVip = user.vipTier === 'VIP' || user.vipTier === 'SVIP' || userVipLvl > 0;

  const executeSendEmoji = (
    emoji: AnimatedEmojiItem,
    direction?: 'center' | 'left' | 'right' | 'both',
    caption?: string
  ) => {
    const text = caption?.trim();

    if (onTriggerSeatEmoji) {
      onTriggerSeatEmoji(emoji, direction || emoji.direction || 'center', text, 'floating');
    } else {
      onSelectEmoji(emoji, text);
    }
    onClose();
  };

  const handleEmojiClick = (emoji: AnimatedEmojiItem) => {
    const isLocked = emoji.requiredVipLevel ? userVipLvl < emoji.requiredVipLevel : (emoji.isVipOnly && !isUserVip);
    if (isLocked) {
      soundEngine.playClick();
      alert(`🔒 This festive emoji unlocks automatically after reaching VIP Level ${emoji.requiredVipLevel || 5}!`);
      return;
    }

    soundEngine.playEmojiSound(emoji.soundType || 'pop');
    executeSendEmoji(emoji, emoji.direction, messageText.trim() || undefined);
    setMessageText('');
    setSelectedEmoji(null);
  };

  const triggerDirectKiss = (direction: 'left' | 'right' | 'both') => {
    soundEngine.playEmojiSound('kiss');
    const kissEmoji: AnimatedEmojiItem = {
      id: `kiss-${direction}-${Date.now()}`,
      name:
        direction === 'both'
          ? 'Left-Right Kiss'
          : direction === 'left'
          ? 'Kiss Left'
          : 'Kiss Right',
      category: 'love',
      emojiChar: '💋',
      animationType: 'kiss',
      soundType: 'kiss',
      tag: direction === 'both' ? 'KISS ↔️' : direction === 'left' ? 'KISS ⬅️' : 'KISS ➡️',
      direction,
      interactionType: direction,
    };

    const caption =
      direction === 'both'
        ? 'sent Left-Right Kiss 💋↔️ to neighbor seats!'
        : direction === 'left'
        ? 'sent Kiss Left 💋⬅️ to Seat #5!'
        : 'sent Kiss Right 💋➡️ to Seat #7!';

    executeSendEmoji(kissEmoji, direction, caption);
  };

  const handleSend = () => {
    if (!selectedEmoji) return;
    soundEngine.playClick();
    executeSendEmoji(selectedEmoji, selectedEmoji.direction, messageText.trim() || undefined);
    setMessageText('');
    setSelectedEmoji(null);
  };

  const getCategoryIcon = (catId: string) => {
    switch (catId) {
      case 'popular':
        return <Flame className="w-3.5 h-3.5" />;
      case 'love':
        return <Heart className="w-3.5 h-3.5" />;
      case 'funny':
        return <Smile className="w-3.5 h-3.5" />;
      case 'party':
        return <PartyPopper className="w-3.5 h-3.5" />;
      case 'vip':
        return <Crown className="w-3.5 h-3.5" />;
      default:
        return <Sparkles className="w-3.5 h-3.5" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-sm"
          />

          {/* Drawer Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed bottom-0 left-0 right-0 z-50 max-w-md mx-auto rounded-t-3xl bg-white border-t border-[#E2E8F0] shadow-[0_-10px_40px_rgba(15,23,42,0.16)] flex flex-col max-h-[82vh] overflow-hidden text-[#0F172A]"
          >
            {/* 1. Top Bar */}
            <div className="px-4 pt-3 pb-2 flex items-center justify-between border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] shrink-0">
              {/* Left: Title */}
              <div className="flex items-center space-x-2">
                <div className="p-1.5 rounded-lg bg-indigo-100 text-[#4F46E5] border border-indigo-200">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                    <span>Animated Emojis</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-[8px] font-black tracking-wider text-white">
                      LIVE
                    </span>
                  </h3>
                  <p className="text-[10px] text-[#64748B] leading-none">
                    Seat & chatroom animations
                  </p>
                </div>
              </div>

              {/* Right: Photo icon & close button */}
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    if (onOpenPhotoPicker) {
                      onOpenPhotoPicker();
                    } else {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = 'image/*';
                      input.onchange = (e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (reader.result) {
                              onSelectEmoji(
                                {
                                  id: `photo-${Date.now()}`,
                                  name: 'Photo Sticker',
                                  category: 'popular',
                                  emojiChar: '🖼️',
                                  animationType: 'cool',
                                  tag: 'PHOTO',
                                },
                                'Shared a photo sticker! 📸'
                              );
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      };
                      input.click();
                    }
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition cursor-pointer"
                  title="Share Photo / Sticker"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>

                <button
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2. CHANGE EMOJI MODE TOGGLE SELECTOR */}
            <div className="px-3 pt-2 pb-2 bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center space-x-1.5 text-[11px] font-black text-[#0F172A]">
                  <span className="text-[#F59E0B]">✨</span>
                  <span>Emoji Mode:</span>
                </div>
                <span className="text-[10px] font-bold text-rose-600">
                  {emojiMode === 'seat'
                    ? '💺 Emoji shows on User Seat'
                    : emojiMode === 'chat'
                    ? '💬 Emoji sends to Chat Feed'
                    : '✨ Shows on Seat + Chat'}
                </span>
              </div>

              {/* Mode Switcher Buttons */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onEmojiModeChange('seat');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-black transition flex items-center justify-center space-x-1 cursor-pointer ${
                    emojiMode === 'seat'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/70'
                  }`}
                >
                  <span>💺</span>
                  <span>Seat Mode</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onEmojiModeChange('chat');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-black transition flex items-center justify-center space-x-1 cursor-pointer ${
                    emojiMode === 'chat'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/70'
                  }`}
                >
                  <span>💬</span>
                  <span>Chat Mode</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onEmojiModeChange('both');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-black transition flex items-center justify-center space-x-1 cursor-pointer ${
                    emojiMode === 'both'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/70'
                  }`}
                >
                  <span>✨</span>
                  <span>Both</span>
                </button>
              </div>
            </div>

            {/* 3. INTERACTIVE "LEFT RIGHT KISS" ACTION BAR */}
            <div className="px-3 py-1.5 bg-rose-50/70 border-b border-rose-200 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-1 text-[11px] font-black text-rose-600 shrink-0">
                <span className="animate-pulse">💋</span>
                <span>Seat Kiss:</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => triggerDirectKiss('left')}
                  className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-[10px] font-black text-rose-600 active:scale-95 transition flex items-center space-x-1 shadow-xs cursor-pointer"
                  title="Blow kiss to left neighbor seat (Seat #5)"
                >
                  <span>💋⬅️</span>
                  <span>Kiss Left</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerDirectKiss('both')}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-105 text-white text-[10px] font-black active:scale-95 transition flex items-center space-x-1 shadow-sm cursor-pointer"
                  title="Double Kiss: Blow kiss to BOTH left & right neighbor seats!"
                >
                  <span>💋↔️</span>
                  <span>Left-Right Kiss</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerDirectKiss('right')}
                  className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-[10px] font-black text-rose-600 active:scale-95 transition flex items-center space-x-1 shadow-xs cursor-pointer"
                  title="Blow kiss to right neighbor seat (Seat #7)"
                >
                  <span>Kiss Right</span>
                  <span>➡️💋</span>
                </button>
              </div>
            </div>

            {/* 4. Category Navigation Tabs */}
            <div className="px-3 py-2 flex items-center space-x-1.5 overflow-x-auto no-scrollbar border-b border-[#E2E8F0] shrink-0">
              {EMOJI_CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedCategory(cat.id);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition flex items-center space-x-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] border border-[#E2E8F0]'
                    }`}
                  >
                    <span>{getCategoryIcon(cat.id)}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick send toggle switch */}
            <div className="px-4 py-1.5 flex items-center justify-between text-[11px] text-[#64748B] bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0">
              <span>
                {emojiMode === 'seat'
                  ? 'Tap emoji to trigger on your seat:'
                  : 'Tap emoji to send instantly:'}
              </span>
              <button
                type="button"
                onClick={() => setQuickSendOnTap(!quickSendOnTap)}
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] transition cursor-pointer ${
                  quickSendOnTap
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                }`}
              >
                {quickSendOnTap ? '⚡ 1-Tap Trigger ON' : 'Manual Select'}
              </button>
            </div>

            {/* 5. Big Animated Emoji Grid */}
            <div className="flex-1 overflow-y-auto p-3.5 grid grid-cols-3 sm:grid-cols-4 gap-2.5 min-h-[220px] bg-[#F8FAFC]">
              {filteredEmojis.map((emoji) => {
                const isSelected = selectedEmoji?.id === emoji.id;
                const isLocked = emoji.requiredVipLevel ? userVipLvl < emoji.requiredVipLevel : (emoji.isVipOnly && !isUserVip);

                return (
                  <motion.div
                    key={emoji.id}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleEmojiClick(emoji)}
                    className={`relative p-2.5 rounded-2xl flex flex-col items-center justify-between transition cursor-pointer border select-none ${
                      isSelected
                        ? 'bg-[#EEF2FF] border-[#6366F1] shadow-md ring-2 ring-[#6366F1]/30'
                        : 'bg-white hover:bg-[#F8FAFC] border-[#E2E8F0] shadow-xs'
                    } ${isLocked ? 'opacity-65 grayscale-[30%]' : ''}`}
                  >
                    {/* VIP / Category Tag */}
                    {emoji.tag && (
                      <span className="absolute top-1.5 left-1.5 px-1 py-0.2 rounded text-[7.5px] font-black uppercase tracking-wider bg-amber-50 border border-amber-200 text-[#D97706]">
                        {emoji.tag}
                      </span>
                    )}

                    {/* VIP Lock indicator */}
                    {isLocked && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-white border border-amber-300 flex items-center justify-center text-[#D97706] shadow-xs">
                        <Lock className="w-2.5 h-2.5" />
                      </div>
                    )}

                    {/* Big Animated Emoji Preview */}
                    <div className="py-1">
                      <BigAnimatedEmoji emoji={emoji} size="md" />
                    </div>

                    {/* Emoji Name Label */}
                    <span className="text-[10px] font-black text-[#0F172A] text-center truncate w-full mt-1">
                      {emoji.name}
                    </span>

                    {/* Subtext info */}
                    <span className="text-[8px] text-[#64748B] font-medium">
                      {isLocked
                        ? (emoji.requiredVipLevel ? `VIP Lvl ${emoji.requiredVipLevel}+` : 'VIP Only')
                        : emoji.direction === 'both'
                        ? 'Left & Right'
                        : emoji.direction === 'left'
                        ? 'Kiss Left'
                        : emoji.direction === 'right'
                        ? 'Kiss Right'
                        : 'Animated'}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Message Input Bar */}
            <div className="p-3 bg-white border-t border-[#E2E8F0] shrink-0 flex items-center space-x-2">
              {selectedEmoji && (
                <div className="relative shrink-0 p-1 rounded-xl bg-[#EEF2FF] border border-indigo-200">
                  <BigAnimatedEmoji emoji={selectedEmoji} size="sm" />
                  <button
                    onClick={() => setSelectedEmoji(null)}
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[8px] cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              )}

              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={
                  selectedEmoji
                    ? `Say something with ${selectedEmoji.name}...`
                    : emojiMode === 'seat'
                    ? 'Click any emoji to show on user seat!'
                    : 'Type caption or tap any emoji to send...'
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
              />

              <button
                type="button"
                onClick={handleSend}
                disabled={!selectedEmoji && !messageText.trim()}
                className={`p-2.5 rounded-xl flex items-center justify-center transition active:scale-95 cursor-pointer ${
                  selectedEmoji || messageText.trim()
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm hover:brightness-105'
                    : 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] cursor-not-allowed'
                }`}
                title="Send / Trigger"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
