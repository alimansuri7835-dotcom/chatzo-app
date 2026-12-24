import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Frame as FrameIcon,
  Loader2,
  Search,
  Send,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveEventOption,
  LookedUpUserForGrant,
  fetchActiveEventsForEntryGrant,
  lookupUserForEntryGrant,
} from '../../services/entryStudioService';
import {
  FrameGrantFilterType,
  FrameGrantLogItem,
  FrameStudioItem,
  createEventFrameGrant,
  grantFrameToSpecificUser,
  subscribeToFrameGrantLogs,
} from '../../services/frameStudioService';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface AssignFrameModalProps {
  frame: FrameStudioItem | null;
  onClose: () => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AssignFrameModal: React.FC<AssignFrameModalProps> = ({
  frame,
  onClose,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'user' | 'event'>('user');

  // Tab 1 — Specific User state
  const [userQuery, setUserQuery] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [foundUser, setFoundUser] = useState<LookedUpUserForGrant | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [userValidityDays, setUserValidityDays] = useState('30');
  const [autoEquip, setAutoEquip] = useState(true);
  const [isSendingUser, setIsSendingUser] = useState(false);

  // Tab 2 — Event / Batch state
  const [events, setEvents] = useState<ActiveEventOption[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [filterType, setFilterType] = useState<FrameGrantFilterType>('event_participants');
  const [selectedEventId, setSelectedEventId] = useState('');
  const [minVipLevel, setMinVipLevel] = useState('1');
  const [eventValidityDays, setEventValidityDays] = useState('30');
  const [isSendingEvent, setIsSendingEvent] = useState(false);

  // Granted Logs
  const [logs, setLogs] = useState<FrameGrantLogItem[]>([]);

  useEffect(() => {
    if (!frame) return;
    const defaultDays = String(frame.durationDays > 0 ? frame.durationDays : 30);
    setActiveTab('user');
    setUserQuery('');
    setFoundUser(null);
    setLookupError(null);
    setUserValidityDays(defaultDays);
    setAutoEquip(true);
    setEventValidityDays(defaultDays);
    setFilterType('event_participants');

    const unsubLogs = subscribeToFrameGrantLogs(frame.id, setLogs);

    setLoadingEvents(true);
    fetchActiveEventsForEntryGrant()
      .then((list) => {
        setEvents(list);
        if (list.length > 0) {
          setSelectedEventId(list[0].id);
        } else {
          setFilterType('all_active_users');
        }
      })
      .finally(() => setLoadingEvents(false));

    return () => unsubLogs();
  }, [frame?.id]);

  // Debounced live user lookup from Firestore `users`
  useEffect(() => {
    if (!frame || activeTab !== 'user') return;
    const trimmed = userQuery.trim();
    if (!trimmed) {
      setFoundUser(null);
      setLookupError(null);
      return;
    }

    let cancelled = false;
    setIsLookingUp(true);
    setLookupError(null);

    const timer = setTimeout(() => {
      lookupUserForEntryGrant(trimmed)
        .then((res) => {
          if (cancelled) return;
          if (res) {
            setFoundUser(res);
            setLookupError(null);
          } else {
            setFoundUser(null);
            setLookupError('No user found matching that 8-digit ID or UID.');
          }
        })
        .catch(() => {
          if (!cancelled) {
            setFoundUser(null);
            setLookupError('Failed to look up user in Firestore.');
          }
        })
        .finally(() => {
          if (!cancelled) setIsLookingUp(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [userQuery, frame?.id, activeTab]);

  if (!frame) return null;

  const handleSendToUser = async () => {
    if (!foundUser) {
      setLookupError('Please find a valid user first.');
      return;
    }
    const days = Number(userValidityDays);
    setIsSendingUser(true);
    try {
      await grantFrameToSpecificUser({
        frame,
        targetUser: foundUser,
        validityDays: Number.isFinite(days) && days > 0 ? days : frame.durationDays || 30,
        autoEquip,
      });
      soundEngine.playClick();
      showToast?.(
        `Sent "${frame.name}" to ${foundUser.name} (ID: ${foundUser.uniqueId})${
          autoEquip ? ' & auto-equipped' : ''
        }.`,
        'success'
      );
      setUserQuery('');
      setFoundUser(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Could not send frame to user.', 'error');
    } finally {
      setIsSendingUser(false);
    }
  };

  const handleSendToEvent = async () => {
    let targetEventId = 'all_active_users';
    let targetEventTitle = 'All Active Users';

    if (filterType === 'event_participants') {
      if (!selectedEventId) {
        showToast?.('Please select an active event.', 'error');
        return;
      }
      targetEventId = selectedEventId;
      targetEventTitle =
        events.find((e) => e.id === selectedEventId)?.title || selectedEventId;
    } else if (filterType === 'vip_min_level') {
      const vipNum = Math.max(0, Math.round(Number(minVipLevel || 1)));
      targetEventId = `vip_gte_${vipNum}`;
      targetEventTitle = `VIP Level >= ${vipNum}`;
    }

    const days = Number(eventValidityDays);
    setIsSendingEvent(true);
    try {
      await createEventFrameGrant({
        frame,
        eventId: targetEventId,
        eventTitle: targetEventTitle,
        filterType,
        minVipLevel: Number(minVipLevel || 1),
        validityDays: Number.isFinite(days) && days > 0 ? days : frame.durationDays || 30,
      });
      soundEngine.playClick();
      showToast?.(
        `Granted "${frame.name}" to ${targetEventTitle}.`,
        'success'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Could not save event frame grant.', 'error');
    } finally {
      setIsSendingEvent(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl bg-white border border-amber-300/70 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#6D28D9] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/50 flex items-center justify-center shrink-0">
              <FrameIcon className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-200 truncate">
                Send Frame
              </p>
              <p className="text-[10.5px] text-purple-100 truncate">
                {frame.name} • {frame.mediaType.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-purple-50 border border-purple-200">
            <button
              type="button"
              onClick={() => setActiveTab('user')}
              className={`py-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'user'
                  ? 'bg-gradient-to-r from-[#4C1D95] to-[#D97706] text-white shadow'
                  : 'text-[#2E1065] hover:bg-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Specific User</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('event')}
              className={`py-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeTab === 'event'
                  ? 'bg-gradient-to-r from-[#4C1D95] to-[#D97706] text-white shadow'
                  : 'text-[#2E1065] hover:bg-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Event / Batch</span>
            </button>
          </div>

          {activeTab === 'user' ? (
            <div className="space-y-3">
              {/* Live User ID / UID Lookup */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
                  <Search className="w-3.5 h-3.5 text-purple-600" />
                  <span>8-Digit User ID or Firebase UID</span>
                </label>
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="e.g. 78350002"
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/60"
                />
              </div>

              {isLookingUp && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-700">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Looking up user...</span>
                </div>
              )}

              {lookupError && !isLookingUp && (
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{lookupError}</span>
                </div>
              )}

              {foundUser && !isLookingUp && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                  <div className="w-12 h-12 flex items-center justify-center shrink-0 overflow-visible bg-transparent">
                    <AvatarWithFrame
                      avatarUrl={foundUser.avatar || DEFAULT_AVATAR_DATA_URI}
                      name={foundUser.name}
                      fixedDpSizePx={34}
                      studioFrame={frame}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-emerald-950 truncate">
                      {foundUser.name}
                    </p>
                    <p className="text-[10.5px] font-semibold text-emerald-700 truncate font-mono">
                      ID: {foundUser.uniqueId} • VIP {foundUser.vipLevel}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 items-center">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-purple-600" />
                    <span>Validity (days)</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={userValidityDays}
                    onChange={(e) => setUserValidityDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60"
                  />
                </div>

                <label className="flex items-center justify-between gap-2 p-2.5 mt-4 rounded-xl bg-purple-50/50 border border-purple-200 cursor-pointer select-none">
                  <span className="text-[11px] font-bold text-[#2E1065]">
                    Auto-Equip
                  </span>
                  <input
                    type="checkbox"
                    checked={autoEquip}
                    onChange={(e) => setAutoEquip(e.target.checked)}
                    className="w-4 h-4 accent-[#6D28D9] cursor-pointer"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={!foundUser || isSendingUser}
                onClick={handleSendToUser}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] hover:brightness-110 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                {isSendingUser ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-amber-200" />
                    <span>Send Frame to User</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#2E1065]">
                  Target Filter
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as FrameGrantFilterType)}
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 cursor-pointer"
                >
                  <option value="event_participants">Active Event Participants</option>
                  <option value="all_active_users">All Active Users</option>
                  <option value="vip_min_level">VIP Level &gt;= N</option>
                </select>
              </div>

              {filterType === 'event_participants' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#2E1065]">
                    Select Active Event
                  </label>
                  {loadingEvents ? (
                    <div className="text-[11px] font-semibold text-purple-700 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading events...</span>
                    </div>
                  ) : events.length === 0 ? (
                    <p className="text-[11px] text-slate-500 p-2 rounded-xl bg-slate-50 border border-slate-200">
                      No active events found in Firestore. Use &ldquo;All Active Users&rdquo; or &ldquo;VIP Level &gt;= N&rdquo;.
                    </p>
                  ) : (
                    <select
                      value={selectedEventId}
                      onChange={(e) => setSelectedEventId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 cursor-pointer"
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title} ({ev.source})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {filterType === 'vip_min_level' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#2E1065]">
                    Minimum VIP Level
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={minVipLevel}
                    onChange={(e) => setMinVipLevel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
                  <Clock className="w-3 h-3 text-purple-600" />
                  <span>Validity (days)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={eventValidityDays}
                  onChange={(e) => setEventValidityDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60"
                />
              </div>

              <button
                type="button"
                disabled={
                  isSendingEvent ||
                  (filterType === 'event_participants' && !selectedEventId)
                }
                onClick={handleSendToEvent}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] hover:brightness-110 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                {isSendingEvent ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Grant Rule...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>Send to Event</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Granted Logs */}
          <div className="pt-3 border-t border-purple-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-[#2E1065] uppercase tracking-wider">
                Granted Logs ({logs.length})
              </span>
              <span className="text-[10px] font-semibold text-amber-700">Live</span>
            </div>

            {logs.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-3 rounded-xl bg-purple-50/30 border border-dashed border-purple-200">
                No grants recorded for this frame yet.
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2 rounded-lg bg-purple-50/40 border border-purple-100 flex items-center justify-between gap-2 text-[10.5px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#2E1065] truncate">
                        {log.targetLabel}
                      </p>
                      <p className="text-slate-500">
                        {log.kind === 'direct'
                          ? `Direct${log.equipped ? ' • Equipped' : ''}`
                          : 'Event Rule'}
                        {log.expiresAtMs
                          ? ` • Exp ${new Date(log.expiresAtMs).toLocaleDateString()}`
                          : ''}
                      </p>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded font-black uppercase text-[9px] shrink-0 ${
                        log.kind === 'direct'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {log.kind}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
