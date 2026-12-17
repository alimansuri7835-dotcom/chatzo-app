import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Check,
  X,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Clock,
  ChevronRight,
  Copy,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import { FIRESTORE_PROJECT_ID } from '../../lib/firebase';
import {
  getRecentLoginAccounts,
  removeRecentLoginAccount,
  RecentLoginAccount,
} from '../../services/userService';

export const LoginScreen: React.FC = () => {
  const {
    loginWithGoogleProvider,
    isAuthLoading,
    authError,
    showToast,
  } = useApp();

  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(true);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState<boolean>(false);
  const [modalPolicyType, setModalPolicyType] = useState<string>('terms');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [activeHintEmail, setActiveHintEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentAccounts, setRecentAccounts] = useState<RecentLoginAccount[]>(() =>
    getRecentLoginAccounts()
  );

  // Refresh recent accounts when screen regains focus
  useEffect(() => {
    const syncRecent = () => setRecentAccounts(getRecentLoginAccounts());
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncRecent();
        setTimeout(() => {
          setIsSubmitting(false);
          setActiveHintEmail(null);
        }, 400);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const handleGoogleSignIn = async (hintEmail?: string) => {
    if (!agreedToTerms) {
      showToast('Please agree to Terms of Service & Privacy Policy', 'error');
      return;
    }

    soundEngine.playClick();
    setIsSubmitting(true);
    setActiveHintEmail(hintEmail || null);
    setErrorMessage(null);

    try {
      const res = await loginWithGoogleProvider(hintEmail);
      if (res.success) {
        soundEngine.playLevelUp();
        setRecentAccounts(getRecentLoginAccounts());
      } else {
        setErrorMessage(
          res.error || 'Google Sign-In was cancelled or failed. Please try again with a valid Gmail account.'
        );
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Unable to sign in with Google. Please check your connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
      setActiveHintEmail(null);
    }
  };

  const handleRemoveRecent = (e: React.MouseEvent, email: string) => {
    e.stopPropagation();
    soundEngine.playClick();
    setRecentAccounts(removeRecentLoginAccount(email));
  };

  const openPolicy = (type: string) => {
    setModalPolicyType(type);
    setIsTermsModalOpen(true);
  };

  const displayedError = errorMessage || authError;
  const isUnauthorizedDomainError = Boolean(
    displayedError && displayedError.toLowerCase().includes('not authorized for google sign-in')
  );
  const currentHostname =
    typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '';

  const handleCopyHostname = async (value: string) => {
    if (!value) return;
    soundEngine.playClick();
    try {
      await navigator.clipboard?.writeText(value);
      showToast(`Copied "${value}" — paste it in Firebase Authorized Domains`, 'success');
    } catch {
      showToast(`Add "${value}" in Firebase Authorized Domains`, 'info');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-between max-w-md mx-auto w-full px-6 py-6 font-sans relative selection:bg-indigo-500 selection:text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between pt-2">
        <div className="w-6" />
        <h1 className="text-base font-bold text-[#0F172A] tracking-tight">
          Sign in to Chatzo
        </h1>
        <div className="w-6" />
      </div>

      {/* Main Google / Gmail Authentication Card */}
      <div className="flex flex-col items-center justify-center my-auto w-full pt-4 pb-6">
        <div className="w-full max-w-xs rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] overflow-hidden mb-5">
          <div className="px-5 py-6 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex flex-col items-center text-center">
            <img
              src={CHATZO_LOGO_URL}
              alt="Chatzo Logo"
              className="w-20 h-20 rounded-3xl object-cover shadow-[0_6px_20px_rgba(99,102,241,0.28)] mb-3"
            />

            <h2 className="text-2xl font-black text-[#0F172A] tracking-wide">
              CHATZO
            </h2>
            <p className="text-xs text-[#64748B] text-center max-w-[240px] mt-1">
              Join voice rooms, make friends &amp; celebrate parties with your verified Google account
            </p>
          </div>
        </div>

        {/* Clean Error Banner */}
        {displayedError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs w-full max-w-xs space-y-2 animate-in fade-in">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed text-left break-words">{displayedError}</span>
            </div>

            {isUnauthorizedDomainError && currentHostname && (
              <div className="pt-2 border-t border-rose-200/80 space-y-1.5 text-[11px] text-rose-900">
                <p className="font-semibold text-left leading-snug">
                  Add this domain in Firebase Console ({FIRESTORE_PROJECT_ID}) → Authentication → Settings → Authorized domains:
                </p>
                <div className="flex items-center justify-between gap-2 bg-white border border-rose-200 rounded-xl px-2.5 py-1.5">
                  <span className="font-mono text-[10.5px] text-[#0F172A] truncate select-all">
                    {currentHostname}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyHostname(currentHostname)}
                    className="shrink-0 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* RECENT LOGIN SECTION */}
        {recentAccounts.length > 0 && (
          <div className="w-full max-w-xs mt-2 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-[#0F172A] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                <span>Recent Login</span>
              </span>
              <span className="text-[10px] text-[#64748B]">Same ID &amp; data restored</span>
            </div>

            <div className="space-y-2">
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
                        handleGoogleSignIn(acc.email);
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting && !isAuthLoading) {
                        e.preventDefault();
                        handleGoogleSignIn(acc.email);
                      }
                    }}
                    className={`w-full p-2.5 rounded-2xl border border-[#E2E8F0] bg-white hover:border-indigo-300 hover:bg-indigo-50/40 transition flex items-center justify-between gap-2.5 cursor-pointer shadow-[0_4px_20px_rgba(15,23,42,0.06)] active:scale-[0.98] ${
                      isSubmitting || isAuthLoading ? 'opacity-70 pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={acc.avatar}
                        alt={acc.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-indigo-100 shadow-sm shrink-0"
                      />
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#0F172A] truncate">
                            {acc.name}
                          </span>
                          {acc.uniqueId && (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
                              ID:{acc.uniqueId}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B] truncate">{acc.email}</p>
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
                        aria-label={`Remove ${acc.email} from recent logins`}
                        onClick={(e) => handleRemoveRecent(e, acc.email)}
                        className="p-1 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <div className="h-px flex-1 bg-[#E2E8F0]" />
              <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">
                or use another Gmail
              </span>
              <div className="h-px flex-1 bg-[#E2E8F0]" />
            </div>
          </div>
        )}

        {/* PRIMARY GOOGLE / GMAIL SIGN-IN BUTTON */}
        <div className={`w-full max-w-xs ${recentAccounts.length > 0 ? 'mt-3' : 'mt-3'} space-y-3`}>
          <button
            type="button"
            disabled={isSubmitting || isAuthLoading}
            onClick={() => handleGoogleSignIn()}
            className="w-full py-3.5 px-5 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-extrabold text-sm shadow-[0_6px_20px_rgba(99,102,241,0.3)] transition active:scale-[0.98] flex items-center justify-center space-x-3 cursor-pointer disabled:opacity-60"
          >
            {(isSubmitting || isAuthLoading) && !activeHintEmail ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-white" />
                <span>Connecting Google...</span>
              </>
            ) : (
              <>
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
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

          <p className="text-[11px] text-[#64748B] text-center">
            Verified Gmail sign-in required for account protection
          </p>
        </div>

        {/* Terms and Policies */}
        <div className="mt-6 flex items-start space-x-2 text-[11px] text-[#64748B] leading-relaxed text-left w-full max-w-xs">
          <button
            type="button"
            onClick={() => setAgreedToTerms(!agreedToTerms)}
            className={`w-4 h-4 rounded-full mt-0.5 shrink-0 flex items-center justify-center transition cursor-pointer ${
              agreedToTerms ? 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-xs' : 'border border-[#E2E8F0] bg-white'
            }`}
          >
            {agreedToTerms && <Check className="w-2.5 h-2.5 stroke-[3]" />}
          </button>

          <div className="text-[11px] text-[#64748B] leading-snug">
            <span>I have read and agreed to </span>
            <button
              type="button"
              onClick={() => openPolicy('terms')}
              className="underline text-[#0F172A] font-semibold hover:text-indigo-600 cursor-pointer"
            >
              Terms of Service
            </button>
            <span> &amp; </span>
            <button
              type="button"
              onClick={() => openPolicy('privacy')}
              className="underline text-gray-700 font-semibold hover:text-black cursor-pointer"
            >
              Privacy Policy
            </button>
            <span> &amp; </span>
            <button
              type="button"
              onClick={() => openPolicy('rules')}
              className="underline text-gray-700 font-semibold hover:text-black cursor-pointer"
            >
              Platform Rules
            </button>
            <span> &amp; </span>
            <button
              type="button"
              onClick={() => openPolicy('child-safety')}
              className="underline text-gray-700 font-semibold hover:text-black cursor-pointer"
            >
              Child Safety Policy SOP
            </button>
          </div>
        </div>
      </div>

      <div className="pb-4 pt-4 text-center">
        <span className="text-[11px] text-[#64748B]">
          Powered by Google Authentication
        </span>
      </div>

      {/* TERMS & LEGAL POLICIES MODAL */}
      {isTermsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_16px_48px_rgba(15,23,42,0.16)] space-y-3.5 max-h-[85vh] flex flex-col animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>
                  {modalPolicyType === 'terms' && 'Terms of Service'}
                  {modalPolicyType === 'privacy' && 'Privacy Policy'}
                  {modalPolicyType === 'rules' && 'Platform Rules'}
                  {modalPolicyType === 'child-safety' && 'Child Safety Policy SOP'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsTermsModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 text-xs text-[#64748B] pr-1 leading-relaxed flex-1">
              {modalPolicyType === 'terms' && (
                <>
                  <p>
                    <strong className="text-[#0F172A]">1. Acceptance:</strong> By logging into Chatzo Voice Chatroom, you agree to follow all community terms and local laws.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">2. Account Security:</strong> You are responsible for safeguarding your Google account login and any activity conducted from your profile.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">3. Virtual Goods:</strong> Diamonds and virtual gifts are digital platform items and cannot be refunded or exchanged outside the app.
                  </p>
                </>
              )}

              {modalPolicyType === 'privacy' && (
                <>
                  <p>
                    <strong className="text-[#0F172A]">1. Data Collection:</strong> We only store your Google profile display name, public avatar URL, and assigned numeric ID to power in-room voice chat and gifting.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">2. Zero Email Exposure:</strong> Your private Gmail address is never made public in chatrooms or profiles.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">3. Data Protection:</strong> All voice stream signaling and database records are protected by Cloud Firestore security rules.
                  </p>
                </>
              )}

              {modalPolicyType === 'rules' && (
                <>
                  <p>
                    <strong className="text-[#0F172A]">1. Respectful Audio:</strong> No hate speech, abuse, bullying, or harassment over voice seats or chatroom text.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">2. Clean Stage:</strong> Stage hosts have full authority to lock mic seats, mute violators, or remove disruptive listeners.
                  </p>
                </>
              )}

              {modalPolicyType === 'child-safety' && (
                <>
                  <p>
                    <strong className="text-[#0F172A]">1. Age Restriction:</strong> Chatzo Voice Chatroom is intended for users 18 years of age or older.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">2. Zero Tolerance:</strong> Any exploitation or inappropriate behavior directed towards minors results in an instant permanent hardware/IP ban and report to authorities.
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAgreedToTerms(true);
                setIsTermsModalOpen(false);
              }}
              className="w-full py-2.5 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold cursor-pointer active:scale-95 transition shadow-md"
            >
              Agree &amp; Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
