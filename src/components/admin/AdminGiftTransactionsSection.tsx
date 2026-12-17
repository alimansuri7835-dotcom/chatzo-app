import React, { useEffect, useMemo, useState } from 'react';
import {
  Gift,
  Search,
  RefreshCw,
  Crown,
  Gem,
  ShieldCheck,
  X,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { User } from '../../types';
import { isOfficialDiamondAdmin } from '../../services/adminDiamondGrantService';
import {
  GiftTransactionLog,
  fetchRecentGiftTransactions,
  subscribeToRecentGiftTransactions,
} from '../../services/giftDistributionService';
import { soundEngine } from '../../utils/soundEffects';

interface AdminGiftTransactionsSectionProps {
  currentUser: User;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

function formatGiftTxTime(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export const AdminGiftTransactionsSection: React.FC<AdminGiftTransactionsSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const isAuthorizedAdmin = isOfficialDiamondAdmin(currentUser);

  const [logs, setLogs] = useState<GiftTransactionLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    setIsLoading(true);
    const unsub = subscribeToRecentGiftTransactions(
      (items) => {
        setLogs(items);
        setIsLoading(false);
      },
      () => {
        setIsLoading(false);
      },
      80
    );
    return () => unsub();
  }, [isAuthorizedAdmin]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((item) => {
      return (
        item.giftTxId.toLowerCase().includes(q) ||
        item.roomId.toLowerCase().includes(q) ||
        (item.roomTitle || '').toLowerCase().includes(q) ||
        item.roomHostId.toLowerCase().includes(q) ||
        (item.roomHostUniqueId || '').toLowerCase().includes(q) ||
        (item.roomHostName || '').toLowerCase().includes(q) ||
        item.senderId.toLowerCase().includes(q) ||
        (item.senderUniqueId || '').toLowerCase().includes(q) ||
        item.senderName.toLowerCase().includes(q) ||
        item.receiverId.toLowerCase().includes(q) ||
        (item.receiverUniqueId || '').toLowerCase().includes(q) ||
        item.receiverName.toLowerCase().includes(q) ||
        item.giftId.toLowerCase().includes(q) ||
        item.giftName.toLowerCase().includes(q)
      );
    });
  }, [logs, searchQuery]);

  const summary = useMemo(() => {
    return filteredLogs.reduce(
      (acc, item) => {
        acc.totalGiftAmount += item.giftAmount || 0;
        acc.totalReceiverDiamonds += item.receiverDiamonds || 0;
        acc.totalHostDiamonds += item.hostDiamonds || 0;
        acc.totalPlatformShare += item.platformShare || 0;
        return acc;
      },
      {
        totalGiftAmount: 0,
        totalReceiverDiamonds: 0,
        totalHostDiamonds: 0,
        totalPlatformShare: 0,
      }
    );
  }, [filteredLogs]);

  if (!isAuthorizedAdmin) {
    return null;
  }

  const handleRefresh = async () => {
    if (isRefreshing) return;
    soundEngine.playClick();
    setIsRefreshing(true);
    try {
      const items = await fetchRecentGiftTransactions(80);
      setLogs(items);
    } catch {
      showToast('Failed to refresh gift split transactions', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* HEADER BANNER */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50 to-emerald-50 border border-indigo-200 shadow-xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Gift className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-black text-[#0F172A] truncate">
                Gift Diamond Splits Audit (20% / 10% / 70%)
              </h3>
              <p className="text-[10px] text-[#475569] font-medium truncate">
                Atomic Firestore ledger • +20% Gift Diamonds &amp; +10% Room Host Diamonds
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[10px] font-bold flex items-center space-x-1 transition cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* KPI GRID */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-2xs">
            <div className="flex items-center space-x-1 text-[10px] font-bold text-[#64748B]">
              <Gem className="w-3 h-3 text-sky-500" />
              <span>Total Gift Volume (💎)</span>
            </div>
            <div className="text-sm font-black text-[#0F172A] tabular-nums mt-0.5">
              {summary.totalGiftAmount.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-emerald-200 shadow-2xs">
            <div className="flex items-center space-x-1 text-[10px] font-bold text-emerald-700">
              <Gem className="w-3 h-3 text-emerald-600" />
              <span>+20% Gift Diamonds</span>
            </div>
            <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
              +{summary.totalReceiverDiamonds.toLocaleString('en-IN')} 💎
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-indigo-200 shadow-2xs">
            <div className="flex items-center space-x-1 text-[10px] font-bold text-indigo-700">
              <Crown className="w-3 h-3 text-indigo-600" />
              <span>+10% Room Host Diamonds</span>
            </div>
            <div className="text-sm font-black text-indigo-700 tabular-nums mt-0.5">
              +{summary.totalHostDiamonds.toLocaleString('en-IN')} 💎
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="flex items-center space-x-1 text-[10px] font-bold text-slate-600">
              <ShieldCheck className="w-3 h-3 text-slate-500" />
              <span>70% Platform Share</span>
            </div>
            <div className="text-sm font-black text-slate-800 tabular-nums mt-0.5">
              {summary.totalPlatformShare.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search giftTxId, roomId, host ID, sender, receiver, gift..."
          className="w-full pl-8 pr-8 py-2.5 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#6366F1] text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            aria-label="Clear filter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* TRANSACTIONS LEDGER */}
      {isLoading ? (
        <div className="py-10 flex flex-col items-center justify-center space-y-2 bg-white rounded-2xl border border-[#E2E8F0]">
          <Loader2 className="w-5 h-5 animate-spin text-[#6366F1]" />
          <span className="text-xs font-bold text-[#64748B]">
            Loading giftTransactions ledger...
          </span>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#CBD5E1] space-y-1.5">
          <Gift className="w-6 h-6 text-[#94A3B8] mx-auto" />
          <p className="text-xs font-bold text-[#0F172A]">No gift split transactions found</p>
          <p className="text-[10.5px] text-[#64748B]">
            Live gifts sent inside chatrooms will record 20% receiver &amp; 10% host diamond splits here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredLogs.map((tx) => (
            <div
              key={tx.id}
              className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.04)] space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="text-lg leading-none shrink-0">{tx.giftIcon || '🎁'}</span>
                  <div className="min-w-0">
                    <div className="font-black text-[#0F172A] truncate">
                      {tx.giftName} x{tx.combo}
                    </div>
                    <div className="text-[10px] font-mono text-[#64748B] truncate">
                      {tx.giftTxId} • giftId: {tx.giftId}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-black text-[#0F172A]">
                    {tx.giftAmount.toLocaleString('en-IN')} Value
                  </div>
                  <div className="text-[9.5px] text-[#64748B]">
                    {formatGiftTxTime(tx.createdAtMs)}
                  </div>
                </div>
              </div>

              {/* SENDER -> RECEIVER & ROOM HOST */}
              <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-[10.5px]">
                <div className="flex items-center flex-wrap gap-1 text-[#0F172A] font-bold">
                  <span className="truncate max-w-[130px]">{tx.senderName}</span>
                  <span className="font-mono text-[9.5px] text-[#64748B]">
                    ({tx.senderUniqueId || tx.senderId.slice(0, 8)})
                  </span>
                  <ArrowRight className="w-3 h-3 text-[#6366F1] shrink-0" />
                  <span className="truncate max-w-[130px] text-emerald-700">{tx.receiverName}</span>
                  <span className="font-mono text-[9.5px] text-[#64748B]">
                    ({tx.receiverUniqueId || tx.receiverId.slice(0, 8)})
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px] text-[#475569] flex-wrap">
                  <span className="truncate">
                    Room: <strong className="font-mono text-[#0F172A]">{tx.roomId || 'N/A'}</strong>
                  </span>
                  <span className="truncate">
                    Host ID:{' '}
                    <strong className="font-mono text-indigo-700">
                      {tx.roomHostId || 'None'}
                    </strong>
                    {tx.roomHostUniqueId ? ` (${tx.roomHostUniqueId})` : ''}
                  </span>
                </div>
              </div>

              {/* EXPLICIT 20% RECEIVER / 10% HOST / 70% PLATFORM BREAKDOWN */}
              <div className="grid grid-cols-3 gap-1.5 tabular-nums text-[10px]">
                <div className="px-2 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[9px] font-bold text-emerald-700">+20% Gift Diamonds</div>
                  <div className="font-black text-emerald-800">
                    +{tx.receiverDiamonds.toLocaleString('en-IN')} 💎
                  </div>
                </div>
                <div className="px-2 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[9px] font-bold text-indigo-700">+10% Room Host Diamonds</div>
                  <div className="font-black text-indigo-800">
                    +{tx.hostDiamonds.toLocaleString('en-IN')} 💎
                  </div>
                </div>
                <div className="px-2 py-1.5 rounded-xl bg-slate-100 border border-slate-200">
                  <div className="text-[9px] font-bold text-slate-600">70% Platform</div>
                  <div className="font-black text-slate-800">
                    {tx.platformShare.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
