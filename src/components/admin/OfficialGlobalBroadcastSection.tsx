import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Globe,
  Inbox,
  Loader2,
  Megaphone,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BROADCAST_CATEGORY_META,
  deleteOfficialBroadcastByAdmin,
  formatBroadcastTimestamp,
  isOfficialBroadcastAdmin,
  OfficialBroadcast,
  OfficialBroadcastCategory,
  OfficialBroadcastTarget,
  sendOfficialGlobalBroadcast,
  subscribeToOfficialBroadcasts,
} from '../../services/officialBroadcastService';
import { soundEngine } from '../../utils/soundEffects';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';

interface OfficialGlobalBroadcastSectionProps {
  currentUser: {
    id: string;
    uniqueId?: string;
    email?: string;
    name?: string;
  };
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_TEMPLATES: {
  label: string;
  category: OfficialBroadcastCategory;
  title: string;
  message: string;
}[] = [
  {
    label: '🎉 New Event',
    category: 'event',
    title: 'Mega Chatzo Event Live Now!',
    message:
      'Chatzo Official Mega Event shuru ho gaya hai! Abhi live chatrooms join karein aur exciting Diamond rewards & VIP frames jeetein.',
  },
  {
    label: '🚀 App Update',
    category: 'update',
    title: 'New Chatzo Update Available',
    message:
      'Chatzo ka naya update live ho gaya hai! Faster voice chat, smooth room music aur naye features ke liye app refresh karein.',
  },
  {
    label: '💎 Recharge Offer',
    category: 'offer',
    title: 'Special Diamond Bonus Offer',
    message:
      'Aaj ke special recharge par extra VIP EXP & First Recharge Cyber Car + Frame rewards mil rahe hain. Wallet check karein!',
  },
  {
    label: '📢 Official Notice',
    category: 'notice',
    title: 'Important Notice from Chatzo Official',
    message:
      'Sabhi Chatzo users ka swagat hai! Kisi bhi help ya official recharge support ke liye sirf Official Admin ID 78350001 se contact karein.',
  },
];

export const OfficialGlobalBroadcastSection: React.FC<OfficialGlobalBroadcastSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const isAuthorized = isOfficialBroadcastAdmin(currentUser);

  const [category, setCategory] = useState<OfficialBroadcastCategory>('event');
  const [targetScope, setTargetScope] = useState<OfficialBroadcastTarget>('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [history, setHistory] = useState<OfficialBroadcast[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthorized) return;
    const unsub = subscribeToOfficialBroadcasts((items) => {
      setHistory(items);
    });
    return () => unsub();
  }, [isAuthorized]);

  if (!isAuthorized) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-rose-500 mx-auto" />
        <p className="text-xs font-black text-rose-800">
          Restricted to Official Admin ID 78350001 Only
        </p>
      </div>
    );
  }

  const activeCategoryMeta = BROADCAST_CATEGORY_META[category];

  const handleRequestConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 2) {
      setErrorMsg('Please enter an announcement title (at least 2 characters).');
      return;
    }
    if (message.trim().length < 3) {
      setErrorMsg('Please write your broadcast message (at least 3 characters).');
      return;
    }
    soundEngine.playClick();
    setShowConfirm(true);
  };

  const handleConfirmSend = async () => {
    setIsSending(true);
    setErrorMsg(null);
    try {
      const sent = await sendOfficialGlobalBroadcast({
        adminUser: currentUser,
        title,
        message,
        category,
        targetScope,
      });
      soundEngine.playSuccess();
      const scopeSummary =
        sent.targetScope === 'all'
          ? `All Chatzo User Inboxes + ${sent.roomsDeliveredCount} Live Rooms`
          : sent.targetScope === 'inbox_only'
          ? 'All Chatzo User Official Inboxes'
          : `${sent.roomsDeliveredCount} Live Chatrooms`;
      showToast(`Official Broadcast delivered to ${scopeSummary}!`, 'success');
      setTitle('');
      setMessage('');
      setShowConfirm(false);
    } catch (err: any) {
      soundEngine.playError();
      setErrorMsg(err?.message || 'Failed to send official broadcast.');
      setShowConfirm(false);
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    soundEngine.playClick();
    setDeletingId(id);
    try {
      await deleteOfficialBroadcastByAdmin(id, currentUser);
      showToast('Official broadcast removed.', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not remove broadcast.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-black tracking-tight truncate">
                Official Global Broadcast System
              </h3>
              <p className="text-[10px] text-white/85 font-medium truncate">
                ID 78350001 • 1 SMS reaches ALL Chatzo Inboxes &amp; Live Chatrooms
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-[9px] font-black uppercase tracking-wider shrink-0">
            OFFICIAL
          </span>
        </div>
      </div>

      {/* Composer Form */}
      <form
        onSubmit={handleRequestConfirm}
        className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-3.5"
      >
        {/* Target Scope */}
        <div className="space-y-1.5">
          <label className="text-[10.5px] font-black uppercase tracking-wider text-[#475569]">
            Delivery Target
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {[
              {
                id: 'all' as OfficialBroadcastTarget,
                title: 'All Users + Rooms',
                desc: 'Inbox + All Live Chatrooms',
                icon: Globe,
              },
              {
                id: 'inbox_only' as OfficialBroadcastTarget,
                title: 'All User Inboxes',
                desc: 'Official Inbox & Alerts only',
                icon: Inbox,
              },
              {
                id: 'rooms_only' as OfficialBroadcastTarget,
                title: 'All Chatrooms',
                desc: 'Live chatroom feed + banner',
                icon: Radio,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = targetScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTargetScope(opt.id);
                  }}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-indigo-50 border-indigo-400 text-indigo-950 shadow-xs'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-1.5">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-indigo-600' : 'text-[#64748B]'
                      }`}
                    />
                    <span className="text-[11px] font-black truncate">{opt.title}</span>
                  </div>
                  <p className="text-[9.5px] text-[#64748B] mt-0.5 truncate">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Pills */}
        <div className="space-y-1.5">
          <label className="text-[10.5px] font-black uppercase tracking-wider text-[#475569]">
            Announcement Type
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(Object.keys(BROADCAST_CATEGORY_META) as OfficialBroadcastCategory[]).map((catKey) => {
              const meta = BROADCAST_CATEGORY_META[catKey];
              const active = category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCategory(catKey);
                  }}
                  className={`py-2 px-2 rounded-xl border text-[10.5px] font-black transition cursor-pointer flex items-center justify-center space-x-1 ${
                    active
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-xs'
                      : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Templates */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold text-[#64748B]">Quick Event / Update Templates:</span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCategory(tpl.category);
                  setTitle(tpl.title);
                  setMessage(tpl.message);
                  setErrorMsg(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-indigo-50 border border-[#E2E8F0] hover:border-indigo-300 text-[10px] font-bold text-[#334155] transition cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[10.5px] font-black uppercase tracking-wider text-[#475569]">
              Title
            </label>
            <span className="text-[9.5px] font-mono text-[#94A3B8] tabular-nums">
              {title.length}/80
            </span>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, 80))}
            placeholder="e.g. Chatzo Mega Event Live Now! / New Update Released"
            maxLength={80}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none"
          />
        </div>

        {/* Message */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[10.5px] font-black uppercase tracking-wider text-[#475569]">
              Official Message (SMS)
            </label>
            <span className="text-[9.5px] font-mono text-[#94A3B8] tabular-nums">
              {message.length}/500
            </span>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 500))}
            rows={3}
            maxLength={500}
            placeholder="Write event details, app update notes, or official announcement for all Chatzo users..."
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-medium text-[#0F172A] placeholder-[#94A3B8] outline-none resize-none leading-relaxed"
          />
        </div>

        {/* Live User Inbox Preview */}
        {(title.trim() || message.trim()) && (
          <div className="p-3 rounded-xl bg-[#EEF2FF]/70 border border-indigo-200 space-y-1.5">
            <div className="text-[9.5px] font-black uppercase tracking-wider text-indigo-600 flex items-center space-x-1">
              <Sparkles className="w-3 h-3" />
              <span>Live Preview in Every User&apos;s Official Inbox</span>
            </div>
            <div className="flex items-start space-x-2.5">
              <img
                src={CHATZO_LOGO_URL}
                alt="Chatzo Official"
                className="w-9 h-9 rounded-xl object-cover border border-indigo-200 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-1.5 flex-wrap">
                  <span className="text-xs font-black text-[#0F172A]">
                    {title.trim() || 'Official Announcement'}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[8.5px] font-black border ${activeCategoryMeta.badgeClass}`}
                  >
                    {activeCategoryMeta.emoji} {activeCategoryMeta.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#334155] mt-0.5 leading-relaxed break-words">
                  {message.trim() || 'Your announcement message will appear here.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={isSending || !title.trim() || !message.trim()}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6366F1] via-violet-600 to-fuchsia-600 hover:brightness-105 text-white text-xs font-black shadow-md shadow-indigo-500/25 active:scale-[0.99] transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          <Send className="w-4 h-4" />
          <span>
            {targetScope === 'all'
              ? 'Send to ALL Chatzo Users & Live Chatrooms'
              : targetScope === 'inbox_only'
              ? 'Send to ALL Users Official Inbox'
              : 'Broadcast to ALL Live Chatrooms'}
          </span>
        </button>
      </form>

      {/* Recent Official Broadcasts History */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-[#0F172A]">
            Recent Official Broadcasts ({history.length})
          </h4>
          <span className="text-[9.5px] text-[#64748B] font-semibold">Live in all user inboxes</span>
        </div>

        {history.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#64748B] font-medium">
            No official global broadcasts sent yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
            {history.map((item) => {
              const meta = BROADCAST_CATEGORY_META[item.category] || BROADCAST_CATEGORY_META.notice;
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[8.5px] font-black border ${meta.badgeClass}`}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                        <span className="text-xs font-black text-[#0F172A] truncate">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed break-words">
                        {item.message}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      title="Delete official announcement"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition cursor-pointer shrink-0 disabled:opacity-40"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[9.5px] text-[#64748B] pt-1 border-t border-[#E2E8F0]">
                    <span className="inline-flex items-center space-x-1 font-semibold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      <span>
                        {item.targetScope === 'all'
                          ? `All User Inboxes + ${item.roomsDeliveredCount} Rooms`
                          : item.targetScope === 'inbox_only'
                          ? 'All User Inboxes'
                          : `${item.roomsDeliveredCount} Live Rooms`}
                      </span>
                    </span>
                    <span>{formatBroadcastTimestamp(item.createdAtMs)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#0F172A]">Confirm Official Broadcast</h4>
                  <p className="text-[11px] text-[#64748B]">
                    Sent immediately from Official Admin 78350001
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setShowConfirm(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <div className="text-xs font-black text-[#0F172A]">
                {activeCategoryMeta.emoji} {title.trim()}
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed">{message.trim()}</p>
              <div className="pt-1.5 text-[10px] font-bold text-indigo-700">
                Target:{' '}
                {targetScope === 'all'
                  ? 'All Chatzo User Inboxes + All Live Chatrooms'
                  : targetScope === 'inbox_only'
                  ? 'All Chatzo User Official Inboxes'
                  : 'All Live Chatrooms'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setShowConfirm(false)}
                className="py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={handleConfirmSend}
                className="py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-fuchsia-600 text-white text-xs font-black shadow-md flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Now</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
