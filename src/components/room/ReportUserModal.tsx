import React, { useState } from 'react';
import { User, ReportReasonCategory } from '../../types';
import { REPORT_REASON_OPTIONS } from '../../data/reportReasons';
import { useApp } from '../../context/AppContext';
import {
  ShieldAlert,
  Flag,
  X,
  CheckCircle2,
  AlertTriangle,
  Lock,
  MessageSquare,
  VolumeX,
  FileText,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface ReportUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User | null;
  seatIndex?: number;
  role?: string;
}

export const ReportUserModal: React.FC<ReportUserModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  seatIndex,
  role,
}) => {
  const { reportUser, activeRoom } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<ReportReasonCategory | null>(
    'inappropriate_language'
  );
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState('');

  if (!isOpen || !targetUser) return null;

  const handleSelectCategory = (cat: ReportReasonCategory) => {
    setSelectedCategory(cat);
    soundEngine.playClick();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory) return;

    const chosenOption = REPORT_REASON_OPTIONS.find((o) => o.id === selectedCategory);
    const reasonTitle = chosenOption ? chosenOption.label : 'Inappropriate Behavior';

    setIsSubmitting(true);
    soundEngine.playClick();

    setTimeout(() => {
      reportUser(targetUser.id, reasonTitle, selectedCategory, details, alsoBlock);
      const generatedTicket = `REP-${Math.floor(100000 + Math.random() * 900000)}`;
      setTicketId(generatedTicket);
      setIsSubmitting(false);
      setIsSubmitted(true);

      setTimeout(() => {
        handleResetAndClose();
      }, 2000);
    }, 600);
  };

  const handleResetAndClose = () => {
    setIsSubmitted(false);
    setIsSubmitting(false);
    setSelectedCategory('inappropriate_language');
    setDetails('');
    setAlsoBlock(true);
    onClose();
  };

  const seatLabel =
    seatIndex !== undefined ? `Seat #${seatIndex + 1}` : role ? role : 'Room Participant';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-y-auto no-scrollbar">
        {/* SUBMITTED SUCCESS VIEW */}
        {isSubmitted ? (
          <div className="py-8 text-center space-y-3 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#10B981] shadow-sm">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#0F172A]">Report Submitted</h3>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                Ticket <span className="font-mono text-[#6366F1] font-bold">{ticketId}</span> has
                been dispatched to our Trust & Safety moderation team.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] max-w-xs mx-auto text-left text-[11px] text-[#475569] space-y-1">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Reported User:</span>
                <span className="font-bold text-[#0F172A]">{targetUser.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Room:</span>
                <span className="font-semibold text-[#1E293B] truncate max-w-[140px]">
                  {activeRoom?.title || 'Party Room'}
                </span>
              </div>
              {alsoBlock && (
                <div className="flex items-center space-x-1 text-rose-600 pt-0.5 font-medium">
                  <VolumeX className="w-3 h-3" />
                  <span>User has been room-blocked for you.</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-2 px-6 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold transition cursor-pointer shadow-sm"
            >
              Done
            </button>
          </div>
        ) : (
          /* REPORT FORM VIEW */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-2xl bg-rose-50 border border-rose-200 text-rose-500 shadow-xs">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-black text-[#0F172A]">Report User</h3>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200">
                      SAFETY
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Flag inappropriate behavior to room moderators
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target User Card */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <img
                    src={targetUser.avatar}
                    alt={targetUser.name}
                    className="w-11 h-11 rounded-full object-cover border border-[#E2E8F0]"
                    referrerPolicy="no-referrer"
                  />
                  {targetUser.vipTier !== 'none' && (
                    <span className="absolute -bottom-1 -right-1 text-[7px] font-black px-1 rounded bg-amber-400 text-slate-950 shadow-xs">
                      {targetUser.vipTier}
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-center space-x-1.5">
                    <h4 className="text-sm font-bold text-[#0F172A]">{targetUser.name}</h4>
                    <span className="text-[10px] text-[#64748B]">@{targetUser.username}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
                    <span className="px-1.5 py-0.5 rounded-md bg-white border border-[#E2E8F0] font-semibold text-[#4F46E5]">
                      {seatLabel}
                    </span>
                    <span>Lv.{targetUser.level}</span>
                    <span>• ID: {targetUser.id.slice(0, 8)}</span>
                  </div>
                </div>
              </div>

              <span className="text-[10px] text-rose-600 font-bold px-2 py-1 rounded-xl bg-rose-50 border border-rose-200">
                Reported
              </span>
            </div>

            {/* Reason Selection Form */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-[#0F172A] uppercase tracking-wider flex items-center justify-between">
                <span>Select Reason *</span>
                <span className="text-[#64748B] normal-case font-normal text-[10px]">
                  Choose closest category
                </span>
              </label>

              <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1 no-scrollbar">
                {REPORT_REASON_OPTIONS.map((opt) => {
                  const isSelected = selectedCategory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectCategory(opt.id)}
                      className={`w-full p-2.5 rounded-xl text-left border transition active:scale-98 flex items-start space-x-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-rose-50 border-rose-400 text-[#0F172A] shadow-xs ring-1 ring-rose-200'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#1E293B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {/* Radio Circle */}
                      <div className="mt-0.5 shrink-0">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center transition ${
                            isSelected
                              ? 'border-rose-500 bg-rose-500'
                              : 'border-[#CBD5E1] bg-white'
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white"></div>}
                        </div>
                      </div>

                      {/* Icon & Description */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-sm select-none">{opt.icon}</span>
                          <span className="text-xs font-bold truncate text-[#0F172A]">
                            {opt.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#64748B] mt-0.5 line-clamp-2 leading-tight">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Additional Details (Optional) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0F172A]">
                <span>Additional Details / Evidence</span>
                <span className="text-[10px] text-[#64748B] font-normal tabular-nums">
                  {details.length}/300 chars
                </span>
              </div>
              <textarea
                value={details}
                maxLength={300}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what occurred, quotes from voice/chat, or context..."
                rows={2}
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-rose-400 resize-none"
              />
            </div>

            {/* Checkbox: Also block user */}
            <label className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                className="w-4 h-4 rounded accent-rose-500 cursor-pointer"
              />
              <div className="flex-1 text-[11px]">
                <span className="font-bold text-[#0F172A] block">
                  Also mute & block this user for me
                </span>
                <span className="text-[10px] text-[#64748B]">
                  Hides their voice audio and chat messages in this room
                </span>
              </div>
            </label>

            {/* Trust & Safety Assurance Note */}
            <div className="flex items-start space-x-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-[10px] text-amber-800">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>
                Room chat logs and recent voice snapshots are attached to this report. False reports
                may result in account restrictions.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-2 pt-1">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="flex-1 py-3 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#475569] hover:bg-[#E2E8F0] transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!selectedCategory || isSubmitting}
                className="flex-[2] py-3 rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 hover:brightness-110 active:scale-98 text-white text-xs font-black tracking-wide shadow-md disabled:opacity-50 flex items-center justify-center space-x-1.5 transition cursor-pointer"
              >
                {isSubmitting ? (
                  <span>Submitting Report...</span>
                ) : (
                  <>
                    <Flag className="w-3.5 h-3.5 fill-current" />
                    <span>Submit Report</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
