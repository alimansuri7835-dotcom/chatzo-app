import React, { useState, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { TEAM_LOGO_PRESETS } from '../../data/tournamentData';
import { JoinRequestsModal } from './JoinRequestsModal';
import { TeamBadge, TeamCircularDP } from './TeamBadge';
import {
  X,
  Crown,
  Shield,
  Users,
  UserPlus,
  LogOut,
  UserMinus,
  Settings,
  Sparkles,
  ShieldCheck,
  Clock,
  Camera,
  Upload,
  Check,
  Copy,
  ArrowLeft,
  Share2,
  AlertTriangle,
  Lock,
  UserCheck,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

const MAX_TEAM_MEMBERS = 50;

function formatRequestTime(iso?: string, ms?: number): string {
  const ts = ms || (iso ? Date.parse(iso) : 0);
  if (!ts || Number.isNaN(ts)) return iso || 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

function compressTeamAvatarFile(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = String(event.target?.result || '');
      if (!dataUrl) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 256;
          let width = img.width || 256;
          let height = img.height || 256;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
            return;
          }
        } catch {
          // Fall back to original if canvas fails
        }
        resolve(dataUrl);
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

interface TeamDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamId: string | null;
  onOpenContribute?: () => void;
}

export const TeamDetailModal: React.FC<TeamDetailModalProps> = ({
  isOpen,
  onClose,
  teamId,
  onOpenContribute,
}) => {
  const {
    user,
    tournamentTeams,
    tournamentJoinRequests,
    sendTournamentJoinRequest,
    cancelTournamentJoinRequest,
    acceptJoinRequest,
    rejectJoinRequest,
    promoteToAdmin,
    demoteAdmin,
    removeTeamMember,
    transferTeamOwnership,
    leaveTeam,
    updateTeamSettings,
    showToast,
  } = useApp();

  const [isRequestsModalOpen, setIsRequestsModalOpen] = useState(false);
  const [activeDetailsTab, setActiveDetailsTab] = useState<'members' | 'requests'>('members');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLogo, setEditLogo] = useState('');
  const [editJoinPermission, setEditJoinPermission] = useState<
    'Request to Join' | 'Auto-Accept' | 'Invite Only'
  >('Request to Join');
  const [confirmRemoveUserId, setConfirmRemoveUserId] = useState<string | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [selectedNewOwnerId, setSelectedNewOwnerId] = useState<string>('');
  const [copiedId, setCopiedId] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Compute live rank across all real-time teams
  const rankedList = useMemo(() => {
    return [...tournamentTeams]
      .sort((a, b) => {
        const ptsDiff = (b.totalTournamentPoints || 0) - (a.totalTournamentPoints || 0);
        if (ptsDiff !== 0) return ptsDiff;
        return (a.teamRank || 9999) - (b.teamRank || 9999);
      })
      .map((t, idx) => ({ ...t, teamRank: idx + 1 }));
  }, [tournamentTeams]);

  if (!isOpen || !teamId) return null;

  const team = rankedList.find((t) => t.id === teamId);
  if (!team) return null;

  const isCurrentUserOwner = team.ownerId === user.id;
  const isCurrentUserAdmin = team.adminIds.includes(user.id);
  const isCurrentUserManager = isCurrentUserOwner || isCurrentUserAdmin;
  const isCurrentUserMember =
    team.ownerId === user.id || team.members.some((m) => m.userId === user.id);

  const otherActiveTeam = !isCurrentUserMember
    ? rankedList.find(
        (t) =>
          t.id !== team.id &&
          (t.id === user.teamId || t.ownerId === user.id || t.members.some((m) => m.userId === user.id))
      )
    : undefined;

  const isTeamFull = team.members.length >= MAX_TEAM_MEMBERS;

  const hasPendingRequest = tournamentJoinRequests.some(
    (r) => r.teamId === team.id && r.userId === user.id && r.status === 'pending'
  );

  const pendingRequests = tournamentJoinRequests.filter(
    (r) => r.teamId === team.id && r.status === 'pending'
  );
  const pendingRequestsCount = pendingRequests.length;

  // Sort members: Leader -> Co-Leader -> Member (by contributed points desc)
  const sortedMembers = [...team.members].sort((a, b) => {
    const rankRole = (m: typeof a) => {
      if (m.teamRole === 'Owner' || team.ownerId === m.userId) return 0;
      if (m.teamRole === 'Admin' || team.adminIds.includes(m.userId)) return 1;
      return 2;
    };
    const roleDiff = rankRole(a) - rankRole(b);
    if (roleDiff !== 0) return roleDiff;
    return (b.tournamentPoints || 0) - (a.tournamentPoints || 0);
  });

  // Eligible successors when Owner wants to leave
  const eligibleNewOwners = sortedMembers.filter((m) => m.userId !== user.id);

  const openSettingsPanel = () => {
    soundEngine.playClick();
    setEditName(team.name);
    setEditDesc(team.description || '');
    setEditLogo(team.logo || '');
    setEditJoinPermission(team.joinPermission || 'Request to Join');
    setConfirmRemoveUserId(null);
    setIsSettingsOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Please choose a valid image file (JPG, PNG, WEBP).', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size should be under 10MB.', 'error');
      return;
    }
    setIsUploadingAvatar(true);
    const compressed = await compressTeamAvatarFile(file);
    setIsUploadingAvatar(false);
    if (compressed) {
      setEditLogo(compressed);
      soundEngine.playSuccess();
      showToast('New Team Avatar ready! Tap Save Changes.', 'success');
    } else {
      showToast('Could not read the selected image.', 'error');
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      showToast('Team name cannot be empty.', 'error');
      return;
    }
    updateTeamSettings(team.id, {
      name: editName.trim().slice(0, 80),
      description: editDesc.trim().slice(0, 300),
      logo: editLogo || team.logo,
      joinPermission: editJoinPermission,
    });
    soundEngine.playSuccess();
    setIsSettingsOpen(false);
  };

  const handleCopyTeamId = () => {
    soundEngine.playClick();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(team.id).catch(() => {});
    }
    setCopiedId(true);
    showToast(`Team ID copied: ${team.id}`, 'success');
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleInviteMembers = () => {
    soundEngine.playClick();
    const inviteMsg = `Join my Chatzo Tournament Team "${team.name}" (Rank #${team.teamRank})! Team ID: ${team.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(inviteMsg).catch(() => {});
    }
    showToast('Team invite link & Team ID copied! Share with friends.', 'success');
  };

  const handleConfirmRemoveMember = (memberUserId: string) => {
    soundEngine.playClick();
    removeTeamMember(team.id, memberUserId);
    setConfirmRemoveUserId(null);
  };

  const handleOpenLeaveConfirm = () => {
    soundEngine.playClick();
    if (isCurrentUserOwner && eligibleNewOwners.length > 0 && !selectedNewOwnerId) {
      setSelectedNewOwnerId(eligibleNewOwners[0].userId);
    }
    setConfirmLeaveOpen(true);
  };

  const handleConfirmLeave = () => {
    soundEngine.playClick();
    if (isCurrentUserOwner && eligibleNewOwners.length > 0) {
      if (!selectedNewOwnerId) {
        showToast('Please select a new Leader before leaving.', 'error');
        return;
      }
      transferTeamOwnership(team.id, selectedNewOwnerId, true);
      setConfirmLeaveOpen(false);
      onClose();
      return;
    }
    leaveTeam(team.id);
    setConfirmLeaveOpen(false);
    onClose();
  };

  const handleTransferOwnershipOnly = () => {
    if (!selectedNewOwnerId) {
      showToast('Please select a new Leader to transfer ownership to.', 'error');
      return;
    }
    soundEngine.playSuccess();
    transferTeamOwnership(team.id, selectedNewOwnerId, false);
    setConfirmLeaveOpen(false);
  };

  const canRemoveTarget = (memberUserId: string) => {
    if (memberUserId === user.id) return false;
    const targetIsOwner = team.ownerId === memberUserId;
    const targetIsAdmin = team.adminIds.includes(memberUserId);
    if (isCurrentUserOwner && !targetIsOwner) return true;
    if (isCurrentUserAdmin && !targetIsOwner && !targetIsAdmin) return true;
    return false;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 bg-[#020714]/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl overflow-hidden border border-[#F5C451]/45 shadow-[0_24px_60px_rgba(2,8,26,0.85)] relative flex flex-col max-h-[90vh] text-[#F8FAFC]"
        style={{
          background: 'linear-gradient(180deg, #102458 0%, #0A1638 45%, #060E24 100%)',
        }}
      >
        {/* Top Modal Header */}
        <div className="px-4 py-3 border-b border-[#F5C451]/25 bg-[#081330]/95 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {isSettingsOpen ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsSettingsOpen(false);
                  setConfirmRemoveUserId(null);
                }}
                className="w-8 h-8 rounded-full bg-[#152B66] hover:bg-[#1E3B8A] border border-[#F5C451]/35 text-[#FDE68A] flex items-center justify-center transition"
                title="Back to Team Details"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : null}
            <div className="min-w-0">
              <h3 className="text-xs font-black uppercase tracking-[0.14em] text-[#FFF7DC] truncate">
                {isSettingsOpen
                  ? 'Team Settings'
                  : isCurrentUserMember
                  ? 'My Team Details'
                  : 'Team Details'}
              </h3>
              <span className="text-[10px] font-bold text-[#93B4F5] block tabular-nums">
                Rank #{team.teamRank} • Season 4
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCurrentUserManager && !isSettingsOpen && (
              <button
                type="button"
                onClick={openSettingsPanel}
                className="w-8 h-8 rounded-xl bg-[#162D6B] hover:bg-[#1E3C8B] border border-[#F5C451]/45 text-[#F5C451] flex items-center justify-center transition active:scale-95"
                title="Team Settings"
                aria-label="Team Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#152B66] hover:bg-[#1E3B8A] border border-[#3B62B8]/50 text-[#CBD5E1] hover:text-white flex items-center justify-center transition"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 space-y-4 flex-1">
          {/* ===================== TEAM SETTINGS PANEL ===================== */}
          {isSettingsOpen && isCurrentUserManager ? (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveSettings}
                className="p-3.5 rounded-2xl bg-[#0D1D4A] border border-[#F5C451]/35 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#F5C451]">
                    Identity &amp; Team DP
                  </span>
                  <span className="text-[10px] font-bold text-[#93B4F5]">
                    {isCurrentUserOwner ? 'Leader Access' : 'Co-Leader Access'}
                  </span>
                </div>

                {/* Change / Upload Team Avatar DP */}
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleImageUpload(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#081330] border border-[#28458E]/70">
                    <TeamCircularDP
                      logo={editLogo || team.logo}
                      name={editName || team.name}
                      sizeClass="w-14 h-14"
                      ringClass="border-[#F5C451]"
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        disabled={isUploadingAvatar}
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] font-black text-[11px] inline-flex items-center gap-1.5 shadow active:scale-95 transition disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingAvatar ? 'Processing...' : 'Upload Team Avatar DP'}</span>
                      </button>
                      <p className="text-[10px] text-[#93B4F5] mt-1">
                        Choose from gallery or select a preset emblem below
                      </p>
                    </div>
                  </div>

                  {/* Preset Logos */}
                  <div className="grid grid-cols-6 gap-1.5 mt-2">
                    {TEAM_LOGO_PRESETS.map((pLogo, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setEditLogo(pLogo)}
                        className={`relative rounded-full overflow-hidden aspect-square border-2 transition ${
                          (editLogo || team.logo) === pLogo
                            ? 'border-[#F5C451] scale-105 shadow-[0_0_12px_rgba(245,196,81,0.5)]'
                            : 'border-[#28458E] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={pLogo} alt="Preset" className="w-full h-full object-cover" />
                        {(editLogo || team.logo) === pLogo && (
                          <div className="absolute inset-0 bg-[#081330]/45 flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 text-[#F5C451] stroke-[3]" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Edit Team Name */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#B8CEFA] block mb-1">
                    Team Name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter team name"
                    className="w-full px-3 py-2 rounded-xl bg-[#081330] border border-[#32519E] text-white text-xs font-bold focus:outline-none focus:border-[#F5C451]"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#B8CEFA] block mb-1">
                    Team Motto / Description
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Short team description..."
                    className="w-full px-3 py-2 rounded-xl bg-[#081330] border border-[#32519E] text-white text-xs focus:outline-none focus:border-[#F5C451]"
                  />
                </div>

                {/* Join Permission */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#B8CEFA] block mb-1">
                    Join Permission
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Request to Join', 'Invite Only'] as const).map((perm) => (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => setEditJoinPermission(perm)}
                        className={`py-2 px-1.5 rounded-xl text-[10px] font-black border transition ${
                          editJoinPermission === perm
                            ? 'bg-[#F5C451] text-[#1C1202] border-[#FFE69A]'
                            : 'bg-[#081330] text-[#B8CEFA] border-[#28458E]'
                        }`}
                      >
                        {perm === 'Request to Join' ? 'Approval Required' : 'Invite Only'}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] font-black text-xs shadow-md hover:brightness-105 active:scale-[0.99] transition"
                >
                  Save Team Settings
                </button>
              </form>

              {/* Manage / Appoint Team Admin (Co-Leader) & Remove Members */}
              <div className="p-3.5 rounded-2xl bg-[#0D1D4A] border border-[#28458E]/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-[#F5C451] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Co-Leader &amp; Member Management</span>
                  </h4>
                  <span className="text-[10px] text-[#93B4F5] font-bold tabular-nums">
                    {team.members.length}/{MAX_TEAM_MEMBERS}
                  </span>
                </div>

                <div className="space-y-2">
                  {sortedMembers.map((member) => {
                    const isMemberOwner = member.teamRole === 'Owner' || team.ownerId === member.userId;
                    const isMemberAdmin =
                      !isMemberOwner &&
                      (member.teamRole === 'Admin' || team.adminIds.includes(member.userId));
                    const isSelf = member.userId === user.id;
                    const removable = canRemoveTarget(member.userId);
                    const isConfirming = confirmRemoveUserId === member.userId;

                    return (
                      <div
                        key={member.userId}
                        className="p-2.5 rounded-xl bg-[#081330] border border-[#243E80]/80 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={member.avatar || DEFAULT_AVATAR_DATA_URI}
                              alt={member.name}
                              onError={(e) => {
                                const el = e.currentTarget;
                                if (!el.dataset.fallbackApplied) {
                                  el.dataset.fallbackApplied = 'true';
                                  el.src = DEFAULT_AVATAR_DATA_URI;
                                }
                              }}
                              className="w-9 h-9 rounded-full object-cover border border-[#F5C451]/45 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">
                                  {member.name}
                                </span>
                                {isMemberOwner ? (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/20 border border-[#F5C451]/60 text-[#F5C451] text-[9px] font-black">
                                    Leader
                                  </span>
                                ) : isMemberAdmin ? (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-300 text-[9px] font-black">
                                    Co-Leader
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-[#182E6B] text-[#B8CEFA] text-[9px] font-bold">
                                    Member
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#93B4F5] font-mono tabular-nums">
                                {(member.tournamentPoints || 0).toLocaleString()} pts
                              </span>
                            </div>
                          </div>

                          {!isSelf && !isMemberOwner && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isCurrentUserOwner && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    if (isMemberAdmin) {
                                      demoteAdmin(team.id, member.userId);
                                    } else {
                                      promoteToAdmin(team.id, member.userId);
                                    }
                                  }}
                                  className={`px-2 py-1 rounded-lg border text-[10px] font-black transition ${
                                    isMemberAdmin
                                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-500/30'
                                      : 'bg-[#172E6E] border-[#F5C451]/45 text-[#FDE68A] hover:bg-[#1F3D8F]'
                                  }`}
                                >
                                  {isMemberAdmin ? 'Demote' : 'Make Co-Leader'}
                                </button>
                              )}

                              {removable && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setConfirmRemoveUserId(isConfirming ? null : member.userId);
                                  }}
                                  className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-300 transition"
                                  title="Remove member"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {isConfirming && (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#243E80]">
                            <span className="text-[10px] font-bold text-rose-300">
                              Remove {member.name} from team?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveUserId(null)}
                                className="px-2.5 py-1 rounded-lg bg-[#162C66] text-[#CBD5E1] text-[10px] font-bold"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmRemoveMember(member.userId)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black"
                              >
                                Confirm Remove
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* ===================== TEAM DETAILS OVERVIEW ===================== */
            <>
              {/* Hero Team Identity Card */}
              <div className="p-4 rounded-3xl bg-gradient-to-b from-[#162F70] via-[#102357] to-[#0B173B] border border-[#F5C451]/40 text-center relative overflow-hidden shadow-lg">
                <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-48 h-24 rounded-full bg-[#F5C451]/20 blur-2xl" />

                <div className="relative inline-block group">
                  <div className="p-1 rounded-full bg-gradient-to-b from-[#FFF1B0] via-[#F5C451] to-[#B7790B] shadow-[0_0_24px_rgba(245,196,81,0.4)]">
                    <TeamCircularDP
                      logo={team.logo}
                      name={team.name}
                      sizeClass="w-20 h-20"
                      ringClass="border-[#0A1638]"
                    />
                  </div>
                  {isCurrentUserManager && (
                    <button
                      type="button"
                      onClick={openSettingsPanel}
                      className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#F5C451] text-[#1C1202] border-2 border-[#0A1638] flex items-center justify-center shadow active:scale-95 transition"
                      title="Change Team Avatar"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <h3 className="text-lg font-black text-white mt-2.5 truncate px-2">
                  {team.name}
                </h3>

                <div className="flex items-center justify-center gap-2 mt-1.5 flex-wrap">
                  <TeamBadge rank={team.teamRank} />
                  <span className="px-2 py-0.5 rounded-md bg-[#081330]/80 border border-[#32519E] text-[10px] font-bold text-[#B8CEFA]">
                    Season 4 • All-India Clash
                  </span>
                </div>

                {team.description && (
                  <p className="text-[11px] text-[#C8DAFF] italic mt-2 max-w-xs mx-auto">
                    "{team.description}"
                  </p>
                )}

                {/* Team Stats & Info Grid */}
                <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-[#2A4792]/70">
                  <div className="p-2 rounded-2xl bg-[#081330]/85 border border-[#243E80]">
                    <span className="text-[9px] text-[#93B4F5] font-bold block uppercase">
                      Rank
                    </span>
                    <span className="text-sm font-black text-[#F5C451] font-mono tabular-nums">
                      #{team.teamRank}
                    </span>
                  </div>
                  <div className="p-2 rounded-2xl bg-[#081330]/85 border border-[#243E80]">
                    <span className="text-[9px] text-[#93B4F5] font-bold block uppercase">
                      Total Points
                    </span>
                    <span className="text-sm font-black text-white font-mono tabular-nums">
                      {(team.totalTournamentPoints || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="p-2 rounded-2xl bg-[#081330]/85 border border-[#243E80]">
                    <span className="text-[9px] text-[#93B4F5] font-bold block uppercase">
                      Members
                    </span>
                    <span className="text-sm font-black text-[#93C5FD] font-mono tabular-nums">
                      {team.members.length}/{MAX_TEAM_MEMBERS}
                    </span>
                  </div>
                </div>

                {/* Team ID Row */}
                <div className="mt-2.5 flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#081330]/80 border border-[#243E80] text-[10.5px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[#93B4F5] font-semibold shrink-0">Team ID:</span>
                    <span className="font-mono font-bold text-[#FDE68A] truncate">
                      {team.id}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyTeamId}
                    className="px-2 py-0.5 rounded-lg bg-[#162D6B] hover:bg-[#1F3D8F] border border-[#F5C451]/40 text-[#FDE68A] font-bold inline-flex items-center gap-1 shrink-0 transition"
                  >
                    {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Primary Action Controls */}
              {isCurrentUserMember ? (
                <div className={`grid ${onOpenContribute ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                  <button
                    type="button"
                    onClick={handleInviteMembers}
                    className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] font-black text-xs flex items-center justify-center gap-1.5 shadow-md hover:brightness-105 active:scale-95 transition"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Invite Members</span>
                  </button>

                  {onOpenContribute && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onClose();
                        onOpenContribute();
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-[#1A357A] hover:bg-[#23459B] border border-[#4D77D8]/60 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#F5C451]" />
                      <span>Boost Points</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Public / Non-Member Request to Join Button & Pending/Cancel States */
                <div>
                  {hasPendingRequest ? (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 py-3 px-3 rounded-2xl bg-[#241E0D] border border-[#F5C451]/55 text-[#FDE68A] text-xs font-black flex items-center justify-center gap-2">
                        <Clock className="w-4 h-4 text-[#F5C451] animate-pulse shrink-0" />
                        <span>Request Pending</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          cancelTournamentJoinRequest(team.id);
                        }}
                        className="py-3 px-3.5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-black active:scale-95 transition shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : otherActiveTeam ? (
                    <div className="w-full py-2.5 px-3.5 rounded-2xl bg-[#102254] border border-[#32519E] text-center space-y-0.5">
                      <span className="text-xs font-black text-[#CBD5E1] block">
                        Already in a Team
                      </span>
                      <span className="text-[10px] text-[#93B4F5] block">
                        Leave "{otherActiveTeam.name}" first before requesting to join another team.
                      </span>
                    </div>
                  ) : isTeamFull ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-[#102254] border border-[#32519E] text-[#93B4F5] text-xs font-black flex items-center justify-center gap-1.5">
                      <Users className="w-4 h-4" />
                      <span>Team Full ({MAX_TEAM_MEMBERS}/{MAX_TEAM_MEMBERS})</span>
                    </div>
                  ) : team.joinPermission === 'Invite Only' ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-[#102254] border border-[#32519E] text-[#93B4F5] text-xs font-black flex items-center justify-center gap-1.5">
                      <Lock className="w-4 h-4 text-[#F5C451]" />
                      <span>Invite Only Team</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        sendTournamentJoinRequest(team.id);
                      }}
                      className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#F5C451] via-[#E8AF2A] to-[#C88812] text-[#1C1202] font-black text-xs flex items-center justify-center gap-2 shadow-[0_6px_22px_rgba(245,196,81,0.35)] hover:brightness-105 active:scale-[0.99] transition"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Request to Join</span>
                    </button>
                  )}
                </div>
              )}

              {/* Owner / Admin Tab Switcher: Members vs Join Requests */}
              {isCurrentUserManager && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#081330] border border-[#243E80]">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveDetailsTab('members');
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition ${
                      activeDetailsTab === 'members'
                        ? 'bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] shadow'
                        : 'text-[#A8C0F0] hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Members ({team.members.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveDetailsTab('requests');
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition ${
                      activeDetailsTab === 'requests'
                        ? 'bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] shadow'
                        : 'text-[#A8C0F0] hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Join Requests</span>
                    {pendingRequestsCount > 0 && (
                      <span
                        className={`min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-black flex items-center justify-center tabular-nums ${
                          activeDetailsTab === 'requests'
                            ? 'bg-[#1C1202] text-[#F5C451]'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {pendingRequestsCount}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* JOIN REQUESTS TAB (Visible ONLY to Owner / Co-Leaders) */}
              {isCurrentUserManager && activeDetailsTab === 'requests' ? (
                <div className="space-y-2.5">
                  {pendingRequests.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#0D1D4A]/80 border border-[#243E80] text-center space-y-1.5">
                      <Clock className="w-6 h-6 text-[#F5C451] mx-auto" />
                      <p className="text-xs font-black text-white">No Pending Join Requests</p>
                      <p className="text-[10.5px] text-[#93B4F5]">
                        New requests to join {team.name} will appear here in real time.
                      </p>
                    </div>
                  ) : (
                    pendingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-2xl bg-[#0D1D4A]/95 border border-[#F5C451]/35 space-y-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={req.userAvatar}
                            alt={req.userName}
                            className="w-11 h-11 rounded-full object-cover border-2 border-[#F5C451]/60 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-white truncate">
                                {req.userName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#182E6B] border border-[#32519E] text-[#93C5FD] text-[9px] font-bold shrink-0">
                                Lv {req.chatzoLevel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                              <span className="font-mono font-bold text-[#FDE68A] tabular-nums">
                                ID: {req.userUniqueId || req.userId.slice(0, 8)}
                              </span>
                              <span className="text-[#4B6CB8]">•</span>
                              <span className="text-[#93B4F5]">
                                {formatRequestTime(req.createdAt, req.createdAtMs)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#243E80]">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playSuccess();
                              acceptJoinRequest(req.id);
                            }}
                            className="py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052414] font-black text-xs flex items-center justify-center gap-1.5 shadow active:scale-95 transition"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              rejectJoinRequest(req.id);
                            }}
                            className="py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
                          >
                            <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                /* TEAM MEMBERS LIST */
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-[#F5C451] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>Team Members ({team.members.length})</span>
                    </h4>
                    <span className="text-[10px] text-[#93B4F5] font-semibold">
                      Leader • Co-Leader • Member
                    </span>
                  </div>

                  <div className="space-y-2">
                    {sortedMembers.map((member) => {
                      const isMemberOwner = member.teamRole === 'Owner' || team.ownerId === member.userId;
                      const isMemberAdmin =
                        !isMemberOwner &&
                        (member.teamRole === 'Admin' || team.adminIds.includes(member.userId));
                      const isSelf = member.userId === user.id;
                      const removable = canRemoveTarget(member.userId);
                      const isConfirming = confirmRemoveUserId === member.userId;

                      return (
                        <div
                          key={member.userId}
                          className="p-2.5 rounded-2xl bg-[#0D1D4A]/95 border border-[#243E80]/80 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={member.avatar}
                                alt={member.name}
                                className="w-10 h-10 rounded-full object-cover border-2 border-[#F5C451]/45 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-black text-white truncate max-w-[130px]">
                                    {member.name}
                                  </span>
                                  {isSelf && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#F5C451] text-[#1C1202] text-[8px] font-black">
                                      YOU
                                    </span>
                                  )}
                                  {isMemberOwner ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/20 border border-[#F5C451]/60 text-[#F5C451] text-[9px] font-black inline-flex items-center gap-0.5">
                                      <Crown className="w-2.5 h-2.5" />
                                      <span>Leader</span>
                                    </span>
                                  ) : isMemberAdmin ? (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/55 text-sky-300 text-[9px] font-black inline-flex items-center gap-0.5">
                                      <Shield className="w-2.5 h-2.5" />
                                      <span>Co-Leader</span>
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-[#182E6B] border border-[#32519E] text-[#B8CEFA] text-[9px] font-bold">
                                      Member
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                                  <span className="text-[#F5C451] font-mono font-extrabold tabular-nums">
                                    {(member.tournamentPoints || 0).toLocaleString()} pts
                                  </span>
                                  <span className="text-[#4B6CB8]">•</span>
                                  <span className="text-[#93B4F5] font-semibold">
                                    Lv {member.chatzoLevel}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Row Management Controls */}
                            {!isSelf && (
                              <div className="flex items-center gap-1 shrink-0">
                                {isCurrentUserOwner && !isMemberOwner && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playClick();
                                      if (isMemberAdmin) {
                                        demoteAdmin(team.id, member.userId);
                                      } else {
                                        promoteToAdmin(team.id, member.userId);
                                      }
                                    }}
                                    className={`p-1.5 rounded-xl border transition ${
                                      isMemberAdmin
                                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-300 hover:bg-sky-500/30'
                                        : 'bg-[#172E6E] border-[#32519E] text-[#B8CEFA] hover:border-[#F5C451]/60 hover:text-[#F5C451]'
                                    }`}
                                    title={
                                      isMemberAdmin ? 'Demote Co-Leader' : 'Appoint as Co-Leader'
                                    }
                                  >
                                    <Shield className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {removable && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playClick();
                                      setConfirmRemoveUserId(isConfirming ? null : member.userId);
                                    }}
                                    className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/45 text-rose-300 transition"
                                    title="Remove Member"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {isConfirming && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#243E80]">
                              <span className="text-[10px] font-bold text-rose-300">
                                Remove {member.name}?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveUserId(null)}
                                  className="px-2.5 py-1 rounded-lg bg-[#162C66] text-[#CBD5E1] text-[10px] font-bold"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmRemoveMember(member.userId)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Leave Team Bar (For Joined Members when not in Settings) */}
        {isCurrentUserMember && !isSettingsOpen && (
          <div className="px-4 py-3 border-t border-[#243E80]/90 bg-[#081330]/95 shrink-0">
            <button
              type="button"
              onClick={handleOpenLeaveConfirm}
              className="w-full py-2.5 px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/50 text-rose-300 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave Team</span>
            </button>
          </div>
        )}

        {/* Leave Team / Owner Ownership Transfer Confirmation Popup */}
        {confirmLeaveOpen && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#020714]/85 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => setConfirmLeaveOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl p-4 bg-[#0D1C46] border border-[#F5C451]/50 shadow-2xl space-y-3.5"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-rose-300" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">
                    {isCurrentUserOwner
                      ? eligibleNewOwners.length > 0
                        ? 'Transfer Ownership to Leave'
                        : 'Disband & Leave Team?'
                      : 'Leave Team?'}
                  </h4>
                  <p className="text-[11px] text-[#B8CEFA] mt-0.5 leading-relaxed">
                    {isCurrentUserOwner
                      ? eligibleNewOwners.length > 0
                        ? 'As Team Leader, choose a new Leader before leaving so your team stays active.'
                        : `You are the only member left. Leaving will permanently disband "${team.name}".`
                      : `Are you sure you want to leave "${team.name}"?`}
                  </p>
                </div>
              </div>

              {isCurrentUserOwner && eligibleNewOwners.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#F5C451] block">
                    Select New Leader
                  </span>
                  {eligibleNewOwners.map((m) => {
                    const isAdmin = m.teamRole === 'Admin' || team.adminIds.includes(m.userId);
                    const selected = selectedNewOwnerId === m.userId;
                    return (
                      <button
                        key={m.userId}
                        type="button"
                        onClick={() => setSelectedNewOwnerId(m.userId)}
                        className={`w-full p-2 rounded-xl border flex items-center justify-between gap-2 text-left transition ${
                          selected
                            ? 'bg-[#18337A] border-[#F5C451] text-white'
                            : 'bg-[#081330] border-[#243E80] text-[#CBD5E1]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={m.avatar}
                            alt={m.name}
                            className="w-8 h-8 rounded-full object-cover border border-[#F5C451]/45 shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold block truncate">{m.name}</span>
                            <span className="text-[9.5px] text-[#93B4F5]">
                              {isAdmin ? 'Co-Leader' : 'Member'}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected ? 'border-[#F5C451] bg-[#F5C451]' : 'border-[#4B6CB8]'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5 text-[#1C1202] stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                {isCurrentUserOwner && eligibleNewOwners.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={handleConfirmLeave}
                      className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition active:scale-[0.99]"
                    >
                      Transfer Ownership &amp; Leave
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleTransferOwnershipOnly}
                        className="py-2 rounded-xl bg-[#1A357A] hover:bg-[#23459B] border border-[#F5C451]/45 text-[#FDE68A] text-[11px] font-black transition"
                      >
                        Transfer Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveOpen(false)}
                        className="py-2 rounded-xl bg-[#081330] border border-[#243E80] text-[#CBD5E1] text-[11px] font-bold transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLeaveOpen(false)}
                      className="py-2.5 rounded-xl bg-[#162C66] text-white text-xs font-bold transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmLeave}
                      className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition"
                    >
                      {isCurrentUserOwner ? 'Disband Team' : 'Confirm Leave'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Join Requests Sub-Modal */}
        <JoinRequestsModal
          isOpen={isRequestsModalOpen}
          onClose={() => setIsRequestsModalOpen(false)}
          team={team}
        />
      </div>
    </div>
  );
};
