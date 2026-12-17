import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Loader2, AlertCircle, ShieldCheck, Clock, ChevronRight } from 'lucide-react';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import {
  getRecentLoginAccounts,
  removeRecentLoginAccount,
  RecentLoginAccount,
} from '../../services/userService';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    isAuthenticated,
    loginWithGoogleProvider,
    isAuthLoading,
    authError,
  } = useApp();

  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeHintEmail, setActiveHintEmail] = useState<string | null>(null);
  const [recentAccounts, setRecentAccounts] = useState<RecentLoginAccount[]>(() =>
    getRecentLoginAccounts()
  );

  useEffect(() => {
    if (isAuthModalOpen) {
      setRecentAccounts(getRecentLoginAccounts());
    }
  }, [isAuthModalOpen]);

  if (!isAuthModalOpen || isAuthenticated) return null;

  const displayError = localError || authError;

  const handleGoogleAuth = async (hintEmail?: string) => {
    setLocalError(null);
    setIsSubmitting(true);
    setActiveHintEmail(hintEmail || null);
    try {
      const res = await loginWithGoogleProvider(hintEmail);
      if (res.success) {
        setRecentAccounts(getRecentLoginAccounts());
      } else {
        setLocalError(
          res.error || 'Google Sign-In was cancelled or failed. Please try again with a valid Gmail account.'
        );
      }
    } catch (err: any) {
      setLocalError(err?.message || 'Unable to sign in with Google.');
    } finally {
      setIsSubmitting(false);
      setActiveHintEmail(null);
    }
  };

  const handleRemoveRecent = (e: React.MouseEvent, email: string) => {
    e.stopPropagation();
    setRecentAccounts(removeRecentLoginAccount(email));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-6 shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] pointer-events-none" />

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            className="absolute top-4 right-4 z-10 p-1.5 rounded-full bg-white/80 hover:bg-slate-100 text-[#64748B] hover:text-[#0F172A] transition border border-[#E2E8F0]"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header */}
        <div className="relative z-10 text-center mb-5">
          <img
            src={CHATZO_LOGO_URL}
            alt="Chatzo Logo"
            className="w-16 h-16 mx-auto rounded-2xl object-cover mb-3 shadow-[0_6px_18px_rgba(99,102,241,0.28)]"
          />
          <h2 className="text-2xl font-black tracking-wider bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] bg-clip-text text-transparent font-['Space_Grotesk']">
            CHATZO
          </h2>
          <p className="text-xs text-[#64748B] mt-1">
            Sign in with your verified Google / Gmail account to join live voice rooms
          </p>
        </div>

        {/* Error Alert */}
        {displayError && (
          <div className="relative z-10 mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="flex-1 text-[11px] leading-relaxed break-words">
              {displayError}
            </div>
          </div>
        )}

        {/* Recent Login Accounts */}
        {recentAccounts.length > 0 && (
          <div className="relative z-10 mb-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#0F172A] px-1">
              <span className="flex items-center gap-1.5 font-bold">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                <span>Recent Login</span>
              </span>
              <span className="text-[10px] text-[#64748B]">Restores same ID</span>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto no-scrollbar">
              {recentAccounts.map((acc) => {
                const isThisLoading =
                  (isSubmitting || isAuthLoading) && activeHintEmail === acc.email;
                return (
                  <div
                    key={acc.email}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!isSubmitting && !isAuthLoading) {
                        handleGoogleAuth(acc.email);
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting && !isAuthLoading) {
                        e.preventDefault();
                        handleGoogleAuth(acc.email);
                      }
                    }}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-indigo-50/60 border border-[#E2E8F0] hover:border-indigo-300 flex items-center justify-between gap-2 cursor-pointer transition active:scale-[0.98] ${
                      isSubmitting || isAuthLoading ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={acc.avatar}
                        alt={acc.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-indigo-200 shrink-0"
                      />
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#0F172A] truncate">
                            {acc.name}
                          </span>
                          {acc.uniqueId && (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded shrink-0 tabular-nums">
                              ID:{acc.uniqueId}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[#64748B] truncate">{acc.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isThisLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-indigo-500" />
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${acc.email}`}
                        onClick={(e) => handleRemoveRecent(e, acc.email)}
                        className="p-1 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* REAL GOOGLE / GMAIL SIGN-IN ONLY */}
        <div className="relative z-10 space-y-3">
          <button
            type="button"
            disabled={isSubmitting || isAuthLoading}
            onClick={() => handleGoogleAuth()}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs shadow-[0_6px_20px_rgba(99,102,241,0.3)] flex items-center justify-center space-x-2.5 transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {(isSubmitting || isAuthLoading) && !activeHintEmail ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Connecting Google...</span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.4l3.7 2.9C6.5 7.4 9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.6 14.7c-.2-.7-.4-1.5-.4-2.3 0-.8.1-1.6.4-2.3L1.9 7.2C.7 9.6 0 12.2 0 15s.7 5.4 1.9 7.8l3.7-2.9c-.2-.7-.4-1.5-.4-2.3z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.4-6.4-5.3L1.9 16c1.8 3.8 5.6 7 10.1 7z"
                    />
                  </svg>
                </span>
                <span>Continue with Google / Gmail</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-[#64748B]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
            <span>Only verified Gmail accounts are supported</span>
          </div>
        </div>
      </div>
    </div>
  );
};
