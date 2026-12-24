import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Check,
  Loader2,
  UserCheck,
  Crown,
  Sparkles,
  KeyRound,
  Copy,
  RefreshCw,
  AlertCircle,
  Code2,
  Layers,
  Play,
  Send,
  PackagePlus,
  Clock,
  Gem,
  IndianRupee,
  Hash,
  Megaphone,
  Gift,
  Sliders,
  Trophy,
  Store,
  Coins,
  FileText,
  Clapperboard,
  Frame,
} from 'lucide-react';
import { AdminRechargeAgencySection } from './AdminRechargeAgencySection';
import { AdminAgencyQuotaSection } from './AdminAgencyQuotaSection';
import { AdminAuditLogsSection } from './AdminAuditLogsSection';
import { useApp } from '../../context/AppContext';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import { User, OfficialUserRole, AdminRolePermissions } from '../../types';
import {
  ROLE_PERMISSION_PRESETS,
  normalizeOfficialRole,
  searchUserByUniqueId,
  assignUserRoleAndPermissions,
  grantVaultAssetToUser,
} from '../../services/userService';
import { soundEngine } from '../../utils/soundEffects';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';
import {
  OFFICIAL_ROLE_FRAME_LIST,
  OFFICIAL_ROLE_FRAMES,
  resolveOfficialEntryEffect,
} from '../../config/officialRoleFrames';
import {
  getAllVaultFrames,
  getAllVaultEntries,
  VaultAvatarFrameItem,
  VaultEntryEffectItem,
  VaultFrameSourceGroup,
  VaultEntrySourceGroup,
} from '../../config/adminFrameVault';
import { VipEntranceOverlay, VipEntranceEvent } from '../room/VipEntranceOverlay';
import { OfficialDiamondGrantSection } from './OfficialDiamondGrantSection';
import { AdminPaidRechargeRequestsSection } from './AdminPaidRechargeRequestsSection';
import { AdminUserIdManagerSection } from './AdminUserIdManagerSection';
import { OfficialGlobalBroadcastSection } from './OfficialGlobalBroadcastSection';
import { AdminGiftTransactionsSection } from './AdminGiftTransactionsSection';
import { AdminReferralCommissionsSection } from './AdminReferralCommissionsSection';
import { AdminGameWinControlSection } from './AdminGameWinControlSection';
import { AdminMasterEventBuilderSection } from './AdminMasterEventBuilderSection';
import { AdminGiftAddStudioSection } from './AdminGiftAddStudioSection';
import { AdminFrameStudioSection } from './AdminFrameStudioSection';
import { AdminEntryStudioSection } from './AdminEntryStudioSection';
import { AdminTournamentTeamApprovalsSection } from './AdminTournamentTeamApprovalsSection';
import { DynamicEventCenterModal } from '../events/DynamicEventCenterModal';
import { LiveEventCampaign } from '../../services/liveEventCampaignService';
import { isOfficialDiamondAdmin } from '../../services/adminDiamondGrantService';
import {
  isPendingRechargeStatus,
  subscribeToAllRechargeRequestsForAdmin,
} from '../../services/paidRechargeRequestService';
import { AdminHouseMarginCard } from './AdminHouseMarginCard';

interface MasterAdminConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AdminWorkspaceTab =
  | 'roles'
  | 'vault'
  | 'gift_add_studio'
  | 'frame_studio'
  | 'entry_studio'
  | 'diamonds'
  | 'gift_splits'
  | 'referrals'
  | 'recharges'
  | 'user_ids'
  | 'broadcast'
  | 'win_control'
  | 'events'
  | 'team_approvals'
  | 'house_margin'
  | 'agency'
  | 'agency_quota'
  | 'audit_logs';
type VaultSubTab = 'frames' | 'entries';
type FrameFilterCategory = 'all' | VaultFrameSourceGroup;
type EntryFilterCategory = 'all' | VaultEntrySourceGroup;
type GrantDurationOption = 'permanent' | '30' | '7';

const ROLE_OPTIONS: {
  value: OfficialUserRole;
  label: string;
  description: string;
  badgeClass: string;
}[] = [
  {
    value: 'superadmin',
    label: "Super Admin ('superadmin')",
    description: 'Full platform authority, role delegation, and diamond economy adjustment.',
    badgeClass: 'bg-amber-50 border-amber-300 text-amber-800',
  },
  {
    value: 'staff_mod',
    label: "Operation Staff / Mod ('staff_mod')",
    description: 'Platform moderation: room lock bypass, force mute, user ban, and avatar review.',
    badgeClass: 'bg-cyan-50 border-cyan-300 text-cyan-800',
  },
  {
    value: 'agency_owner',
    label: "Agency Owner ('agency_owner')",
    description: 'Host agency management with force mute and avatar review privileges.',
    badgeClass: 'bg-fuchsia-50 border-fuchsia-300 text-fuchsia-800',
  },
  {
    value: 'official_host',
    label: "Official Host ('official_host')",
    description: 'Verified official room host with stage force-mute control.',
    badgeClass: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  },
  {
    value: 'host',
    label: "Host Partner ('host')",
    description: 'Eligible Host partner with 8-digit Invite ID, 10% recharge commission & payout setup.',
    badgeClass: 'bg-purple-50 border-purple-300 text-purple-800',
  },
  {
    value: 'official',
    label: "Official Partner ('official')",
    description: 'Eligible Official partner with 8-digit Invite ID, 10% recharge commission & payout setup.',
    badgeClass: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  {
    value: 'user',
    label: "Regular User ('user')",
    description: 'Standard Chatzo member with no elevated administrative permissions.',
    badgeClass: 'bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]',
  },
];

const PERMISSION_ITEMS: {
  key: keyof AdminRolePermissions;
  title: string;
  code: string;
  description: string;
  superAdminLocked?: boolean;
}[] = [
  {
    key: 'canBypassRoomLock',
    title: 'Bypass Room Lock',
    code: 'canBypassRoomLock',
    description: 'Enter password-protected or private voice chatrooms without a passcode.',
  },
  {
    key: 'canForceMute',
    title: 'Force Mute Mic Seats',
    code: 'canForceMute',
    description: 'Remotely mute any seated speaker across live voice chatrooms.',
  },
  {
    key: 'canBanUser',
    title: 'Ban & Kick Users',
    code: 'canBanUser',
    description: 'Suspend or kick violating accounts from chatrooms and platform.',
  },
  {
    key: 'canReviewAvatars',
    title: 'Review Custom Avatars',
    code: 'canReviewAvatars',
    description: 'Inspect, approve, or revoke user-uploaded profile DPs and frames.',
  },
  {
    key: 'canAdjustCoins',
    title: 'Adjust Diamonds',
    code: 'canAdjustCoins',
    description: 'Modify user wallet diamond balances (Locked to Super Admin by default).',
    superAdminLocked: true,
  },
];

export const FIRESTORE_RBAC_SECURITY_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper: Verify authenticated user holds role == 'superadmin' in Firestore
    function isSuperAdmin() {
      return request.auth != null && (
        (
          exists(/databases/$(database)/documents/users/$(request.auth.uid)) &&
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'superadmin'
        ) ||
        (
          request.auth.token.email == 'alimansuri7835@gmail.com' &&
          request.auth.token.email_verified == true
        )
      );
    }

    // Helper: Check if sensitive RBAC fields are being modified
    function isModifyingRbacFields() {
      return request.resource.data.diff(resource.data).affectedKeys()
        .hasAny(['role', 'permissions', 'isOfficialVerified', 'assignedBy']);
    }

    match /users/{uid} {
      allow read: if true;

      // Create: Only superadmin can create a doc with elevated role/permissions;
      // regular users can initialize their own profile with role == 'user'
      allow create: if isSuperAdmin() || (
        request.auth != null &&
        request.auth.uid == uid &&
        (!('role' in request.resource.data) || request.resource.data.role == 'user') &&
        (!('isOfficialVerified' in request.resource.data) || request.resource.data.isOfficialVerified == false)
      );

      // Update: ONLY superadmin can modify role, permissions, isOfficialVerified, or assignedBy
      allow update: if isSuperAdmin() || (
        request.auth != null &&
        request.auth.uid == uid &&
        !isModifyingRbacFields()
      );

      allow delete: if isSuperAdmin();
    }
  }
}`;

function formatFrameSourceLabel(group: VaultFrameSourceGroup): string {
  switch (group) {
    case 'video-vault':
      return 'Video Vault';
    case 'official-role':
      return 'Official Role';
    case 'monthly-top':
      return 'Monthly Top';
    case 'vip-store':
      return 'VIP & Store';
  }
}

function formatEntrySourceLabel(group: VaultEntrySourceGroup): string {
  switch (group) {
    case 'vehicles':
      return 'Vehicles & Jets';
    case 'phoenix':
      return 'Phoenix & Fire';
    case 'royalty':
      return 'Beasts & Royalty';
  }
}

export const MasterAdminConsoleModal: React.FC<MasterAdminConsoleModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user: currentUser, updateUser, showToast, tournamentTeamRequests } = useApp();
  const pendingTeamApprovalsCount = useMemo(
    () => tournamentTeamRequests.filter((r) => r.status === 'pending').length,
    [tournamentTeamRequests]
  );

  const [activeWorkspace, setActiveWorkspace] = useState<AdminWorkspaceTab>('roles');
  const [vaultSubTab, setVaultSubTab] = useState<VaultSubTab>('frames');
  const [previewEventCampaign, setPreviewEventCampaign] = useState<LiveEventCampaign | null>(null);

  const [searchIdInput, setSearchIdInput] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [foundUser, setFoundUser] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<OfficialUserRole>('user');
  const [isOfficialVerified, setIsOfficialVerified] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<AdminRolePermissions>(
    ROLE_PERMISSION_PRESETS.user.permissions
  );
  const [unlockCoinToggleForNonSuper, setUnlockCoinToggleForNonSuper] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showRulesPanel, setShowRulesPanel] = useState<boolean>(false);
  const [previewEntrance, setPreviewEntrance] = useState<VipEntranceEvent | null>(null);

  // Frames & Entry Vault State
  const allVaultFrames = useMemo(() => getAllVaultFrames(), []);
  const allVaultEntries = useMemo(() => getAllVaultEntries(), []);

  const [frameCategory, setFrameCategory] = useState<FrameFilterCategory>('all');
  const [frameSearchQuery, setFrameSearchQuery] = useState<string>('');
  const [selectedVaultFrameId, setSelectedVaultFrameId] = useState<string>(
    () => allVaultFrames[0]?.id || 'vault-frame-01'
  );

  const [entryCategory, setEntryCategory] = useState<EntryFilterCategory>('all');
  const [entrySearchQuery, setEntrySearchQuery] = useState<string>('');
  const [grantDuration, setGrantDuration] = useState<GrantDurationOption>('permanent');
  const [grantingAssetKey, setGrantingAssetKey] = useState<string | null>(null);

  // Strict Super Admin Gate: Only role === 'superadmin' or Master ID 78350001
  const isSuperAdminUser =
    currentUser?.role === 'superadmin' ||
    currentUser?.uniqueId === '78350001' ||
    currentUser?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';
  // Strict Official Diamond Grant Gate: ONLY logged-in user with uniqueId === '78350001'
  const isOfficialMasterDiamondAdmin = isOfficialDiamondAdmin(currentUser);
  // Strict Entry Studio Gate: ONLY when currentUserId === "78350001"
  const isStrictMaster78350001 = String(currentUser?.uniqueId || '').trim() === '78350001';
  const adminChatzoId = currentUser?.uniqueId || '78350001';

  // Quick directory chip for Official Master ID lookup
  const quickLookupDirectory = currentUser ? [currentUser] : [];

  useEffect(() => {
    if (!isOpen) {
      setSearchError(null);
      setPreviewEntrance(null);
    }
    if (typeof document !== 'undefined') {
      document.body.dataset.masterAdminConsoleOpen = isOpen ? 'true' : 'false';
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('chatzo-master-admin-console-toggle', { detail: { isOpen } })
      );
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.dataset.masterAdminConsoleOpen = 'false';
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('chatzo-master-admin-console-toggle', { detail: { isOpen: false } })
        );
      }
    };
  }, [isOpen]);

  const [pendingRechargeCount, setPendingRechargeCount] = useState<number>(0);

  useEffect(() => {
    if (!isOpen || !isOfficialMasterDiamondAdmin) {
      return;
    }
    const unsub = subscribeToAllRechargeRequestsForAdmin((items) => {
      setPendingRechargeCount(
        items.filter((r) => isPendingRechargeStatus(r.status)).length
      );
    });
    return () => unsub();
  }, [isOpen, isOfficialMasterDiamondAdmin]);

  useEffect(() => {
    if (
      !isStrictMaster78350001 &&
      (activeWorkspace === 'entry_studio' ||
        activeWorkspace === 'gift_add_studio' ||
        activeWorkspace === 'frame_studio')
    ) {
      setActiveWorkspace('roles');
      return;
    }
    if (
      !isOfficialMasterDiamondAdmin &&
      (activeWorkspace === 'diamonds' ||
        activeWorkspace === 'gift_splits' ||
        activeWorkspace === 'referrals' ||
        activeWorkspace === 'recharges' ||
        activeWorkspace === 'user_ids' ||
        activeWorkspace === 'broadcast' ||
        activeWorkspace === 'win_control')
    ) {
      setActiveWorkspace('roles');
    }
  }, [isOfficialMasterDiamondAdmin, isStrictMaster78350001, activeWorkspace]);

  const filteredVaultFrames = useMemo(() => {
    const q = frameSearchQuery.trim().toLowerCase();
    return allVaultFrames.filter((item) => {
      if (frameCategory !== 'all' && item.sourceGroup !== frameCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.badgeText || '').toLowerCase().includes(q)
      );
    });
  }, [allVaultFrames, frameCategory, frameSearchQuery]);

  const filteredVaultEntries = useMemo(() => {
    const q = entrySearchQuery.trim().toLowerCase();
    return allVaultEntries.filter((item) => {
      if (entryCategory !== 'all' && item.sourceGroup !== entryCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [allVaultEntries, entryCategory, entrySearchQuery]);

  const selectedVaultFrame: VaultAvatarFrameItem = useMemo(() => {
    return (
      allVaultFrames.find((f) => f.id === selectedVaultFrameId) ||
      filteredVaultFrames[0] ||
      allVaultFrames[0]
    );
  }, [allVaultFrames, filteredVaultFrames, selectedVaultFrameId]);

  if (!isOpen) return null;

  // Hard security gate inside modal
  if (!isSuperAdminUser || !currentUser) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md"
        onClick={onClose}
      >
        <div
          className="w-full max-w-sm rounded-3xl bg-white border border-rose-200 p-6 text-center space-y-4 shadow-[0_20px_50px_rgba(15,23,42,0.18)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-[#0F172A]">Access Restricted</h3>
          <p className="text-xs text-[#64748B] leading-relaxed">
            The Master Admin Console is strictly restricted to accounts with{' '}
            <code className="text-amber-700 font-mono font-bold">role === 'superadmin'</code>{' '}
            (Master ID 78350001).
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const targetVaultUser = foundUser || currentUser;
  const targetUniqueId = targetVaultUser.uniqueId || '78350001';
  const durationDaysNum =
    grantDuration === 'permanent' ? null : Number(grantDuration);

  // Handle searching user by 8-digit Chatzo ID
  const handleSearchUser = async (overrideId?: string) => {
    const queryId = (overrideId ?? searchIdInput).trim();
    if (!queryId) {
      setSearchError('Please enter an 8-digit Chatzo ID (e.g., 78350001).');
      showToast('Enter an 8-digit Chatzo ID to search', 'error');
      return;
    }

    soundEngine.playClick();
    setIsSearching(true);
    setSearchError(null);

    try {
      const result = await searchUserByUniqueId(queryId);
      if (!result) {
        setFoundUser(null);
        setSearchError(
          `No Chatzo user found with 8-digit ID "${queryId}". Verify the ID and try again.`
        );
        showToast(`User ID "${queryId}" not found`, 'error');
        return;
      }

      const normalizedRole = normalizeOfficialRole(result.role);
      const preset = ROLE_PERMISSION_PRESETS[normalizedRole];
      const resolvedPerms: AdminRolePermissions = result.permissions
        ? {
            canBypassRoomLock: Boolean(result.permissions.canBypassRoomLock),
            canForceMute: Boolean(result.permissions.canForceMute),
            canBanUser: Boolean(result.permissions.canBanUser),
            canReviewAvatars: Boolean(result.permissions.canReviewAvatars),
            canAdjustCoins:
              normalizedRole === 'superadmin'
                ? Boolean(result.permissions.canAdjustCoins)
                : false,
          }
        : { ...preset.permissions };

      setFoundUser(result);
      setSelectedRole(normalizedRole);
      setIsOfficialVerified(
        result.isOfficialVerified !== undefined
          ? Boolean(result.isOfficialVerified)
          : preset.isOfficialVerified
      );
      setPermissions(resolvedPerms);
      setUnlockCoinToggleForNonSuper(false);
      showToast(`Loaded ${result.name} (ID: ${result.uniqueId || result.id})`, 'info');
    } catch (err: any) {
      setSearchError(err?.message || 'Failed to look up user in Firestore.');
      showToast('Error searching user in Firestore', 'error');
    } finally {
      setIsSearching(false);
    }
  };

  // Auto-fill default permission presets when selecting a role from dropdown
  const handleSelectRole = (newRole: OfficialUserRole) => {
    soundEngine.playClick();
    setSelectedRole(newRole);
    const preset = ROLE_PERMISSION_PRESETS[newRole];
    setIsOfficialVerified(preset.isOfficialVerified);
    setPermissions({ ...preset.permissions });
    if (newRole !== 'superadmin') {
      setUnlockCoinToggleForNonSuper(false);
    }
  };

  // Handle manual toggle of a specific permission switch
  const handleTogglePermission = (key: keyof AdminRolePermissions) => {
    soundEngine.playClick();
    if (key === 'canAdjustCoins' && selectedRole !== 'superadmin' && !unlockCoinToggleForNonSuper) {
      showToast("canAdjustCoins is locked to Super Admin ('superadmin') by default", 'info');
      return;
    }
    setPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Persist role & permissions to Firestore 'users/{uid}'
  const handleSaveRoleAndPermissions = async () => {
    if (!foundUser) return;

    soundEngine.playClick();
    setIsSaving(true);

    try {
      const updatedTarget = await assignUserRoleAndPermissions({
        targetUser: foundUser,
        role: selectedRole,
        isOfficialVerified,
        permissions: {
          ...permissions,
          canAdjustCoins:
            selectedRole === 'superadmin' || unlockCoinToggleForNonSuper
              ? Boolean(permissions.canAdjustCoins)
              : false,
        },
        assignedByAdminId: adminChatzoId,
      });

      setFoundUser(updatedTarget);

      // If Super Admin updated their own account, sync local AppContext user
      if (updatedTarget.id === currentUser.id || updatedTarget.uniqueId === currentUser.uniqueId) {
        await updateUser({
          role: updatedTarget.role,
          isOfficialVerified: updatedTarget.isOfficialVerified,
          permissions: updatedTarget.permissions,
          assignedBy: updatedTarget.assignedBy,
          avatarFrame: updatedTarget.avatarFrame,
          activeAvatarFrame: updatedTarget.activeAvatarFrame,
          activeEntryEffect: updatedTarget.activeEntryEffect,
          entranceEffect: updatedTarget.entranceEffect,
        });
      }

      soundEngine.playSuccess();
      showToast(
        `Updated ${updatedTarget.name} (ID: ${updatedTarget.uniqueId}) to ${ROLE_PERMISSION_PRESETS[selectedRole].label}`,
        'success'
      );
    } catch (err: any) {
      console.error('Failed to assign role & permissions:', err);
      showToast(
        err?.message?.includes('permission')
          ? 'Permission denied by Firestore Security Rules (Super Admin required)'
          : 'Failed to sync role & permissions to Firestore',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Grant Avatar Frame or Entry Effect from Master Vault to target user
  const handleGrantVaultAsset = async (params: {
    assetType: 'avatar-frame' | 'entrance-effect';
    assetId: string;
    assetName: string;
    assetImageUrl?: string;
    assetVideoUrl?: string;
    equipImmediately: boolean;
  }) => {
    const { assetType, assetId, assetName, assetImageUrl, assetVideoUrl, equipImmediately } = params;
    const actionKey = `${assetType}:${assetId}:${equipImmediately ? 'equip' : 'bag'}`;
    if (grantingAssetKey) return;

    soundEngine.playClick();
    setGrantingAssetKey(actionKey);

    try {
      const { user: updatedTarget, syncedToCloud } = await grantVaultAssetToUser({
        targetUser: targetVaultUser,
        assetType,
        assetId,
        assetName,
        assetImageUrl,
        assetVideoUrl,
        equipImmediately,
        assignedByAdminId: adminChatzoId,
        durationDays: durationDaysNum,
      });

      if (foundUser && (foundUser.id === updatedTarget.id || foundUser.uniqueId === updatedTarget.uniqueId)) {
        setFoundUser(updatedTarget);
      }

      if (
        updatedTarget.id === currentUser.id ||
        updatedTarget.uniqueId === currentUser.uniqueId
      ) {
        await updateUser({
          avatarFrame: updatedTarget.avatarFrame,
          activeAvatarFrame: updatedTarget.activeAvatarFrame,
          entranceEffect: updatedTarget.entranceEffect,
          activeEntryEffect: updatedTarget.activeEntryEffect,
          unlockedFrames: updatedTarget.unlockedFrames,
          unlockedItems: updatedTarget.unlockedItems,
          backpackItems: updatedTarget.backpackItems,
        });
      }

      soundEngine.playSuccess();
      const durationText =
        durationDaysNum === null ? 'Permanent' : `${durationDaysNum}d`;
      const verbText = equipImmediately ? 'Sent & equipped' : 'Unlocked in Flo Bag';
      showToast(
        syncedToCloud
          ? `${verbText} "${assetName}" (${durationText}) for ${updatedTarget.name} (ID ${targetUniqueId})`
          : `${verbText} "${assetName}" locally for ID ${targetUniqueId} (cloud sync queued)`,
        syncedToCloud ? 'success' : 'info'
      );
    } catch (err: any) {
      console.error('Failed to grant vault asset:', err);
      showToast(
        err?.message?.includes('permission')
          ? 'Permission denied by Firestore Security Rules'
          : 'Failed to send vault item. Please retry.',
        'error'
      );
    } finally {
      setGrantingAssetKey(null);
    }
  };

  const previewTargetEntry = foundUser
    ? resolveOfficialEntryEffect({
        ...foundUser,
        role: selectedRole,
        activeEntryEffect: undefined,
        entranceEffect: undefined,
      })
    : null;

  const handlePreviewRoleEntryEffect = () => {
    if (!foundUser || !previewTargetEntry) return;
    soundEngine.playClick();
    setPreviewEntrance({
      id: `admin-preview-${Date.now()}`,
      user: {
        ...foundUser,
        role: selectedRole,
      },
      tier: 'crown',
      roomId: 'preview-room',
      roomTitle: 'Master Admin Preview',
      timestamp: Date.now(),
      videoUrl: previewTargetEntry.videoUrl,
      maxDurationSec: previewTargetEntry.maxDurationSec,
      entryLabel: previewTargetEntry.subtitle,
    });
  };

  const handlePreviewVaultEntry = (entry: VaultEntryEffectItem) => {
    soundEngine.playClick();
    setPreviewEntrance({
      id: `vault-entry-preview-${entry.id}-${Date.now()}`,
      user: targetVaultUser,
      tier: 'crown',
      roomId: 'vault-preview',
      roomTitle: 'Master Admin Vault Preview',
      timestamp: Date.now(),
      videoUrl: entry.videoUrl,
      maxDurationSec: entry.maxDurationSec,
      entryLabel: `${entry.name} • ${entry.subtitle}`,
    });
  };

  const activeFrameCountText = allVaultFrames.length;
  const activeEntryCountText = allVaultEntries.length;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[92vh] overflow-hidden text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ━━━━━━━━━━━━━━━━━━━━ MODAL HEADER ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="px-4 py-3 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <img
              src={CHATZO_LOGO_URL}
              alt="Chatzo"
              className="w-9 h-9 rounded-2xl object-cover shadow-md shadow-indigo-500/20 border border-indigo-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <h2 className="text-sm font-black tracking-wide text-[#0F172A] truncate">
                  Master Admin Console
                </h2>
                <OfficialRoleTagBadge role="superadmin" size="sm" />
              </div>
              <p className="text-[10px] text-[#64748B] font-mono tabular-nums truncate">
                Operator ID: {adminChatzoId} • com.chatzo.app
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close Master Admin Console"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ WORKSPACE SWITCHER ━━━━━━━━━━━━━━━━━━━━ */}
        <div
          className={`px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] grid ${
            isOfficialMasterDiamondAdmin ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
          } gap-1.5 shrink-0`}
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveWorkspace('roles');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
              activeWorkspace === 'roles'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-md shadow-indigo-500/20'
                : 'bg-white hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>Roles</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveWorkspace('vault');
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
              activeWorkspace === 'vault'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-md shadow-indigo-500/20'
                : 'bg-white hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Frames &amp; Entry</span>
          </button>

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('diamonds');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'diamonds'
                  ? 'bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 text-white shadow-md shadow-sky-500/25'
                  : 'bg-white hover:bg-sky-50 text-sky-700 hover:text-sky-900 border border-sky-200'
              }`}
            >
              <Gem className="w-3.5 h-3.5 shrink-0" />
              <span>Diamond Grant</span>
            </button>
          )}

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('recharges');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'recharges'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25'
                  : 'bg-white hover:bg-emerald-50 text-emerald-700 hover:text-emerald-900 border border-emerald-200'
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5 shrink-0" />
              <span>Paid UPI</span>
              {pendingRechargeCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black tabular-nums">
                  {pendingRechargeCount}
                </span>
              )}
            </button>
          )}

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('user_ids');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'user_ids'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25'
                  : 'bg-white hover:bg-amber-50 text-amber-800 hover:text-amber-950 border border-amber-200'
              }`}
            >
              <Hash className="w-3.5 h-3.5 shrink-0" />
              <span>User IDs</span>
            </button>
          )}

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('gift_splits');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'gift_splits'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/25'
                  : 'bg-white hover:bg-purple-50 text-purple-800 hover:text-purple-950 border border-purple-200'
              }`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Gift Splits</span>
            </button>
          )}

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('referrals');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'referrals'
                  ? 'bg-gradient-to-r from-[#281450] via-[#3A1B73] to-amber-500 text-white shadow-md shadow-purple-500/25'
                  : 'bg-white hover:bg-amber-50 text-amber-800 hover:text-amber-950 border border-amber-200'
              }`}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>Referrals</span>
            </button>
          )}

          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('broadcast');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'broadcast'
                  ? 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white shadow-md shadow-fuchsia-500/25'
                  : 'bg-white hover:bg-fuchsia-50 text-fuchsia-800 hover:text-fuchsia-950 border border-fuchsia-200'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>Broadcast</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('win_control');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'win_control'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/25'
                  : 'bg-white hover:bg-emerald-50 text-emerald-800 hover:text-emerald-950 border border-emerald-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>Win Control</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('events');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'events'
                  ? 'bg-gradient-to-r from-amber-500 via-fuchsia-600 to-purple-700 text-white shadow-md shadow-purple-500/25'
                  : 'bg-white hover:bg-amber-50 text-purple-900 hover:text-purple-950 border border-amber-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Events</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('team_approvals');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'team_approvals'
                  ? 'bg-gradient-to-r from-[#0F2152] via-[#1B3A8A] to-[#D4941A] text-white shadow-md'
                  : 'bg-white hover:bg-amber-50 text-[#0F2152] hover:text-[#0F2152] border border-amber-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
              <span>Team Approvals</span>
              {pendingTeamApprovalsCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black tabular-nums">
                  {pendingTeamApprovalsCount}
                </span>
              )}
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('house_margin');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'house_margin'
                  ? 'bg-gradient-to-r from-[#0F2152] via-[#1B3A8A] to-[#D4941A] text-white shadow-md'
                  : 'bg-white hover:bg-amber-50 text-[#0F2152] hover:text-[#0F2152] border border-amber-300'
              }`}
            >
              <Gem className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
              <span>House Margin</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('agency');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'agency'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md'
                  : 'bg-white hover:bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>Agency Mgmt</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('agency_quota');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'agency_quota'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md'
                  : 'bg-white hover:bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <Coins className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>Agency Quota</span>
            </button>
          )}
          {isOfficialMasterDiamondAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('audit_logs');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'audit_logs'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                  : 'bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-300'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
              <span>Audit Logs</span>
            </button>
          )}
          {isStrictMaster78350001 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('gift_add_studio');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'gift_add_studio'
                  ? 'bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] text-white shadow-md border border-amber-300/60'
                  : 'bg-white hover:bg-purple-50 text-[#4C1D95] border border-amber-300'
              }`}
            >
              <Gift className={`w-3.5 h-3.5 shrink-0 ${activeWorkspace === 'gift_add_studio' ? 'text-amber-200' : 'text-amber-600'}`} />
              <span>Gift Add Studio</span>
            </button>
          )}
          {isStrictMaster78350001 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('frame_studio');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'frame_studio'
                  ? 'bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] text-white shadow-md border border-amber-300/60'
                  : 'bg-white hover:bg-purple-50 text-[#4C1D95] border border-amber-300'
              }`}
            >
              <Frame className={`w-3.5 h-3.5 shrink-0 ${activeWorkspace === 'frame_studio' ? 'text-amber-200' : 'text-amber-600'}`} />
              <span>Frame Studio</span>
            </button>
          )}
          {isStrictMaster78350001 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveWorkspace('entry_studio');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1 transition cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'entry_studio'
                  ? 'bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] text-white shadow-md border border-amber-300/60'
                  : 'bg-white hover:bg-purple-50 text-[#4C1D95] border border-amber-300'
              }`}
            >
              <Clapperboard className={`w-3.5 h-3.5 shrink-0 ${activeWorkspace === 'entry_studio' ? 'text-amber-200' : 'text-amber-600'}`} />
              <span>Entry Studio</span>
            </button>
          )}
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ SCROLLABLE BODY ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4 bg-[#F8FAFC]">
          {/* 1. USER SEARCH BY 8-DIGIT CHATZO ID (Roles & Vault Workspaces) */}
          {activeWorkspace !== 'diamonds' &&
            activeWorkspace !== 'gift_add_studio' &&
            activeWorkspace !== 'frame_studio' &&
            activeWorkspace !== 'entry_studio' &&
            activeWorkspace !== 'gift_splits' &&
            activeWorkspace !== 'referrals' &&
            activeWorkspace !== 'recharges' &&
            activeWorkspace !== 'user_ids' &&
            activeWorkspace !== 'broadcast' &&
            activeWorkspace !== 'win_control' &&
            activeWorkspace !== 'events' &&
            activeWorkspace !== 'team_approvals' &&
            activeWorkspace !== 'house_margin' &&
            activeWorkspace !== 'agency' &&
            activeWorkspace !== 'agency_quota' &&
            activeWorkspace !== 'audit_logs' && (
          <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                <Search className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
                <span>Lookup User by 8-Digit Chatzo ID</span>
              </label>
              <span className="text-[9.5px] font-mono text-[#64748B] tabular-nums shrink-0">
                e.g. 7835XXXX
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearchUser();
              }}
              className="flex items-center space-x-2"
            >
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={searchIdInput}
                  onChange={(e) => setSearchIdInput(e.target.value)}
                  placeholder="Enter 8-digit ID (e.g. 78350001)"
                  maxLength={24}
                  className="w-full pl-3 pr-8 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-mono font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none transition tabular-nums"
                />
                {searchIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchIdInput('');
                      setSearchError(null);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isSearching}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-md shadow-indigo-500/20 active:scale-95 transition cursor-pointer disabled:opacity-50 flex items-center space-x-1.5 shrink-0 whitespace-nowrap"
              >
                {isSearching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>Search</span>
              </button>
            </form>

            {/* Quick 8-Digit ID Lookup Chips & Active Target Indicator */}
            <div className="pt-0.5 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {quickLookupDirectory.map((dirUser) => {
                  const idStr = dirUser.uniqueId || '78350001';
                  const isCurrentSelected = targetUniqueId === idStr;
                  return (
                    <button
                      key={dirUser.id}
                      type="button"
                      onClick={() => {
                        setSearchIdInput(idStr);
                        handleSearchUser(idStr);
                      }}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-bold shrink-0 transition cursor-pointer flex items-center space-x-1 tabular-nums ${
                        isCurrentSelected
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <span>{idStr}</span>
                      <span className="text-[9px] text-[#64748B] font-sans truncate max-w-[70px]">
                        (Self)
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeWorkspace === 'vault' && (
                <div className="text-[10px] text-[#475569] flex items-center space-x-1.5 min-w-0">
                  <span className="text-[#64748B]">Target:</span>
                  <span className="font-bold text-indigo-700 truncate max-w-[110px]">
                    {targetVaultUser.name}
                  </span>
                  <span className="font-mono text-[#64748B] tabular-nums">
                    ({targetUniqueId})
                  </span>
                </div>
              )}
            </div>

            {/* Non-existent user ID error banner */}
            {searchError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-[11px]">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}
          </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE C: OFFICIAL DIAMOND GRANT / FREE SHARE (ID 78350001)*/}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'diamonds' && isOfficialMasterDiamondAdmin && (
            <OfficialDiamondGrantSection
              currentUser={currentUser}
              onSyncSelfDiamonds={(nextDiamonds) => {
                updateUser({ diamonds: nextDiamonds });
              }}
              showToast={showToast}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE D: PAID UPI RECHARGE APPROVALS (ID 78350001 ONLY)  */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'recharges' && isOfficialMasterDiamondAdmin && (
            <AdminPaidRechargeRequestsSection
              currentUser={currentUser}
              showToast={showToast}
              onPendingCountChange={setPendingRechargeCount}
            />
          )}

          {activeWorkspace === 'agency' && isOfficialMasterDiamondAdmin && (
            <AdminRechargeAgencySection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {activeWorkspace === 'agency_quota' && isOfficialMasterDiamondAdmin && (
            <AdminAgencyQuotaSection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {activeWorkspace === 'audit_logs' && isOfficialMasterDiamondAdmin && (
            <AdminAuditLogsSection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE E: 8-DIGIT USER ID & DUPLICATE MANAGER (78350001)  */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'user_ids' && isOfficialMasterDiamondAdmin && (
            <AdminUserIdManagerSection currentUser={currentUser} showToast={showToast} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE F: OFFICIAL GLOBAL BROADCAST (ID 78350001 ONLY)    */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'broadcast' && isOfficialMasterDiamondAdmin && (
            <OfficialGlobalBroadcastSection currentUser={currentUser} showToast={showToast} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE G: GIFT DIAMOND SPLITS AUDIT (ID 78350001 ONLY)    */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'gift_splits' && isOfficialMasterDiamondAdmin && (
            <AdminGiftTransactionsSection currentUser={currentUser} showToast={showToast} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE H: HOST & OFFICIAL REFERRALS (ID 78350001 ONLY)    */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'referrals' && isOfficialMasterDiamondAdmin && (
            <AdminReferralCommissionsSection currentUser={currentUser} showToast={showToast} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE I: LIVE GAME WINNING CONTROLLER (ID 78350001 ONLY) */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'win_control' && isOfficialMasterDiamondAdmin && (
            <AdminGameWinControlSection currentUser={currentUser} showToast={showToast} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE J: MASTER EVENT BUILDER & CAMPAIGNS (78350001)     */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'events' && isOfficialMasterDiamondAdmin && (
            <AdminMasterEventBuilderSection
              currentUser={currentUser}
              showToast={showToast}
              onPreviewCampaign={(evt) => setPreviewEventCampaign(evt)}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE K1.5: GIFT ADD STUDIO (STRICTLY ID 78350001 ONLY)  */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'gift_add_studio' && isStrictMaster78350001 && (
            <AdminGiftAddStudioSection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE K1.8: FRAME STUDIO (STRICTLY ID 78350001 ONLY)     */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'frame_studio' && isStrictMaster78350001 && (
            <AdminFrameStudioSection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE K2: ENTRY STUDIO (STRICTLY ID 78350001 ONLY)       */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'entry_studio' && isStrictMaster78350001 && (
            <AdminEntryStudioSection
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE L: TOURNAMENT TEAM APPROVALS (ID 78350001 ONLY)    */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'team_approvals' && isOfficialMasterDiamondAdmin && (
            <AdminTournamentTeamApprovalsSection currentUser={currentUser} />
          )}

          {activeWorkspace === 'house_margin' && isOfficialMasterDiamondAdmin && (
            <AdminHouseMarginCard currentUser={currentUser} />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE A: ROLES & PERMISSIONS                             */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'roles' && (
            <>
              {foundUser ? (
                <div className="space-y-3.5 animate-in fade-in duration-150">
                  {/* User Preview Card */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="relative shrink-0 p-1 rounded-2xl bg-slate-900">
                        <AvatarWithFrame
                          avatarUrl={foundUser.avatar}
                          name={foundUser.name}
                          officialRole={selectedRole}
                          frameId={
                            selectedRole === 'user'
                              ? ''
                              : OFFICIAL_ROLE_FRAMES[selectedRole]?.frameId
                          }
                          size="lg"
                          showBadge={false}
                        />
                        {isOfficialVerified && (
                          <span
                            className="absolute bottom-0.5 right-0.5 z-30 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center border border-white shadow-xs"
                            title="Official Verified Account"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <h3 className="text-sm font-black text-[#0F172A] truncate">
                            {foundUser.name}
                          </h3>
                          <span className="text-[10px] font-bold text-indigo-700 tabular-nums">
                            Lv.{foundUser.level || 1}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1.5 mt-1 flex-wrap gap-y-1">
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-[10.5px] font-mono font-bold text-amber-800 tabular-nums">
                            ID: {foundUser.uniqueId || '78350001'}
                          </span>

                          <OfficialRoleTagBadge
                            role={selectedRole}
                            email={foundUser.email}
                            uniqueId={selectedRole === 'user' ? undefined : foundUser.uniqueId}
                            size="sm"
                            showRegularUser={true}
                          />
                        </div>

                        {foundUser.assignedBy && (
                          <p className="text-[9.5px] text-[#64748B] mt-1 font-mono tabular-nums">
                            Last Assigned By: ID {foundUser.assignedBy}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ROLE SELECTOR DROPDOWN */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="chatzo-official-role-select"
                        className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5"
                      >
                        <Crown className="w-3.5 h-3.5 text-amber-500" />
                        <span>Assign Official Role</span>
                      </label>
                      <span className="text-[10px] text-indigo-600 font-semibold">
                        Auto-fills presets
                      </span>
                    </div>

                    <select
                      id="chatzo-official-role-select"
                      value={selectedRole}
                      onChange={(e) => handleSelectRole(e.target.value as OfficialUserRole)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-bold text-[#0F172A] outline-none cursor-pointer transition"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <p className="text-[10.5px] text-[#475569] bg-[#F8FAFC] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
                      {ROLE_OPTIONS.find((r) => r.value === selectedRole)?.description}
                    </p>

                    {/* Live Real-Time Role Tags Selector (All 7 Official Roles) */}
                    <div className="pt-2 space-y-2 border-t border-[#E2E8F0]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-[#0F172A] uppercase tracking-wider">
                          Live Profile &amp; Chat Role Tag
                        </span>
                        <span className="text-[9.5px] text-emerald-600 font-bold">
                          Real-Time Active
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ROLE_OPTIONS.map((opt) => {
                          const isSelectedTag = selectedRole === opt.value;
                          return (
                            <button
                              key={`tag-pick-${opt.value}`}
                              type="button"
                              onClick={() => handleSelectRole(opt.value)}
                              className={`relative px-2 py-2 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                                isSelectedTag
                                  ? 'bg-indigo-50/90 border-[#6366F1] ring-1 ring-indigo-300 shadow-xs'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                              }`}
                            >
                              {isSelectedTag && (
                                <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[#6366F1] text-white flex items-center justify-center">
                                  <Check className="w-2 h-2 stroke-[3]" />
                                </span>
                              )}
                              <OfficialRoleTagBadge
                                role={opt.value}
                                size="sm"
                                showRegularUser={true}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live Animated Official Role Avatar Frames Selector */}
                    <div className="pt-2 space-y-2 border-t border-[#E2E8F0]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1">
                          <Sparkles className="w-3 h-3 text-[#6366F1]" />
                          <span>Official Role Avatar Frames</span>
                        </span>
                        <span className="text-[9.5px] text-[#64748B]">
                          Tap to preview &amp; assign
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {OFFICIAL_ROLE_FRAME_LIST.map((frameCfg) => {
                          const isSelectedFrame = selectedRole === frameCfg.role;
                          return (
                            <button
                              key={frameCfg.role}
                              type="button"
                              onClick={() => handleSelectRole(frameCfg.role)}
                              className={`relative p-2 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center space-y-1.5 ${
                                isSelectedFrame
                                  ? 'bg-indigo-50/90 border-[#6366F1] shadow-sm'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300 hover:bg-indigo-50/40'
                              }`}
                            >
                              {isSelectedFrame && (
                                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#6366F1] text-white flex items-center justify-center shadow-xs z-20">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                              <div className="p-1.5 rounded-xl bg-slate-900">
                                <AvatarWithFrame
                                  avatarUrl={foundUser.avatar}
                                  name={foundUser.name}
                                  officialRole={frameCfg.role}
                                  frameId={frameCfg.frameId}
                                  size="md"
                                  showBadge={false}
                                />
                              </div>
                              <div className="text-[10px] font-black leading-tight text-[#0F172A]">
                                {frameCfg.shortLabel}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Assigned Official Room Entry Animation */}
                      {previewTargetEntry && (
                        <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="text-lg shrink-0">{previewTargetEntry.icon}</span>
                            <div className="min-w-0">
                              <div className="text-[10.5px] font-black text-[#0F172A] truncate">
                                {previewTargetEntry.title}
                              </div>
                              <div className="text-[9.5px] text-amber-800 truncate">
                                Auto-plays when entering any chatroom
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handlePreviewRoleEntryEffect}
                            className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wide shrink-0 shadow-sm active:scale-95 transition cursor-pointer whitespace-nowrap"
                          >
                            Preview
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Official Verification Badge Toggle */}
                    <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                      <div>
                        <span className="text-xs font-bold text-[#0F172A] flex items-center space-x-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>Official Verified Status (isOfficialVerified)</span>
                        </span>
                        <span className="text-[10px] text-[#64748B] block">
                          Grants official verification badge on profile &amp; room seats
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOfficialVerified}
                        onClick={() => {
                          soundEngine.playClick();
                          setIsOfficialVerified((prev) => !prev);
                        }}
                        className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
                          isOfficialVerified ? 'bg-[#6366F1] justify-end' : 'bg-slate-300 justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-md" />
                      </button>
                    </div>
                  </div>

                  {/* GRANULAR PERMISSION TOGGLES */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-cyan-600" />
                        <span>Granular Permission Toggles</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectRole(selectedRole)}
                        className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1 cursor-pointer whitespace-nowrap"
                        title="Reset permissions to selected role preset"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Reset Preset</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {PERMISSION_ITEMS.map((perm) => {
                        const isChecked = Boolean(permissions[perm.key]);
                        const isCoinLocked =
                          perm.superAdminLocked &&
                          selectedRole !== 'superadmin' &&
                          !unlockCoinToggleForNonSuper;

                        return (
                          <div
                            key={perm.key}
                            className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2.5 ${
                              isChecked
                                ? 'bg-indigo-50/70 border-indigo-200'
                                : 'bg-[#F8FAFC] border-[#E2E8F0]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center space-x-1.5 flex-wrap">
                                <span className="text-xs font-bold text-[#0F172A]">{perm.title}</span>
                                <code className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-[#E2E8F0]">
                                  {perm.code}
                                </code>
                                {perm.superAdminLocked && selectedRole !== 'superadmin' && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-[8.5px] font-black text-amber-800 inline-flex items-center space-x-0.5">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>SUPERADMIN LOCKED</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-[#64748B] mt-0.5 leading-snug">
                                {perm.description}
                              </p>
                            </div>

                            <div className="flex items-center space-x-1.5 shrink-0">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isChecked}
                                disabled={isCoinLocked}
                                onClick={() => handleTogglePermission(perm.key)}
                                className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                                  isCoinLocked
                                    ? 'bg-slate-200 opacity-60 cursor-not-allowed justify-start'
                                    : isChecked
                                    ? 'bg-[#10B981] cursor-pointer justify-end'
                                    : 'bg-slate-300 cursor-pointer justify-start'
                                }`}
                              >
                                <span className="w-5 h-5 rounded-full bg-white shadow-md flex items-center justify-center">
                                  {isCoinLocked ? (
                                    <Lock className="w-3 h-3 text-slate-600" />
                                  ) : isChecked ? (
                                    <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                                  ) : null}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SAVE / SYNC TO FIRESTORE BUTTON */}
                  <button
                    type="button"
                    onClick={handleSaveRoleAndPermissions}
                    disabled={isSaving}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-500/25 active:scale-98 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Syncing to Firestore users/{foundUser.id}...</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-4 h-4 stroke-[2.5]" />
                        <span>Save Role &amp; Permissions to Firestore</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>Official Role Avatar Frames</span>
                      </span>
                      <span className="text-[9.5px] text-[#64748B]">
                        Auto-assigned with role
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {OFFICIAL_ROLE_FRAME_LIST.map((frameCfg) => (
                        <div
                          key={frameCfg.role}
                          className="p-2 rounded-2xl border bg-[#F8FAFC] border-[#E2E8F0] flex flex-col items-center justify-center space-y-1.5"
                        >
                          <div className="p-1.5 rounded-xl bg-slate-900">
                            <AvatarWithFrame
                              avatarUrl={currentUser.avatar}
                              name={currentUser.name}
                              officialRole={frameCfg.role}
                              frameId={frameCfg.frameId}
                              size="md"
                              showBadge={false}
                            />
                          </div>
                          <span className="text-[10px] font-black leading-tight text-[#0F172A]">
                            {frameCfg.shortLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="py-5 px-4 rounded-2xl bg-white border border-dashed border-indigo-200 text-center space-y-1.5">
                    <Shield className="w-6 h-6 text-[#6366F1] mx-auto" />
                    <p className="text-xs font-bold text-[#0F172A]">
                      Search an 8-digit Chatzo ID above to assign roles &amp; permissions
                    </p>
                    <p className="text-[10.5px] text-[#64748B] max-w-xs mx-auto">
                      Or switch to <strong className="text-indigo-700">Frames &amp; Entry</strong> above to send any Avatar Frame or Entry Effect directly.
                    </p>
                  </div>
                </div>
              )}

              {/* FIRESTORE SECURITY RULES INSPECTOR */}
              <div className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowRulesPanel((prev) => !prev);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] transition cursor-pointer"
                >
                  <div className="flex items-center space-x-2">
                    <Code2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-[11px] font-bold text-[#0F172A]">
                      Firestore Security Rules (Super Admin RBAC Guard)
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-indigo-600 shrink-0">
                    {showRulesPanel ? 'Hide Rules' : 'View Rules'}
                  </span>
                </button>

                {showRulesPanel && (
                  <div className="p-3 border-t border-[#E2E8F0] space-y-2 bg-[#F8FAFC]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#64748B]">
                        Enforces <code className="text-indigo-700 font-bold">role == 'superadmin'</code> on RBAC mutations
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(FIRESTORE_RBAC_SECURITY_RULES_SNIPPET);
                          showToast('Firestore Security Rules copied to clipboard!', 'success');
                        }}
                        className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-bold flex items-center space-x-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Rules</span>
                      </button>
                    </div>
                    <pre className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[9.5px] font-mono text-emerald-300 overflow-x-auto max-h-48 leading-relaxed select-text">
                      {FIRESTORE_RBAC_SECURITY_RULES_SNIPPET}
                    </pre>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* WORKSPACE B: FRAMES & ENTRY MASTER VAULT (ID 78350001)       */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {activeWorkspace === 'vault' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              {/* Sub-tab Switcher (Avatar Frame vs Entry) + Duration Picker */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1 gap-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setVaultSubTab('frames');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
                      vaultSubTab === 'frames'
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    Avatar Frame ({activeFrameCountText})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setVaultSubTab('entries');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
                      vaultSubTab === 'entries'
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    Entry ({activeEntryCountText})
                  </button>
                </div>

                {/* Duration selector */}
                <div className="inline-flex items-center space-x-1 rounded-xl bg-white border border-[#E2E8F0] px-2.5 py-1.5 shadow-xs">
                  <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                  <select
                    aria-label="Grant duration"
                    value={grantDuration}
                    onChange={(e) => setGrantDuration(e.target.value as GrantDurationOption)}
                    className="bg-transparent text-[11px] font-bold text-[#0F172A] outline-none cursor-pointer"
                  >
                    <option value="permanent">Permanent</option>
                    <option value="30">30 Days</option>
                    <option value="7">7 Days</option>
                  </select>
                </div>
              </div>

              {/* ── AVATAR FRAME VAULT ── */}
              {vaultSubTab === 'frames' && selectedVaultFrame && (
                <div className="space-y-3">
                  {/* Live DP Preview & Gift Dock */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
                    <div className="flex items-center gap-3.5">
                      <div className="shrink-0 p-2 rounded-2xl bg-slate-900">
                        <AvatarWithFrame
                          avatarUrl={targetVaultUser.avatar}
                          name={targetVaultUser.name}
                          frameId={selectedVaultFrame.id}
                          officialRole={selectedVaultFrame.officialRole ?? 'user'}
                          frameItem={selectedVaultFrame.catalogFrame}
                          size="xl"
                          showBadge={false}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          {formatFrameSourceLabel(selectedVaultFrame.sourceGroup)} · {selectedVaultFrame.rarity}
                          {selectedVaultFrame.badgeText ? ` · ${selectedVaultFrame.badgeText}` : ''}
                        </div>
                        <h3 className="text-sm font-black text-[#0F172A] leading-tight truncate">
                          {selectedVaultFrame.name}
                        </h3>
                        <p className="text-[11px] text-[#475569] truncate">
                          {selectedVaultFrame.subtitle}
                        </p>
                        <div className="text-[10px] text-[#64748B] font-mono tabular-nums truncate">
                          Recipient: {targetVaultUser.name} · ID {targetUniqueId}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={grantingAssetKey !== null}
                        onClick={() =>
                          handleGrantVaultAsset({
                            assetType: 'avatar-frame',
                            assetId: selectedVaultFrame.id,
                            assetName: selectedVaultFrame.name,
                            assetImageUrl: selectedVaultFrame.imageUrl,
                            assetVideoUrl: selectedVaultFrame.videoUrl,
                            equipImmediately: true,
                          })
                        }
                        className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-500/20 active:scale-98 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {grantingAssetKey === `avatar-frame:${selectedVaultFrame.id}:equip` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Send className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">Send &amp; Equip to {targetUniqueId}</span>
                      </button>

                      <button
                        type="button"
                        disabled={grantingAssetKey !== null}
                        onClick={() =>
                          handleGrantVaultAsset({
                            assetType: 'avatar-frame',
                            assetId: selectedVaultFrame.id,
                            assetName: selectedVaultFrame.name,
                            assetImageUrl: selectedVaultFrame.imageUrl,
                            assetVideoUrl: selectedVaultFrame.videoUrl,
                            equipImmediately: false,
                          })
                        }
                        className="py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center justify-center space-x-1.5 active:scale-98 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {grantingAssetKey === `avatar-frame:${selectedVaultFrame.id}:bag` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <PackagePlus className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>Unlock in Flo Bag</span>
                      </button>
                    </div>
                  </div>

                  {/* Frame Search & Filter Bar */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={frameSearchQuery}
                        onChange={(e) => setFrameSearchQuery(e.target.value)}
                        placeholder="Filter frames by name, #01..#56, or ID..."
                        className="w-full pl-8 pr-8 py-2 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#6366F1] text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none transition"
                      />
                      {frameSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setFrameSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          aria-label="Clear frame filter"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {(
                        [
                          { id: 'all', label: `All (${allVaultFrames.length})` },
                          { id: 'video-vault', label: 'Video Vault (56)' },
                          { id: 'vip-store', label: 'VIP & Store' },
                        ] as { id: FrameFilterCategory; label: string }[]
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setFrameCategory(cat.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 transition cursor-pointer tabular-nums ${
                            frameCategory === cat.id
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                              : 'bg-white hover:bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* All Avatar Frames Grid */}
                  {filteredVaultFrames.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#64748B] rounded-2xl bg-white border border-[#E2E8F0]">
                      No avatar frames matched "{frameSearchQuery}".
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5">
                      {filteredVaultFrames.map((item) => {
                        const isSelected = selectedVaultFrame.id === item.id;
                        const isCurrentlyEquipped =
                          targetVaultUser.activeAvatarFrame === item.id ||
                          targetVaultUser.avatarFrame === item.id;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedVaultFrameId(item.id);
                            }}
                            className={`relative p-2 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-between space-y-1.5 ${
                              isSelected
                                ? 'bg-indigo-50/90 border-[#6366F1] shadow-md'
                                : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                            }`}
                          >
                            {isCurrentlyEquipped && (
                              <span
                                className="absolute top-1.5 right-1.5 z-20 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow"
                                title="Equipped by target user"
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}

                            <div className="p-1.5 rounded-xl bg-slate-900 flex items-center justify-center">
                              <AvatarWithFrame
                                avatarUrl={targetVaultUser.avatar}
                                name={targetVaultUser.name}
                                frameId={item.id}
                                officialRole={item.officialRole ?? 'user'}
                                frameItem={item.catalogFrame}
                                size="md"
                                showBadge={false}
                              />
                            </div>

                            <div className="w-full min-w-0">
                              <div className="text-[10.5px] font-black text-[#0F172A] leading-tight line-clamp-1">
                                {item.name}
                              </div>
                              <div className="text-[9px] text-[#64748B] truncate tabular-nums">
                                {item.badgeText || formatFrameSourceLabel(item.sourceGroup)} · {item.rarity}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── ENTRY EFFECTS VAULT ── */}
              {vaultSubTab === 'entries' && (
                <div className="space-y-3">
                  {/* Search & Filter Bar */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={entrySearchQuery}
                        onChange={(e) => setEntrySearchQuery(e.target.value)}
                        placeholder="Filter entries (Corvette, Fire Lion, Empress, Cheetah, Helicopter, Superbike...)"
                        className="w-full pl-8 pr-8 py-2 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#6366F1] text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none transition"
                      />
                      {entrySearchQuery && (
                        <button
                          type="button"
                          onClick={() => setEntrySearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          aria-label="Clear entry filter"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {(
                        [
                          { id: 'all', label: `All (${allVaultEntries.length})` },
                          { id: 'vehicles', label: 'Vehicles & Bikes' },
                          { id: 'phoenix', label: 'Fire & Flame' },
                          { id: 'royalty', label: 'Lions & Royalty' },
                        ] as { id: EntryFilterCategory; label: string }[]
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setEntryCategory(cat.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 transition cursor-pointer tabular-nums ${
                            entryCategory === cat.id
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                              : 'bg-white hover:bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* All Entry Effects List */}
                  {filteredVaultEntries.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#64748B] rounded-2xl bg-white border border-[#E2E8F0]">
                      No entry effects matched "{entrySearchQuery}".
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredVaultEntries.map((entry) => {
                        const isEquipped =
                          targetVaultUser.activeEntryEffect === entry.id ||
                          targetVaultUser.entranceEffect === entry.id;
                        const isSendingThis =
                          grantingAssetKey === `entrance-effect:${entry.id}:equip`;
                        const isBaggingThis =
                          grantingAssetKey === `entrance-effect:${entry.id}:bag`;

                        return (
                          <div
                            key={entry.id}
                            className={`p-3 rounded-2xl border transition space-y-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                              isEquipped
                                ? 'bg-indigo-50/70 border-[#6366F1]'
                                : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-start space-x-2.5 min-w-0">
                                <div className="relative w-14 h-16 rounded-xl overflow-hidden bg-slate-900 border border-[#E2E8F0] shadow-xs shrink-0">
                                  <video
                                    src={`${entry.videoUrl}#t=0.5`}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    preload="auto"
                                    className="w-full h-full object-cover pointer-events-none"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center space-x-1.5">
                                    <h4 className="text-xs font-black text-[#0F172A] truncate">
                                      {entry.name}
                                    </h4>
                                    {isEquipped && (
                                      <span className="text-[9.5px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded shrink-0">
                                        Equipped
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-indigo-700 font-semibold truncate tabular-nums">
                                    {formatEntrySourceLabel(entry.sourceGroup)} · {entry.rarity}
                                    {entry.maxDurationSec ? ` · ${entry.maxDurationSec}s` : ''}
                                  </div>
                                  <p className="text-[10.5px] text-[#64748B] mt-0.5 leading-snug line-clamp-2">
                                    {entry.description}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handlePreviewVaultEntry(entry)}
                                className="px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[11px] font-bold flex items-center space-x-1 transition cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Play className="w-3 h-3 fill-current text-[#6366F1]" />
                                <span>Preview</span>
                              </button>

                              <button
                                type="button"
                                disabled={grantingAssetKey !== null}
                                onClick={() =>
                                  handleGrantVaultAsset({
                                    assetType: 'entrance-effect',
                                    assetId: entry.id,
                                    assetName: entry.name,
                                    assetVideoUrl: entry.videoUrl,
                                    equipImmediately: true,
                                  })
                                }
                                className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[11px] font-black flex items-center justify-center space-x-1.5 shadow-sm active:scale-98 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                {isSendingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                ) : (
                                  <Send className="w-3 h-3 shrink-0" />
                                )}
                                <span className="truncate">
                                  Send &amp; Equip to {targetUniqueId}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={grantingAssetKey !== null}
                                onClick={() =>
                                  handleGrantVaultAsset({
                                    assetType: 'entrance-effect',
                                    assetId: entry.id,
                                    assetName: entry.name,
                                    assetVideoUrl: entry.videoUrl,
                                    equipImmediately: false,
                                  })
                                }
                                title="Unlock in user's Flo Bag without changing equipped entry"
                                className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-bold flex items-center space-x-1 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                {isBaggingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <PackagePlus className="w-3.5 h-3.5" />
                                )}
                                <span>Bag</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Overlay for Role & Vault Room Entry */}
      {previewEntrance && (
        <div onClick={(e) => e.stopPropagation()}>
          <VipEntranceOverlay
            entrance={previewEntrance}
            onDismiss={() => setPreviewEntrance(null)}
          />
        </div>
      )}

      {/* Live Preview of Dynamic Event Center from Master Admin Console */}
      {previewEventCampaign && (
        <div onClick={(e) => e.stopPropagation()}>
          <DynamicEventCenterModal
            isOpen={Boolean(previewEventCampaign)}
            onClose={() => setPreviewEventCampaign(null)}
            initialEventId={previewEventCampaign.id}
            previewCampaign={previewEventCampaign}
          />
        </div>
      )}
    </div>
  );
};
