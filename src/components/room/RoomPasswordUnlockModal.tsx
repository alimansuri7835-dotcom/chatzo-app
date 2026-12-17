import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Unlock, KeyRound, X, LogOut, Eye, EyeOff, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Room } from '../../types';
import { soundEngine } from '../../utils/soundEffects';

interface RoomPasswordUnlockModalProps {
  isOpen: boolean;
  room: Room;
  onSuccess: () => void;
  onCancel: () => void;
  isTestMode?: boolean;
}

export const RoomPasswordUnlockModal: React.FC<RoomPasswordUnlockModalProps> = ({
  isOpen,
  room,
  onSuccess,
  onCancel,
  isTestMode = false,
}) => {
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [showDigits, setShowDigits] = useState<boolean>(false);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);

  const targetPassword = room.lockPassword || '1234';

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setErrorMsg('');
      setIsShaking(false);
      setIsUnlocked(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDigitPress = (digit: string) => {
    if (pin.length >= 4) return;
    soundEngine.playClick();
    setErrorMsg('');
    const newPin = pin + digit;
    setPin(newPin);

    // Auto-verify on 4th digit
    if (newPin.length === 4) {
      verifyPin(newPin);
    }
  };

  const handleBackspace = () => {
    soundEngine.playClick();
    setErrorMsg('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    soundEngine.playClick();
    setErrorMsg('');
    setPin('');
  };

  const verifyPin = (candidatePin: string) => {
    if (candidatePin === targetPassword) {
      soundEngine.playSuccess();
      setIsUnlocked(true);
      setTimeout(() => {
        onSuccess();
      }, 700);
    } else {
      soundEngine.playError();
      setIsShaking(true);
      setErrorMsg('Incorrect 4-digit PIN! Please try again.');
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
      }, 600);
    }
  };

  const keypadNumbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className={`relative w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden ${
            isShaking ? 'animate-shake' : ''
          }`}
        >
          {/* Subtle Top Pastel Header Tint */}
          <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-56 h-32 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] blur-2xl pointer-events-none" />

          {/* Close button for test mode */}
          {isTestMode && (
            <button
              type="button"
              onClick={onCancel}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Header Icon & Title */}
          <div className="flex flex-col items-center text-center relative z-10">
            <div className="relative mb-3">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] p-0.5 shadow-md flex items-center justify-center">
                <div className="w-full h-full rounded-2xl bg-white flex items-center justify-center">
                  {isUnlocked ? (
                    <Unlock className="w-8 h-8 text-[#10B981] animate-bounce" />
                  ) : (
                    <Lock className="w-8 h-8 text-[#6366F1]" />
                  )}
                </div>
              </div>
              <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-white text-[9px] font-black uppercase tracking-wider shadow-xs">
                4-PIN
              </span>
            </div>

            <h2 className="text-lg font-black text-[#0F172A] tracking-wide">
              {isUnlocked ? 'Room Unlocked! 🎉' : 'Chatroom Is Locked'}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 max-w-[260px] leading-relaxed">
              {isTestMode
                ? 'Testing 4-digit password unlock screen as seen by room visitors.'
                : 'Enter the 4-digit numeric password set by room host to unlock and enter.'}
            </p>
            {isTestMode && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-black text-[#D97706] tabular-nums">
                Correct PIN: {targetPassword}
              </span>
            )}
          </div>

          {/* 4 PIN Display Boxes */}
          <div className="my-5 flex items-center justify-center gap-3 relative z-10">
            {[0, 1, 2, 3].map((idx) => {
              const char = pin[idx];
              const isFilled = char !== undefined;
              const isCurrent = pin.length === idx;

              return (
                <div
                  key={idx}
                  className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-black transition-all tabular-nums ${
                    isUnlocked
                      ? 'border-[#10B981] bg-emerald-50 text-[#059669] shadow-xs'
                      : isFilled
                      ? 'border-[#6366F1] bg-indigo-50 text-[#4F46E5] shadow-xs scale-105'
                      : isCurrent
                      ? 'border-[#8B5CF6] bg-[#F5F3FF] text-[#6366F1] animate-pulse'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]'
                  }`}
                >
                  {isFilled ? (showDigits ? char : '●') : ''}
                </div>
              );
            })}
          </div>

          {/* Controls row: Visibility toggle & Error */}
          <div className="flex items-center justify-between px-2 mb-3 text-xs relative z-10">
            <button
              type="button"
              onClick={() => setShowDigits(!showDigits)}
              className="flex items-center space-x-1 text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              {showDigits ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="text-[11px]">{showDigits ? 'Hide digits' : 'Show digits'}</span>
            </button>

            {errorMsg ? (
              <span className="text-[#E11D48] font-bold text-[11px] flex items-center gap-1 animate-pulse">
                <ShieldAlert className="w-3 h-3" />
                {errorMsg}
              </span>
            ) : (
              <span className="text-[#94A3B8] text-[10px] font-medium tabular-nums">
                {pin.length}/4 digits
              </span>
            )}
          </div>

          {/* Custom Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2 px-1 relative z-10">
            {keypadNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigitPress(num)}
                className="py-3 rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F5F9] active:bg-indigo-100 active:scale-95 border border-[#E2E8F0] text-lg font-bold text-[#0F172A] transition cursor-pointer flex items-center justify-center shadow-xs tabular-nums"
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="py-3 rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] active:scale-95 border border-[#E2E8F0] text-xs font-black text-[#64748B] hover:text-[#0F172A] transition cursor-pointer flex items-center justify-center uppercase tracking-wider"
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => handleDigitPress('0')}
              className="py-3 rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F5F9] active:bg-indigo-100 active:scale-95 border border-[#E2E8F0] text-lg font-bold text-[#0F172A] transition cursor-pointer flex items-center justify-center shadow-xs tabular-nums"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              className="py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 active:scale-95 border border-amber-200 text-xs font-black text-[#D97706] transition cursor-pointer flex items-center justify-center"
            >
              ⌫ Delete
            </button>
          </div>

          {/* Action Row */}
          <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center gap-2 relative z-10">
            {!isTestMode ? (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Room</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-xs font-bold transition cursor-pointer"
              >
                Close Preview
              </button>
            )}

            <button
              type="button"
              disabled={pin.length !== 4 || isUnlocked}
              onClick={() => verifyPin(pin)}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
                pin.length === 4
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:brightness-105 active:scale-95'
                  : 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] cursor-not-allowed'
              }`}
            >
              {isUnlocked ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Success!</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Unlock Room</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
