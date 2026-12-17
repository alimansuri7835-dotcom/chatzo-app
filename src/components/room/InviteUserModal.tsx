import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  limit,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import { findUsersByQuery } from '../../services/userService';
import {
  X,
  UserPlus,
  Copy,
  Check,
  Share2,
  Search,
  Users,
  MessageCircle,
  Send,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { VipAvatarBadge, getVipAvatarRing } from '../common/VipAvatarBadge';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface InviteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ShareFilterTab = 'all' | 'friends' | 'following' | 'followers';

export const InviteUserModal: React.FC<InviteUserModalProps> = ({ isOpen, onClose }) => {
  const {
    activeRoom,
    user: currentUser,
    friendIds,
    followingIds,
    followersOfUserIds,
    showToast,
    updateMissionProgress,
    sendRoomMessage,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ShareFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState<string[]>([]);
  const [allPlatformUsers, setAllPlatformUsers] = useState<User[]>([]);
  const [searchedFirestoreUsers, setSearchedFirestoreUsers] = useState<User[]>([]);
  const [friendsUsers, setFriendsUsers] = useState<User[]>([]);
  const [followingUsers, setFollowingUsers] = useState<User[]>([]);
  const [followersUsers, setFollowersUsers] = useState<User[]>([]);
  const [isLoadingSocial, setIsLoadingSocial] = useState(false);

  // Real-time listeners for All Users, Friends, Following, and Followers
  useEffect(() => {
    if (!isOpen || !currentUser?.id) return;

    let isMounted = true;
    setIsLoadingSocial(true);

    const resolveSnapUsers = async (snapDocs: any[]): Promise<User[]> => {
      const results: User[] = [];
      for (const docSnap of snapDocs) {
        const targetUid = docSnap.id;
        if (!targetUid || targetUid === currentUser.id) continue;
        const subData = docSnap.data() || {};
        try {
          const userDoc = await getDoc(doc(db, 'users', targetUid));
          if (userDoc.exists()) {
            const d = userDoc.data() as User;
            results.push({
              ...d,
              id: userDoc.id,
              name: d.name || subData.name || 'Chatzo User',
              username: d.username || subData.username || `user_${targetUid.slice(0, 5)}`,
              avatar:
                d.avatar ||
                subData.avatar ||
                DEFAULT_AVATAR_DATA_URI,
              uniqueId: d.uniqueId || subData.uniqueId || '100000',
              level: d.level || subData.level || 1,
              vipTier: d.vipTier || subData.vipTier || 'none',
            });
          } else {
            results.push({
              id: targetUid,
              name: subData.name || 'Chatzo User',
              username: subData.username || `user_${targetUid.slice(0, 5)}`,
              avatar:
                subData.avatar ||
                DEFAULT_AVATAR_DATA_URI,
              uniqueId: subData.uniqueId || '100000',
              level: subData.level || 1,
              vipTier: subData.vipTier || 'none',
            } as User);
          }
        } catch {
          results.push({
            id: targetUid,
            name: subData.name || 'Chatzo User',
            username: subData.username || `user_${targetUid.slice(0, 5)}`,
            avatar:
              subData.avatar ||
              DEFAULT_AVATAR_DATA_URI,
            uniqueId: subData.uniqueId || '100000',
            level: subData.level || 1,
            vipTier: subData.vipTier || 'none',
          } as User);
        }
      }
      return results;
    };

    const unsubAllUsers = onSnapshot(
      query(collection(db, 'users'), limit(60)),
      (snap) => {
        if (!isMounted) return;
        const list: User[] = [];
        snap.docs.forEach((docSnap) => {
          if (docSnap.id === currentUser.id) return;
          const d = docSnap.data() as User;
          list.push({
            ...d,
            id: docSnap.id,
            name: d.name || 'Chatzo User',
            username: d.username || `user_${docSnap.id.slice(0, 5)}`,
            avatar:
              d.avatar ||
              DEFAULT_AVATAR_DATA_URI,
            uniqueId: d.uniqueId || '100000',
            level: d.level || 1,
            vipTier: d.vipTier || 'none',
          });
        });
        setAllPlatformUsers(list);
        setIsLoadingSocial(false);
      },
      () => {
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    const unsubFriends = onSnapshot(
      collection(db, 'users', currentUser.id, 'friends'),
      async (snap) => {
        const list = await resolveSnapUsers(snap.docs);
        if (isMounted) {
          setFriendsUsers(list);
          setIsLoadingSocial(false);
        }
      },
      () => {
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    const unsubFollowing = onSnapshot(
      collection(db, 'users', currentUser.id, 'following'),
      async (snap) => {
        const list = await resolveSnapUsers(snap.docs);
        if (isMounted) {
          setFollowingUsers(list);
          setIsLoadingSocial(false);
        }
      },
      () => {
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    const unsubFollowers = onSnapshot(
      collection(db, 'users', currentUser.id, 'followers'),
      async (snap) => {
        const list = await resolveSnapUsers(snap.docs);
        if (isMounted) {
          setFollowersUsers(list);
          setIsLoadingSocial(false);
        }
      },
      () => {
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    return () => {
      isMounted = false;
      unsubAllUsers();
      unsubFriends();
      unsubFollowing();
      unsubFollowers();
    };
  }, [isOpen, currentUser?.id]);

  useEffect(() => {
    if (!isOpen) {
      setSearchedFirestoreUsers([]);
      return;
    }
    const clean = searchQuery.trim().replace(/^@/, '');
    if (!clean) {
      setSearchedFirestoreUsers([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const matches = await findUsersByQuery(clean);
        if (!cancelled) {
          setSearchedFirestoreUsers(matches.filter((u) => u.id !== currentUser?.id));
        }
      } catch {}
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, searchQuery, currentUser?.id]);

  // Combined unique list across Friends, Following, Followers, All Registered Users, and Firestore search hits
  const allSocialUsers = useMemo(() => {
    const map = new Map<string, User>();
    friendsUsers.forEach((u) => {
      if (u.id !== currentUser?.id) map.set(u.id, u);
    });
    followingUsers.forEach((u) => {
      if (u.id !== currentUser?.id && !map.has(u.id)) map.set(u.id, u);
    });
    followersUsers.forEach((u) => {
      if (u.id !== currentUser?.id && !map.has(u.id)) map.set(u.id, u);
    });
    allPlatformUsers.forEach((u) => {
      if (u.id !== currentUser?.id && !map.has(u.id)) map.set(u.id, u);
    });
    searchedFirestoreUsers.forEach((u) => {
      if (u.id !== currentUser?.id && !map.has(u.id)) map.set(u.id, u);
    });
    return Array.from(map.values());
  }, [friendsUsers, followingUsers, followersUsers, allPlatformUsers, searchedFirestoreUsers, currentUser?.id]);

  const tabUsers = useMemo(() => {
    if (activeTab === 'friends') return friendsUsers;
    if (activeTab === 'following') return followingUsers;
    if (activeTab === 'followers') return followersUsers;
    return allSocialUsers;
  }, [activeTab, friendsUsers, followingUsers, followersUsers, allSocialUsers]);

  const candidates = useMemo(() => {
    return tabUsers.filter((u) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().replace(/^@/, '').toLowerCase();
      const uidVal = (u as User & { uid?: string }).uid;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.uniqueId && String(u.uniqueId).toLowerCase().includes(q)) ||
        (u.id && u.id.toLowerCase().includes(q)) ||
        (uidVal && String(uidVal).toLowerCase().includes(q)) ||
        (u.state && u.state.toLowerCase().includes(q))
      );
    });
  }, [tabUsers, searchQuery]);

  if (!isOpen || !activeRoom) return null;

  const deepLink = `${window.location.origin}${window.location.pathname}?room=${activeRoom.id}`;
  const inviteText = `🎉 Join my live party room "${activeRoom.title}" on Chatzo! Tap to join: ${deepLink}`;

  const handleCopyLink = () => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(deepLink);
    setCopiedLink(true);
    updateMissionProgress('share_room', 1);
    showToast('Party room link copied to clipboard!', 'success');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleNativeShare = async () => {
    soundEngine.playClick();
    updateMissionProgress('share_room', 1);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${activeRoom.title}`,
          text: `Join my live party room "${activeRoom.title}" on Chatzo!`,
          url: deepLink,
        });
        showToast('Invite link shared!', 'success');
      } catch {
        // User dismissed
      }
    } else {
      handleCopyLink();
    }
  };

  const handleWhatsAppShare = () => {
    soundEngine.playClick();
    updateMissionProgress('share_room', 1);
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(inviteText)}`;
    try {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      navigator.clipboard?.writeText(inviteText);
      showToast('Invite message copied for WhatsApp!', 'info');
    }
  };

  const deliverRealtimeInvite = async (targetUser: User) => {
    if (!currentUser?.id || !activeRoom?.id) return;
    try {
      const sortedIds = [currentUser.id, targetUser.id].sort();
      const chatId = `${sortedIds[0]}_${sortedIds[1]}`;
      const roomTitle = activeRoom.title || `${currentUser.name}'s Party Room`;
      const roomCategory = activeRoom.category || 'Party';
      const roomCover =
        (activeRoom as any).coverImage ||
        activeRoom.host?.avatar ||
        currentUser.avatar;
      const hostId = activeRoom.host?.id || currentUser.id;
      const hostName = activeRoom.host?.name || currentUser.name;
      const hostAvatar = activeRoom.host?.avatar || currentUser.avatar;
      const inviteMsgText = `🎙️ Room Invite: Come join "${roomTitle}"! Tap to enter room directly.`;
      const timeFormatted = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const nowMs = Date.now();

      // 1. Send real-time DM invite card to recipient's Inbox conversation
      await setDoc(
        doc(db, 'direct_chats', chatId),
        {
          chatId,
          participants: sortedIds,
          participantNames: {
            [currentUser.id]: currentUser.name,
            [targetUser.id]: targetUser.name,
          },
          participantAvatars: {
            [currentUser.id]: currentUser.avatar,
            [targetUser.id]: targetUser.avatar,
          },
          lastMessage: `🎙️ Invited you to join "${roomTitle}"`,
          lastMessageType: 'room_invite',
          lastRoomInviteId: activeRoom.id,
          lastRoomInviteTitle: roomTitle,
          lastRoomInviteCategory: roomCategory,
          lastRoomInviteCover: roomCover,
          lastRoomInviteHostId: hostId,
          lastRoomInviteHostName: hostName,
          lastRoomInviteHostAvatar: hostAvatar,
          lastSenderId: currentUser.id,
          isRead: false,
          readBy: { [currentUser.id]: nowMs },
          updatedAtMs: nowMs,
          timestamp: timeFormatted,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await addDoc(collection(db, 'direct_chats', chatId, 'messages'), {
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        receiverId: targetUser.id,
        text: inviteMsgText,
        roomId: activeRoom.id,
        roomTitle,
        roomCategory,
        roomCover,
        hostId,
        hostName,
        hostAvatar,
        type: 'room_invite',
        timestamp: timeFormatted,
        createdAtMs: nowMs,
        isRead: false,
        seen: false,
        status: 'sent',
        createdAt: serverTimestamp(),
      });

      // 2. Send real-time In-App Notification to recipient's Inbox Alerts
      await addDoc(collection(db, 'users', targetUser.id, 'notifications'), {
        title: '🎙️ Live Chatroom Invite!',
        message: `${currentUser.name} invited you to join "${roomTitle}"! Tap to enter chatroom.`,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        roomId: activeRoom.id,
        roomTitle,
        roomCategory,
        roomCover,
        hostId,
        hostName,
        hostAvatar,
        type: 'room_invite',
        isRead: false,
        timestamp: timeFormatted,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Error sending real-time room invite:', err);
    }
  };

  const handleInviteUser = async (targetUser: User) => {
    if (invitedUserIds.includes(targetUser.id)) return;

    soundEngine.playSuccess();
    setInvitedUserIds((prev) => [...prev, targetUser.id]);
    updateMissionProgress('share_room', 1);
    showToast(`Chatroom shared to ${targetUser.name}'s Inbox! 📨`, 'success');
    sendRoomMessage(`📨 ${currentUser.name} invited ${targetUser.name} to join the chatroom!`);
    await deliverRealtimeInvite(targetUser);
  };

  const handleInviteAllVisible = async () => {
    const uninvited = candidates.filter((c) => !invitedUserIds.includes(c.id));
    if (uninvited.length === 0) {
      showToast('All users in this list have already been invited!', 'info');
      return;
    }

    soundEngine.playSuccess();
    const newIds = uninvited.map((u) => u.id);
    setInvitedUserIds((prev) => Array.from(new Set([...prev, ...newIds])));
    updateMissionProgress('share_room', 1);
    showToast(`Shared chatroom to ${uninvited.length} users' Inbox! 🚀`, 'success');
    sendRoomMessage(
      `📨 ${currentUser.name} shared the chatroom with ${uninvited.length} users!`
    );

    for (const target of uninvited) {
      deliverRealtimeInvite(target);
    }
  };

  const friendIdSet = new Set([
    ...friendIds,
    ...friendsUsers.map((u) => u.id),
  ]);
  const followingIdSet = new Set([
    ...followingIds,
    ...followingUsers.map((u) => u.id),
  ]);
  const followerIdSet = new Set([
    ...followersOfUserIds,
    ...followersUsers.map((u) => u.id),
  ]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md max-h-[90vh] rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-4 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden text-[#0F172A]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white shadow-sm">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <span>Share &amp; Invite to Room</span>
                <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  LIVE
                </span>
              </h3>
              <p className="text-[10px] text-[#64748B] truncate max-w-[230px]">
                {activeRoom.title}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Link Share Section */}
        <div className="pt-3 pb-2 space-y-2">
          <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
            <div className="flex-1 min-w-0 mr-2">
              <span className="text-[9px] text-[#64748B] uppercase font-bold block">
                Room Invite Link
              </span>
              <span className="text-xs text-[#1E293B] truncate block font-mono">
                {deepLink}
              </span>
            </div>

            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-bold text-xs flex items-center space-x-1 shadow-sm hover:brightness-110 active:scale-95 transition shrink-0 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-200 stroke-[3]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Social Share Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleWhatsAppShare}
              className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Share on WhatsApp</span>
            </button>

            <button
              onClick={handleNativeShare}
              className="py-2 px-3 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50 border border-[#E2E8F0] text-[#0F172A] text-xs font-bold flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#6366F1]" />
              <span>More Share Options</span>
            </button>
          </div>
        </div>

        {/* 3-Category Social Filter Tabs: All | Friends | Following | Followers */}
        <div className="grid grid-cols-4 gap-1.5 pt-1 pb-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('all');
            }}
            className={`py-1.5 px-2 rounded-xl text-[10px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
              activeTab === 'all'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <span>All</span>
            <span className="opacity-80">({allSocialUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('friends');
            }}
            className={`py-1.5 px-2 rounded-xl text-[10px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
              activeTab === 'friends'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <span>Friends</span>
            <span className="opacity-80">({friendsUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('following');
            }}
            className={`py-1.5 px-2 rounded-xl text-[10px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
              activeTab === 'following'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <span>Following</span>
            <span className="opacity-80">({followingUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('followers');
            }}
            className={`py-1.5 px-2 rounded-xl text-[10px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
              activeTab === 'followers'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <span>Followers</span>
            <span className="opacity-80">({followersUsers.length})</span>
          </button>
        </div>

        {/* Search & Share to All Row */}
        <div className="pb-2 flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Friends, Following, Followers..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] focus:bg-white"
            />
          </div>

          {candidates.length > 0 && (
            <button
              type="button"
              onClick={handleInviteAllVisible}
              className="px-3 py-1.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-black text-[10.5px] flex items-center space-x-1 shadow-xs active:scale-95 transition shrink-0 cursor-pointer"
            >
              <Send className="w-3 h-3" />
              <span>Share All</span>
            </button>
          )}
        </div>

        {/* Friends / Following / Followers Share List */}
        <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1 min-h-[180px]">
          {isLoadingSocial && allSocialUsers.length === 0 ? (
            <div className="p-8 text-center text-[#64748B] text-xs">
              Loading your Friends, Following &amp; Followers...
            </div>
          ) : candidates.length === 0 ? (
            <div className="p-6 text-center text-[#64748B] space-y-1.5">
              <Users className="w-7 h-7 mx-auto text-[#CBD5E1]" />
              <p className="text-xs font-bold text-[#0F172A]">
                {searchQuery
                  ? `No matches found for "${searchQuery}"`
                  : activeTab === 'friends'
                  ? 'No Friends yet'
                  : activeTab === 'following'
                  ? 'Not following anyone yet'
                  : activeTab === 'followers'
                  ? 'No Followers yet'
                  : 'No Friends, Following, or Followers yet'}
              </p>
              <p className="text-[10px] text-[#64748B]">
                Follow users on Chatzo so they appear here for instant room sharing &amp; invites!
              </p>
            </div>
          ) : (
            candidates.map((cand) => {
              const isInvited = invitedUserIds.includes(cand.id);
              const isFriend =
                friendIdSet.has(cand.id) ||
                (followingIdSet.has(cand.id) && followerIdSet.has(cand.id));
              const isFollowing = followingIdSet.has(cand.id);
              const isFollower = followerIdSet.has(cand.id);

              return (
                <div
                  key={cand.id}
                  className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between hover:border-indigo-300 transition"
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className={`w-10 h-10 rounded-full ${getVipAvatarRing(cand.vipTier)}`}>
                        <img
                          src={cand.avatar}
                          alt={cand.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      {cand.vipTier && cand.vipTier !== 'none' && (
                        <VipAvatarBadge
                          vipTier={cand.vipTier}
                          vipLevel={cand.vipLevel}
                          size="xs"
                          position="top-right"
                          showText={true}
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1">
                        <span className="text-xs font-bold text-[#0F172A] truncate max-w-[125px]">
                          {cand.name}
                        </span>
                        {isFriend && (
                          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-black shrink-0">
                            🤝 Friend
                          </span>
                        )}
                        {!isFriend && isFollowing && (
                          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-200 font-bold shrink-0">
                            Following
                          </span>
                        )}
                        {!isFriend && isFollower && (
                          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-bold shrink-0">
                            Follower
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-1.5 text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                        <span>ID: {cand.uniqueId || '100000'}</span>
                        <span>•</span>
                        <span className="text-[#D97706] font-bold">Lv.{cand.level || 1}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleInviteUser(cand)}
                    disabled={isInvited}
                    className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center space-x-1 transition active:scale-95 shrink-0 cursor-pointer ${
                      isInvited
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:brightness-110 shadow-xs'
                    }`}
                  >
                    {isInvited ? (
                      <>
                        <Check className="w-3 h-3 stroke-[3]" />
                        <span>Shared</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3" />
                        <span>Invite</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Note */}
        <div className="pt-2 text-center text-[10px] text-[#64748B] border-t border-[#E2E8F0]">
          Friends, Following &amp; Followers receive a direct chat link &amp; live room invite notification
        </div>
      </div>
    </div>
  );
};
