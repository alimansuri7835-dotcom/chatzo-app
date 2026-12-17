import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { INDIAN_STATES } from '../../data/tournamentData';
import { X, Camera, AlertCircle, Check, Sparkles } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

function compressTeamDpFile(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = String(event.target?.result || '');
      if (!dataUrl) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 256;
          let width = img.width || 256;
          let height = img.height || 256;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
            return;
          }
        } catch {
          // Fall back to original if canvas fails
        }
        resolve(dataUrl);
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTeamCreated?: (teamId: string) => void;
}

export const CreateTeamModal: React.FC<CreateTeamModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    user,
    tournamentTeams,
    tournamentTeamRequests,
    submitTournamentTeamRequest,
  } = useApp();

  const [teamAvatar, setTeamAvatar] = useState<string>('');
  const [teamName, setTeamName] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>(
    user.state && INDIAN_STATES.includes(user.state) ? user.state : ''
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const trimmedName = teamName.trim();
  const isNameTaken =
    trimmedName.length >= 3 &&
    (tournamentTeams.some((t) => t.name.trim().toLowerCase() === trimmedName.toLowerCase()) ||
      tournamentTeamRequests.some(
        (r) =>
          r.status === 'pending' &&
          r.teamName.trim().toLowerCase() === trimmedName.toLowerCase()
      ));

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please choose a valid image file (JPG, PNG, WEBP).');
      soundEngine.playError();
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Image size must be under 10MB.');
      soundEngine.playError();
      return;
    }
    setErrorMessage(null);
    setIsProcessingImage(true);
    const compressed = await compressTeamDpFile(file);
    setIsProcessingImage(false);
    if (compressed) {
      setTeamAvatar(compressed);
      soundEngine.playSuccess();
    } else {
      setErrorMessage('Could not load image. Please try another photo.');
      soundEngine.playError();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!teamAvatar) {
      setErrorMessage('Please upload a Team Avatar.');
      soundEngine.playError();
      return;
    }
    if (trimmedName.length < 3 || trimmedName.length > 16) {
      setErrorMessage('Team Name must be between 3 and 16 characters.');
      soundEngine.playError();
      return;
    }
    if (isNameTaken) {
      setErrorMessage('This Team Name is already taken. Please choose a unique name.');
      soundEngine.playError();
      return;
    }
    if (!selectedState) {
      setErrorMessage('Please select your State.');
      soundEngine.playError();
      return;
    }

    const result = submitTournamentTeamRequest({
      teamName: trimmedName,
      teamAvatar,
      state: selectedState,
    });

    if (result.success) {
      soundEngine.playSuccess();
      setTeamName('');
      setTeamAvatar('');
      setErrorMessage(null);
      onClose();
    } else if (result.error) {
      setErrorMessage(result.error);
      soundEngine.playError();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020714]/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl overflow-hidden border border-[#F5C451]/45 shadow-[0_24px_60px_rgba(2,8,26,0.85)] text-[#F8FAFC]"
        style={{
          background: 'linear-gradient(180deg, #102458 0%, #0A1638 48%, #060E24 100%)',
        }}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#F5C451]/25 bg-[#081330]/95 flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#FFF7DC]">
            Create Team
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#152B66] hover:bg-[#1E3B8A] border border-[#3B62B8]/50 text-[#CBD5E1] hover:text-white flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body — Strictly ONLY Team Avatar, Team Name, Select State, Submit Button */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1) Team Avatar (Circular Upload/Image Picker) */}
          <div className="flex flex-col items-center">
            <label className="text-[10.5px] font-black uppercase tracking-wider text-[#F5C451] mb-2">
              Team Avatar
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleImageFile(e.target.files[0]);
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={isProcessingImage}
              onClick={() => fileInputRef.current?.click()}
              className="relative group focus:outline-none"
            >
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-b from-[#FFF1B0] via-[#F5C451] to-[#B7790B] shadow-[0_0_24px_rgba(245,196,81,0.35)]">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#081330] flex flex-col items-center justify-center border-2 border-[#0A1638]">
                  {teamAvatar ? (
                    <img
                      src={teamAvatar}
                      alt="Team Avatar Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <Camera className="w-6 h-6 text-[#F5C451] mb-1" />
                      <span className="text-[9.5px] font-bold text-[#9BB7EE]">
                        {isProcessingImage ? 'Loading...' : 'Upload DP'}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#F5C451] text-[#1C1202] border-2 border-[#0A1638] flex items-center justify-center shadow">
                {teamAvatar ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Camera className="w-3.5 h-3.5" />}
              </span>
            </button>
          </div>

          {/* 2) Team Name (3-16 characters, unique) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10.5px] font-black uppercase tracking-wider text-[#F5C451]">
                Team Name
              </label>
              <span
                className={`text-[10px] font-mono font-bold tabular-nums ${
                  trimmedName.length > 0 && (trimmedName.length < 3 || isNameTaken)
                    ? 'text-rose-300'
                    : 'text-[#93B4F5]'
                }`}
              >
                {teamName.length}/16
              </span>
            </div>
            <input
              type="text"
              value={teamName}
              onChange={(e) => {
                setTeamName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              minLength={3}
              maxLength={16}
              placeholder="Enter unique name (3–16 chars)"
              className={`w-full px-3.5 py-2.5 rounded-xl bg-[#081330] border text-white placeholder-[#6D8AC8] text-sm font-bold focus:outline-none transition ${
                isNameTaken
                  ? 'border-rose-400 focus:border-rose-400'
                  : 'border-[#32519E] focus:border-[#F5C451]'
              }`}
            />
            {isNameTaken && (
              <p className="text-[10.5px] text-rose-300 font-semibold mt-1">
                Team name already taken. Please enter another name.
              </p>
            )}
          </div>

          {/* 3) Select State (Indian States / UTs dropdown) */}
          <div>
            <label className="block text-[10.5px] font-black uppercase tracking-wider text-[#F5C451] mb-1.5">
              Select State
            </label>
            <select
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#081330] border border-[#32519E] text-white text-sm font-bold focus:outline-none focus:border-[#F5C451]"
            >
              <option value="" className="bg-[#081330] text-[#93B4F5]">
                -- Select State / UT --
              </option>
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st} className="bg-[#081330] text-white">
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* 4) Submit Button */}
          <button
            type="submit"
            disabled={isProcessingImage}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#F5C451] via-[#E8AF2A] to-[#C88812] text-[#1C1202] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,196,81,0.35)] hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>Submit for Chatzo Approval</span>
          </button>
        </form>
      </div>
    </div>
  );
};
