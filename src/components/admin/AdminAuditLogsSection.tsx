import React, { useState, useEffect, useMemo } from 'react';
import { FileText, Search, ShieldAlert, Calendar, User, Coins, Filter, RefreshCw } from 'lucide-react';
import { AuditLogItem, subscribeToAuditLogs } from '../../services/rechargeAgencyService';

interface AdminAuditLogsSectionProps {
  currentUser: any;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const AdminAuditLogsSection: React.FC<AdminAuditLogsSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedActionType, setSelectedActionType] = useState<string>('all');

  useEffect(() => {
    const unsub = subscribeToAuditLogs((list) => {
      setLogs(list);
      setIsLoading(false);
    });
    return () => unsub();
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        log.targetId?.toLowerCase().includes(query) ||
        log.adminUniqueId?.toLowerCase().includes(query) ||
        log.adminName?.toLowerCase().includes(query) ||
        log.details?.toLowerCase().includes(query) ||
        log.actionType?.toLowerCase().includes(query);

      const matchesType =
        selectedActionType === 'all' || log.actionType === selectedActionType;

      return matchesSearch && matchesType;
    });
  }, [logs, searchQuery, selectedActionType]);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0F2152] via-[#1B3A8A] to-[#D4941A] text-white shadow-md flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <FileText className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h3 className="text-sm font-black tracking-wide">Master Admin Audit Logs</h3>
            <p className="text-[11px] text-amber-100">
              Immutable real-time audit trail of all administrative grants, system mints, and agency transactions.
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by User ID (7835xxxx), Admin Name, or Details..."
            className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
          <select
            value={selectedActionType}
            onChange={(e) => setSelectedActionType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-bold text-[#0F172A] outline-none cursor-pointer"
          >
            <option value="all">All Action Types</option>
            <option value="system_mint_quota">System Mint Quota</option>
            <option value="gift_received">Official Diamond Gift</option>
            <option value="approve_agency">Approve Agency</option>
            <option value="user_recharge">Agency User Recharge</option>
          </select>
        </div>
      </div>

      {/* Logs List / Clean Empty State */}
      <div className="space-y-2.5">
        <div className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center justify-between">
          <span>Audit Trail Entries ({filteredLogs.length})</span>
          <span className="text-[10px] text-[#64748B] font-mono">Real-time Firestore Sync</span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-[#E2E8F0] space-y-2 shadow-xs">
            <FileText className="w-10 h-10 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-bold text-[#64748B]">No audit logs found matching your criteria.</p>
            <p className="text-[11px] text-[#94A3B8]">Audit events will appear here instantly when administrative actions occur.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredLogs.map((log) => {
              const dateStr = new Date(log.createdAt).toLocaleString();
              return (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black uppercase tracking-wider font-mono">
                        {log.actionType}
                      </span>
                      {log.diamondsInvolved ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black font-mono tabular-nums flex items-center space-x-1">
                          <Coins className="w-3 h-3 text-amber-600" />
                          <span>+{log.diamondsInvolved.toLocaleString()} 💎</span>
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[10px] text-[#64748B] font-mono tabular-nums flex items-center space-x-1">
                      <Calendar className="w-3 h-3 text-[#94A3B8]" />
                      <span>{dateStr}</span>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-[#0F172A]">
                    {log.details}
                  </div>

                  <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                    <div>
                      Admin: <b className="text-[#0F172A]">{log.adminName}</b> (ID: <span className="font-mono text-indigo-600">{log.adminUniqueId}</span>)
                    </div>
                    {log.targetId && (
                      <div>
                        Target ID: <span className="font-mono text-[#0F172A] font-bold">{log.targetId}</span>
                      </div>
                    )}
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
