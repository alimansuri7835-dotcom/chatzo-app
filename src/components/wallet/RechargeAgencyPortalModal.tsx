import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Store,
  Gem,
  IndianRupee,
  Search,
  CheckCircle2,
  Loader2,
  TrendingUp,
  Receipt,
  UserCheck,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  OFFICIAL_AGENCY_PACKS,
  executeAgencyUserRecharge,
  subscribeToAgencyTransactions,
  topUpAgencyBalance,
  AgencyTransactionRecord,
} from '../../services/rechargeAgencyService';
import { searchUserByUniqueId } from '../../services/userService';
import { User } from '../../types';

interface RechargeAgencyPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RechargeAgencyPortalModal: React.FC<RechargeAgencyPortalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'recharge' | 'ledger' | 'topup'>('recharge');

  // Instant Recharge state
  const [targetChatzoId, setTargetChatzoId] = useState('');
  const [targetUser, setTargetUser] = useState<User | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [selectedPackId, setSelectedPackId] = useState(OFFICIAL_AGENCY_PACKS[0].id);
  const [isExecuting, setIsExecuting] = useState(false);

  // Transaction Ledger state
  const [transactions, setTransactions] = useState<AgencyTransactionRecord[]>([]);

  // Subscribe to agent's transaction ledger
  useEffect(() => {
    if (!isOpen || !user) return;
    const unsub = subscribeToAgencyTransactions(user.id, (txs) => {
      setTransactions(txs);
    });
    return () => unsub();
  }, [isOpen, user?.id]);

  if (!isOpen || !user) return null;

  const handleLookupUser = async () => {
    const queryId = targetChatzoId.trim();
    if (!queryId) {
      showToast('Please enter a target Chatzo User ID.', 'error');
      return;
    }

    soundEngine.playClick();
    setIsLookingUp(true);
    setTargetUser(null);

    try {
      const found = await searchUserByUniqueId(queryId);
      if (!found) {
        showToast(`User ID "${queryId}" not found in database.`, 'error');
        return;
      }
      setTargetUser(found);
      soundEngine.playSuccess();
      showToast(`Found user: ${found.name}`, 'info');
    } catch (err: any) {
      showToast('Error looking up user ID.', 'error');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleExecuteRecharge = async () => {
    if (!targetUser) {
      showToast('Please look up and verify a target user first.', 'error');
      return;
    }

    soundEngine.playClick();
    setIsExecuting(true);

    try {
      const res = await executeAgencyUserRecharge({
        agentUser: user,
        targetChatzoId: targetUser.uniqueId || targetChatzoId,
        packageId: selectedPackId,
      });

      soundEngine.playGiftFanfare();
      showToast(`Successfully credited ${res.creditedDiamonds.toLocaleString()} 💎 to ${res.targetUserName}!`, 'success');
      setTargetUser(null);
      setTargetChatzoId('');
    } catch (err: any) {
      console.error('Agency recharge failed:', err);
      showToast(err?.message || 'Agency recharge transaction failed.', 'error');
    } finally {
      setIsExecuting(false);
    }
  };

  const totalDiamondsSold = transactions.reduce((acc, t) => acc + t.diamondsCredited, 0);
  const totalMarginEarned = transactions.reduce((acc, t) => acc + t.agentMarginInr, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-md animate-in fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-2xl rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[92vh] overflow-hidden text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
              <Store className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black tracking-wide">Recharge Agency Portal</h3>
                <span className="px-2 py-0.5 rounded-full bg-black/30 text-[10px] font-mono font-bold text-amber-200">
                  {user.agencyCode || '#AGENCY'}
                </span>
              </div>
              <p className="text-xs text-amber-100 font-medium">
                {user.agencyName || 'Authorized Chatzo Reseller'} • Active Partner
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Agency Balance Strip */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
            <span className="text-[10px] text-[#64748B] font-bold block">Agency Diamonds</span>
            <span className="text-sm font-black text-amber-600 tabular-nums">
              💎 {(user.agencyDiamondBalance ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
            <span className="text-[10px] text-[#64748B] font-bold block">Agency Quota INR</span>
            <span className="text-sm font-black text-emerald-600 tabular-nums">
              ₹{(user.agencyInrBalance ?? 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
            <span className="text-[10px] text-[#64748B] font-bold block">Total Sold</span>
            <span className="text-sm font-black text-indigo-600 tabular-nums">
              💎 {totalDiamondsSold.toLocaleString()}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
            <span className="text-[10px] text-[#64748B] font-bold block">Total Margin</span>
            <span className="text-sm font-black text-emerald-700 tabular-nums">
              ₹{totalMarginEarned.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2 bg-white border-b border-[#E2E8F0] flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('recharge');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
              activeTab === 'recharge'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            ⚡ Instant User Recharge
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('ledger');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
              activeTab === 'ledger'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            📜 Transaction Ledger ({transactions.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4 bg-[#F8FAFC]">
          {activeTab === 'recharge' ? (
            <div className="space-y-4">
              {/* Step 1: User ID Lookup */}
              <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-3">
                <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                  <Search className="w-4 h-4 text-amber-600" />
                  <span>Step 1: Lookup Target User by ID</span>
                </h4>

                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={targetChatzoId}
                    onChange={(e) => setTargetChatzoId(e.target.value)}
                    placeholder="Enter 8-digit User ID (e.g. 7835xxxx)"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-amber-500 text-xs font-mono font-bold text-[#0F172A] outline-none transition"
                  />
                  <button
                    type="button"
                    disabled={isLookingUp}
                    onClick={handleLookupUser}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white text-xs font-black shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center space-x-1"
                  >
                    {isLookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>Lookup</span>
                  </button>
                </div>

                {targetUser && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={targetUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                        alt={targetUser.name}
                        className="w-10 h-10 rounded-full object-cover border border-emerald-300"
                      />
                      <div>
                        <div className="text-xs font-black text-emerald-900 flex items-center space-x-1">
                          <span>{targetUser.name}</span>
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        </div>
                        <span className="text-[10px] font-mono text-emerald-700">
                          ID: {targetUser.uniqueId || targetUser.id} • Current Diamonds: 💎 {(targetUser.diamonds ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black uppercase">
                      Verified User
                    </span>
                  </motion.div>
                )}
              </div>

              {/* Step 2: Official 6-Pack Rate Grid (~5% Discount) */}
              <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-3">
                <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                  <Gem className="w-4 h-4 text-amber-600" />
                  <span>Step 2: Select Official Wholesale Package</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {OFFICIAL_AGENCY_PACKS.map((pack) => {
                    const isSelected = selectedPackId === pack.id;
                    return (
                      <div
                        key={pack.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedPackId(pack.id);
                        }}
                        className={`p-3 rounded-2xl border transition cursor-pointer flex flex-col justify-between space-y-2 ${
                          isSelected
                            ? 'bg-amber-50/80 border-amber-500 ring-2 ring-amber-200 shadow-md'
                            : 'bg-white hover:bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-[#0F172A] flex items-center space-x-1">
                            <span>💎 {pack.diamonds.toLocaleString()}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[9px] font-black">
                            -₹{pack.savingInr.toFixed(2)}
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between pt-1 border-t border-[#E2E8F0]">
                          <div>
                            <span className="text-[10px] text-[#64748B] block">Agency Price</span>
                            <span className="text-sm font-black text-amber-700">₹{pack.agencyPriceInr}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-[#94A3B8] block line-through">₹{pack.standardPriceInr}</span>
                            <span className="text-[10px] font-bold text-emerald-600">Profit: ₹{pack.savingInr}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Instant Recharge Action */}
              <button
                type="button"
                disabled={!targetUser || isExecuting}
                onClick={handleExecuteRecharge}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white font-black text-xs uppercase tracking-wider shadow-md active:scale-95 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isExecuting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Executing Atomic Transfer...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>Instant Recharge Target User</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                  Completed Recharge Receipts &amp; Ledger
                </h4>
                <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                  Total Transactions: {transactions.length}
                </span>
              </div>

              {transactions.length === 0 ? (
                <div className="py-12 text-center space-y-2 bg-white rounded-2xl border border-[#E2E8F0]">
                  <Receipt className="w-10 h-10 text-[#94A3B8] mx-auto" />
                  <p className="text-xs font-bold text-[#64748B]">No recharges executed yet.</p>
                  <p className="text-[11px] text-[#94A3B8]">Lookup a user ID and fulfill a recharge to see audit logs here.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => (
                    <div
                      key={tx.transactionId}
                      className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5">
                          <span>To: {tx.targetUserName}</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                            💎 +{tx.diamondsCredited.toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#64748B] font-mono">
                          ID: {tx.transactionId} • {new Date(tx.createdAt).toLocaleString()}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-black text-amber-700">₹{tx.agencyCostInr}</div>
                        <div className="text-[10px] font-bold text-emerald-600">+₹{tx.agentMarginInr} Margin</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
