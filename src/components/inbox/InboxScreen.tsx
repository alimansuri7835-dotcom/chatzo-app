import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Room, User } from '../../types';
import {
  collection,
  addDoc,
  updateDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  setDoc,
  doc,
  getDoc,
  limit,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { soundEngine } from '../../utils/soundEffects';
import { useUserPresence, useUsersPresenceMap } from '../../hooks/useUserPresence';
import { getUserPresence } from '../../utils/presenceHelper';
import {
  DEFAULT_FEMALE_AVATAR_DATA_URI,
  CHATZO_LOGO_URL,
} from '../../utils/freshPlaceholders';
import {
  BROADCAST_CATEGORY_META,
  formatBroadcastTimestamp,
} from '../../services/officialBroadcastService';
import {
  MessageCircle,
  ArrowLeft,
  Send,
  Image as ImageIcon,
  Check,
  CheckCheck,
  Bell,
  X,
  Radio,
  Sparkles,
  ExternalLink,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';

export const InboxScreen: React.FC = () => {
  const {
    user: currentUser,
    rooms,
    enterRoom,
    markNotificationAsRead,
    conversations,
    setConversations,
    activeConversation,
    openConversation,
    closeConversation,
    notifications,
    officialBroadcasts,
    unreadOfficialBroadcastCount,
    markOfficialBroadcastsAsRead,
    openUserProfile,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'messages' | 'notifications'>('messages');
  const [isOfficialChannelOpen, setIsOfficialChannelOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [liveMessages, setLiveMessages] = useState<any[]>([]);
  const [chatDocData, setChatDocData] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const activeChatId = activeConversation && currentUser?.id
    ? [currentUser.id, activeConversation.participant.id].sort().join('_')
    : null;

  const activePartnerPresence = useUserPresence(
    activeConversation?.participant?.id,
    activeConversation?.participant
  );
  const { presenceMap: inboxPresenceMap, nowMs: inboxPresenceNowMs } = useUsersPresenceMap(
    conversations.map((c) => c.participant.id)
  );

  const unreadChatsCount =
    conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0) +
    unreadOfficialBroadcastCount;
  const unreadAlertsCount =
    notifications.filter((n) => !n.isRead).length + unreadOfficialBroadcastCount;

  // Automatically clear unread alerts whenever the Alerts tab or Official Channel is open
  useEffect(() => {
    if (activeTab === 'notifications' || isOfficialChannelOpen) {
      if (notifications.some((n) => !n.isRead)) {
        markNotificationAsRead();
      }
      if (unreadOfficialBroadcastCount > 0) {
        markOfficialBroadcastsAsRead();
      }
    }
  }, [
    activeTab,
    isOfficialChannelOpen,
    notifications,
    unreadOfficialBroadcastCount,
    markNotificationAsRead,
    markOfficialBroadcastsAsRead,
  ]);

  // Helper to extract room ID if embedded in a URL string
  const extractRoomIdFromText = (text?: string): string | null => {
    if (!text || typeof text !== 'string') return null;
    const match = text.match(/[?&]room=([^&\s]+)/);
    return match ? match[1] : null;
  };

  // Directly enter the shared chatroom when the user clicks the invite card
  const handleJoinInvitedRoom = async (roomId?: string | null, inviteMeta?: any) => {
    const targetRoomId = roomId || extractRoomIdFromText(inviteMeta?.text);
    if (!targetRoomId) {
      showToast('Room ID not found in invite', 'error');
      return;
    }

    try {
      soundEngine.playClick();
      setJoiningRoomId(targetRoomId);

      // 1. Check if room is already loaded in live rooms state
      const existingRoom = (rooms || []).find((r) => r.id === targetRoomId);
      if (existingRoom) {
        closeConversation();
        enterRoom(existingRoom);
        setJoiningRoomId(null);
        return;
      }

      // 2. Fetch live room document from Firestore if not in memory yet
      let resolvedRoom: Room | null = null;
      try {
        const roomSnap = await Promise.race([
          getDoc(doc(db, 'rooms', targetRoomId)),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);

        if (roomSnap && roomSnap.exists()) {
          const d = roomSnap.data() as any;
          const fallbackHost: User = {
            id: d.hostUid || d.host?.id || inviteMeta?.hostId || inviteMeta?.senderId || 'host-id',
            uniqueId: d.hostCustomId || d.host?.uniqueId || '783501',
            name: d.hostName || d.host?.name || inviteMeta?.hostName || inviteMeta?.senderName || 'Live Host',
            username: d.hostUsername || d.host?.username || 'live_host',
            avatar:
              d.hostAvatar ||
              d.host?.avatar ||
              inviteMeta?.hostAvatar ||
              inviteMeta?.roomCover ||
              inviteMeta?.senderAvatar ||
              DEFAULT_FEMALE_AVATAR_DATA_URI,
            vipTier: d.host?.vipTier || 'VIP',
            level: d.host?.level || 15,
            coins: 0,
            diamonds: 0,
            earningsBalance: 0,
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
            charisma: 0,
            contribution: 0,
            bio: 'Welcome to my Party Room!',
            gender: 'other',
            state: d.state || 'All India',
            badges: [],
          };

          const seatCount = Number(d.seatsCount) || 8;
          const defaultSeats = Array.from({ length: seatCount }, (_, idx) => ({
            index: idx,
            user: null,
            isLocked: false,
            isMuted: false,
            isSpeaking: false,
            giftCoins: 0,
          }));

          resolvedRoom = {
            id: roomSnap.id,
            title: d.roomName || d.title || inviteMeta?.roomTitle || 'Party Voice Room',
            category: (d.category as any) || inviteMeta?.roomCategory || 'Party',
            state: d.state || 'All India',
            host: fallbackHost,
            listenerCount: Math.max(1, Number(d.listenerCount || d.onlineCount || 1)),
            onlineCount: Math.max(1, Number(d.onlineCount || d.listenerCount || 1)),
            seatCapacity: seatCount,
            isHot: true,
            isOfficial: Boolean(d.isOfficial),
            tags: d.tags || ['Live', 'Voice Chat'],
            seats: Array.isArray(d.seats) && d.seats.length > 0 ? d.seats : defaultSeats,
            backgroundTheme: d.backgroundTheme || 'royal-purple',
            coverImage:
              d.coverImage ||
              d.roomAvatar ||
              inviteMeta?.roomCover ||
              fallbackHost.avatar,
            announcement:
              d.announcement ||
              d.welcomeNotice ||
              'Welcome to the party! Respect everyone and enjoy!',
          } as unknown as Room;
        }
      } catch (fetchErr) {
        console.warn('Fast room lookup fallback:', fetchErr);
      }

      // 3. Fallback: construct room from invite metadata so the user always enters immediately
      if (!resolvedRoom) {
        const hostId =
          inviteMeta?.hostId ||
          inviteMeta?.lastRoomInviteHostId ||
          inviteMeta?.senderId ||
          targetRoomId.replace(/^room_/, '') ||
          'host-id';
        const hostName =
          inviteMeta?.hostName ||
          inviteMeta?.lastRoomInviteHostName ||
          inviteMeta?.senderName ||
          'Room Host';
        const hostAvatar =
          inviteMeta?.hostAvatar ||
          inviteMeta?.lastRoomInviteHostAvatar ||
          inviteMeta?.roomCover ||
          inviteMeta?.lastRoomInviteCover ||
          inviteMeta?.senderAvatar ||
          DEFAULT_FEMALE_AVATAR_DATA_URI;
        const roomTitle =
          inviteMeta?.roomTitle ||
          inviteMeta?.lastRoomInviteTitle ||
          `${hostName}'s Party Room`;

        const fallbackHost: User = {
          id: hostId,
          uniqueId: '783501',
          name: hostName,
          username: hostName.toLowerCase().replace(/\s+/g, '_'),
          avatar: hostAvatar,
          vipTier: 'VIP',
          level: 10,
          coins: 0,
          diamonds: 0,
          earningsBalance: 0,
          followersCount: 0,
          followingCount: 0,
          friendsCount: 0,
          charisma: 0,
          contribution: 0,
          bio: 'Welcome to my Party Room!',
          gender: 'other',
          state: 'All India',
          badges: [],
        };

        resolvedRoom = {
          id: targetRoomId,
          title: roomTitle,
          category: (inviteMeta?.roomCategory || inviteMeta?.lastRoomInviteCategory || 'Party') as any,
          state: 'All India',
          host: fallbackHost,
          listenerCount: 2,
          onlineCount: 2,
          seatCapacity: 8,
          isHot: true,
          tags: ['Live', 'Invited'],
          seats: Array.from({ length: 8 }, (_, idx) => ({
            index: idx,
            user: null,
            isLocked: false,
            isMuted: false,
            isSpeaking: false,
            giftCoins: 0,
          })),
          backgroundTheme: 'royal-purple',
          coverImage: inviteMeta?.roomCover || inviteMeta?.lastRoomInviteCover || hostAvatar,
          announcement: `Welcome to ${roomTitle}!`,
        } as unknown as Room;
      }

      closeConversation();
      enterRoom(resolvedRoom);
    } finally {
      setJoiningRoomId(null);
    }
  };

  // Real-time Firestore Listener for messages inside opened chat
  useEffect(() => {
    if (!activeChatId) {
      setLiveMessages([]);
      setChatDocData(null);
      return;
    }

    // Mark conversation read immediately upon opening
    const openReadMs = Date.now();
    setConversations((prev) =>
      prev.map((c) => (c.id === activeChatId ? { ...c, unreadCount: 0 } : c))
    );
    setDoc(
      doc(db, 'direct_chats', activeChatId),
      {
        isRead: true,
        ...(currentUser?.id ? { readBy: { [currentUser.id]: openReadMs } } : {}),
      },
      { merge: true }
    ).catch(() => {});

    // Listen to direct_chats doc to receive partner's readBy timestamp in real-time
    const unsubChatDoc = onSnapshot(
      doc(db, 'direct_chats', activeChatId),
      (docSnap) => {
        if (docSnap.exists()) {
          setChatDocData(docSnap.data());
        }
      },
      () => {}
    );

    const messagesRef = collection(db, 'direct_chats', activeChatId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'), limit(150));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs: any[] = [];
        const unreadToMarkSeen: any[] = [];

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          msgs.push({
            id: docSnap.id,
            ...data,
          });
          // Check if message was received from partner and is not yet marked seen
          if (currentUser?.id && data.senderId !== currentUser.id && (!data.seen || !data.isRead)) {
            unreadToMarkSeen.push(docSnap.ref);
          }
        });
        setLiveMessages(msgs);

        // Mark incoming messages as seen in Firestore
        if (unreadToMarkSeen.length > 0) {
          const seenMs = Date.now();
          unreadToMarkSeen.forEach((ref) => {
            updateDoc(ref, {
              isRead: true,
              seen: true,
              seenAt: seenMs,
              status: 'seen',
            }).catch(() => {});
          });
          setConversations((prev) =>
            prev.map((c) => (c.id === activeChatId ? { ...c, unreadCount: 0 } : c))
          );
          setDoc(
            doc(db, 'direct_chats', activeChatId),
            {
              isRead: true,
              ...(currentUser?.id ? { readBy: { [currentUser.id]: seenMs } } : {}),
            },
            { merge: true }
          ).catch(() => {});
        }

        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      },
      (error) => {
        console.error('Error listening to chat messages:', error);
      }
    );

    return () => {
      unsubChatDoc();
      unsubscribe();
    };
  }, [activeChatId, currentUser?.id, setConversations]);

  // Handle Image Pick
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast('Image size should be less than 2MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setSelectedImage(event.target?.result as string);
    };
    reader.readAsDataURL(file);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  // Send Direct Message (Instant Optimistic SMS + Parallel Firestore Sync)
  const handleSendMessage = async () => {
    if ((!inputText.trim() && !selectedImage) || !activeChatId || !currentUser?.id || !activeConversation) return;

    const textToSend = inputText.trim();
    const imageToSend = selectedImage;
    setInputText('');
    setSelectedImage(null);
    setIsSending(true);

    const partner = activeConversation.participant;
    const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const nowMs = Date.now();

    // 1. Optimistic UI append for 0ms instant SMS feel
    const optimisticId = `temp_${nowMs}`;
    const optimisticMsg = {
      id: optimisticId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      receiverId: partner.id,
      text: textToSend,
      imageUrl: imageToSend || null,
      timestamp: timeFormatted,
      createdAtMs: nowMs,
      isRead: false,
      seen: false,
      status: 'sent',
    };

    setLiveMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 20);

    const msgPayload = {
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      receiverId: partner.id,
      text: textToSend,
      imageUrl: imageToSend || null,
      createdAt: serverTimestamp(),
      createdAtMs: nowMs,
      timestamp: timeFormatted,
      isRead: false,
      seen: false,
      status: 'sent',
    };

    try {
      soundEngine.playClick();

      // 2. Write message and update conversation in parallel for fast delivery
      await Promise.all([
        addDoc(collection(db, 'direct_chats', activeChatId, 'messages'), msgPayload),
        setDoc(
          doc(db, 'direct_chats', activeChatId),
          {
            chatId: activeChatId,
            participants: [currentUser.id, partner.id],
            participantNames: {
              [currentUser.id]: currentUser.name,
              [partner.id]: partner.name,
            },
            participantAvatars: {
              [currentUser.id]: currentUser.avatar,
              [partner.id]: partner.avatar,
            },
            participantUniqueIds: {
              [currentUser.id]: currentUser.uniqueId || '100000',
              [partner.id]: partner.uniqueId || '100000',
            },
            lastMessage: imageToSend ? '📷 Photo' : textToSend,
            lastMessageType: imageToSend ? 'image' : 'text',
            lastSenderId: currentUser.id,
            isRead: false,
            readBy: { [currentUser.id]: nowMs },
            updatedAtMs: nowMs,
            updatedAt: serverTimestamp(),
            timestamp: timeFormatted,
          },
          { merge: true }
        ),
      ]);
    } catch (err) {
      console.error('Error sending message:', err);
      showToast('Message not sent. Check connection.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  // =========================================================================
  // VIEW 1: ACTIVE CHAT WINDOW (Inside a conversation)
  // =========================================================================
  if (activeConversation) {
    const partner = activeConversation.participant;
    const activeSeatRoom = activePartnerPresence.isOnline
      ? (rooms || []).find(
          (r) =>
            (r.onlineCount || 0) > 0 &&
            (r.seats || []).some((s) => s?.user?.id === partner.id)
        )
      : undefined;
    const activePartnerRoomId = activePartnerPresence.isOnline
      ? activePartnerPresence.activeRoomId || activeSeatRoom?.id || null
      : null;
    const activePartnerRoom = activePartnerRoomId
      ? (rooms || []).find((r) => r.id === activePartnerRoomId) || activeSeatRoom
      : undefined;
    const activePartnerRoomTitle =
      activePartnerPresence.isOnline && activePartnerRoomId
        ? activePartnerPresence.activeRoomTitle ||
          activePartnerRoom?.title ||
          `${partner.name}'s Party Room`
        : null;
    const isActivePartnerInRoom = Boolean(
      activePartnerPresence.isOnline && activePartnerRoomId
    );

    return (
      <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex flex-col font-sans select-none text-[#0F172A]">
        {/* Hidden Image Input */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageSelect}
        />

        {/* Chat Header */}
        <div
          className="px-3.5 py-3 border-b border-[#E2E8F0] flex items-center justify-between shadow-sm"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <button
              type="button"
              onClick={closeConversation}
              className="p-1.5 rounded-full bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#0F172A] cursor-pointer active:scale-90 transition shadow-xs"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {/* User DP with Live Online/Offline Dot + Chatroom Blink ONLY when in a Chatroom */}
            <div className="relative shrink-0">
              <img
                onClick={() => openUserProfile(partner)}
                src={partner.avatar}
                alt={partner.name}
                className="w-11 h-11 rounded-full object-cover border-2 border-[#6366F1] cursor-pointer shadow-xs"
                referrerPolicy="no-referrer"
              />
              <span
                title={activePartnerPresence.label}
                className={`absolute top-0 right-0 w-3 h-3 rounded-full border-2 border-white z-10 ${
                  activePartnerPresence.isOnline ? 'bg-[#10B981]' : 'bg-slate-400'
                }`}
              />
              {isActivePartnerInRoom && activePartnerRoomId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleJoinInvitedRoom(activePartnerRoomId, {
                      roomTitle: activePartnerRoomTitle,
                      senderId: partner.id,
                      senderName: partner.name,
                      senderAvatar: partner.avatar,
                    });
                  }}
                  title={`Enter ${activePartnerRoomTitle || `${partner.name}'s Chatroom`}`}
                  className="absolute -bottom-1 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white border border-white shadow-sm flex items-center space-x-0.5 cursor-pointer active:scale-90 transition z-10"
                >
                  <span className="flex items-end space-x-[1.5px] h-2.5">
                    <span className="w-[2px] h-1.5 bg-white rounded-full animate-bounce" />
                    <span className="w-[2px] h-2.5 bg-white rounded-full animate-pulse" />
                    <span className="w-[2px] h-1 bg-white rounded-full animate-bounce" />
                  </span>
                  <span className="text-[7.5px] font-black uppercase tracking-tighter">Room</span>
                </button>
              )}
            </div>

            <div
              onClick={() => openUserProfile(partner)}
              className="min-w-0 cursor-pointer pl-0.5"
            >
              <div className="flex items-center space-x-1.5">
                <h3 className="text-sm font-bold text-[#0F172A] truncate max-w-[130px]">
                  {partner.name}
                </h3>
                {partner.role === 'chatzo_official_admin' && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-700 font-extrabold text-[8px] border border-amber-300">
                    ADMIN
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    activePartnerPresence.isOnline
                      ? 'bg-[#10B981] animate-pulse'
                      : 'bg-slate-400'
                  }`}
                />
                <p
                  className={`text-[10px] font-semibold truncate max-w-[165px] ${
                    activePartnerPresence.isOnline ? 'text-emerald-600' : 'text-[#64748B]'
                  }`}
                >
                  {activePartnerPresence.label}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {isActivePartnerInRoom && activePartnerRoomId && (
              <button
                type="button"
                onClick={() =>
                  handleJoinInvitedRoom(activePartnerRoomId, {
                    roomTitle: activePartnerRoomTitle,
                    senderId: partner.id,
                    senderName: partner.name,
                    senderAvatar: partner.avatar,
                  })
                }
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black flex items-center space-x-1 shadow-sm cursor-pointer active:scale-95 transition"
                title={`Join ${activePartnerRoomTitle || 'Chatroom'}`}
              >
                <Radio className="w-3 h-3 animate-pulse" />
                <span>Join Room</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openUserProfile(partner)}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] cursor-pointer active:scale-95 transition shadow-xs"
            >
              Profile
            </button>
          </div>
        </div>

        {/* Live Messages List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
          {liveMessages.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1] mx-auto">
                <MessageCircle className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-[#0F172A]">Say hello to {partner.name}! 👋</p>
              <p className="text-[10px] text-[#64748B]">
                Messages and shared chatroom invites appear here in real time.
              </p>
            </div>
          ) : (
            liveMessages.map((msg) => {
              const isMe = msg.senderId === currentUser?.id;
              const invitedRoomId = msg.roomId || extractRoomIdFromText(msg.text);
              const isRoomInvite =
                msg.type === 'room_invite' || Boolean(invitedRoomId);

              return (
                <div
                  key={msg.id}
                  className={`flex items-end space-x-1.5 ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMe && (
                    <img
                      onClick={() => openUserProfile(partner)}
                      src={partner.avatar}
                      alt={partner.name}
                      className="w-6 h-6 rounded-full object-cover shrink-0 mb-1 border border-[#E2E8F0] cursor-pointer hover:ring-2 hover:ring-[#6366F1]/50 transition"
                    />
                  )}

                  <div className={`max-w-[82%] space-y-0.5 ${isMe ? 'items-end' : 'items-start'}`}>
                    {isRoomInvite && invitedRoomId ? (
                      <div
                        onClick={() =>
                          handleJoinInvitedRoom(invitedRoomId, {
                            ...msg,
                            senderId: msg.senderId || partner.id,
                            senderName: msg.senderName || partner.name,
                            senderAvatar: msg.senderAvatar || partner.avatar,
                          })
                        }
                        className="w-64 rounded-2xl overflow-hidden bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.08)] cursor-pointer active:scale-95 transition group"
                      >
                        {/* Top Live Banner */}
                        <div
                          className="px-3 py-1.5 border-b border-[#E2E8F0] flex items-center justify-between"
                          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
                        >
                          <div className="flex items-center space-x-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
                            <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700">
                              LIVE CHATROOM INVITE
                            </span>
                          </div>
                          <span className="text-[9px] font-bold text-amber-700 px-1.5 py-0.2 rounded-full bg-amber-50 border border-amber-200">
                            {msg.roomCategory || 'Party'}
                          </span>
                        </div>

                        {/* Room Info Body */}
                        <div className="p-3 space-y-2.5">
                          <div className="flex items-center space-x-2.5">
                            <div className="relative shrink-0">
                              <img
                                src={
                                  msg.roomCover ||
                                  msg.hostAvatar ||
                                  msg.senderAvatar ||
                                  partner.avatar
                                }
                                alt={msg.roomTitle || 'Chatroom'}
                                className="w-12 h-12 rounded-xl object-cover border-2 border-[#6366F1]/50 shadow-sm"
                                referrerPolicy="no-referrer"
                              />
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow">
                                <Radio className="w-3 h-3" />
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs font-black text-[#0F172A] truncate">
                                {msg.roomTitle || `${msg.senderName || partner.name}'s Party Room`}
                              </h4>
                              <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                                Invited by{' '}
                                <span className="font-bold text-[#6366F1]">
                                  {isMe ? 'You' : msg.senderName || partner.name}
                                </span>
                              </p>
                              <p className="text-[9px] text-emerald-600 font-semibold mt-0.5 flex items-center space-x-1">
                                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                                <span>Tap to enter chatroom directly</span>
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJoinInvitedRoom(invitedRoomId, {
                                ...msg,
                                senderId: msg.senderId || partner.id,
                                senderName: msg.senderName || partner.name,
                                senderAvatar: msg.senderAvatar || partner.avatar,
                              });
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs flex items-center justify-center space-x-1.5 shadow-sm cursor-pointer transition"
                          >
                            <span>
                              {joiningRoomId === invitedRoomId
                                ? 'Entering Chatroom...'
                                : '🎙️ Enter Chatroom Now'}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`p-2.5 rounded-2xl text-xs font-medium leading-relaxed shadow-xs break-words ${
                          isMe
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white rounded-br-xs'
                            : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-bl-xs'
                        }`}
                      >
                        {msg.imageUrl && (
                          <img
                            src={msg.imageUrl}
                            alt="shared photo"
                            className="rounded-xl max-h-56 w-auto object-cover mb-1.5 border border-[#E2E8F0]"
                          />
                        )}
                        {msg.text && <div>{msg.text}</div>}
                      </div>
                    )}

                    <div className={`text-[9px] text-[#64748B] px-1 flex items-center space-x-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <span>{msg.timestamp || 'Just now'}</span>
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
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Image Attachment Preview */}
        {selectedImage && (
          <div className="px-4 py-2 bg-white border-t border-[#E2E8F0] flex items-center space-x-3">
            <div className="relative">
              <img src={selectedImage} alt="preview" className="w-14 h-14 rounded-xl object-cover border border-[#6366F1]" />
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-xs cursor-pointer shadow-md"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <span className="text-[11px] text-[#64748B] font-semibold">Photo attached. Ready to send!</span>
          </div>
        )}

        {/* Bottom Message Input Bar */}
        <div className="p-2.5 bg-white border-t border-[#E2E8F0] flex items-center space-x-2">
          {/* Gallery / Photo Picker Button */}
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="p-2.5 rounded-2xl bg-[#F1F5F9] hover:bg-indigo-50 border border-[#E2E8F0] text-[#6366F1] transition active:scale-95 cursor-pointer"
            title="Send Image"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={`Message ${partner.name}...`}
            className="flex-1 px-4 py-2.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-2xl text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1] transition"
          />

          <button
            type="button"
            onClick={handleSendMessage}
            disabled={(!inputText.trim() && !selectedImage) || isSending}
            className={`p-2.5 rounded-2xl transition cursor-pointer active:scale-95 ${
              (inputText.trim() || selectedImage) && !isSending
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-md shadow-indigo-500/20'
                : 'bg-[#F1F5F9] text-slate-400 border border-[#E2E8F0] cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1.5: CHATZO OFFICIAL NOTIFICATIONS THREAD (READ-ONLY OFFICIAL CHANNEL)
  // =========================================================================
  if (isOfficialChannelOpen && !activeConversation) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col max-w-md mx-auto pb-20">
        <div className="sticky top-0 z-20 px-4 py-3 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] flex items-center space-x-3 shadow-xs">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsOfficialChannelOpen(false);
            }}
            className="p-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <img
            src={CHATZO_LOGO_URL}
            alt="Chatzo Official"
            className="w-10 h-10 rounded-2xl object-cover border border-indigo-200 shrink-0"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-1.5">
              <h2 className="text-sm font-black text-[#0F172A] truncate">Chatzo Official</h2>
              <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[9px] font-black">
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>OFFICIAL</span>
              </span>
            </div>
            <p className="text-[10px] text-[#64748B] font-semibold">
              Events, App Updates &amp; Official Alerts • ID: 78350001
            </p>
          </div>
        </div>

        <div className="flex-1 p-4 space-y-3 overflow-y-auto">
          {officialBroadcasts.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-2">
              <Megaphone className="w-10 h-10 text-indigo-400 mx-auto" />
              <p className="text-xs font-bold text-[#0F172A]">No official updates yet</p>
              <p className="text-[10.5px] text-[#64748B]">
                Sabhi Chatzo events, updates aur official notices yahan milenge.
              </p>
            </div>
          ) : (
            officialBroadcasts.map((item) => {
              const meta =
                BROADCAST_CATEGORY_META[item.category] || BROADCAST_CATEGORY_META.notice;
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-white border border-indigo-200 shadow-[0_4px_20px_rgba(99,102,241,0.08)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border ${meta.badgeClass}`}
                    >
                      {meta.emoji} {meta.label}
                    </span>
                    <span className="text-[10px] text-[#64748B] font-semibold">
                      {formatBroadcastTimestamp(item.createdAtMs)}
                    </span>
                  </div>
                  <h3 className="text-xs font-black text-[#0F172A]">{item.title}</h3>
                  <p className="text-[11.5px] text-[#334155] leading-relaxed whitespace-pre-wrap break-words">
                    {item.message}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: INBOX MAIN SCREEN (BLUE BOX FOR NEW SMS -> GREY BOX AFTER READ)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-24 max-w-md mx-auto px-4 pt-3 font-sans select-none">
      {/* Title & Tabs */}
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-lg font-black text-[#0F172A] tracking-wide">Inbox</h1>
        <div className="flex items-center space-x-1.5 p-1 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('messages');
            }}
            className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer flex items-center space-x-1 ${
              activeTab === 'messages'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <span>Chats</span>
            {unreadChatsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white text-[#6366F1] text-[9px] font-black">
                {unreadChatsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('notifications');
              markNotificationAsRead();
            }}
            className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer relative flex items-center space-x-1 ${
              activeTab === 'notifications'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <span>Alerts</span>
            {unreadAlertsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-[9px] font-black text-white">
                {unreadAlertsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab: Chats */}
      {activeTab === 'messages' && (
        <div className="space-y-2.5">
          {/* Pinned Chatzo Official Channel Card */}
          <div
            onClick={() => {
              soundEngine.playClick();
              markOfficialBroadcastsAsRead();
              setIsOfficialChannelOpen(true);
            }}
            className={`p-3 rounded-2xl transition-all duration-200 cursor-pointer active:scale-98 flex items-center justify-between ${
              unreadOfficialBroadcastCount > 0
                ? 'bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-2 border-[#6366F1] shadow-[0_4px_20px_rgba(99,102,241,0.16)]'
                : 'bg-white hover:bg-slate-50 border border-indigo-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.06)]'
            }`}
          >
            <div className="flex items-center space-x-3.5 min-w-0 pr-2">
              <div className="relative shrink-0">
                <img
                  src={CHATZO_LOGO_URL}
                  alt="Chatzo Official"
                  className="w-12 h-12 rounded-2xl object-cover border-2 border-indigo-400"
                />
                <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded-full bg-indigo-600 text-white border border-white text-[7.5px] font-black uppercase">
                  OFFICIAL
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <h3 className="text-xs font-black text-[#0F172A] truncate">Chatzo Official</h3>
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                </div>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    unreadOfficialBroadcastCount > 0
                      ? 'text-[#1E1B4B] font-bold'
                      : 'text-[#64748B] font-medium'
                  }`}
                >
                  {officialBroadcasts[0]
                    ? `${
                        BROADCAST_CATEGORY_META[officialBroadcasts[0].category]?.emoji || '📢'
                      } ${officialBroadcasts[0].title}: ${officialBroadcasts[0].message}`
                    : 'Official Events, App Updates & Notices (ID: 78350001)'}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0 flex flex-col items-end">
              <span className="text-[10px] text-[#64748B] font-semibold">
                {officialBroadcasts[0]
                  ? formatBroadcastTimestamp(officialBroadcasts[0].createdAtMs)
                  : 'Official'}
              </span>
              {unreadOfficialBroadcastCount > 0 ? (
                <span className="mt-1 inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[9px] font-black text-white shadow-xs animate-pulse">
                  <span>{unreadOfficialBroadcastCount} NEW</span>
                </span>
              ) : (
                <span className="mt-1 text-[9px] font-bold text-indigo-600">Channel</span>
              )}
            </div>
          </div>

          {unreadAlertsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('notifications');
                markNotificationAsRead();
                markOfficialBroadcastsAsRead();
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200 text-left transition active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center space-x-2 min-w-0">
                <Bell className="w-4 h-4 text-[#6366F1] shrink-0" />
                <span className="text-xs font-bold text-[#1E1B4B] truncate">
                  {unreadAlertsCount} new notification{unreadAlertsCount > 1 ? 's' : ''} in Alerts
                </span>
              </div>
              <span className="text-[10px] font-black text-[#6366F1] shrink-0 ml-2">
                View &amp; Clear
              </span>
            </button>
          )}
          {conversations.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-white rounded-3xl border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] p-6">
              <MessageCircle className="w-10 h-10 text-[#6366F1]/50 mx-auto" />
              <p className="text-xs font-bold text-[#0F172A]">No personal chats yet</p>
              <p className="text-[10px] text-[#64748B] max-w-xs mx-auto">
                Jab bhi koi user SMS ya chatroom invite bhejega, turant yahan show hoga!
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const partner = conv.participant;
              const isUnread = (conv.unreadCount || 0) > 0;
              const partnerPresence = getUserPresence(
                inboxPresenceMap[partner.id] || partner,
                inboxPresenceNowMs
              );
              const liveSeatRoom = partnerPresence.isOnline
                ? (rooms || []).find(
                    (r) =>
                      (r.onlineCount || 0) > 0 &&
                      (r.seats || []).some((s) => s?.user?.id === partner.id)
                  )
                : undefined;
              const livePresenceRoomId = partnerPresence.isOnline
                ? partnerPresence.activeRoomId || liveSeatRoom?.id || null
                : null;
              const livePresenceRoom = livePresenceRoomId
                ? (rooms || []).find((r) => r.id === livePresenceRoomId) || liveSeatRoom
                : undefined;
              const livePresenceRoomTitle =
                partnerPresence.isOnline && livePresenceRoomId
                  ? partnerPresence.activeRoomTitle ||
                    livePresenceRoom?.title ||
                    `${partner.name}'s Party Room`
                  : null;
              const isPartnerInChatroom = Boolean(
                partnerPresence.isOnline && livePresenceRoomId
              );

              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    soundEngine.playClick();
                    openConversation(conv);
                  }}
                  className={`p-3 rounded-2xl transition-all duration-200 cursor-pointer active:scale-98 space-y-2 ${
                    isUnread
                      ? 'bg-[#EEF2FF] border-2 border-[#6366F1] shadow-[0_4px_20px_rgba(99,102,241,0.14)]'
                      : 'bg-white hover:bg-slate-50 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3.5 min-w-0 pr-2">
                      {/* User DP with Online/Offline Dot + Music Blink ONLY when inside a Chatroom */}
                      <div className="relative shrink-0">
                        <img
                          onClick={(e) => {
                            e.stopPropagation();
                            openUserProfile(partner);
                          }}
                          src={partner.avatar}
                          alt={partner.name}
                          className={`w-12 h-12 rounded-full object-cover border-2 ${
                            isUnread ? 'border-[#6366F1]' : 'border-[#E2E8F0]'
                          }`}
                          referrerPolicy="no-referrer"
                        />

                        {/* Live Online (Green) / Offline (Grey) Presence Dot */}
                        <span
                          title={partnerPresence.label}
                          className={`absolute top-0 right-0 w-3 h-3 rounded-full border-2 border-white z-10 ${
                            partnerPresence.isOnline ? 'bg-[#10B981]' : 'bg-slate-400'
                          }`}
                        />

                        {/* Music Blink Pill ONLY when Online AND inside an active Chatroom */}
                        {isPartnerInChatroom && livePresenceRoomId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJoinInvitedRoom(livePresenceRoomId, {
                                roomTitle: livePresenceRoomTitle,
                                senderId: partner.id,
                                senderName: partner.name,
                                senderAvatar: partner.avatar,
                              });
                            }}
                            title={`Join ${livePresenceRoomTitle || `${partner.name}'s Chatroom`}`}
                            className="absolute -bottom-1 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white border border-white shadow-sm flex items-center space-x-0.5 hover:scale-105 active:scale-90 transition cursor-pointer z-10"
                          >
                            <span className="flex items-end space-x-[1.5px] h-2.5">
                              <span className="w-[2px] h-1.5 bg-white rounded-full animate-bounce" />
                              <span className="w-[2px] h-2.5 bg-white rounded-full animate-pulse" />
                              <span className="w-[2px] h-1 bg-white rounded-full animate-bounce" />
                            </span>
                            <span className="text-[7.5px] font-black uppercase tracking-tighter">
                              🎙️
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <h3 className="text-xs font-extrabold truncate max-w-[130px] text-[#0F172A]">
                            {partner.name}
                          </h3>
                          <span
                            className={`text-[9px] font-semibold truncate ${
                              partnerPresence.isOnline ? 'text-emerald-600' : 'text-[#64748B]'
                            }`}
                          >
                            • {partnerPresence.compactLabel}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] truncate mt-0.5 ${
                            isUnread
                              ? 'text-[#1E293B] font-bold'
                              : 'text-[#64748B] font-medium'
                          }`}
                        >
                          {conv.lastMessage || 'Tap to chat'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end">
                      <span
                        className={`text-[10px] block ${
                          isUnread ? 'text-[#6366F1] font-bold' : 'text-[#64748B]'
                        }`}
                      >
                        {conv.lastMessageTime || 'Now'}
                      </span>
                      {isUnread ? (
                        <span className="mt-1 inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[9px] font-black text-white shadow-xs animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          <span>NEW SMS</span>
                        </span>
                      ) : (
                        <span className="mt-1 text-[9px] font-semibold text-[#64748B]">
                          Read
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live Chatroom Banner shown ONLY when Online & inside a Chatroom */}
                  {isPartnerInChatroom && livePresenceRoomId && livePresenceRoomTitle && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoinInvitedRoom(livePresenceRoomId, {
                          roomTitle: livePresenceRoomTitle,
                          senderId: partner.id,
                          senderName: partner.name,
                          senderAvatar: partner.avatar,
                        });
                      }}
                      className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between hover:bg-indigo-100/80 transition"
                    >
                      <div className="flex items-center space-x-2 min-w-0 pr-2">
                        <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping shrink-0" />
                        <span className="text-[11px] font-extrabold text-[#0F172A] truncate">
                          🎙️ {livePresenceRoomTitle}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-[10px] shrink-0 shadow-xs">
                        Enter Room →
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Alerts & Notifications */}
      {activeTab === 'notifications' && (
        <div className="space-y-2.5">
          {officialBroadcasts.map((item) => {
            const meta =
              BROADCAST_CATEGORY_META[item.category] || BROADCAST_CATEGORY_META.notice;
            return (
              <div
                key={`official-${item.id}`}
                onClick={() => {
                  markOfficialBroadcastsAsRead();
                  setIsOfficialChannelOpen(true);
                }}
                className="p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-2 border-indigo-300 shadow-[0_4px_20px_rgba(99,102,241,0.12)] flex items-start space-x-3 cursor-pointer active:scale-98"
              >
                <img
                  src={CHATZO_LOGO_URL}
                  alt="Chatzo Official"
                  className="w-10 h-10 rounded-xl object-cover border border-indigo-300 shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <h4 className="text-xs font-black text-[#0F172A] truncate">{item.title}</h4>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[8.5px] font-black border shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.emoji} {meta.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#1E293B] font-semibold mt-0.5 leading-relaxed break-words">
                    {item.message}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-indigo-700 font-bold">
                    <span>Chatzo Official • ID: 78350001</span>
                    <span className="text-[#64748B] font-normal">
                      {formatBroadcastTimestamp(item.createdAtMs)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {notifications.length === 0 && officialBroadcasts.length === 0 ? (
            <div className="py-16 text-center space-y-2 bg-white rounded-3xl border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] p-6">
              <Bell className="w-10 h-10 text-[#6366F1]/50 mx-auto" />
              <p className="text-xs font-bold text-[#0F172A]">No alerts right now</p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isInviteNotif =
                notif.type === 'room_invite' || Boolean(notif.roomId);
              const isNotifUnread = !notif.isRead;

              return (
                <div
                  key={notif.id}
                  onClick={() => {
                    markNotificationAsRead(notif.id);
                    if (isInviteNotif && notif.roomId) {
                      handleJoinInvitedRoom(notif.roomId, notif);
                    }
                  }}
                  className={`p-3 rounded-2xl border transition flex items-start space-x-3 cursor-pointer active:scale-98 ${
                    isNotifUnread
                      ? 'bg-[#EEF2FF] border-2 border-[#6366F1] shadow-[0_4px_20px_rgba(99,102,241,0.12)]'
                      : 'bg-white border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]'
                  }`}
                >
                  {notif.senderAvatar || notif.roomCover ? (
                    <img
                      src={notif.roomCover || notif.senderAvatar}
                      alt=""
                      className="w-10 h-10 rounded-xl object-cover border border-indigo-200 shrink-0 mt-0.5"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1] shrink-0 mt-0.5">
                      <Bell className="w-4 h-4" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-[#0F172A]">{notif.title}</h4>
                      {isNotifUnread && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#6366F1] text-[8px] font-black text-white">
                          NEW
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 leading-relaxed ${
                        isNotifUnread ? 'text-[#1E293B] font-semibold' : 'text-[#64748B]'
                      }`}
                    >
                      {notif.message}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[9px] text-[#64748B]">
                        {notif.timestamp}
                      </span>

                      {isInviteNotif && notif.roomId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            markNotificationAsRead(notif.id);
                            handleJoinInvitedRoom(notif.roomId, notif);
                          }}
                          className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-[10px] shadow-xs hover:brightness-110 cursor-pointer"
                        >
                          🎙️ Enter Chatroom
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};