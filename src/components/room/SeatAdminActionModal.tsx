import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Mic,
  MicOff,
  UserX,
  Shield,
  Gift,
  Ban,
  ShieldAlert,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { Room, User } from '../../types';
import { soundEngine } from '../../utils/soundEffects';

export type RoomUserRole = 'owner' | 'admin' | 'visitor';

interface SeatAdminActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  seatIndex: number | null;
  activeRoom: Room;
  currentUser: User;
  isOwner: boolean;
  isAdmin: boolean;
  mySeatIndex: number | null;
  targetUserRole?: RoomUserRole;
  onTakeSeat: (seatIndex: number) => void;
  onLeaveSeat: () => void;
  onToggleLock: (seatIndex: number) => void;
  onToggleMute: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onLockSeatAndRemove?: (seatIndex: number, targetUser: User) => void;
  onBanUser?: (targetUser: User, durationMinutes: number) => void;
  onToggleRoomAdmin?: (targetUser: User) => void;
  onOpenInvite: (seatIndex: number) => void;
  onViewProfile?: (targetUser: User, seatIndex: number) => void;
  onSendGift?: (targetUser: User) => void;
  isSimulatedGuest?: boolean;
  onToggleSimulatedGuest?: () => void;
}

export const SeatAdminActionModal: React.FC<SeatAdminActionModalProps> = ({
  isOpen,
  onClose,
  seatIndex,
  activeRoom,
  currentUser,
  isOwner,
  isAdmin,
  mySeatIndex,
  targetUserRole = 'visitor',
  onTakeSeat,
  onLeaveSeat,
  onToggleLock,
  onToggleMute,
  onKickSeat,
  onLockSeatAndRemove,
  onBanUser,
  onToggleRoomAdmin,
  onOpenInvite,
  onViewProfile,
  onSendGift,
}) => {
  if (!isOpen || seatIndex === null) return null;

  const targetSeat = activeRoom.seats?.[seatIndex];
  const isLocked = !!targetSeat?.isLocked;
  const occupant = targetSeat?.user;
  const isMySeat =
    mySeatIndex === seatIndex ||
    Boolean(
      occupant &&
        (occupant.id === currentUser.id ||
          (Boolean(currentUser.uniqueId) && occupant.uniqueId === currentUser.uniqueId))
    );

  // Admins cannot mute, remove from seat, or kick/ban the Owner or other Admins
  const isTargetProtectedFromAdmin =
    !isOwner && isAdmin && (targetUserRole === 'owner' || targetUserRole === 'admin');
  const canModerateOccupant = isOwner || (isAdmin && targetUserRole === 'visitor');

  // Owner can lock/unlock any seat (NO.1 to NO.20); Admin can lock/unlock empty seats
  const canToggleLockOnThisSeat = isOwner || (isAdmin && !occupant);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[130] flex items-end justify-center">
        {/* Subtle dark backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/45"
        />

        {/* Sleek Dark Bottom Action Sheet (Exact Reference Match for Empty/Locked Seats) */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 360 }}
          className="relative w-full max-w-md bg-[#222426] rounded-t-[20px] pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-[0_-12px_40px_rgba(0,0,0,0.5)] z-10 select-none max-h-[82vh] overflow-y-auto no-scrollbar"
        >
          {/* Centered Seat Number Header (e.g. "No.10") */}
          <div className="text-center pb-2">
            <span className="text-[15px] font-medium text-[#9CA3AF] tracking-wide tabular-nums">
              No.{seatIndex + 1}
            </span>
          </div>

          {/* ===============================================================
              CASE 1: EMPTY OR LOCKED SEAT (Exact 3-Row Dark Popup: Invite, Lock/Unlock, Take a seat)
             =============================================================== */}
          {!occupant && (
            <div className="flex flex-col">
              {/* 1. Invite */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                  onOpenInvite(seatIndex);
                }}
                className="w-full min-h-[56px] px-5 flex items-center justify-center text-[17px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
              >
                Invite
              </button>

              {/* 2. Lock / Unlock */}
              {canToggleLockOnThisSeat && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleLock(seatIndex);
                    onClose();
                  }}
                  className="w-full min-h-[56px] px-5 flex items-center justify-center text-[17px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                >
                  {isLocked ? 'Unlock' : 'Lock'}
                </button>
              )}

              {/* 3. Take a seat */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  if (isLocked && !isOwner) {
                    onToggleLock(seatIndex);
                  }
                  onTakeSeat(seatIndex);
                  onClose();
                }}
                className="w-full min-h-[56px] px-5 flex items-center justify-center text-[17px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
              >
                Take a seat
              </button>
            </div>
          )}

          {/* ===============================================================
              CASE 2: MY OWN SEAT
             =============================================================== */}
          {occupant && isMySeat && (
            <div className="flex flex-col">
              {onViewProfile && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onViewProfile(occupant, seatIndex);
                    onClose();
                  }}
                  className="w-full min-h-[54px] px-5 flex items-center justify-center gap-2 text-[16px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                >
                  <UserIcon className="w-4 h-4 text-slate-300" />
                  <span>Profile</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onLeaveSeat();
                  onClose();
                }}
                className="w-full min-h-[56px] px-5 flex items-center justify-center gap-2 text-[17px] font-bold text-rose-400 hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Leave seat</span>
              </button>
            </div>
          )}

          {/* ===============================================================
              CASE 3: SEAT OCCUPIED BY ANOTHER USER (Admin/Host Moderation)
             =============================================================== */}
          {occupant && !isMySeat && (
            <div className="px-4 pt-1 pb-1 space-y-2">
              {/* Occupant Summary Strip */}
              <div className="px-3 py-2.5 rounded-2xl bg-white/[0.06] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-white/20 shrink-0 relative">
                    <img
                      src={occupant.avatar}
                      alt={occupant.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    {targetSeat?.isMuted && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <MicOff className="w-4 h-4 text-rose-400" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-white truncate">
                      {occupant.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {targetUserRole === 'owner'
                        ? 'Room Host'
                        : targetUserRole === 'admin'
                        ? 'Room Admin'
                        : targetSeat?.isMuted
                        ? 'Mic Muted'
                        : 'On Mic'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onSendGift && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onSendGift(occupant);
                        onClose();
                      }}
                      className="w-9 h-9 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 flex items-center justify-center cursor-pointer active:scale-95 transition"
                      title="Send Gift"
                    >
                      <Gift className="w-4 h-4" />
                    </button>
                  )}
                  {onViewProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onViewProfile(occupant, seatIndex);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[12px] font-bold text-white cursor-pointer active:scale-95 transition"
                    >
                      Profile
                    </button>
                  )}
                </div>
              </div>

              {isTargetProtectedFromAdmin ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-start gap-2.5 text-left">
                  <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <p className="text-[12px] text-amber-100/90 leading-snug">
                    Admins cannot mute, remove, or kick the Room Host or other Admins.
                  </p>
                </div>
              ) : (
                canModerateOccupant && (
                  <div className="flex flex-col divide-y divide-white/[0.06]">
                    {/* Mute / Unmute */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onToggleMute(seatIndex);
                        onClose();
                      }}
                      className="w-full min-h-[50px] flex items-center justify-center gap-2 text-[15.5px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                    >
                      {targetSeat?.isMuted ? (
                        <Mic className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <MicOff className="w-4 h-4 text-amber-400" />
                      )}
                      <span>{targetSeat?.isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                    </button>

                    {/* Remove from Seat */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onKickSeat(seatIndex);
                        onClose();
                      }}
                      className="w-full min-h-[50px] flex items-center justify-center gap-2 text-[15.5px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                    >
                      <UserX className="w-4 h-4 text-rose-400" />
                      <span>Remove from Seat</span>
                    </button>

                    {/* Owner: Remove & Lock */}
                    {isOwner && onLockSeatAndRemove && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onLockSeatAndRemove(seatIndex, occupant);
                          onClose();
                        }}
                        className="w-full min-h-[50px] flex items-center justify-center gap-2 text-[15.5px] font-bold text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Lock className="w-4 h-4 text-slate-300" />
                        <span>Lock Seat</span>
                      </button>
                    )}

                    {/* Owner: Promote / Revoke Admin */}
                    {isOwner && onToggleRoomAdmin && targetUserRole !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onToggleRoomAdmin(occupant);
                          onClose();
                        }}
                        className="w-full min-h-[50px] flex items-center justify-center gap-2 text-[15.5px] font-bold text-amber-300 hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4" />
                        <span>
                          {targetUserRole === 'admin' ? 'Remove Admin' : 'Set as Admin'}
                        </span>
                      </button>
                    )}

                    {/* Kick / Ban */}
                    {onBanUser && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onBanUser(occupant, 30);
                          onClose();
                        }}
                        className="w-full min-h-[50px] flex items-center justify-center gap-2 text-[15.5px] font-bold text-rose-400 hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Kick from Room (30m)</span>
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
