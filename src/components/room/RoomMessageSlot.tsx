import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Smile, Keyboard, Image as ImageIcon, Delete } from 'lucide-react';
import { AnimatedEmojiItem, EmojiMode, User } from '../../types';
import { ANIMATED_EMOJIS, getAnimatedEmojiFallbackUrl } from '../../data/animatedEmojis';
import { soundEngine } from '../../utils/soundEffects';

export type ChatSlotPanelMode = 'keyboard' | 'normal-emoji' | 'animated-emoji';

interface RoomMessageSlotProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: ChatSlotPanelMode;
  inputText: string;
  setInputText: (text: string) => void;
  onSendMessage: (e?: React.FormEvent) => void;
  onSelectEmoji?: (emoji: AnimatedEmojiItem, accompanyingText?: string) => void;
  onTriggerSeatEmoji?: (
    emoji: AnimatedEmojiItem,
    direction?: 'center' | 'left' | 'right' | 'both' | 'travel',
    accompanyingText?: string,
    animationStyle?: 'floating' | 'travel' | 'kiss'
  ) => void;
  emojiMode?: EmojiMode;
  onEmojiModeChange?: (mode: EmojiMode) => void;
  onOpenBigDrawer: () => void;
  user: User;
}

const NORMAL_CHAT_EMOJIS: string[] = [
  '😊', '🥺', '😍', '😢', '😎', '😂', '🤭',
  '🫣', '😴', '🤔', '😡', '🤩', '😜', '😁',
  '🤣', '😒', '🙄', '😮', '😆', '😭', '🫡',
  '🥰', '😘', '🤗', '🥳', '😇', '😉', '😏',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '💖',
  '💘', '💋', '🌹', '🔥', '✨', '🎉', '👑',
  '💎', '🎶', '🎤', '🎧', '💃', '🕺', '🙌',
  '👏', '🤝', '🙏', '👍', '✌️', '🫶', '💯',
];

export const RoomMessageSlot: React.FC<RoomMessageSlotProps> = ({
  isOpen,
  onClose,
  initialMode = 'keyboard',
  inputText,
  setInputText,
  onSendMessage,
  onSelectEmoji,
  onTriggerSeatEmoji,
  user,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [panelMode, setPanelMode] = useState<ChatSlotPanelMode>(initialMode);
  const [keyboardOffsetPx, setKeyboardOffsetPx] = useState<number>(0);

  // Sync panel mode whenever the slot opens or initialMode changes
  useEffect(() => {
    if (!isOpen) {
      setKeyboardOffsetPx(0);
      return;
    }
    setPanelMode(initialMode);
    if (initialMode === 'keyboard') {
      const raf = requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    } else {
      inputRef.current?.blur();
    }
  }, [isOpen, initialMode]);

  // Track mobile software keyboard height via visualViewport so composer sits flush above keyboard
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const syncViewport = () => {
      const keyboardHeight = Math.max(
        0,
        Math.round(window.innerHeight - vv.height - vv.offsetTop)
      );
      setKeyboardOffsetPx(keyboardHeight > 60 ? keyboardHeight : 0);
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  }, [isOpen]);

  const isEmojiPanelOpen = panelMode === 'normal-emoji' || panelMode === 'animated-emoji';
  const hasMessageText = inputText.trim().length > 0;
  const animatedTabPreview = ANIMATED_EMOJIS[0];

  const handleCloseAll = () => {
    inputRef.current?.blur();
    onClose();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    inputRef.current?.blur();
    onSendMessage(e);
    onClose();
  };

  const handleToggleEmojiPanel = () => {
    soundEngine.playClick();
    if (isEmojiPanelOpen) {
      // Switch from Emoji Drawer back to Keyboard
      setPanelMode('keyboard');
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else {
      // Close keyboard and open Emoji Drawer in exact same bottom footprint
      inputRef.current?.blur();
      setPanelMode('normal-emoji');
    }
  };

  const handleAppendNormalEmoji = (emojiChar: string) => {
    soundEngine.playClick();
    if (typeof setInputText === 'function') {
      setInputText(`${inputText}${emojiChar}`);
    }
  };

  const handleBackspace = () => {
    soundEngine.playClick();
    if (!inputText) return;
    const chars = Array.from(inputText);
    chars.pop();
    setInputText(chars.join(''));
  };

  const handleAnimatedEmojiPick = (emoji: AnimatedEmojiItem) => {
    soundEngine.playEmojiSound(emoji.soundType || 'pop');
    if (onTriggerSeatEmoji) {
      onTriggerSeatEmoji(emoji, 'center', undefined, 'floating');
    } else if (onSelectEmoji) {
      onSelectEmoji(emoji);
    }
    inputRef.current?.blur();
    onClose();
  };

  const vipBadgeLabel =
    user.vipLevel && user.vipLevel > 0
      ? `VIP ${user.vipLevel}`
      : user.vipTier && user.vipTier !== 'none'
      ? user.vipTier
      : '';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end pointer-events-auto"
          style={{
            paddingBottom:
              panelMode === 'keyboard' && keyboardOffsetPx > 0
                ? `${keyboardOffsetPx}px`
                : '0px',
          }}
        >
          {/* Transparent tap-outside backdrop (keeps chatroom & seats clearly visible like reference) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={handleCloseAll}
            className="fixed inset-0 bg-black/15 cursor-pointer z-0"
          />

          {/* Docked White Composer + Exact Keyboard-Height Emoji Panel */}
          <motion.div
            initial={{ y: 80, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 380 }}
            className="relative z-10 w-full max-w-md mx-auto bg-white shadow-[0_-6px_28px_rgba(15,23,42,0.16)] flex flex-col"
          >
            {/* 1. TOP WHITE INPUT BAR (Exact Reference Image 2 & Image 3) */}
            <form
              onSubmit={handleFormSubmit}
              className="w-full px-3 py-2 flex items-center gap-2.5 bg-white border-t border-slate-100"
            >
              {/* Left Sticker / Animated Emoji Quick Button with Optional Golden VIP Tag */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  inputRef.current?.blur();
                  setPanelMode('animated-emoji');
                }}
                className="relative w-10 h-10 flex items-center justify-center rounded-xl text-[#1F2937] hover:bg-slate-100 active:scale-95 transition shrink-0 cursor-pointer"
                title="Animated Room Emojis"
              >
                {vipBadgeLabel && (
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] text-[#78350F] text-[8px] font-black leading-none whitespace-nowrap shadow-2xs">
                    {vipBadgeLabel}
                  </span>
                )}
                <ImageIcon className="w-[23px] h-[23px] stroke-[1.9]" />
              </button>

              {/* Center Light-Gray Rounded Input Pill with Embedded Emoji / Keyboard Toggle */}
              <div className="flex-1 min-w-0 bg-[#F3F4F6] rounded-full pl-4 pr-1.5 py-1 flex items-center gap-1.5 min-h-[42px]">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onFocus={() => {
                    if (panelMode !== 'keyboard') {
                      setPanelMode('keyboard');
                    }
                  }}
                  onChange={(e) => {
                    if (typeof setInputText === 'function') {
                      setInputText(e.target.value);
                    }
                  }}
                  placeholder="Say something..."
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-[#0F172A] placeholder-[#9CA3AF] focus:outline-none select-text"
                />

                {/* Emoji / Keyboard Switch Icon (Exact Reference Placement) */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleToggleEmojiPanel}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F2937] hover:bg-black/5 active:scale-90 transition shrink-0 cursor-pointer"
                  title={isEmojiPanelOpen ? 'Switch to Keyboard' : 'Open Emojis'}
                >
                  {isEmojiPanelOpen ? (
                    <Keyboard className="w-[22px] h-[22px] stroke-[1.9]" />
                  ) : (
                    <Smile className="w-[22px] h-[22px] stroke-[1.9]" />
                  )}
                </button>
              </div>

              {/* Right Circular Send Button */}
              <button
                type="submit"
                disabled={!hasMessageText}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                  hasMessageText
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-md shadow-indigo-500/25 active:scale-90'
                    : 'bg-[#ECEFF3] text-[#6B7280] cursor-not-allowed'
                }`}
                title="Send Message"
              >
                <Send className="w-[18px] h-[18px] stroke-[2.1] translate-x-[0.5px]" />
              </button>
            </form>

            {/* 2. UNIFIED 2-SECTION EMOJI PANEL (Occupies Exact Keyboard Height When Open) */}
            {isEmojiPanelOpen && (
              <div className="w-full h-[296px] bg-white border-t border-slate-100 flex flex-col select-none">
                {/* Scrollable Emoji Grid Body */}
                <div className="flex-1 overflow-y-auto px-3 pt-3 pb-2 no-scrollbar">
                  {panelMode === 'normal-emoji' ? (
                    /* SECTION 1: NORMAL EMOJIS (Appends into Message Input) */
                    <div className="grid grid-cols-7 gap-y-2.5 gap-x-1">
                      {NORMAL_CHAT_EMOJIS.map((char, idx) => (
                        <button
                          key={`norm-${idx}`}
                          type="button"
                          onClick={() => handleAppendNormalEmoji(char)}
                          className="h-11 rounded-xl flex items-center justify-center text-[28px] leading-none hover:bg-slate-100 active:scale-90 transition cursor-pointer"
                        >
                          {char}
                        </button>
                      ))}
                    </div>
                  ) : (
                    /* SECTION 2: ANIMATED ROOM EMOJIS (Large Transparent Icons — Click Sends & Closes Immediately) */
                    <div className="grid grid-cols-4 gap-2.5">
                      {ANIMATED_EMOJIS.map((emoji) => (
                        <button
                          key={emoji.id}
                          type="button"
                          onClick={() => handleAnimatedEmojiPick(emoji)}
                          className="p-1.5 rounded-2xl bg-transparent hover:bg-slate-100/80 active:scale-90 flex flex-col items-center justify-center transition cursor-pointer group"
                          title={emoji.name}
                        >
                          <div className="w-16 h-16 flex items-center justify-center group-hover:scale-110 transition-transform">
                            {emoji.imageUrl ? (
                              <img
                                src={emoji.imageUrl}
                                alt={emoji.name}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  const fallback = getAnimatedEmojiFallbackUrl(emoji.imageUrl, emoji.id);
                                  if (fallback && img.dataset.fallbackApplied !== '1') {
                                    img.dataset.fallbackApplied = '1';
                                    img.src = fallback;
                                  }
                                }}
                                className="w-full h-full object-contain select-none pointer-events-none"
                              />
                            ) : (
                              <span className="text-4xl">{emoji.emojiChar}</span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bottom 2-Section Selector Bar (Normal Emoji + Larger Animated Emoji Icon beside it) */}
                <div className="shrink-0 h-[54px] px-3 pb-[env(safe-area-inset-bottom)] border-t border-slate-100 bg-[#FAFAFB] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {/* Tab 1: Normal Emojis */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setPanelMode('normal-emoji');
                      }}
                      className={`h-11 px-3 rounded-xl flex items-center justify-center transition cursor-pointer active:scale-95 ${
                        panelMode === 'normal-emoji'
                          ? 'bg-white shadow-xs ring-1 ring-slate-200'
                          : 'opacity-70 hover:opacity-100 hover:bg-slate-200/50'
                      }`}
                      title="Normal Emojis (Type with Message)"
                    >
                      <span className="text-[24px] leading-none">😊</span>
                    </button>

                    {/* Tab 2: Animated Room Emojis (Slightly Larger Animated Icon right beside Normal Emoji) */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setPanelMode('animated-emoji');
                      }}
                      className={`h-11 px-2.5 rounded-xl flex items-center justify-center transition cursor-pointer active:scale-95 ${
                        panelMode === 'animated-emoji'
                          ? 'bg-white shadow-xs ring-1 ring-indigo-200'
                          : 'opacity-80 hover:opacity-100 hover:bg-slate-200/50'
                      }`}
                      title="Animated Room Emojis"
                    >
                      {animatedTabPreview?.imageUrl ? (
                        <img
                          src={animatedTabPreview.imageUrl}
                          alt="Animated Emojis"
                          onError={(e) => {
                            const img = e.currentTarget;
                            const fallback = getAnimatedEmojiFallbackUrl(
                              animatedTabPreview.imageUrl,
                              animatedTabPreview.id
                            );
                            if (fallback && img.dataset.fallbackApplied !== '1') {
                              img.dataset.fallbackApplied = '1';
                              img.src = fallback;
                            }
                          }}
                          className="w-9 h-9 object-contain select-none pointer-events-none"
                        />
                      ) : (
                        <span className="text-[30px] leading-none">💃</span>
                      )}
                    </button>
                  </div>

                  {/* Right Backspace Key when editing message with Normal Emojis */}
                  {panelMode === 'normal-emoji' && (
                    <button
                      type="button"
                      onClick={handleBackspace}
                      disabled={!inputText}
                      className={`w-11 h-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                        inputText
                          ? 'text-[#374151] hover:bg-slate-200/70 active:scale-90'
                          : 'text-slate-300 cursor-not-allowed'
                      }`}
                      title="Backspace"
                    >
                      <Delete className="w-5 h-5 stroke-[2]" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
