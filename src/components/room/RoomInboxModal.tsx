import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ArrowLeft,
  Search,
  MessageCircle,
  Send,
  Gift,
  Smile,
  Users,
  Bell,
  Sparkles,
  CheckCheck,
  Check,
  Crown,
  Heart,
  ChevronRight,
  ShieldCheck,
  Mic,
  Camera,
  Image as ImageIcon,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Conversation, User, AppNotification } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { GiftModal } from './GiftModal';
import { ChatPhotoPickerModal } from '../inbox/ChatPhotoPickerModal';
import { PhotoLightboxModal } from '../inbox/PhotoLightboxModal';
import { useUserPresence, useUsersPresenceMap } from '../../hooks/useUserPresence';
import { getUserPresence } from '../../utils/presenceHelper';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  limit,
  setDoc,
  updateDoc,
  doc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface RoomInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTargetUser?: User | null;
}

export const RoomInboxModal: React.FC<RoomInboxModalProps> = ({
  isOpen,
  onClose,
  initialTargetUser,
}) => {
  const {
    conversations,
    setConversations,
    notifications,
    markNotificationAsRead,
    activeConversation,
    openConversation,
    closeConversation,
    sendPrivateMessage,
    startDirectChatWithUser,
    openUserProfile,
    activeRoom,
    user,
    showToast,
    followingIds,
    followersOfUserIds,
    isFollowingUser,
    isUserFollowingMe,
    isMutualFollow,
    followUser,
    toggleFollowBack,
  } = useApp();

  type TabType = 'chats' | 'room-users' | 'notices';
  const [activeTab, setActiveTab] = useState<TabType>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [giftTargetUser, setGiftTargetUser] = useState<User | null>(null);
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    caption?: string;
    sender?: string;
    time?: string;
  } | null>(null);

  const [liveMessages, setLiveMessages] = useState<any[]>([]);
  const [chatDocData, setChatDocData] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const activePartnerPresence = useUserPresence(
    activeConversation?.participant?.id,
    activeConversation?.participant
  );
  const { presenceMap: roomInboxPresenceMap, nowMs: roomInboxNowMs } = useUsersPresenceMap(
    conversations.map((c) => c.participant.id)
  );

  const unreadNoticesCount = notifications.filter((n) => !n.isRead).length;

  // Auto open direct chat if initial target user provided
  useEffect(() => {
    if (isOpen && initialTargetUser && initialTargetUser.id !== user.id) {
      startDirectChatWithUser(initialTargetUser);
    }
  }, [isOpen, initialTargetUser]);

  // Mark notifications read whenever the user views the Notices tab inside the room modal
  useEffect(() => {
    if (isOpen && activeTab === 'notices' && unreadNoticesCount > 0) {
      markNotificationAsRead();
    }
  }, [isOpen, activeTab, unreadNoticesCount, markNotificationAsRead]);

  // Real-time Firestore listener & read-state sync for active chat inside room inbox modal
  useEffect(() => {
    const chatId = activeConversation?.id;
    if (!isOpen || !chatId || !user?.id) {
      setLiveMessages([]);
      setChatDocData(null);
      return;
    }

    const markReadNow = () => {
      const nowMs = Date.now();
      setConversations((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c))
      );
      setDoc(
        doc(db, 'direct_chats', chatId),
        { isRead: true, readBy: { [user.id]: nowMs } },
        { merge: true }
      ).catch(() => {});
    };

    markReadNow();

    const unsubChatDoc = onSnapshot(
      doc(db, 'direct_chats', chatId),
      (snap) => {
        if (snap.exists()) {
          setChatDocData(snap.data());
        }
      },
      () => {}
    );

    const q = query(
      collection(db, 'direct_chats', chatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs: any[] = [];
        const unreadToMarkSeen: any[] = [];
        snapshot.docs.forEach((d) => {
          const data = d.data();
          msgs.push({ id: d.id, ...data });
          if (user?.id && data.senderId !== user.id && (!data.seen || !data.isRead)) {
            unreadToMarkSeen.push(d.ref);
          }
        });
        setLiveMessages(msgs);

        if (unreadToMarkSeen.length > 0) {
          const seenNow = Date.now();
          unreadToMarkSeen.forEach((ref) => {
            updateDoc(ref, {
              isRead: true,
              seen: true,
              seenAt: seenNow,
              status: 'seen',
            }).catch(() => {});
          });
          markReadNow();
        }

        const lastMsg: any = msgs[msgs.length - 1];
        if (lastMsg && lastMsg.senderId !== user.id) {
          markReadNow();
        }
      },
      () => {}
    );

    return () => {
      unsubChatDoc();
      unsubscribe();
    };
  }, [isOpen, activeConversation?.id, user?.id, setConversations]);

  // Scroll to bottom on conversation change or new message
  useEffect(() => {
    if (activeConversation) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConversation?.messages, liveMessages]);

  if (!isOpen) return null;

  // Handle sending a private message to the active conversation
  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageInput.trim() || !activeConversation) return;

    soundEngine.playClick();
    sendPrivateMessage(messageInput.trim());
    setMessageInput('');
  };

  const handleQuickEmoji = (emoji: string) => {
    soundEngine.playClick();
    setMessageInput((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  // Compile list of other users currently in this room (Host + Seated + Audience)
  const roomMembers: { user: User; role: string; seatNum?: number }[] = [];
  if (activeRoom) {
    // 1. Host
    if (activeRoom.host && activeRoom.host.id !== user.id) {
      roomMembers.push({ user: activeRoom.host, role: '👑 Room Host' });
    }
    // 2. Seated members
    if (activeRoom.seats) {
      activeRoom.seats.forEach((seat) => {
        if (seat.user && seat.user.id !== user.id) {
          // Avoid duplicate if host is on seat
          if (!roomMembers.some((m) => m.user.id === seat.user!.id)) {
            roomMembers.push({
              user: seat.user,
              role: `🪑 Seat #${seat.index + 1}`,
              seatNum: seat.index + 1,
            });
          }
        }
      });
    }
  }

  // Filtered conversations
  const filteredConvs = conversations.filter(
    (c) =>
      c.participant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filtered room members
  const filteredMembers = roomMembers.filter(
    (m) =>
      m.user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalUnread =
    conversations.reduce((acc, curr) => acc + curr.unreadCount, 0) + unreadNoticesCount;

  const quickEmojis = ['👋', '❤️', '🚀', '💎', '🔥', '✨', '🎙️', '🎉', '🎧', '👑'];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center select-none pointer-events-auto">
        {/* Dim Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-md cursor-pointer z-0"
        />

        {/* Modal Sheet Container */}
        <motion.div
          initial={{ y: '100%', opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative w-full max-w-md bg-white border-t border-[#E2E8F0] rounded-t-[32px] text-[#0F172A] shadow-[0_-10px_40px_rgba(15,23,42,0.18)] z-10 flex flex-col h-[82vh] max-h-[700px] overflow-hidden"
        >
          {/* ========================================================= */}
          {/* VIEW A: 1-ON-1 ACTIVE DIRECT CONVERSATION */}
          {/* ========================================================= */}
          {activeConversation ? (
            <div className="flex flex-col h-full">
              {/* 1-on-1 Top Chat Header */}
              <div className="shrink-0 px-3.5 py-3 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  {/* Back to Chats List Button */}
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      closeConversation();
                    }}
                    className="p-1.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
                    title="Back to all chats"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  {/* Partner Avatar + Live Presence Status */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                      openUserProfile(activeConversation.participant);
                    }}
                    className="relative cursor-pointer"
                    title={`View ${activeConversation.participant.name}'s Profile`}
                  >
                    <img
                      src={activeConversation.participant.avatar}
                      alt={activeConversation.participant.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                    <span
                      title={activePartnerPresence.label}
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                        activePartnerPresence.isOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                      }`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-xs font-bold text-[#0F172A] max-w-[130px] truncate">
                        {activeConversation.participant.name}
                      </span>
                      {activeConversation.participant.vipTier &&
                        activeConversation.participant.vipTier !== 'none' && (
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[#D97706]">
                            {activeConversation.participant.vipTier}
                          </span>
                        )}
                    </div>

                    <div className="flex items-center space-x-1 mt-0.5">
                      <span
                        className={`text-[9.5px] font-semibold truncate max-w-[175px] flex items-center gap-1 ${
                          activePartnerPresence.isOnline ? 'text-[#059669]' : 'text-[#64748B]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            activePartnerPresence.isOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                          }`}
                        />
                        {activePartnerPresence.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Actions: Photo, Gift Button + Close Sheet */}
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPhotoPickerOpen(true)}
                    className={`p-2 rounded-xl shadow-xs active:scale-95 transition cursor-pointer flex items-center space-x-1 relative ${
                      isMutualFollow(activeConversation.participant.id)
                        ? 'bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white hover:brightness-110'
                        : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                    title={
                      isMutualFollow(activeConversation.participant.id)
                        ? 'Send Photo'
                        : 'Photos locked: Follow & Follow Back required'
                    }
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {!isMutualFollow(activeConversation.participant.id) && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border border-white flex items-center justify-center">
                        <Lock className="w-2 h-2 text-white" />
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setGiftTargetUser(activeConversation.participant);
                      setIsGiftModalOpen(true);
                    }}
                    className="p-2 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white shadow-sm active:scale-95 transition cursor-pointer flex items-center space-x-1"
                    title={`Send Gift to ${activeConversation.participant.name}`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-bold">Gift</span>
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                    }}
                    className="p-1.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Message Feed Area */}
              <div className="flex-1 p-3.5 space-y-3 overflow-y-auto no-scrollbar bg-[#F8FAFC]">
                {/* Conversation Start Banner */}
                <div className="text-center py-2">
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[10px] text-[#64748B] shadow-2xs">
                    <Sparkles className="w-3 h-3 text-[#6366F1]" />
                    <span>Private &amp; Secure Direct Chat in Chatroom</span>
                  </div>
                </div>

                {/* Mutual Follow Lock Banner if not mutual */}
                {!isMutualFollow(activeConversation.participant.id) && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-[11px]">
                    <div className="flex items-center space-x-2 min-w-0">
                      <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span className="text-[10.5px] text-rose-800 font-medium truncate">
                        Follow & Follow Back to send photos
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPhotoPickerOpen(true)}
                      className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black shrink-0 hover:brightness-110 cursor-pointer shadow-xs"
                    >
                      Unlock 📸
                    </button>
                  </div>
                )}

                {(liveMessages.length > 0 ? liveMessages : activeConversation.messages).map((msg) => {
                  const isMe = msg.senderId === user.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-in fade-in duration-200`}
                    >
                      {msg.imageUrl ? (
                        /* Photo message bubble */
                        <div
                          onClick={() =>
                            setLightboxPhoto({
                              url: msg.imageUrl!,
                              caption: msg.text,
                              sender: isMe ? user.name : activeConversation.participant.name,
                              time: msg.timestamp,
                            })
                          }
                          className={`max-w-[80%] rounded-2xl overflow-hidden border p-1 shadow-sm cursor-pointer group transition-transform active:scale-95 ${
                            isMe
                              ? 'bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] border-indigo-400'
                              : 'bg-white border-[#E2E8F0]'
                          }`}
                        >
                          <div className="relative rounded-xl overflow-hidden aspect-[4/3] bg-slate-100">
                            <img
                              src={msg.imageUrl}
                              alt="Shared in chat"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                            />
                            <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 backdrop-blur-xs text-[9px] font-bold text-white flex items-center space-x-1 shadow-sm">
                              <ImageIcon className="w-2.5 h-2.5 text-indigo-300" />
                              <span>Zoom</span>
                            </div>
                          </div>
                          {msg.text && (
                            <div className={`px-2.5 py-1.5 text-xs leading-relaxed font-medium ${isMe ? 'text-white' : 'text-[#1E293B]'}`}>
                              {msg.text}
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Text message bubble */
                        <div
                          className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed break-words shadow-xs ${
                            isMe
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white rounded-tr-xs'
                              : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-tl-xs'
                          }`}
                        >
                          {msg.text}
                        </div>
                      )}

                      <div className="flex items-center space-x-1 mt-1 px-1 text-[9px] text-[#64748B] font-mono tabular-nums">
                        <span>{msg.timestamp}</span>
                        {isMe && (() => {
                          const partnerId = activeConversation?.participant?.id;
                          const partnerReadMs = Number(chatDocData?.readBy?.[partnerId || ''] || 0);
                          const msgTimeMs =
                            Number(msg.createdAtMs) ||
                            (msg.createdAt?.toMillis ? msg.createdAt.toMillis() : 0) ||
                            0;
                          const isSeen = Boolean(
                            msg.isRead ||
                            msg.seen ||
                            msg.status === 'seen' ||
                            msg.status === 'read' ||
                            (partnerReadMs > 0 && msgTimeMs > 0 && partnerReadMs >= msgTimeMs)
                          );
                          return isSeen ? (
                            <span title="Seen" className="inline-flex items-center text-[#0284C7] ml-0.5" aria-label="Seen">
                              <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                            </span>
                          ) : (
                            <span title="Sent" className="inline-flex items-center text-[#94A3B8] ml-0.5" aria-label="Sent">
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Emojis Bar */}
              <div className="px-3 py-1.5 bg-white border-t border-[#E2E8F0] flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
                {quickEmojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleQuickEmoji(emoji)}
                    className="shrink-0 w-7 h-7 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 border border-[#E2E8F0] flex items-center justify-center text-sm transition active:scale-90 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              {/* Direct Message Input Bar with Photo Button */}
              <form
                onSubmit={handleSendMessage}
                className="p-2.5 bg-white border-t border-[#E2E8F0] flex items-center space-x-2"
              >
                <button
                  type="button"
                  onClick={() => setIsPhotoPickerOpen(true)}
                  className={`p-2.5 rounded-xl transition active:scale-95 cursor-pointer relative shrink-0 ${
                    isMutualFollow(activeConversation.participant.id)
                      ? 'bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white shadow-sm hover:brightness-110'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                  title={
                    isMutualFollow(activeConversation.participant.id)
                      ? 'Send Photo'
                      : 'Photo locked: Follow & Follow Back required'
                  }
                >
                  <Camera className="w-4 h-4" />
                  {!isMutualFollow(activeConversation.participant.id) && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border border-white flex items-center justify-center">
                      <Lock className="w-2 h-2 text-white" />
                    </span>
                  )}
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={
                    isMutualFollow(activeConversation.participant.id)
                      ? `Message or send photo to @${activeConversation.participant.name}...`
                      : `Message @${activeConversation.participant.name} (Photos require mutual follow)...`
                  }
                  className="flex-1 px-3.5 py-2 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim()}
                  className="p-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition shadow-sm cursor-pointer"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            /* ========================================================= */
            /* VIEW B: INBOX CONVERSATIONS LIST & ROOM USERS TAB */
            /* ========================================================= */
            <div className="flex flex-col h-full">
              {/* Top Header */}
              <div className="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-sm">
                    <MessageCircle className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-sm font-black text-[#0F172A] tracking-wide">Messages</h3>
                      {totalUnread > 0 && (
                        <motion.span
                          key={`room-inbox-header-badge-${totalUnread}`}
                          initial={{ scale: 0.7 }}
                          animate={{ scale: 1 }}
                          className="px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-500 text-white text-[9px] font-black shadow-sm flex items-center gap-1 tabular-nums"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          <span>{totalUnread > 99 ? '99+' : totalUnread}</span>
                          <span className="text-[7.5px] uppercase font-bold">new</span>
                        </motion.span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#64748B]">Chat with friends &amp; room members</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                    }}
                    className="w-7 h-7 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
                    title="Close Messages"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Navigation Tabs: Chats | Room Members | Notices */}
              <div className="shrink-0 flex bg-[#F1F5F9] mx-3.5 my-2.5 p-1 rounded-2xl border border-[#E2E8F0]">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab('chats');
                  }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1 cursor-pointer tabular-nums ${
                    activeTab === 'chats'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chats ({conversations.length})</span>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab('room-users');
                  }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1 cursor-pointer tabular-nums ${
                    activeTab === 'room-users'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Room Users ({roomMembers.length})</span>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab('notices');
                    markNotificationAsRead();
                  }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1 cursor-pointer ${
                    activeTab === 'notices'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Notices</span>
                  {unreadNoticesCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black tabular-nums">
                      {unreadNoticesCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Search Bar */}
              {(activeTab === 'chats' || activeTab === 'room-users') && (
                <div className="shrink-0 px-3.5 mb-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        activeTab === 'chats'
                          ? 'Search inbox conversations...'
                          : 'Search users in this chatroom...'
                      }
                      className="w-full pl-8.5 pr-3 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Tab Contents */}
              <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 space-y-2 pb-4 bg-white">
                {/* 1. CHATS TAB */}
                {activeTab === 'chats' && (
                  <>
                    {filteredConvs.length > 0 ? (
                      filteredConvs.map((conv) => {
                        const hasUnread = conv.unreadCount > 0;
                        const isChatroom = Boolean(conv.isChatroom);
                        const convPresence = getUserPresence(
                          roomInboxPresenceMap[conv.participant.id] || conv.participant,
                          roomInboxNowMs
                        );

                        return (
                          <div
                            key={conv.id}
                            onClick={() => {
                              soundEngine.playClick();
                              openConversation(conv);
                            }}
                            className={`flex items-center justify-between p-2.5 rounded-2xl border transition cursor-pointer active:scale-[0.99] group shadow-2xs relative ${
                              hasUnread
                                ? isChatroom
                                  ? 'bg-rose-50/70 border-rose-200'
                                  : 'bg-indigo-50/60 border-indigo-200'
                                : 'bg-[#F8FAFC] hover:bg-indigo-50/40 border-[#E2E8F0]'
                            }`}
                          >
                            <div className="flex items-center space-x-3 min-w-0">
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundEngine.playClick();
                                  onClose();
                                  openUserProfile(conv.participant);
                                }}
                                className="relative shrink-0 cursor-pointer"
                                title={`View ${conv.participant.name}'s Profile`}
                              >
                                <img
                                  src={conv.participant.avatar}
                                  alt={conv.participant.name}
                                  className="w-10 h-10 rounded-full object-cover border border-[#E2E8F0] group-hover:border-[#6366F1] transition"
                                  referrerPolicy="no-referrer"
                                />
                                <span
                                  title={convPresence.label}
                                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                                    convPresence.isOnline ? 'bg-[#10B981]' : 'bg-slate-400'
                                  }`}
                                />
                                {/* Dynamic Red 'Unread' Avatar Badge Counter */}
                                {hasUnread && (
                                  <motion.span
                                    key={`room-modal-avatar-badge-${conv.id}-${conv.unreadCount}`}
                                    initial={{ scale: 0.5, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-500 text-white text-[9px] font-black flex items-center justify-center border-2 border-white shadow-sm z-10 tabular-nums"
                                  >
                                    {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                                  </motion.span>
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                                  <h4 className="text-xs font-bold text-[#0F172A] truncate max-w-[120px]">
                                    {conv.participant.name}
                                  </h4>

                                  {/* Chatroom Indicator Badge */}
                                  {isChatroom && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 text-[#6366F1] border border-indigo-200 text-[8px] font-black tracking-wide flex items-center gap-0.5">
                                      <span>🎙️</span>
                                      <span>CHATROOM</span>
                                    </span>
                                  )}

                                  {conv.participant.vipTier &&
                                    conv.participant.vipTier !== 'none' && (
                                      <span className="text-[8px] font-black px-1 rounded bg-amber-50 text-[#D97706] border border-amber-200">
                                        {conv.participant.vipTier}
                                      </span>
                                    )}
                                </div>
                                <p
                                  className={`text-[11px] truncate max-w-[180px] mt-0.5 ${
                                    hasUnread ? 'text-[#0F172A] font-semibold' : 'text-[#64748B]'
                                  }`}
                                >
                                  {conv.lastMessage}
                                </p>
                              </div>
                            </div>

                            {/* Right Column: Dynamic Red 'Unread' Pill Badge Counter & Time */}
                            <div className="flex flex-col items-end shrink-0 pl-2 space-y-1">
                              <span
                                className={`text-[9px] font-mono tabular-nums ${
                                  hasUnread ? 'text-rose-600 font-bold' : 'text-[#94A3B8]'
                                }`}
                              >
                                {conv.lastMessageTime}
                              </span>

                              {hasUnread ? (
                                <motion.div
                                  key={`room-modal-unread-pill-${conv.id}-${conv.unreadCount}`}
                                  initial={{ scale: 0.65, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  transition={{ type: 'spring', stiffness: 500, damping: 16 }}
                                  className="relative flex items-center"
                                >
                                  <span className="relative px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-500 text-white text-[9.5px] font-black shadow-xs flex items-center gap-1 tabular-nums">
                                    <span>{conv.unreadCount > 99 ? '99+' : conv.unreadCount}</span>
                                    <span className="text-[7.5px] font-bold opacity-90 uppercase tracking-tighter">
                                      new
                                    </span>
                                  </span>
                                </motion.div>
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#6366F1] transition" />
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-12 text-center space-y-2">
                        <MessageCircle className="w-10 h-10 text-[#CBD5E1] mx-auto" />
                        <p className="text-xs font-bold text-[#0F172A]">No chats found</p>
                        <p className="text-[11px] text-[#64748B] max-w-xs mx-auto">
                          Switch to &quot;Room Users&quot; tab to start a direct message with anyone in this chatroom!
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* 2. ROOM USERS TAB */}
                {activeTab === 'room-users' && (
                  <div className="space-y-2">
                    <div className="text-[10px] text-[#64748B] px-1 font-semibold flex items-center justify-between">
                      <span>PEOPLE IN THIS CHATROOM</span>
                      <span className="text-[#059669] tabular-nums">{filteredMembers.length} Online</span>
                    </div>

                    {filteredMembers.length > 0 ? (
                      filteredMembers.map((member) => (
                        <div
                          key={member.user.id}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-indigo-50/40 border border-[#E2E8F0] transition shadow-2xs"
                        >
                          <div className="flex items-center space-x-3 min-w-0">
                            <div className="relative shrink-0">
                              <img
                                src={member.user.avatar}
                                alt={member.user.name}
                                className="w-10 h-10 rounded-full object-cover border border-[#E2E8F0]"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-white" />
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5">
                                <h4 className="text-xs font-bold text-[#0F172A] truncate max-w-[130px]">
                                  {member.user.name}
                                </h4>
                                {member.user.vipTier && member.user.vipTier !== 'none' && (
                                  <span className="text-[8px] font-black px-1 rounded bg-amber-50 text-[#D97706] border border-amber-200">
                                    {member.user.vipTier}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#6366F1] font-medium block mt-0.5">
                                {member.role}
                              </span>
                            </div>
                          </div>

                          {/* Direct Chat Button */}
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              startDirectChatWithUser(member.user);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[11px] font-bold flex items-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer shrink-0"
                            title={`Chat with ${member.user.name}`}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Chat</span>
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="py-12 text-center space-y-2">
                        <Users className="w-10 h-10 text-[#CBD5E1] mx-auto" />
                        <p className="text-xs font-bold text-[#0F172A]">No other users found in room</p>
                        <p className="text-[11px] text-[#64748B] max-w-xs mx-auto">
                          Invite friends to join your party room to chat with them!
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. NOTICES TAB */}
                {activeTab === 'notices' && (
                  <div className="space-y-2">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.isRead) {
                            markNotificationAsRead(notif.id);
                          }
                        }}
                        className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 shadow-2xs cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[#F59E0B]">🔔</span>
                            <h4 className="text-xs font-bold text-[#0F172A]">{notif.title}</h4>
                          </div>
                          <span className="text-[9px] text-[#64748B] font-mono tabular-nums">
                            {notif.timestamp}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#475569] leading-relaxed">
                          {notif.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Gift Modal inside Inbox for sending gifts to chat partner */}
      {isGiftModalOpen && giftTargetUser && (
        <GiftModal
          isOpen={isGiftModalOpen}
          onClose={() => setIsGiftModalOpen(false)}
          targetUser={giftTargetUser}
        />
      )}
    </AnimatePresence>
  );
};
