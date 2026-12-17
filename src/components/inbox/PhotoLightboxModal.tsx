import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, Share2 } from 'lucide-react';

export interface PhotoLightboxModalProps {
  imageUrl: string | null;
  caption?: string;
  senderName?: string;
  timestamp?: string;
  onClose: () => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  imageUrl,
  caption,
  senderName,
  timestamp,
  onClose,
}) => {
  if (!imageUrl) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 select-none pointer-events-auto">
        {/* Dim Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-md cursor-pointer"
        />

        {/* Content Container */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="relative z-10 max-w-lg w-full max-h-[85vh] rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.12)] overflow-hidden flex flex-col"
        >
          {/* Top Bar */}
          <div
            className="p-3 flex items-center justify-between border-b border-[#E2E8F0]"
            style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          >
            <div>
              <div className="text-xs font-bold text-[#0F172A]">
                {senderName ? `Photo by ${senderName}` : 'Shared Photo'}
              </div>
              {timestamp && <div className="text-[10px] text-[#64748B] font-mono">{timestamp}</div>}
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Image */}
          <div className="flex-1 flex items-center justify-center overflow-hidden bg-[#F8FAFC] p-3">
            <img
              src={imageUrl}
              alt={caption || 'Shared photo'}
              className="max-h-[60vh] max-w-full rounded-2xl object-contain shadow-md"
            />
          </div>

          {/* Caption */}
          {caption && (
            <div className="p-3 bg-white border-t border-[#E2E8F0] text-xs text-[#1E293B] text-center font-medium">
              {caption}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
