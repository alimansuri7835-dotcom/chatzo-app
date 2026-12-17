import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { User, Room } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { getUserPresence } from '../../utils/presenceHelper';
import { VipAvatarBadge, getVipAvatarRing } from '../common/VipAvatarBadge';
import { findUsersByQuery } from '../../services/userService';
import {
  Search,
  X,
  Sparkles,
  Users,
  ChevronRight,
  Radio,
  AtSign,
  Loader2,
} from 'lucide-react';

interface UserSearchTopSectionProps {
  onSelectUser?: (user: User) => void;
  className?: string;
}

export const UserSearchTopSection: React.FC<UserSearchTopSectionProps> = ({
  onSelectUser,
  className = '',
}) => {
  const {
    user: currentUser,
    rooms,
    openUserProfile,
    enterRoom,
    enterUserChatroom,
    friendIds,
    followingIds,
    followUser,
    unfollowUser,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'friends' | 'following' | 'vip'>('all');
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineUserResults, setOnlineUserResults] = useState<User[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const localFallbackUsers: User[] = useMemo(() => {
    const userMap = new Map<string, User>();

    if (currentUser?.id) {
      userMap.set(currentUser.id, currentUser);
    }

    rooms.forEach((r) => {
      if (r.host?.id && !userMap.has(r.host.id)) {
        userMap.set(r.host.id, r.host);
      }
      r.seats?.forEach((s) => {
        if (s.user?.id && !userMap.has(s.user.id)) {
          userMap.set(s.user.id, s.user);
        }
      });
    });

    return Array.from(userMap.values());
  }, [currentUser, rooms]);

  const localFallbackUsersRef = useRef<User[]>(localFallbackUsers);
  localFallbackUsersRef.current = localFallbackUsers;

  useEffect(() => {
    const clean = searchQuery.trim().replace(/^@/, '');
    if (!clean) {
      setOnlineUserResults([]);
      setIsSearchingOnline(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const foundList = await findUsersByQuery(clean, localFallbackUsersRef.current);
        if (!cancelled) {
          setOnlineUserResults(foundList);
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        if (!cancelled) {
          setIsSearchingOnline(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const allKnownUsers: User[] = useMemo(() => {
    const userMap = new Map<string, User>();
    const seenUniqueIds = new Set<string>();

    // Prioritize fresh Cloud Firestore results first
    onlineUserResults.forEach((u) => {
      if (u?.id) {
        userMap.set(u.id, u);
        if (u.uniqueId) {
          seenUniqueIds.add(String(u.uniqueId).trim().toLowerCase());
        }
      }
    });

    localFallbackUsers.forEach((u) => {
      if (!u?.id || userMap.has(u.id)) return;
      const uKey = String(u.uniqueId || '').trim().toLowerCase();
      if (uKey && seenUniqueIds.has(uKey)) return;
      userMap.set(u.id, u);
      if (uKey) seenUniqueIds.add(uKey);
    });

    return Array.from(userMap.values());
  }, [localFallbackUsers, onlineUserResults]);

  const activeUserRooms = useMemo(() => {
    const map = new Map<string, Room>();
    rooms.forEach((room) => {
      if (room.host?.id) {
        map.set(room.host.id, room);
      }
      if (room.host?.uniqueId) {
        map.set(`uid:${String(room.host.uniqueId).trim().toLowerCase()}`, room);
      }
      room.seats?.forEach((seat) => {
        if (seat.user?.id) {
          map.set(seat.user.id, room);
        }
        if (seat.user?.uniqueId) {
          map.set(`uid:${String(seat.user.uniqueId).trim().toLowerCase()}`, room);
        }
      });
    });
    return map;
  }, [rooms]);

  const searchResults = useMemo(() => {
    const cleanQuery = searchQuery.trim().replace(/^@/, '').toLowerCase();

    return allKnownUsers.filter((u) => {
      const uidVal = (u as User & { uid?: string }).uid;
      const matchesQuery = cleanQuery
        ? (u.username && u.username.toLowerCase().includes(cleanQuery)) ||
          (u.name && u.name.toLowerCase().includes(cleanQuery)) ||
          (u.uniqueId && String(u.uniqueId).toLowerCase().includes(cleanQuery)) ||
          (u.id && u.id.toLowerCase().includes(cleanQuery)) ||
          (uidVal && String(uidVal).toLowerCase().includes(cleanQuery)) ||
          (u.state && u.state.toLowerCase().includes(cleanQuery))
        : true;

      if (!matchesQuery) return false;

      if (activeFilter === 'friends') {
        return friendIds.includes(u.id) || Boolean(u.friendsCount && u.friendsCount > 0);
      }
      if (activeFilter === 'following') {
        return followingIds.includes(u.id);
      }
      if (activeFilter === 'vip') {
        return u.vipTier === 'SVIP' || u.vipTier === 'VIP';
      }

      return true;
    }).sort((a, b) => {
      if (!cleanQuery) {
        const aFriend = friendIds.includes(a.id) ? 1 : 0;
        const bFriend = friendIds.includes(b.id) ? 1 : 0;
        if (bFriend !== aFriend) return bFriend - aFriend;

        const aFollow = followingIds.includes(a.id) ? 1 : 0;
        const bFollow = followingIds.includes(b.id) ? 1 : 0;
        if (bFollow !== aFollow) return bFollow - aFollow;

        return (b.level || 0) - (a.level || 0);
      }

      const aUid = String((a as User & { uid?: string }).uid || '').toLowerCase();
      const bUid = String((b as User & { uid?: string }).uid || '').toLowerCase();

      const aExactId =
        String(a.uniqueId || '').toLowerCase() === cleanQuery ||
        String(a.id || '').toLowerCase() === cleanQuery ||
        aUid === cleanQuery
          ? 1
          : 0;
      const bExactId =
        String(b.uniqueId || '').toLowerCase() === cleanQuery ||
        String(b.id || '').toLowerCase() === cleanQuery ||
        bUid === cleanQuery
          ? 1
          : 0;
      if (bExactId !== aExactId) return bExactId - aExactId;

      const aStartsId =
        String(a.uniqueId || '').toLowerCase().startsWith(cleanQuery) ||
        String(a.id || '').toLowerCase().startsWith(cleanQuery) ||
        aUid.startsWith(cleanQuery)
          ? 1
          : 0;
      const bStartsId =
        String(b.uniqueId || '').toLowerCase().startsWith(cleanQuery) ||
        String(b.id || '').toLowerCase().startsWith(cleanQuery) ||
        bUid.startsWith(cleanQuery)
          ? 1
          : 0;
      if (bStartsId !== aStartsId) return bStartsId - aStartsId;

      const aExactUser = (a.username || '').toLowerCase() === cleanQuery ? 1 : 0;
      const bExactUser = (b.username || '').toLowerCase() === cleanQuery ? 1 : 0;
      if (bExactUser !== aExactUser) return bExactUser - aExactUser;

      return (b.level || 0) - (a.level || 0);
    });
  }, [allKnownUsers, searchQuery, activeFilter, friendIds, followingIds]);

  const quickSuggestions = useMemo(() => {
    return allKnownUsers.filter((u) => u.id && u.id !== currentUser?.id).slice(0, 5);
  }, [allKnownUsers, currentUser?.id]);

  const handleVisitUser = (targetUser: User) => {
    soundEngine.playClick();
    setIsOpen(false);
    if (onSelectUser) {
      onSelectUser(targetUser);
    } else {
      openUserProfile(targetUser);
    }
    showToast(`Visiting @${targetUser.username}'s profile ✨`, 'info');
  };

  const handleJoinRoom = (e: React.MouseEvent, room: Room) => {
    e.stopPropagation();
    soundEngine.playClick();
    setIsOpen(false);
    enterRoom(room);
    showToast(`Entering room: "${room.title}" 🎙️`, 'success');
  };

  const handleFillSearch = (username: string) => {
    soundEngine.playClick();
    setSearchQuery(username);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    soundEngine.playClick();
    setSearchQuery('');
    setOnlineUserResults([]);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={`relative mb-3 z-30 ${className}`}>
      <div className="relative group">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          {isSearchingOnline ? (
            <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-[#64748B] group-focus-within:text-indigo-600 group-focus-within:scale-110 transition-transform" />
          )}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search by ID, @username or name..."
          className="w-full pl-9 pr-20 py-2 bg-white text-xs text-[#0F172A] placeholder-[#64748B] rounded-2xl border border-[#E2E8F0] focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none transition-all shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
        />

        <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center space-x-1.5">
          {searchQuery ? (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-700 font-semibold select-none">
              <AtSign className="w-2.5 h-2.5 text-indigo-600" />
              <span>User</span>
            </span>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white/98 backdrop-blur-2xl rounded-2xl border border-[#E2E8F0] shadow-[0_12px_36px_rgba(15,23,42,0.12)] overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="p-2.5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF]/70 via-[#F5F3FF]/70 to-[#ECFEFF]/70">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-[11px] font-bold text-[#0F172A]">
                  {searchQuery ? (
                    <>
                      Results for <span className="text-indigo-600">"{searchQuery}"</span> ({searchResults.length})
                    </>
                  ) : (
                    'Find & Visit Friends'
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[10px] text-[#64748B] hover:text-[#0F172A] px-1.5 py-0.5 rounded hover:bg-white transition cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All Users' },
                  { id: 'friends', label: `Friends (${friendIds.length})` },
                  { id: 'following', label: `Following (${followingIds.length})` },
                  { id: 'vip', label: 'VIP / SVIP' },
                ] as const
              ).map((tab) => {
                const isTabActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveFilter(tab.id);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                      isTabActive
                        ? 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                        : 'bg-white text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {!searchQuery && quickSuggestions.length > 0 && (
            <div className="px-3 pt-2 pb-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5 flex items-center space-x-1">
                <Sparkles className="w-2.5 h-2.5 text-[#F59E0B]" />
                <span>Popular Usernames (Tap to Search)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickSuggestions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => handleFillSearch(s.username)}
                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[10px] text-[#0F172A] transition active:scale-95 cursor-pointer"
                  >
                    <span className="text-indigo-600">@</span>
                    <span>{s.username}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto no-scrollbar divide-y divide-[#E2E8F0] p-1">
            {searchResults.length > 0 ? (
              searchResults.map((targetUser) => {
                const isSelf = targetUser.id === currentUser?.id;
                const isFriend = friendIds.includes(targetUser.id);
                const isFollowed = followingIds.includes(targetUser.id);
                const liveRoom =
                  activeUserRooms.get(targetUser.id) ||
                  (targetUser.uniqueId
                    ? activeUserRooms.get(`uid:${String(targetUser.uniqueId).trim().toLowerCase()}`)
                    : undefined);

                return (
                  <div
                    key={targetUser.id}
                    onClick={() => handleVisitUser(targetUser)}
                    className="group flex items-center justify-between p-2 rounded-xl hover:bg-[#F8FAFC] transition-all cursor-pointer"
                  >
                    <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                      <div className="relative shrink-0">
                        <div className={`w-10 h-10 rounded-full ${getVipAvatarRing(targetUser.vipTier)} overflow-hidden`}>
                          <img
                            src={targetUser.avatar}
                            alt={targetUser.name}
                            className="w-full h-full object-cover rounded-full"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        {targetUser.vipTier && targetUser.vipTier !== 'none' && (
                          <VipAvatarBadge
                            vipTier={targetUser.vipTier}
                            vipLevel={targetUser.vipLevel}
                            size="xs"
                            position="bottom-right"
                            showText={false}
                          />
                        )}
                        {liveRoom && (
                          <span className="absolute -top-0.5 -left-0.5 w-3 h-3 rounded-full bg-[#10B981] border-2 border-white animate-pulse" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#0F172A] truncate max-w-[100px]">
                            {targetUser.name}
                          </span>
                          <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded-full">
                            @{targetUser.username}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-full tabular-nums">
                            ID: {targetUser.uniqueId || targetUser.id}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1.5 mt-0.5 text-[9px] text-[#64748B] flex-wrap">
                          <span className="px-1 py-0.2 rounded bg-slate-100 border border-[#E2E8F0] font-semibold text-[#0F172A]">
                            Lv.{targetUser.level || targetUser.chatzoLevel || 1}
                          </span>

                          {(() => {
                            const presence = isSelf
                              ? { isOnline: true, compactLabel: 'Online' }
                              : getUserPresence(targetUser);
                            return (
                              <span
                                className={`inline-flex items-center space-x-1 font-semibold ${
                                  presence.isOnline ? 'text-[#10B981]' : 'text-[#64748B]'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    presence.isOnline ? 'bg-[#10B981]' : 'bg-slate-400'
                                  }`}
                                />
                                <span>{presence.compactLabel}</span>
                              </span>
                            );
                          })()}

                          {targetUser.state && (
                            <span className="truncate max-w-[80px]">📍 {targetUser.state}</span>
                          )}

                          {isSelf && (
                            <span className="px-1 py-0.2 rounded bg-sky-50 border border-sky-200 text-sky-700 font-bold">
                              You
                            </span>
                          )}

                          {isFriend && (
                            <span className="px-1 py-0.2 rounded bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                              Friend
                            </span>
                          )}

                          {isFollowed && !isFriend && (
                            <span className="px-1 py-0.2 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
                              Following
                            </span>
                          )}
                        </div>

                        {liveRoom && (
                          <div className="mt-1 flex items-center space-x-1 text-[9px] text-[#10B981] font-semibold">
                            <Radio className="w-2.5 h-2.5 animate-pulse shrink-0" />
                            <span className="truncate max-w-[150px]">
                              Live: {liveRoom.title}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (isFollowed) unfollowUser(targetUser.id);
                            else followUser(targetUser.id, targetUser);
                          }}
                          className={`px-2 py-1 rounded-xl text-[10px] font-black transition active:scale-95 cursor-pointer ${
                            isFollowed
                              ? 'bg-slate-100 border border-[#E2E8F0] text-[#0F172A]'
                              : 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                          }`}
                        >
                          {isFollowed ? (isFriend ? 'Friends' : 'Following') : '+ Follow'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (liveRoom) {
                            handleJoinRoom(e, liveRoom);
                          } else {
                            setIsOpen(false);
                            enterUserChatroom(targetUser);
                          }
                        }}
                        className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-700 transition active:scale-95 cursor-pointer"
                        title="Enter user's live party room"
                      >
                        {liveRoom ? 'Join' : 'Room'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleVisitUser(targetUser)}
                        className="flex items-center space-x-1 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 transition-all active:scale-95 cursor-pointer"
                      >
                        <span>Visit</span>
                        <ChevronRight className="w-3 h-3 text-indigo-500 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-6 px-4 text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                  <Search className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-[#0F172A]">
                  No users found for "{searchQuery.replace(/^@/, '')}"
                </div>
                <p className="text-[10px] text-[#64748B] max-w-xs mx-auto">
                  Make sure the user is registered or check the ID.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};