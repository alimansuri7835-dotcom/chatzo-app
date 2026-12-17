import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, UserPlus, Check, Mic, Users } from 'lucide-react';
import { collection, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { User, Room } from '../../types';
import { soundEngine } from '../../utils/soundEffects';

interface SeatUserInvitePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  seatIndex: number | null;
  activeRoom: Room;
  currentUser: User;
  roomListeners: User[];
  onInviteUser: (targetUser: User, seatIndex: number) => void;
}

export const SeatUserInvitePickerModal: React.FC<SeatUserInvitePickerModalProps> = ({
  isOpen,
  onClose,
  seatIndex,
  activeRoom,
  currentUser,
  roomListeners,
  onInviteUser,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'room' | 'friends' | 'following' | 'followers'>('room');
  const [invitedUserIds, setInvitedUserIds] = useState<string[]>([]);
  const [friendsList, setFriendsList] = useState<User[]>([]);
  const [followingList, setFollowingList] = useState<User[]>([]);
  const [followersList, setFollowersList] = useState<User[]>([]);

  useEffect(() => {
    if (!isOpen || !currentUser?.id) return;

    let isMounted = true;

    const loadSubUsers = async (docs: any[]): Promise<User[]> => {
      const list: User[] = [];
      for (const dSnap of docs) {
        const uid = dSnap.id;
        if (!uid || uid === currentUser.id) continue;
        const sub = dSnap.data() || {};
        try {
          const uDoc = await getDoc(doc(db, 'users', uid));
          if (uDoc.exists()) {
            const d = uDoc.data() as User;
            list.push({
              ...d,
              id: uDoc.id,
              name: d.name || sub.name || 'Chatzo User',
              username: d.username || sub.username || `user_${uid.slice(0, 5)}`,
              avatar: d.avatar || sub.avatar || '',
              level: d.level || sub.level || 1,
            });
          } else {
            list.push({
              id: uid,
              name: sub.name || 'Chatzo User',
              username: sub.username || `user_${uid.slice(0, 5)}`,
              avatar: sub.avatar || '',
              level: sub.level || 1,
            } as User);
          }
        } catch {
          list.push({
            id: uid,
            name: sub.name || 'Chatzo User',
            username: sub.username || `user_${uid.slice(0, 5)}`,
            avatar: sub.avatar || '',
            level: sub.level || 1,
          } as User);
        }
      }
      return list;
    };

    const unsubFriends = onSnapshot(
      collection(db, 'users', currentUser.id, 'friends'),
      async (snap) => {
        const res = await loadSubUsers(snap.docs);
        if (isMounted) setFriendsList(res);
      },
      () => {}
    );
    const unsubFollowing = onSnapshot(
      collection(db, 'users', currentUser.id, 'following'),
      async (snap) => {
        const res = await loadSubUsers(snap.docs);
        if (isMounted) setFollowingList(res);
      },
      () => {}
    );
    const unsubFollowers = onSnapshot(
      collection(db, 'users', currentUser.id, 'followers'),
      async (snap) => {
        const res = await loadSubUsers(snap.docs);
        if (isMounted) setFollowersList(res);
      },
      () => {}
    );

    return () => {
      isMounted = false;
      unsubFriends();
      unsubFollowing();
      unsubFollowers();
    };
  }, [isOpen, currentUser?.id]);

  // Filter candidates: users not currently seated on ANY seat
  const seatedUserIds = useMemo(() => {
    const set = new Set<string>();
    (activeRoom?.seats || []).forEach((s) => {
      if (s.user?.id) set.add(s.user.id);
    });
    return set;
  }, [activeRoom?.seats]);

  const sourceList = useMemo(() => {
    if (activeTab === 'friends') return friendsList;
    if (activeTab === 'following') return followingList;
    if (activeTab === 'followers') return followersList;
    return roomListeners;
  }, [activeTab, roomListeners, friendsList, followingList, followersList]);

  const availableListeners = useMemo(() => {
    return sourceList
      .filter((u) => u.id !== currentUser.id && !seatedUserIds.has(u.id))
      .filter((u) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          (u.username && u.username.toLowerCase().includes(q)) ||
          (u.uniqueId && u.uniqueId.toLowerCase().includes(q))
        );
      });
  }, [sourceList, currentUser.id, seatedUserIds, searchQuery]);

  if (!isOpen || seatIndex === null) return null;

  const handleInvite = (targetUser: User) => {
    soundEngine.playSuccess();
    setInvitedUserIds((prev) => [...prev, targetUser.id]);
    onInviteUser(targetUser, seatIndex);
    setTimeout(() => {
      onClose();
    }, 400);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[135] flex items-end sm:items-center justify-center p-0 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-md select-none"
        />

        {/* Modal Sheet */}
        <motion.div
          initial={{ y: '100%', opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          className="relative w-full max-w-sm max-h-[85vh] bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl p-4 text-[#0F172A] shadow-[0_-10px_40px_rgba(15,23,42,0.16)] flex flex-col z-10 select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-sm">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span className="tabular-nums">Invite to Seat NO.{seatIndex + 1}</span>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#4F46E5]">
                    CHATROOM
                  </span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Invite room audience, Friends, Following, or Followers
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Filter Tabs: Room | Friends | Following | Followers */}
          <div className="grid grid-cols-4 gap-1 mt-3 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
            {[
              { id: 'room', label: `In Room (${roomListeners.filter((u) => u.id !== currentUser.id && !seatedUserIds.has(u.id)).length})` },
              { id: 'friends', label: `Friends (${friendsList.length})` },
              { id: 'following', label: `Following (${followingList.length})` },
              { id: 'followers', label: `Followers (${followersList.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab(tab.id as any);
                }}
                className={`py-1.5 px-1 rounded-lg text-[9.5px] font-black transition cursor-pointer truncate ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative my-2.5">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or ID..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] transition"
            />
          </div>

          {/* Users List */}
          <div className="flex-1 overflow-y-auto max-h-64 space-y-2 pr-1 no-scrollbar">
            {availableListeners.length === 0 ? (
              <div className="py-8 text-center text-[#64748B] text-xs space-y-1">
                <Users className="w-6 h-6 mx-auto text-[#94A3B8]" />
                <p>
                  {searchQuery
                    ? 'No matching users found'
                    : activeTab === 'room'
                    ? 'No unseated listeners in room right now'
                    : `No users in ${activeTab} list yet`}
                </p>
              </div>
            ) : (
              availableListeners.map((target) => {
                const isInvited = invitedUserIds.includes(target.id);

                return (
                  <div
                    key={target.id}
                    className="p-2 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#6366F1]/40 flex items-center justify-between transition group"
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full p-[1.5px] bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] overflow-hidden shrink-0">
                        {target.avatar ? (
                          <img
                            src={target.avatar}
                            alt={target.name}
                            className="w-full h-full rounded-full object-cover bg-white"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full rounded-full bg-indigo-100 flex items-center justify-center text-xs font-black text-[#4F46E5]">
                            {(target.name || 'U').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-black text-[#0F172A] truncate">
                            {target.name}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1.5 text-[9.5px] text-[#64748B] mt-0.5 tabular-nums">
                          <span className="text-[#059669] font-semibold">
                            {activeTab === 'room' ? '● In chatroom' : `ID: ${target.uniqueId || '100000'}`}
                          </span>
                          <span>•</span>
                          <span className="text-[#D97706] font-bold">Lv.{target.level || 1}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isInvited}
                      onClick={() => handleInvite(target)}
                      className={`px-3 py-1 rounded-xl font-black text-xs flex items-center space-x-1 transition active:scale-95 cursor-pointer shrink-0 ${
                        isInvited
                          ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                          : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-sm'
                      }`}
                    >
                      {isInvited ? (
                        <>
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>Invited</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3 h-3" />
                          <span>Invite</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
