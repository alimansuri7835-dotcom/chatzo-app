import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Image as ImageIcon,
  Camera,
  Upload,
  Sparkles,
  Lock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  Send,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';

export interface ChatPhotoPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendPhoto: (imageUrl: string, caption?: string) => void;
  partnerName: string;
  partnerAvatar: string;
  isMutualFollow: boolean;
  isFollowing: boolean;
  isFollowedBack: boolean;
  onFollowUser?: () => void;
  onToggleFollowBack?: () => void;
}

const PRESET_PARTY_PHOTOS = [
  {
    id: 'preset-1',
    title: 'Live Party Stage',
    tag: 'Stage Vibes',
    url: makePosterSvgDataUri('Live Party Stage', '#6366F1', '#8B5CF6', '#EC4899'),
  },
  {
    id: 'preset-2',
    title: 'DJ Live Session',
    tag: 'EDM Music',
    url: makePosterSvgDataUri('DJ Live Session', '#3B82F6', '#06B6D4', '#A855F7'),
  },
  {
    id: 'preset-3',
    title: 'VIP Neon Lounge',
    tag: 'VIP Club',
    url: makePosterSvgDataUri('VIP Neon Lounge', '#8B5CF6', '#EC4899', '#F59E0B'),
  },
  {
    id: 'preset-4',
    title: 'Party Moments',
    tag: 'Friends',
    url: makePosterSvgDataUri('Party Moments', '#EC4899', '#F43F5E', '#FDE68A'),
  },
  {
    id: 'preset-5',
    title: 'Celebration Sparklers',
    tag: 'Cheers',
    url: makePosterSvgDataUri('Celebration Sparklers', '#F59E0B', '#F97316', '#FEF3C7'),
  },
  {
    id: 'preset-6',
    title: 'Festival Golden Lights',
    tag: 'Celebration',
    url: makePosterSvgDataUri('Festival Golden Lights', '#10B981', '#06B6D4', '#FDE68A'),
  },
  {
    id: 'preset-7',
    title: 'Grand Fireworks',
    tag: 'Victory',
    url: makePosterSvgDataUri('Grand Fireworks', '#4F46E5', '#EC4899', '#FBBF24'),
  },
  {
    id: 'preset-8',
    title: 'Cosmic Starfield',
    tag: 'Cosmic',
    url: makePosterSvgDataUri('Cosmic Starfield', '#6366F1', '#0EA5E9', '#C084FC'),
  },
];

export const ChatPhotoPickerModal: React.FC<ChatPhotoPickerModalProps> = ({
  isOpen,
  onClose,
  onSendPhoto,
  partnerName,
  partnerAvatar,
  isMutualFollow,
  isFollowing,
  isFollowedBack,
  onFollowUser,
  onToggleFollowBack,
}) => {
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'presets' | 'upload'>('presets');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle local file selection with client-side canvas compression
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDimension = 1000;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setSelectedPhoto(dataUrl);
          soundEngine.playSuccess();
        } else {
          setSelectedPhoto(event.target?.result as string);
        }
        setIsProcessing(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSend = () => {
    if (!selectedPhoto || !isMutualFollow) return;
    soundEngine.playClick();
    onSendPhoto(selectedPhoto, caption.trim() || undefined);
    setSelectedPhoto(null);
    setCaption('');
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center pointer-events-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm z-0"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ y: '100%', opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 280 }}
          className="relative z-10 w-full max-w-md max-h-[90vh] rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8F0] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.12)] flex flex-col text-[#0F172A] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] p-0.5 shadow-sm flex items-center justify-center">
                <div className="w-full h-full rounded-[14px] bg-white flex items-center justify-center">
                  <ImageIcon className="w-4 h-4 text-[#6366F1]" />
                </div>
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span>Send Photo to {partnerName}</span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Direct photo sharing with mutual followers
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mutual Follow Status Banner */}
          <div className="my-3 text-xs relative overflow-hidden transition-all duration-300">
            {isMutualFollow ? (
              <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-2xl flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div>
                    <div className="text-[11px] font-black text-emerald-700 flex items-center space-x-1">
                      <span>Mutual Follow Active! 📸</span>
                    </div>
                    <p className="text-[10px] text-emerald-600">
                      You both follow each other. Photo sharing is unlocked!
                    </p>
                  </div>
                </div>

                {onToggleFollowBack && (
                  <button
                    onClick={onToggleFollowBack}
                    className="text-[9px] font-bold text-[#64748B] hover:text-[#0F172A] px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0]"
                    title="Toggle follow back state for testing"
                  >
                    Test Lock
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-rose-50 border border-rose-200 p-3 rounded-2xl flex flex-col space-y-2">
                <div className="flex items-start space-x-2.5">
                  <div className="w-7 h-7 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Lock className="w-3.5 h-3.5 text-rose-600" />
                  </div>
                  <div className="flex-1">
                    <div className="text-[11px] font-black text-rose-700 flex items-center space-x-1">
                      <span>Photo Sending Locked</span>
                    </div>
                    <p className="text-[10.5px] text-rose-600 mt-0.5 leading-relaxed">
                      Photo sharing requires <b>Follow & Follow Back</b>. Both users must follow each other to exchange photos.
                    </p>
                  </div>
                </div>

                {/* Follow & Follow-Back Status Chips and Action */}
                <div className="pt-1.5 flex items-center justify-between border-t border-rose-200 text-[10px]">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        isFollowing
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-[#64748B] border border-[#E2E8F0]'
                      }`}
                    >
                      {isFollowing ? '✓ You Follow Them' : '✗ Not Following'}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        isFollowedBack
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {isFollowedBack ? '✓ They Follow Back' : '⏳ Waiting Follow Back'}
                    </span>
                  </div>

                  {/* Action buttons to achieve mutual follow */}
                  <div className="flex items-center space-x-1">
                    {!isFollowing && onFollowUser && (
                      <button
                        onClick={onFollowUser}
                        className="px-2 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-[10px] active:scale-95 transition cursor-pointer shadow-xs"
                      >
                        Follow Now
                      </button>
                    )}
                    {!isFollowedBack && onToggleFollowBack && (
                      <button
                        onClick={onToggleFollowBack}
                        className="px-2 py-1 rounded-lg bg-[#F59E0B] hover:brightness-110 text-white font-black text-[10px] active:scale-95 transition cursor-pointer shadow-xs"
                        title="Simulate partner following you back"
                      >
                        ⚡ Follow Back
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Photo Source Tabs */}
          <div className="flex rounded-xl bg-[#F1F5F9] p-1 border border-[#E2E8F0] mb-3">
            <button
              onClick={() => setActiveTab('presets')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition flex items-center justify-center space-x-1.5 ${
                activeTab === 'presets'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Party Photos ({PRESET_PARTY_PHOTOS.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('upload')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition flex items-center justify-center space-x-1.5 ${
                activeTab === 'upload'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload from Device</span>
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto max-h-[38vh] no-scrollbar space-y-3">
            {activeTab === 'presets' ? (
              <div className="grid grid-cols-2 gap-2">
                {PRESET_PARTY_PHOTOS.map((photo) => {
                  const isSelected = selectedPhoto === photo.url;
                  return (
                    <div
                      key={photo.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedPhoto(photo.url);
                      }}
                      className={`group relative rounded-2xl overflow-hidden aspect-[4/3] border cursor-pointer transition ${
                        isSelected
                          ? 'border-[#6366F1] ring-2 ring-[#6366F1] shadow-md'
                          : 'border-[#E2E8F0] hover:border-indigo-300'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-transparent to-slate-900/15 p-2 flex flex-col justify-between">
                        <span className="self-start text-[9px] px-1.5 py-0.5 rounded-full bg-white/90 text-[#0F172A] border border-[#E2E8F0] font-bold">
                          {photo.tag}
                        </span>
                        <div className="text-[11px] font-black text-white truncate">
                          {photo.title}
                        </div>
                      </div>

                      {isSelected && (
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#6366F1] border border-white flex items-center justify-center shadow-md">
                          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-indigo-200 rounded-2xl bg-[#F8FAFC] text-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="w-14 h-14 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center mb-3">
                  <Camera className="w-7 h-7 text-[#6366F1] animate-pulse" />
                </div>

                <h4 className="text-sm font-bold text-[#0F172A] mb-1">Upload Any Photo</h4>
                <p className="text-[11px] text-[#64748B] max-w-xs mb-4">
                  Select a photo from your gallery, camera, or screenshots to send directly in chat.
                </p>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-bold text-xs flex items-center space-x-2 shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{isProcessing ? 'Processing Image...' : 'Browse Gallery / Files'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Selected Photo Preview & Caption Bar */}
          {selectedPhoto && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-3 pt-3 border-t border-[#E2E8F0] flex flex-col space-y-2"
            >
              <div className="flex items-center space-x-2.5 bg-[#F8FAFC] p-2 rounded-xl border border-[#E2E8F0]">
                <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-[#6366F1]">
                  <img
                    src={selectedPhoto}
                    alt="Selected"
                    className="w-full h-full object-cover"
                  />
                  <button
                    onClick={() => setSelectedPhoto(null)}
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/80 text-white flex items-center justify-center hover:bg-rose-600 transition"
                    title="Remove"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Add an optional caption..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setSelectedPhoto(null)}
                  className="px-3 py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#1E293B] font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!isMutualFollow}
                  className={`flex-1 py-2 px-4 rounded-xl font-black text-xs flex items-center justify-center space-x-2 transition shadow-sm ${
                    isMutualFollow
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white active:scale-95 cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-[#E2E8F0]'
                  }`}
                >
                  {isMutualFollow ? (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Photo to {partnerName}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Locked (Follow & Follow Back Required)</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
