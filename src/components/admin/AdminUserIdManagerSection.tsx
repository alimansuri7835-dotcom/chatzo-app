import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  AdminDuplicateIdGroup,
  AdminUserIdDirectoryEntry,
  changeUserUniqueIdByAdmin,
  repairDuplicateNimiIdTo78350005,
  scanUsersAndDuplicateIdsForAdmin,
} from '../../services/userService';
import { soundEngine } from '../../utils/soundEffects';

interface AdminUserIdManagerSectionProps {
  currentUser: {
    id: string;
    uniqueId?: string;
    email?: string;
  };
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminUserIdManagerSection: React.FC<AdminUserIdManagerSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const [users, setUsers] = useState<AdminUserIdDirectoryEntry[]>([]);
  const [duplicates, setDuplicates] = useState<AdminDuplicateIdGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [newIdInput, setNewIdInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadDirectory = async (runAutoFixFirst = false) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      if (runAutoFixFirst) {
        const mig = await repairDuplicateNimiIdTo78350005();
        if (mig.migrated) {
          showToast('Nimi ID automatically updated from 78350002 to 78350005', 'success');
        }
      }
      const res = await scanUsersAndDuplicateIdsForAdmin();
      setUsers(res.users);
      setDuplicates(res.duplicates);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Chatzo User IDs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory(true);
  }, []);

  const nextAvailableSuggestion = useMemo(() => {
    const used = new Set(users.map((u) => u.uniqueId));
    for (let seq = 2; seq <= 9999; seq++) {
      const candidate = `7835${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }
    return '78350099';
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.uniqueId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleStartEdit = (entry: AdminUserIdDirectoryEntry) => {
    soundEngine.playClick();
    setEditingUid(entry.uid);
    const isNimi = entry.name.trim().toLowerCase().startsWith('nimi');
    const is78350005Free = !users.some((u) => u.uniqueId === '78350005');
    setNewIdInput(isNimi && is78350005Free ? '78350005' : nextAvailableSuggestion);
    setErrorMsg(null);
  };

  const handleSaveNewId = async (entry: AdminUserIdDirectoryEntry) => {
    const clean = newIdInput.replace(/\D/g, '').trim();
    if (!/^7835\d{4}$/.test(clean)) {
      setErrorMsg('Enter a valid 8-digit ID starting with 7835 (e.g. 78350005).');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await changeUserUniqueIdByAdmin({
        adminUser: currentUser,
        targetUid: entry.uid,
        newUniqueId: clean,
      });
      soundEngine.playSuccess();
      showToast(
        `${res.targetName}'s ID updated: ${res.oldUniqueId || 'old'} → ${res.newUniqueId}`,
        'success'
      );
      setEditingUid(null);
      setNewIdInput('');
      await loadDirectory(false);
    } catch (err: any) {
      soundEngine.playError();
      setErrorMsg(err?.message || 'Could not update user ID.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyId = (id: string) => {
    if (!id) return;
    navigator.clipboard?.writeText(id).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  return (
    <div className="space-y-3.5">
      {/* Header summary & refresh */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <Hash className="w-4 h-4 text-indigo-600 shrink-0" />
            <h3 className="text-xs font-black text-[#0F172A] truncate">
              8-Digit Chatzo ID Manager
            </h3>
          </div>
          <p className="text-[10.5px] text-[#64748B] font-medium mt-0.5">
            Next free ID:{' '}
            <span className="font-mono font-black text-indigo-700 tabular-nums">
              {nextAvailableSuggestion}
            </span>{' '}
            • Total scanned: <span className="font-bold text-[#0F172A]">{users.length}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            loadDirectory(false);
          }}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[11px] font-bold flex items-center space-x-1 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-start space-x-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Duplicate IDs Alert Box */}
      {!isLoading && duplicates.length > 0 ? (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 space-y-2.5">
          <div className="flex items-center space-x-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs font-black">
              Duplicate 8-Digit IDs Detected ({duplicates.length})
            </span>
          </div>

          {duplicates.map((group) => (
            <div
              key={group.uniqueId}
              className="p-2.5 rounded-xl bg-white border border-amber-200 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-black text-amber-800">
                  Shared ID: {group.uniqueId}
                </span>
                <span className="text-[10px] font-bold text-amber-700">
                  {group.users.length} accounts
                </span>
              </div>

              <div className="space-y-1.5">
                {group.users.map((entry) => (
                  <div
                    key={entry.uid}
                    className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <img
                          src={entry.avatar}
                          alt={entry.name}
                          className="w-8 h-8 rounded-full object-cover border border-white shadow-sm shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#0F172A] truncate">
                            {entry.name}
                          </div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            Charisma: {entry.charisma.toLocaleString()} • UID: {entry.uid.slice(0, 8)}
                          </div>
                        </div>
                      </div>

                      {editingUid !== entry.uid && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-black cursor-pointer shrink-0"
                        >
                          Change ID
                        </button>
                      )}
                    </div>

                    {editingUid === entry.uid && (
                      <div className="flex items-center space-x-1.5 pt-1">
                        <input
                          type="text"
                          value={newIdInput}
                          onChange={(e) =>
                            setNewIdInput(e.target.value.replace(/\D/g, '').slice(0, 8))
                          }
                          placeholder="78350005"
                          maxLength={8}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-300 text-xs font-mono font-black text-[#0F172A] outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveNewId(entry)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => setEditingUid(null)}
                          className="px-2 py-1.5 rounded-lg bg-[#E2E8F0] text-[#475569] text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : !isLoading ? (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center space-x-2 text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-[11px] font-bold">
            No duplicate 8-digit IDs found. Every scanned user has a unique Chatzo ID.
          </span>
        </div>
      ) : null}

      {/* Search & Full User ID Directory */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by Name, 8-digit ID (e.g. 78350005), or email..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-medium text-[#0F172A] placeholder-[#94A3B8] outline-none"
          />
        </div>

        {isLoading ? (
          <div className="py-8 flex flex-col items-center justify-center text-[#64748B] space-y-2">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span className="text-xs font-semibold">Scanning Chatzo User IDs...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#64748B] font-medium">
            No users matched your search.
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
            {filteredUsers.map((entry) => {
              const isMaster = entry.uniqueId === '78350001';
              const isEditing = editingUid === entry.uid;
              return (
                <div
                  key={entry.uid}
                  className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <img
                        src={entry.avatar}
                        alt={entry.name}
                        className="w-9 h-9 rounded-full object-cover border border-white shadow-sm shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-black text-[#0F172A] truncate">
                            {entry.name}
                          </span>
                          {isMaster && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                              Master
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-1.5 mt-0.5">
                          <button
                            type="button"
                            onClick={() => handleCopyId(entry.uniqueId)}
                            className="inline-flex items-center space-x-1 text-[10.5px] font-mono font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer tabular-nums"
                          >
                            <span>ID: {entry.uniqueId || 'Unassigned'}</span>
                            {copiedId === entry.uniqueId ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 opacity-60" />
                            )}
                          </button>
                          <span className="text-[10px] text-[#94A3B8]">•</span>
                          <span className="text-[10px] text-[#64748B]">
                            Charisma {entry.charisma.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!isMaster && !isEditing && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(entry)}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-[#CBD5E1] hover:border-indigo-300 text-[#0F172A] hover:text-indigo-700 text-[10.5px] font-black transition cursor-pointer shrink-0"
                      >
                        Change ID
                      </button>
                    )}
                    {isMaster && (
                      <span className="text-[10px] font-bold text-amber-700 flex items-center space-x-1 shrink-0">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Locked</span>
                      </span>
                    )}
                  </div>

                  {isEditing && (
                    <div className="flex items-center space-x-1.5 pt-1 border-t border-[#E2E8F0]">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <input
                        type="text"
                        value={newIdInput}
                        onChange={(e) =>
                          setNewIdInput(e.target.value.replace(/\D/g, '').slice(0, 8))
                        }
                        placeholder="78350005"
                        maxLength={8}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-300 text-xs font-mono font-black text-[#0F172A] outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveNewId(entry)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setEditingUid(null)}
                        className="px-2 py-1.5 rounded-lg bg-[#E2E8F0] text-[#475569] text-[11px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
