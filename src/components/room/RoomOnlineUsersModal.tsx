import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Users,
  Search,
  Crown,
  Shield,
  Mic,
  Headphones,
  Gift,
  UserPlus,
  Sparkles,
  Radio,
  MapPin,
  Flame,
  Check,
} from 'lucide-react';
import { Room, User } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';

export interface RoomOnlineMember {
  user: User;
  role: 'host' | 'official_admin' | 'admin' | 'moderator' | 'seated' | 'audience';
  seatIndex?: number;
}

interface RoomOnlineUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRoom: Room;
  onlineMembers: RoomOnlineMember[];
  totalOnlineCount: number;
  currentUserId: string;
  isOwnerOrAdmin: boolean;
  onSelectUser: (user: User, seatIndex?: number, role?: string) => void;
  onSendGiftToUser: (user: User) => void;
  onInviteToSeat?: (user: User) => void;
}

export const RoomOnlineUsersModal: React.FC<RoomOnlineUsersModalProps> = ({
  isOpen,
  onClose,
  activeRoom,
  onlineMembers,
  totalOnlineCount,
  currentUserId,
  isOwnerOrAdmin,
  onSelectUser,
  onSendGiftToUser,
  onInviteToSeat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'seated' | 'audience'>('all');

  // Only real online room members (exclude any guest/simulated IDs)
  const realMembers = useMemo(() => {
    const seen = new Set<string>();
    return onlineMembers.filter((m) => {
      const uid = m.user?.id || '';
      if (!uid || seen.has(uid)) return false;
      if (
        uid.startsWith('aud-') ||
        uid.startsWith('audience-sim-') ||
        uid.startsWith('guest') ||
        /^u\d+$/.test(uid) ||
        m.user?.name?.toLowerCase().includes('guest')
      ) {
        return false;
      }
      seen.add(uid);
      return true;
    });
  }, [onlineMembers]);

  const realTotalOnlineCount = realMembers.length;

  // Filter members based on Search & Tabs
  const filteredMembers = useMemo(() => {
    return realMembers.filter((member) => {
      // Tab filter
      if (activeTab === 'seated') {
        if (member.role === 'audience') return false;
      } else if (activeTab === 'audience') {
        if (member.role !== 'audience') return false;
      }

      // Search filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        member.user.name.toLowerCase().includes(q) ||
        member.user.username.toLowerCase().includes(q) ||
        (member.user.uniqueId && member.user.uniqueId.toLowerCase().includes(q)) ||
        (member.user.state && member.user.state.toLowerCase().includes(q))
      );
    });
  }, [realMembers, activeTab, searchQuery]);

  const seatedCount = useMemo(
    () => realMembers.filter((m) => m.role !== 'audience').length,
    [realMembers]
  );
  const audienceCount = useMemo(
    () => realMembers.filter((m) => m.role === 'audience').length,
    [realMembers]
  );

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-md p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 100, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md max-h-[85vh] sm:max-h-[80vh] bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden text-[#0F172A] shadow-[0_-10px_40px_rgba(15,23,42,0.16)]"
        >
          {/* Top Bar / Header */}
          <div className="p-4 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-black shadow-sm">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-black text-[#0F172A] tracking-wide">
                    Room Online Members
                  </h3>
                  <div className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669] text-[10px] font-black tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-ping" />
                    <span>{realTotalOnlineCount} Online</span>
                  </div>
                </div>
                <p className="text-[10px] text-[#64748B] truncate max-w-[220px]">
                  {activeRoom.title}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search Box */}
          <div className="px-4 pt-3 pb-2 bg-[#F8FAFC] border-b border-[#E2E8F0]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search online users by name or ID..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center space-x-1.5 mt-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('all');
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[10.5px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
                  activeTab === 'all'
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <span>All</span>
                <span className="opacity-80 text-[9.5px]">({realTotalOnlineCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('seated');
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[10.5px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
                  activeTab === 'seated'
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Mic className="w-3 h-3" />
                <span>On Mic</span>
                <span className="opacity-80 text-[9.5px]">({seatedCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('audience');
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[10.5px] font-black transition cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
                  activeTab === 'audience'
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Headphones className="w-3 h-3" />
                <span>Audience</span>
                <span className="opacity-80 text-[9.5px]">({audienceCount})</span>
              </button>
            </div>
          </div>

          {/* Members List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 no-scrollbar">
            {filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-[#64748B] space-y-2">
                <Users className="w-8 h-8 mx-auto text-[#94A3B8]" />
                <p className="text-xs font-bold text-[#0F172A]">No online members found</p>
                <p className="text-[10px] text-[#64748B]">Try searching with a different name</p>
              </div>
            ) : (
              filteredMembers.map((member) => {
                const isCurrentUser = member.user.id === currentUserId;
                const isHost = member.role === 'host' || activeRoom.host.id === member.user.id;
                const isSeated = member.role !== 'audience';

                return (
                  <div
                    key={member.user.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-[#6366F1]/40 transition"
                  >
                    {/* User Profile Avatar & Basic Details */}
                    <div
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectUser(member.user, member.seatIndex, member.role);
                      }}
                      className="flex items-center space-x-2.5 min-w-0 flex-1 cursor-pointer group"
                    >
                      {/* Avatar with Role Crown / Dot */}
                      <div className="relative shrink-0">
                        <AvatarWithFrame
                          avatarUrl={member.user.avatar}
                          name={member.user.name}
                          frameId={member.user.activeAvatarFrame || member.user.avatarFrame}
                          officialRole={member.user.role}
                          size="sm"
                          className="w-10 h-10 group-hover:scale-105 transition"
                        />

                        {/* Online emerald dot */}
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-white" />

                        {/* Host Mini Badge */}
                        {isHost && (
                          <div className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#F59E0B] text-white flex items-center justify-center shadow-xs">
                            <Crown className="w-2.5 h-2.5 fill-white" />
                          </div>
                        )}
                      </div>

                      {/* Name & Badges */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-1.5 flex-wrap">
                          <span className="text-xs font-black text-[#0F172A] truncate max-w-[130px] group-hover:text-[#4F46E5] transition">
                            {member.user.name}
                          </span>
                          <OfficialRoleTagBadge
                            role={member.user.role}
                            email={member.user.email}
                            uniqueId={member.user.uniqueId}
                            size="xs"
                            showRegularUser={true}
                          />
                          {isCurrentUser && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] font-bold border border-indigo-200">
                              You
                            </span>
                          )}
                          {member.user.vipTier && member.user.vipTier !== 'none' && (
                            <span className="text-[8px] px-1 py-0.5 rounded bg-amber-50 text-[#D97706] font-black border border-amber-200">
                              {member.user.vipTier}
                            </span>
                          )}
                        </div>

                        {/* Subline: Role Tag & State */}
                        <div className="flex items-center space-x-1.5 mt-0.5 text-[9.5px]">
                          {isHost ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] font-black flex items-center space-x-0.5">
                              <Crown className="w-2.5 h-2.5" />
                              <span>Host</span>
                            </span>
                          ) : member.role === 'official_admin' ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#4F46E5] font-black flex items-center space-x-0.5">
                              <Shield className="w-2.5 h-2.5" />
                              <span>Official Admin</span>
                            </span>
                          ) : isSeated ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669] font-bold flex items-center space-x-0.5 tabular-nums">
                              <Mic className="w-2.5 h-2.5" />
                              <span>Seat #{member.seatIndex !== undefined ? member.seatIndex + 1 : 'Mic'}</span>
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] font-medium flex items-center space-x-0.5">
                              <Headphones className="w-2.5 h-2.5" />
                              <span>Audience</span>
                            </span>
                          )}

                          {member.user.state && (
                            <span className="text-[#64748B] truncate max-w-[80px] flex items-center space-x-0.5">
                              <MapPin className="w-2.5 h-2.5 text-[#94A3B8]" />
                              <span>{member.user.state}</span>
                            </span>
                          )}

                          {member.user.level && (
                            <span className="text-[#D97706] font-bold text-[9px] tabular-nums">
                              Lv.{member.user.level}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions (Gift & Profile & Mic Invite) */}
                    <div className="flex items-center space-x-1.5 shrink-0">
                      {/* Send Gift Button (Only for seated users or host) */}
                      {(isSeated || isHost) && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onSendGiftToUser(member.user);
                          }}
                          className="p-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-105 text-white transition active:scale-95 cursor-pointer shadow-xs"
                          title={`Send Gift to ${member.user.name}`}
                        >
                          <Gift className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      )}

                      {/* Invite to Mic (if Admin/Owner and user is in audience) */}
                      {isOwnerOrAdmin && !isSeated && onInviteToSeat && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onInviteToSeat(member.user);
                          }}
                          className="px-2 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] text-[10px] font-black flex items-center space-x-1 transition active:scale-95 cursor-pointer"
                          title="Invite user to open seat"
                        >
                          <UserPlus className="w-3 h-3 text-[#6366F1]" />
                          <span className="hidden sm:inline">Invite</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer note */}
          <div className="p-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-[10px] text-[#64748B] px-4">
            <span className="flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
              <span>Real-time voice room listeners &amp; speakers</span>
            </span>
            <span className="text-[#4F46E5] font-bold tabular-nums">
              Total: {realTotalOnlineCount}
            </span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
