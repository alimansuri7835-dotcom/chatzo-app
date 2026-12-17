import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  Users,
  Gem,
  Crown,
  ShieldCheck,
  Search,
  Plus,
  Minus,
  Ban,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import { User, VipSubscriptionTier } from '../../types';
import { calculateVipLevelFromSpend, getVipLevelConfig, VIP_LEVELS_CONFIG } from '../../data/vipLevelData';
import { VipBadge } from '../common/VipBadge';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export const AdminUserEconomySection: React.FC = () => {
  const {
    user,
    updateUser,
    rechargeCustomVipAmount,
    setUserVipLevelDirect,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [bannedUserIds, setBannedUserIds] = useState<string[]>([]);
  const [selectedUser, setSelectedUser] = useState<User>(user);
  const [customRechargeInput, setCustomRechargeInput] = useState<string>('250');

  const allUsers: User[] = [user];

  const filteredUsers = allUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleGrantCurrency = (amount: number, _type: 'diamonds' | 'coins' = 'diamonds') => {
    soundEngine.playSuccess();
    if (selectedUser.id === user.id) {
      updateUser({ diamonds: (user.diamonds || 0) + amount });
    }
    showToast(`✅ Admin Grant: +${amount.toLocaleString()} Diamonds granted to @${selectedUser.username}!`, 'success');
  };

  const handleDeductCurrency = (amount: number, _type: 'diamonds' | 'coins' = 'diamonds') => {
    soundEngine.playClick();
    if (selectedUser.id === user.id) {
      updateUser({ diamonds: Math.max(0, (user.diamonds || 0) - amount) });
    }
    showToast(`⚠️ Admin Deduct: -${amount.toLocaleString()} Diamonds deducted from @${selectedUser.username}!`, 'info');
  };

  const handleChangeVipTier = (tier: string) => {
    soundEngine.playSuccess();
    if (selectedUser.id === user.id) {
      updateUser({ vipTier: tier as any, vipLevel: tier === 'svip' ? 8 : tier === 'vip' ? 5 : 1 });
    }
    setSelectedUser((prev) => ({
      ...prev,
      vipTier: tier as any,
    }));
    showToast(`👑 VIP Status updated to "${tier.toUpperCase()}" for @${selectedUser.username}!`, 'success');
  };

  const handleToggleBan = (userId: string, username: string) => {
    soundEngine.playClick();
    if (bannedUserIds.includes(userId)) {
      setBannedUserIds((prev) => prev.filter((id) => id !== userId));
      showToast(`🟢 User @${username} unbanned by Admin.`, 'info');
    } else {
      setBannedUserIds((prev) => [...prev, userId]);
      showToast(`⛔ User @${username} has been BANNED by Admin.`, 'error');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* 1. Header Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0 shadow-xs">
            <Gem className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base sm:text-lg font-black text-[#0F172A]">
                User Accounts &amp; Economy Management
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                Direct Diamond Injection
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Inspect user wallets, grant diamonds, assign VIP status, and manage bans
            </p>
          </div>
        </div>
      </div>

      {/* 2. Economy Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">Circulating Diamonds</span>
          <div className="text-base sm:text-lg font-black text-sky-600 flex items-center gap-1 tabular-nums">
            <Gem className="w-4 h-4 text-sky-500" />
            <span>14.8M 💎</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">+18.5% today</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">Diamond Reserve Pool</span>
          <div className="text-base sm:text-lg font-black text-indigo-600 flex items-center gap-1 tabular-nums">
            <Gem className="w-4 h-4 text-indigo-500" />
            <span>89.2M 💎</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">Healthy pool</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">VIP &amp; SVIP Subscribers</span>
          <div className="text-base sm:text-lg font-black text-indigo-600 flex items-center gap-1 tabular-nums">
            <Crown className="w-4 h-4 text-amber-500" />
            <span>1,420 Users</span>
          </div>
          <span className="text-[10px] text-indigo-600 font-medium">9.6% of total</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">Total User Accounts</span>
          <div className="text-base sm:text-lg font-black text-[#0F172A] flex items-center gap-1 tabular-nums">
            <Users className="w-4 h-4 text-[#6366F1]" />
            <span>14,842</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">All systems active</span>
        </div>
      </div>

      {/* 3. Selected User Admin Control Pad */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <img
              src={selectedUser.avatar || DEFAULT_AVATAR_DATA_URI}
              alt={selectedUser.name}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-2xl object-cover border-2 border-[#6366F1] shadow-sm"
            />
            <div>
              <div className="flex items-center space-x-2">
                <h4 className="text-sm font-black text-[#0F172A]">{selectedUser.name}</h4>
                <span className="text-[10px] font-mono text-[#64748B]">(@{selectedUser.username})</span>
                {selectedUser.id === user.id && (
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
                    You (Admin Account)
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-3 text-xs mt-1 text-[#475569] tabular-nums">
                <span className="flex items-center gap-1 text-sky-600 font-bold">
                  <Gem className="w-3.5 h-3.5" /> {(selectedUser.id === user.id ? user.diamonds : selectedUser.diamonds).toLocaleString()} Diamonds
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] font-semibold">
                  Tier: {selectedUser.vipTier || 'none'}
                </span>
              </div>
            </div>
          </div>

          {/* Ban/Unban Toggle */}
          <button
            onClick={() => handleToggleBan(selectedUser.id, selectedUser.username)}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
              bannedUserIds.includes(selectedUser.id)
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            <span>{bannedUserIds.includes(selectedUser.id) ? 'Unban Account' : 'Ban Account'}</span>
          </button>
        </div>

        {/* Currency Actions Grid */}
        <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Diamonds Actions */}
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
            <span className="text-xs font-bold text-sky-800 flex items-center gap-1">
              <Gem className="w-3.5 h-3.5 text-sky-600" /> Diamond Wallet Operations
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => handleGrantCurrency(10000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-sky-700 cursor-pointer transition"
              >
                +10k 💎
              </button>
              <button
                onClick={() => handleGrantCurrency(50000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-sky-700 cursor-pointer transition"
              >
                +50k 💎
              </button>
              <button
                onClick={() => handleGrantCurrency(100000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[11px] font-black cursor-pointer shadow-xs"
              >
                +100k 💎
              </button>
              <button
                onClick={() => handleDeductCurrency(10000, 'diamonds')}
                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-700 cursor-pointer"
              >
                -10k
              </button>
            </div>
          </div>

          {/* High-Value Diamond Actions */}
          <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <span className="text-xs font-bold text-indigo-800 flex items-center gap-1">
              <Gem className="w-3.5 h-3.5 text-indigo-600" /> High-Value Diamond Operations
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => handleGrantCurrency(250000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold text-indigo-700 cursor-pointer transition"
              >
                +250k 💎
              </button>
              <button
                onClick={() => handleGrantCurrency(500000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold text-indigo-700 cursor-pointer transition"
              >
                +500k 💎
              </button>
              <button
                onClick={() => handleGrantCurrency(1000000, 'diamonds')}
                className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-[11px] font-black cursor-pointer shadow-xs"
              >
                +1M 💎
              </button>
              <button
                onClick={() => handleDeductCurrency(50000, 'diamonds')}
                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-700 cursor-pointer"
              >
                -50k
              </button>
            </div>
          </div>
        </div>

        {/* VIP Leveling System (VIP 1 to 40) Operations */}
        <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-500" />
                CHATZO VIP Leveling System (VIP 1 - 40)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200">
                VIP 1 = ₹250
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-[#64748B] font-bold">
                Current Level:
              </span>
              <VipBadge level={selectedUser.id === user.id ? user.vipLevel || 0 : selectedUser.vipLevel || 0} size="sm" />
              <span className="text-[11px] font-black text-[#0F172A] tabular-nums">
                ₹{((selectedUser.id === user.id ? user.totalVipSpendInr : selectedUser.totalVipSpendInr) || 0).toLocaleString()} spent
              </span>
            </div>
          </div>

          {/* Quick Simulated Recharge Buttons (triggers level up & celebration) */}
          <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0F172A] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Simulate Recharge Spend (Advances Cumulative Spend &amp; Triggers Level-Up)
              </span>
              <span className="text-[10px] text-[#64748B] font-mono">
                vip1=250 → max vip40
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(250);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + 250;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹250 recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-sm cursor-pointer hover:brightness-105 active:scale-95 transition flex items-center gap-1"
              >
                <span>⭐ Recharge ₹250 (VIP 1)</span>
              </button>

              <button
                onClick={() => {
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(500);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + 500;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹500 recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[#0F172A] text-xs font-bold cursor-pointer transition"
              >
                +₹500 (VIP 2)
              </button>

              <button
                onClick={() => {
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(1000);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + 1000;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹1,000 recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[#0F172A] text-xs font-bold cursor-pointer transition"
              >
                +₹1,000 (VIP 3)
              </button>

              <button
                onClick={() => {
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(5000);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + 5000;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹5,000 recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[#0F172A] text-xs font-bold cursor-pointer transition"
              >
                +₹5,000 (VIP 6)
              </button>

              <button
                onClick={() => {
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(25000);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + 25000;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹25,000 recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer transition"
              >
                +₹25,000 (VIP 11 Gold)
              </button>
            </div>

            {/* Custom Amount Recharge */}
            <div className="pt-2 flex items-center space-x-2">
              <div className="relative flex-1 max-w-xs">
                <span className="absolute left-3 top-2 text-xs font-bold text-[#64748B]">₹</span>
                <input
                  type="number"
                  value={customRechargeInput}
                  onChange={(e) => setCustomRechargeInput(e.target.value)}
                  placeholder="Enter custom ₹ recharge..."
                  className="w-full pl-7 pr-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#6366F1]"
                />
              </div>
              <button
                onClick={() => {
                  const amt = parseInt(customRechargeInput, 10);
                  if (isNaN(amt) || amt <= 0) {
                    showToast('Please enter a valid recharge amount', 'error');
                    return;
                  }
                  if (selectedUser.id === user.id) {
                    rechargeCustomVipAmount(amt);
                  } else {
                    const newSpend = (selectedUser.totalVipSpendInr || 0) + amt;
                    const calc = calculateVipLevelFromSpend(newSpend);
                    setSelectedUser((prev) => ({
                      ...prev,
                      totalVipSpendInr: newSpend,
                      vipLevel: calc.currentLevel,
                    }));
                    showToast(`Simulated ₹${amt.toLocaleString()} recharge for @${selectedUser.username}!`, 'success');
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-sm cursor-pointer transition active:scale-95"
              >
                Simulate Recharge
              </button>
            </div>
          </div>

          {/* Direct VIP Level 1 - 40 Jumper */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold text-[#475569] flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-500" /> Jump Directly to VIP Level (1 to 40):
            </span>
            <select
              value={selectedUser.id === user.id ? user.vipLevel || 0 : selectedUser.vipLevel || 0}
              onChange={(e) => {
                const lvl = parseInt(e.target.value, 10);
                if (selectedUser.id === user.id) {
                  setUserVipLevelDirect(lvl);
                } else {
                  const cfg = lvl > 0 ? getVipLevelConfig(lvl) : null;
                  setSelectedUser((prev) => ({
                    ...prev,
                    vipLevel: lvl,
                    vipTier: lvl >= 21 ? 'SVIP' : lvl >= 1 ? 'VIP' : 'none',
                    totalVipSpendInr: cfg ? cfg.requiredRechargeInr : 0,
                  }));
                  showToast(`Directly set @${selectedUser.username} to VIP ${lvl}!`, 'info');
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#6366F1]"
            >
              <option value={0}>Level 0 (No VIP - Free Member)</option>
              {VIP_LEVELS_CONFIG.map((cfg) => (
                <option key={cfg.level} value={cfg.level}>
                  VIP {cfg.level} - {cfg.title} (₹{cfg.requiredRechargeInr.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4. Users Directory */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#6366F1]" /> User Directory ({filteredUsers.length})
          </h4>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search user by name or @username..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {filteredUsers.map((u) => {
            const isSelected = selectedUser.id === u.id;
            const isBanned = bannedUserIds.includes(u.id);

            return (
              <div
                key={u.id}
                onClick={() => setSelectedUser(u)}
                className={`p-3 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-indigo-50 border-[#6366F1] shadow-sm'
                    : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center space-x-2.5 overflow-hidden">
                  <img
                    src={u.avatar || DEFAULT_AVATAR_DATA_URI}
                    alt={u.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#E2E8F0]"
                  />
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-[#0F172A] truncate">{u.name}</h5>
                    <p className="text-[10px] text-[#64748B] font-mono truncate">@{u.username}</p>
                    <div className="flex items-center space-x-1.5 text-[9px] text-amber-600 font-bold tabular-nums">
                      <span>💎 {(u.id === user.id ? user.diamonds : u.diamonds).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {isBanned && (
                  <span className="text-[8px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold border border-rose-200">
                    BANNED
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
