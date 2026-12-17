import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, ShieldCheck, Store, Phone, FileText, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { submitUserAgencyForm, subscribeToUserAgencyApplication, AgencyApplication } from '../../services/rechargeAgencyService';

interface AgencyApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  applicationId?: string;
}

export const AgencyApplicationModal: React.FC<AgencyApplicationModalProps> = ({
  isOpen,
  onClose,
  applicationId: propAppId,
}) => {
  const { user, showToast } = useApp();
  const [userApp, setUserApp] = useState<AgencyApplication | null>(null);
  const [agencyName, setAgencyName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [idProofNote, setIdProofNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !user?.id) return;
    const unsub = subscribeToUserAgencyApplication(user.id, (app) => {
      setUserApp(app);
      if (app && app.agencyName) setAgencyName(app.agencyName);
      if (app && app.mobileNumber) setMobileNumber(app.mobileNumber);
      if (app && app.idProofNote) setIdProofNote(app.idProofNote);
    });
    return () => unsub();
  }, [isOpen, user?.id]);

  if (!isOpen || !user) return null;

  const targetAppId = propAppId || userApp?.id;
  const isInvited = userApp?.status === 'invited';
  const isPendingReview = userApp?.status === 'pending_review';
  const isApproved = userApp?.status === 'approved';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agencyName.trim() || !mobileNumber.trim()) {
      showToast('Please enter your Agency Name and Mobile Number.', 'error');
      return;
    }
    if (!targetAppId) {
      showToast('No active Recharge Agency invitation found. Master Admin must send you an invite first.', 'error');
      return;
    }

    soundEngine.playClick();
    setIsSubmitting(true);

    try {
      await submitUserAgencyForm({
        applicationId: targetAppId,
        agencyName,
        mobileNumber,
        idProofNote,
      });
      soundEngine.playSuccess();
      showToast('Recharge Agency application submitted successfully! Pending admin review.', 'success');
      onClose();
    } catch (err: any) {
      console.error('Failed to submit agency application:', err);
      showToast(err?.message || 'Failed to submit application. Please retry.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-md animate-in fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-5 text-[#0F172A] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#0F172A] flex items-center space-x-1.5">
                <span>Recharge Agency Application</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Official Chatzo Reseller Program (Invite-Only)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer transition active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!userApp ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
              <Store className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-black text-[#0F172A]">No Agency Invite Received</h4>
            <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed">
              Recharge Agency applications are invite-only. Master Admin (`78350001`) must send you an application form invite to your Inbox before you can apply.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-xs font-black transition cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : isPendingReview ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h4 className="text-base font-black text-[#0F172A]">Application Under Admin Review</h4>
            <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed">
              Your form details have been submitted to Master Admin (`78350001`). Once approved, your Recharge Agency portal and wholesale quota will unlock instantly.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black shadow-md cursor-pointer active:scale-95 transition"
            >
              Done
            </button>
          </div>
        ) : isApproved ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-base font-black text-[#0F172A]">Agency Approved! 🎉</h4>
            <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed">
              Your Recharge Agency is active. Open the Agency Portal from your Wallet to start recharging users instantly!
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md cursor-pointer active:scale-95 transition"
            >
              Open Portal
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-4 space-y-3.5">
            {/* Auto-filled User Details */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-[#64748B] block font-bold">Invited Applicant ID &amp; Name</span>
                <span className="font-black text-[#0F172A]">
                  {user.name} <span className="font-mono text-[#6366F1]">({user.uniqueId || user.id})</span>
                </span>
              </div>
              <Sparkles className="w-4 h-4 text-amber-500" />
            </div>

            {/* Agency Name */}
            <div className="space-y-1">
              <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider block">
                Agency Name *
              </label>
              <input
                type="text"
                required
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="e.g. Royal Chatzo Recharges"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-bold text-[#0F172A] outline-none transition"
              />
            </div>

            {/* Mobile / WhatsApp Number */}
            <div className="space-y-1">
              <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider block">
                Mobile / WhatsApp Number *
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-bold text-[#0F172A] outline-none transition"
                />
              </div>
            </div>

            {/* ID Proof / Reference Note */}
            <div className="space-y-1">
              <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider block">
                ID Proof / Reference Note
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 w-4 h-4 text-[#94A3B8]" />
                <textarea
                  rows={2}
                  value={idProofNote}
                  onChange={(e) => setIdProofNote(e.target.value)}
                  placeholder="Enter Government ID number or reference note..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-bold text-[#0F172A] outline-none transition resize-none"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white font-black text-xs uppercase tracking-wider shadow-md active:scale-95 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2 mt-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Application...</span>
                </>
              ) : (
                <>
                  <Store className="w-4 h-4" />
                  <span>Submit Agency Form</span>
                </>
              )}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
