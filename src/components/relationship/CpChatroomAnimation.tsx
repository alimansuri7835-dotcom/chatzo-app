import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Sparkles, X, Flame } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const CpChatroomAnimation: React.FC = () => {
  const { activeCpAnimation, dismissCpAnimation } = useApp();

  useEffect(() => {
    if (!activeCpAnimation) return;
    const timer = setTimeout(() => {
      dismissCpAnimation();
    }, 6500);
    return () => clearTimeout(timer);
  }, [activeCpAnimation, dismissCpAnimation]);

  if (!activeCpAnimation) return null;

  const { partner1, partner2, cpLevel, intimacy, message } = activeCpAnimation;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden">
        {/* Semi-transparent romantic ambient veil */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-gradient-to-b from-rose-950/70 via-black/80 to-purple-950/80 backdrop-blur-xs"
        />

        {/* Floating Rose Petals / Hearts Animation */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(14)].map((_, i) => (
            <motion.div
              key={i}
              initial={{
                y: '100vh',
                x: `${10 + (i * 6.5)}%`,
                opacity: 0,
                scale: 0.6,
                rotate: 0,
              }}
              animate={{
                y: '-20vh',
                opacity: [0, 0.8, 1, 0.6, 0],
                scale: [0.6, 1.2, 0.9],
                rotate: 360,
              }}
              transition={{
                duration: 4.5 + (i % 3),
                repeat: Infinity,
                delay: i * 0.25,
                ease: 'easeOut',
              }}
              className="absolute text-rose-400"
            >
              {i % 2 === 0 ? (
                <Heart className="w-5 h-5 fill-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
            </motion.div>
          ))}
        </div>

        {/* Main Centerpiece Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.7, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: -20 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className="pointer-events-auto relative max-w-sm w-full mx-4 rounded-3xl p-1 bg-gradient-to-r from-[#F43F5E] via-[#8B5CF6] to-[#F59E0B] shadow-2xl text-center"
        >
          <div
            className="rounded-[22px] px-5 py-6 relative overflow-hidden border border-rose-200"
            style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #FFFFFF 50%, #F5F3FF 100%)' }}
          >
            {/* Top Close Button */}
            <button
              onClick={dismissCpAnimation}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* CP Level Header Badge */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 shadow-xs mb-4">
              <Heart className="w-3.5 h-3.5 text-[#F43F5E] fill-[#F43F5E] animate-pulse" />
              <span className="text-[11px] font-black text-rose-700 tracking-wider uppercase">
                COUPLE BOND • CP LV.{cpLevel}
              </span>
            </div>

            {/* The Two Partners Avatars + Connecting Heart Beam */}
            <div className="relative flex items-center justify-center space-x-8 my-3">
              {/* Partner 1 */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full p-1 bg-gradient-to-tr from-[#F43F5E] to-[#F59E0B] shadow-md">
                    <img
                      src={partner1.avatar}
                      alt={partner1.name}
                      className="w-full h-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-[#F43F5E] text-white text-[9px] font-black">
                    ME
                  </div>
                </div>
                <span className="text-xs font-black text-[#0F172A] mt-1.5 max-w-[80px] truncate">
                  {partner1.name}
                </span>
              </div>

              {/* Central Glowing 3D Heart */}
              <div className="relative flex items-center justify-center">
                {/* Pulsing energy rings */}
                <motion.div
                  animate={{ scale: [1, 1.4, 1], opacity: [0.6, 0.2, 0.6] }}
                  transition={{ repeat: Infinity, duration: 1.6 }}
                  className="absolute w-14 h-14 rounded-full bg-rose-400/30 blur-md"
                />
                <motion.div
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ repeat: Infinity, duration: 0.8 }}
                  className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#F43F5E] to-pink-500 flex items-center justify-center shadow-lg border border-rose-200 z-10"
                >
                  <Heart className="w-6 h-6 text-white fill-white" />
                </motion.div>
              </div>

              {/* Partner 2 */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full p-1 bg-gradient-to-tr from-[#6366F1] to-[#F43F5E] shadow-md">
                    <img
                      src={partner2.avatar}
                      alt={partner2.name}
                      className="w-full h-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-[#6366F1] text-white text-[9px] font-black">
                    CP
                  </div>
                </div>
                <span className="text-xs font-black text-rose-700 mt-1.5 max-w-[80px] truncate">
                  {partner2.name}
                </span>
              </div>
            </div>

            {/* Custom Message / Celebratory Text */}
            <div className="text-sm font-black text-[#0F172A] mt-3">
              {message}
            </div>

            {/* Intimacy Score Pill */}
            <div className="mt-3 inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200">
              <Flame className="w-4 h-4 text-[#F43F5E]" />
              <span className="text-xs font-extrabold text-amber-700 tabular-nums">
                Intimacy: {intimacy.toLocaleString()} Points
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
