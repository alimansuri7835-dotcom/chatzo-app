import React, { useState, useEffect } from 'react';
import { Store, Coins, Plus, ShieldCheck, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { User } from '../../types';
import { subscribeToVerifiedAgencies, systemMintAgencyQuota } from '../../services/rechargeAgencyService';
import { soundEngine } from '../../utils/soundEffects';

interface AdminAgencyQuotaSectionProps {
  currentUser: User;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const QUOTA_PRESETS = [15000, 30000, 75000, 150000, 300000, 600000];

export const AdminAgencyQuotaSection: React.FC<AdminAgencyQuotaSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const [agencies, setAgencies] = useState<User[]>([]);
  const [loadingAgencyId, setLoadingAgencyId] = useState<string | null>(null);
  const [customAmounts, setCustomAmounts] = useState<{ [uid: string]: string }>({});
  const [notes, setNotes] = useState<{ [uid: string]: string }>({});

  useEffect(() => {
    const unsub = subscribeToVerifiedAgencies((list) => {
      setAgencies(list);
    });
    return () => unsub();
  }, []);

  const handleMintQuota = async (agency: User, amount: number) => {
    if (amount <= 0) {
      showToast('Please enter a valid diamond quota amount.', 'error');
      return;
    }
    soundEngine.playSuccess();
    setLoadingAgencyId(agency.id);
    try {
      const note = notes[agency.id] || 'Master Admin System Mint';
      await systemMintAgencyQuota({
        adminUser: currentUser,
        agencyUserId: agency.id,
        diamondsToAdd: amount,
        note,
      });
      showToast(`Successfully minted +${amount.toLocaleString()} diamonds quota to agency "${agency.agencyName || agency.name}"!`, 'success');
      setCustomAmounts({ ...customAmounts, [agency.id]: '' });
      setNotes({ ...notes, [agency.id]: '' });
    } catch (err: any) {
      showToast(err?.message || 'Failed to mint agency quota.', 'error');
    } finally {
      setLoadingAgencyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0F2152] via-[#1B3A8A] to-[#D4941A] text-white shadow-md flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Coins className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h3 className="text-sm font-black tracking-wide">Agency Quota &amp; System Minting</h3>
            <p className="text-[11px] text-amber-100">
              Issue wholesale diamond quota directly via System Mint without deducting from admin's personal wallet.
            </p>
          </div>
        </div>
      </div>

      {/* Agencies Quota Grid */}
      <div className="space-y-3">
        <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
          Verified Reseller Agencies ({agencies.length})
        </h4>

        {agencies.length === 0 ? (
          <div className="py-12 text-center bg-white rounded-2xl border border-[#E2E8F0] space-y-2">
            <Store className="w-10 h-10 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-bold text-[#64748B]">No verified agencies found yet.</p>
            <p className="text-[11px] text-[#94A3B8]">Approve agency applications in the Agency Mgmt section first.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {agencies.map((agency) => {
              const curQuota = Number(agency.agencyDiamondBalance || 0);
              const customVal = customAmounts[agency.id] || '';
              const noteVal = notes[agency.id] || '';
              const isBusy = loadingAgencyId === agency.id;

              return (
                <div
                  key={agency.id}
                  className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <img
                        src={agency.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                        alt={agency.name}
                        className="w-12 h-12 rounded-full object-cover border border-amber-300 shadow-xs"
                      />
                      <div>
                        <div className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5">
                          <span>{agency.agencyName || `${agency.name}'s Agency`}</span>
                          <span className="px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase">
                            {agency.agencyStatus || 'active'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          Owner: <b>{agency.name}</b> • ID: <span className="font-mono">{agency.uniqueId}</span> • Code: <span className="font-mono text-indigo-600 font-bold">{agency.agencyCode || '#AGENCY'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-right">
                      <div className="text-[10px] text-amber-800 font-bold uppercase tracking-wider">Agency Quota Balance</div>
                      <div className="text-sm font-black text-amber-900 font-mono tabular-nums flex items-center justify-end space-x-1">
                        <Coins className="w-4 h-4 text-amber-600" />
                        <span>{curQuota.toLocaleString()} 💎</span>
                      </div>
                    </div>
                  </div>

                  {/* Quota Mint Controls */}
                  <div className="pt-2 border-t border-[#F1F5F9] space-y-2.5">
                    <div className="text-[11px] font-bold text-[#475569]">
                      Quick Quota Top-Up Presets:
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {QUOTA_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleMintQuota(agency, preset)}
                          className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-amber-50 hover:border-amber-300 border border-[#E2E8F0] text-xs font-mono font-bold text-[#0F172A] transition cursor-pointer flex items-center space-x-1 disabled:opacity-50"
                        >
                          <Plus className="w-3 h-3 text-amber-600" />
                          <span>+{preset.toLocaleString()} 💎</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                      <div className="relative flex-1 w-full">
                        <input
                          type="number"
                          value={customVal}
                          onChange={(e) => setCustomAmounts({ ...customAmounts, [agency.id]: e.target.value })}
                          placeholder="Custom diamond amount (e.g. 50000)"
                          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-amber-500 text-xs font-mono font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none"
                        />
                      </div>
                      <div className="relative flex-1 w-full">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) => setNotes({ ...notes, [agency.id]: e.target.value })}
                          placeholder="Admin reason / note (optional)"
                          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-amber-500 text-xs font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isBusy || !customVal || Number(customVal) <= 0}
                        onClick={() => handleMintQuota(agency, Number(customVal))}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white text-xs font-black shadow-md shadow-orange-500/20 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1 whitespace-nowrap"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        <span>Mint Quota</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
