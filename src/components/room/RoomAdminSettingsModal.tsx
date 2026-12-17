import React from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { X, Shield, UserCheck, UserX, Crown } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { RoomAdminMember, User } from '../../types';
import {
  CHATZO_OFFICIAL_MAIN_ADMIN_ID,
  CHATZO_OFFICIAL_ROOM_ID,
  isMainOfficialRoomAdmin,
} from '../../config/officialChatroom';

interface RoomAdminSettingsModalProps {
  roomId: string;
  isOpen: boolean;
  onClose: () => void;
}

export const RoomAdminSettingsModal: React.FC<RoomAdminSettingsModalProps> = ({
  roomId,
  isOpen,
  onClose,
}) => {
  const {
    user,
    activeRoom,
    setActiveRoom,
    roomFollowers,
    roomAdmins,
    assignRoomAdmin,
    removeRoomAdmin,
    showToast,
  } = useApp();

  if (!isOpen) return null;

  const isOfficialRoomTarget =
    roomId === CHATZO_OFFICIAL_ROOM_ID || Boolean(activeRoom?.isOfficialChatroom);
  const canManageHere = !isOfficialRoomTarget || isMainOfficialRoomAdmin(user);

  const followers = roomFollowers[roomId] || [];
  const admins = roomAdmins[roomId] || [];

  const handleToggleAdmin = (targetUser: User) => {
    soundEngine.playClick();
    if (!canManageHere) {
      showToast(
        `Only Main Admin ID ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} can manage admins here.`,
        'error'
      );
      return;
    }

    const isAdmin =
      admins.includes(targetUser.id) ||
      Boolean(
        activeRoom?.roomAdmins?.some(
          (a) =>
            a.userId === targetUser.id ||
            (Boolean(targetUser.uniqueId) && a.uniqueId === targetUser.uniqueId)
        )
      );

    if (isAdmin) {
      removeRoomAdmin(roomId, targetUser.id);
      if (activeRoom?.id === roomId) {
        const updated = (activeRoom.roomAdmins || []).filter(
          (a) =>
            a.userId !== targetUser.id &&
            !(Boolean(targetUser.uniqueId) && a.uniqueId === targetUser.uniqueId)
        );
        setActiveRoom((prev) => (prev ? { ...prev, roomAdmins: updated } : null));
        setDoc(
          doc(db, 'rooms', roomId),
          { roomAdmins: updated, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(console.warn);
      }
      showToast(`Removed admin rights from ${targetUser.name}`, 'info');
    } else {
      assignRoomAdmin(roomId, targetUser.id);
      if (activeRoom?.id === roomId) {
        const newEntry: RoomAdminMember = {
          userId: targetUser.id,
          uniqueId: targetUser.uniqueId || '',
          name: targetUser.name || 'Admin',
          avatar: targetUser.avatar || '',
          roleTitle: 'Room Admin',
          vipTier: targetUser.vipTier || 'VIP',
          addedAt: Date.now(),
          permissions: {
            canPlayMusic: true,
            canKick: true,
            canRemoveFromSeat: true,
            canTakeToSeat: true,
            canMuteMic: true,
          },
        };
        const updated = [
          ...(activeRoom.roomAdmins || []).filter((a) => a.userId !== targetUser.id),
          newEntry,
        ];
        setActiveRoom((prev) => (prev ? { ...prev, roomAdmins: updated } : null));
        setDoc(
          doc(db, 'rooms', roomId),
          { roomAdmins: updated, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(console.warn);
      }
      showToast(`🎉 Appointed ${targetUser.name} as Chatroom Admin!`, 'success');
    }
  };

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm select-none animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] space-y-4 flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-sm">
              <Shield className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0F172A] tracking-tight">Chatroom Admin Settings</h3>
              <p className="text-[10px] text-[#64748B] font-medium">
                Only room followers appear here for admin appointment
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Info Banner */}
        <div className="bg-[#EEF2FF] border border-indigo-200 rounded-2xl p-3 flex items-start space-x-2.5">
          <Crown className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#1E293B] leading-relaxed">
            When users click <span className="text-[#6366F1] font-bold">Follow Room</span>, their ID is automatically registered in this admin setting list so you can delegate room moderator permissions.
          </p>
        </div>

        {/* Followers List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {followers.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center mx-auto text-[#6366F1]">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">No room followers yet</p>
                <p className="text-[10px] text-[#64748B] mt-1 max-w-[220px] mx-auto">
                  Ask users to follow this room so their ID appears in the admin settings list.
                </p>
              </div>
            </div>
          ) : (
            followers.map((follower) => {
              const isAdmin = admins.includes(follower.id);
              return (
                <div
                  key={follower.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-indigo-300 transition"
                >
                  <div className="flex items-center space-x-3">
                    <img
                      src={follower.avatar}
                      alt={follower.name}
                      className="w-10 h-10 rounded-full object-cover border border-amber-300 shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-[#0F172A] truncate max-w-[120px]">
                          {follower.name}
                        </span>
                        {isAdmin && (
                          <span className="text-[9px] bg-amber-50 text-[#D97706] border border-amber-200 px-1.5 py-0.5 rounded-full font-extrabold flex items-center space-x-0.5">
                            <Crown className="w-2.5 h-2.5" />
                            <span>Admin</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-[#64748B] font-mono block tabular-nums">
                        ID: {follower.uniqueId || '783501'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleAdmin(follower)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1 ${
                      isAdmin
                        ? 'bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100'
                        : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm hover:brightness-105'
                    }`}
                  >
                    {isAdmin ? (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5" />
                        <span>Make Admin</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition cursor-pointer border border-[#E2E8F0]"
        >
          Done
        </button>
      </div>
    </div>
  );
};
