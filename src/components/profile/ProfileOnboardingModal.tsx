import React, { useState, useEffect, useRef } from 'react';
import {
  User as UserIcon,
  Calendar,
  Sparkles,
  Shield,
  Heart,
  Info,
  CheckCircle2,
  Camera,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { updateUserProfileInFirestore, saveCachedProfile } from '../../services/userService';
import { PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';

const PRESET_AVATARS = PRESET_AVATAR_DATA_URIS.slice(0, 6);

function getZodiacSign(month: number, day: number): { name: string; symbol: string } {
  if ((month === 1 && day <= 19) || (month === 12 && day >= 22)) return { name: 'Capricorn', symbol: '♑' };
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return { name: 'Aquarius', symbol: '♒' };
  if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return { name: 'Pisces', symbol: '♓' };
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return { name: 'Aries', symbol: '♈' };
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return { name: 'Taurus', symbol: '♉' };
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return { name: 'Gemini', symbol: '♊' };
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return { name: 'Cancer', symbol: '♋' };
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return { name: 'Leo', symbol: '♌' };
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return { name: 'Virgo', symbol: '♍' };
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return { name: 'Libra', symbol: '♎' };
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return { name: 'Scorpio', symbol: '♏' };
  return { name: 'Sagittarius', symbol: '♐' };
}

interface ProfileOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileOnboardingModal: React.FC<ProfileOnboardingModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, updateUser, showToast } = useApp();

  const [name, setName] = useState(user.name || '');
  const [avatar, setAvatar] = useState(user.avatar || PRESET_AVATARS[0]);
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(user.gender || 'male');
  const [dob, setDob] = useState(user.dob || user.birthday || '2002-01-01');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync initial state when modal opens
  useEffect(() => {
    if (isOpen && user) {
      setName(
        user.name && user.name !== 'Chatzo Star' && user.name !== 'Chatzo User'
          ? user.name
          : ''
      );
      setAvatar(user.avatar || PRESET_AVATARS[0]);
      if (user.gender) setGender(user.gender);
      if (user.dob || user.birthday) {
        const raw = user.dob || user.birthday || '2002-01-01';
        if (raw.includes('/')) {
          const parts = raw.split('/');
          if (parts.length === 3) {
            setDob(`${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`);
          } else {
            setDob(raw);
          }
        } else {
          setDob(raw);
        }
      } else {
        setDob('2002-01-01');
      }
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) return;
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 256;
          let w = img.width || maxDim;
          let h = img.height || maxDim;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.max(1, Math.round((h * maxDim) / w));
              w = maxDim;
            } else {
              w = Math.max(1, Math.round((w * maxDim) / h));
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL('image/jpeg', 0.8);
            setAvatar(compressed);
            return;
          }
        } catch {}
        setAvatar(rawDataUrl);
      };
      img.onerror = () => setAvatar(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Calculate age and zodiac
  let calculatedAge = 22;
  let calculatedZodiac = { name: 'Capricorn', symbol: '♑' };

  if (dob) {
    const birthDate = new Date(dob);
    if (!isNaN(birthDate.getTime())) {
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      calculatedAge = Math.max(13, Math.min(100, age));
      calculatedZodiac = getZodiacSign(birthDate.getMonth() + 1, birthDate.getDate());
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setError('Please enter your profile name (at least 2 characters)');
      return;
    }

    if (!dob) {
      setError('Please select your Date of Birth (DOB)');
      return;
    }

    setIsSubmitting(true);
    try {
      const updates = {
        name: trimmedName,
        avatar: avatar || PRESET_AVATARS[0],
        gender,
        dob,
        birthday: dob,
        age: calculatedAge,
        zodiac: calculatedZodiac.name,
        isProfileCompleted: true,
      };

      // Save immediately in email/UID profile cache so future logins with this Gmail go straight to Chatzo
      saveCachedProfile({
        ...user,
        ...updates,
        id: user.id,
        email: user.email,
      });

      // Update in-memory & localStorage session first for instant UX
      await updateUser(updates);

      // Persist to Firestore (non-blocking timeout inside updateUserProfileInFirestore)
      await updateUserProfileInFirestore(user.id, {
        ...updates,
        email: user.email,
      });

      try {
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#a855f7', '#ec4899', '#f59e0b', '#06b6d4'],
        });
      } catch {}

      soundEngine.playSuccess();
      showToast('🎉 Profile saved! Welcome to Chatzo!', 'success');
      onClose();
    } catch (err: any) {
      console.error('Profile setup error:', err);
      setError(err.message || 'Failed to update profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-[0_20px_50px_rgba(15,23,42,0.16)] overflow-hidden text-[#0F172A] my-auto">
        {/* Ambient Pastel Header Wash */}
        <div
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          className="absolute top-0 left-0 right-0 h-32 pointer-events-none"
        />

        {/* Header */}
        <div className="text-center mb-4 relative z-10">
          <h2 className="text-lg font-black text-[#0F172A] flex items-center justify-center space-x-1.5">
            <Sparkles className="w-5 h-5 text-[#6366F1]" />
            <span>Complete Your Profile</span>
          </h2>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            Set your Photo, Name, Gender &amp; Birthday once for this Gmail
          </p>

          {/* Permanent Unique ID Banner */}
          <div className="mt-2 inline-flex items-center space-x-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[10px] font-mono shadow-2xs">
            <Shield className="w-3 h-3 text-amber-500 shrink-0" />
            <span className="text-[#64748B] font-sans font-semibold">Chatzo ID:</span>
            <span className="font-black text-amber-700 tracking-wider tabular-nums">
              #{user.uniqueId || user.id.replace('u-', '')}
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-600 flex items-center space-x-2 relative z-10">
            <Info className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 relative z-10">
          {/* 0. Profile Avatar / DP Picker */}
          <div className="flex flex-col items-center">
            <div className="relative group">
              <img
                src={avatar}
                alt="Profile Avatar"
                className="w-20 h-20 rounded-full object-cover border-2 border-[#6366F1] shadow-md bg-white"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center border-2 border-white shadow-md cursor-pointer active:scale-95"
                title="Upload Photo from Gallery"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            {/* Quick Preset Avatars */}
            <div className="flex items-center space-x-2 mt-2.5">
              {PRESET_AVATARS.map((presetUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setAvatar(presetUrl);
                  }}
                  className={`w-8 h-8 rounded-full overflow-hidden border-2 transition cursor-pointer ${
                    avatar === presetUrl
                      ? 'border-[#6366F1] scale-110 shadow-sm'
                      : 'border-[#E2E8F0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={presetUrl} alt={`Avatar ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* 1. Profile Name */}
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1 flex items-center justify-between">
              <span className="flex items-center space-x-1.5">
                <UserIcon className="w-3.5 h-3.5 text-[#6366F1]" />
                <span>Profile Name (नाम)</span>
              </span>
              <span className="text-[10px] text-[#64748B] tabular-nums">{name.length}/30</span>
            </label>
            <input
              type="text"
              required
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your display name (e.g. Aaryan, Priya...)"
              className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-[#94A3B8] focus:bg-white focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1] transition"
            />
          </div>

          {/* 2. Gender Selection */}
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1 flex items-center space-x-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              <span>Gender (लिंग)</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGender('male');
                }}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                  gender === 'male'
                    ? 'bg-sky-50 border-sky-400 text-sky-700 shadow-xs ring-1 ring-sky-400'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]'
                }`}
              >
                <span className="text-sm">👦</span>
                <span>Male</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGender('female');
                }}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                  gender === 'female'
                    ? 'bg-rose-50 border-rose-400 text-rose-700 shadow-xs ring-1 ring-rose-400'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]'
                }`}
              >
                <span className="text-sm">👧</span>
                <span>Female</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGender('other');
                }}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                  gender === 'other'
                    ? 'bg-indigo-50 border-[#6366F1] text-[#6366F1] shadow-xs ring-1 ring-[#6366F1]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]'
                }`}
              >
                <span className="text-sm">🌈</span>
                <span>Other</span>
              </button>
            </div>
          </div>

          {/* 3. Date of Birth (DOB) */}
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1 flex items-center justify-between">
              <span className="flex items-center space-x-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500" />
                <span>Date of Birth (जन्मतिथि / DOB)</span>
              </span>
              <span className="text-[10px] text-amber-700 font-semibold">
                {calculatedAge} Yrs • {calculatedZodiac.symbol} {calculatedZodiac.name}
              </span>
            </label>
            <input
              type="date"
              required
              value={dob}
              max={new Date().toISOString().split('T')[0]}
              min="1940-01-01"
              onChange={(e) => setDob(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] focus:bg-white focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1] transition cursor-pointer"
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-sm shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-98 transition flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <span className="flex items-center space-x-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Saving Profile...</span>
              </span>
            ) : (
              <span className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Profile &amp; Enter Chatzo 🚀</span>
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

