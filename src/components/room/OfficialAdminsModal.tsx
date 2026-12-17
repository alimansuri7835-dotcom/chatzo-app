import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Shield, MessageSquare, CheckCircle, Sparkles, Award } from 'lucide-react';
import { chatzoOfficialAdmins, HelpdeskTopic, OFFICIAL_HELPDESK_TOPICS } from '../../data/officialOfficeData';
import { soundEngine } from '../../utils/soundEffects';
import { VipAvatar } from '../common/VipAvatarBadge';
import { VipDistinctBadge } from '../vip/VipDistinctBadge';

interface OfficialAdminsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAdminToAsk: (topic: HelpdeskTopic) => void;
}

export const OfficialAdminsModal: React.FC<OfficialAdminsModalProps> = ({
  isOpen,
  onClose,
  onSelectAdminToAsk,
}) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-sm">
                <Shield className="w-5 h-5 text-amber-300 fill-amber-300" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <h3 className="text-base font-black text-[#0F172A] tracking-tight">
                    10 Chatzo Official Admins
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] text-[9px] font-black uppercase tracking-wider">
                    Official Staff
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] font-medium">
                  Chatzo Official Office me sirf yahi 10 official users admin rahenge
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Banner Notice */}
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-[#475569] flex items-start space-x-2.5">
            <span className="text-xl select-none">🏢</span>
            <div>
              <p className="font-bold text-[#0F172A] text-[11.5px]">
                Chatzo Official 24/7 Problem &amp; Support Office
              </p>
              <p className="text-[10.5px] text-[#475569] mt-0.5 leading-relaxed">
                Yeh chatroom hamesha list me sabse top pe rahega. Koi bhi new ya existing user yahan aake apni kisi bhi tarah ki problem (Diamonds, Mic, ID, VIP, Harassment) official admins ko bata sakta hai.
              </p>
            </div>
          </div>

          {/* List of 10 Official Admins */}
          <div className="p-4 overflow-y-auto space-y-2.5 flex-1 pr-3">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#4F46E5] px-1 mb-1">
              <span>Official Admin Staff Directory (10 Admins):</span>
              <span className="text-[#059669] text-[10px]">● All 10 Online</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {chatzoOfficialAdmins.map((admin, idx) => {
                const matchedTopic =
                  OFFICIAL_HELPDESK_TOPICS.find((t) => t.adminName === admin.name) ||
                  OFFICIAL_HELPDESK_TOPICS[0];

                return (
                  <div
                    key={admin.id}
                    className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#6366F1]/50 transition shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2.5">
                          <VipAvatar
                            src={admin.avatar}
                            alt={admin.name}
                            vipTier={admin.vipTier}
                            vipLevel={admin.vipLevel}
                            size="md"
                            shape="rounded"
                            showLiveDot={true}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1">
                              <h4 className="text-xs font-black text-[#0F172A] truncate">{admin.name}</h4>
                              <CheckCircle className="w-3 h-3 text-[#6366F1] shrink-0" />
                            </div>
                            <span className="text-[9.5px] font-bold text-[#D97706] block leading-tight truncate">
                              {admin.officialTitle}
                            </span>
                            <span className="text-[9px] text-[#64748B] flex items-center space-x-1 mt-0.5 tabular-nums">
                              <span>📍 {admin.state} HQ</span>
                              <span>•</span>
                              <span className="text-[#059669] font-bold">Seat #{idx + 1}</span>
                            </span>
                          </div>
                        </div>

                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] border border-indigo-200 tabular-nums">
                          Admin #{idx + 1}
                        </span>
                      </div>

                      <p className="text-[10px] text-[#475569] mt-2 line-clamp-2 italic bg-white p-1.5 rounded-xl border border-[#E2E8F0]">
                        "{admin.bio}"
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                      <VipDistinctBadge tier="platinum" size="xs" variant="badge" isActive />
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectAdminToAsk(matchedTopic);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[10px] font-black flex items-center space-x-1 shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Ask Problem</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Close */}
          <div className="p-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between px-5">
            <span className="text-[11px] text-[#64748B]">
              Only Chatzo official users have admin access in this office.
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] transition active:scale-95 cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
