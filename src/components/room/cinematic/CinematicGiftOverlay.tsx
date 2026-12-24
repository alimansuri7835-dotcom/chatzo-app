import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';
import { GiftAnimationEngine, ActiveCinematicGiftEvent } from '../../../services/giftAnimationEngine';
import { CinematicGiftCanvas } from './CinematicGiftCanvas';
import { soundEngine } from '../../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../../utils/freshPlaceholders';

export const CinematicGiftOverlay: React.FC = () => {
  const [activeEvent, setActiveEvent] = useState<ActiveCinematicGiftEvent | null>(null);
  const [progress, setProgress] = useState(0); // 0 to 1
  const [screenShake, setScreenShake] = useState(0); // 0 to 1 intensity
  const [isMuted, setIsMuted] = useState(false);

  // Animation Stage
  const [stage, setStage] = useState<'buildup' | 'entrance' | 'camera_pan' | 'impact' | 'reveal' | 'exit'>('buildup');

  // Track impact sound trigger and mute state via refs so muting never resets animation clock
  const impactSoundTriggeredRef = useRef(false);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  useEffect(() => {
    const unsubscribe = GiftAnimationEngine.subscribe((event) => {
      setActiveEvent(event);
      setProgress(0);
      setScreenShake(0);
      setStage('buildup');
      impactSoundTriggeredRef.current = false;
    });
    return unsubscribe;
  }, []);

  // Main Animation Timeline Clock
  useEffect(() => {
    if (!activeEvent) return;

    const duration = 5000;
    const startTime = Date.now();

    // Trigger Initial Buildup Sound Hook
    if (!isMutedRef.current) {
      if (activeEvent.config.animationPreset === 'rocket') {
        soundEngine.playRocketIgnition();
      } else if (activeEvent.config.animationPreset === 'dragon') {
        soundEngine.playPhoenixFlareSound();
      } else if (activeEvent.config.animationPreset === 'helicopter') {
        soundEngine.playHelicopterFlyby();
      } else if (activeEvent.config.animationPreset === 'luxury_car') {
        soundEngine.playVipEntranceSwoosh();
      } else {
        soundEngine.playVipEntranceGold();
      }
    }

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const curProg = Math.min(1, elapsed / duration);
      setProgress(curProg);

      // Stage Progression:
      // 0 - 0.15: buildup
      // 0.15 - 0.45: entrance
      // 0.45 - 0.70: camera_pan
      // 0.70 - 0.85: impact
      // 0.85 - 1.0: reveal & exit
      if (curProg < 0.15) {
        setStage('buildup');
        setScreenShake(0);
      } else if (curProg < 0.45) {
        setStage('entrance');
        setScreenShake(0);
      } else if (curProg < 0.7) {
        setStage('camera_pan');
        setScreenShake(0);
      } else if (curProg < 0.85) {
        setStage('impact');

        // Screen Shake ONLY during impact moment (0.70 - 0.85)
        const impactSubProg = (curProg - 0.7) / 0.15;
        // Peak at start of impact, fade toward end of impact
        setScreenShake(Math.max(0, 1 - impactSubProg));

        // Impact Sound Hook (played once)
        if (!impactSoundTriggeredRef.current && !isMutedRef.current) {
          impactSoundTriggeredRef.current = true;
          if (activeEvent.config.animationPreset === 'helicopter') {
            soundEngine.playHighValueExplosion(true);
          } else if (activeEvent.config.impactEffect === 'screen_shake') {
            soundEngine.playExplosion();
          } else if (activeEvent.config.impactEffect === 'radial_shockwave') {
            soundEngine.playHighValueExplosion(true);
          } else if (activeEvent.config.impactEffect === 'color_flash') {
            soundEngine.playMegaWinFanfare();
          } else {
            soundEngine.playLevelUp();
          }
        }
      } else {
        setStage('reveal');
        setScreenShake(0);
      }

      if (curProg >= 1) {
        clearInterval(interval);
        GiftAnimationEngine.stop();
      }
    }, 16);

    return () => clearInterval(interval);
  }, [activeEvent]);

  if (!activeEvent) return null;

  const { params, config } = activeEvent;
  const senderAvatar =
    params.senderAvatar ||
    DEFAULT_AVATAR_DATA_URI;
  const receiverAvatar =
    params.receiverAvatar ||
    DEFAULT_AVATAR_DATA_URI;
  const receiverName = params.receiverName || 'VIP Star';
  const senderName = params.senderName || 'VIP Patron';
  const giftName = config.name || params.giftName || 'Gift';
  const combo = params.combo || 1;
  const showNames = params.showSenderReceiverName !== false;

  return (
    <AnimatePresence>
      <div
        className={`fixed inset-0 z-[46] pointer-events-none select-none overflow-hidden transition-all duration-300 ${
          screenShake > 0.1 ? 'animate-shake' : ''
        }`}
      >
        {/* Dynamic Dark Vignette Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: stage === 'exit' ? 0 : 0.82 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-radial from-transparent via-black/60 to-black/95 backdrop-blur-[2px]"
        />

        {/* Impact Screen Flash (Triggers only during impact) */}
        {stage === 'impact' && (
          <motion.div
            initial={{ opacity: 0.8 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 bg-white pointer-events-none z-20"
          />
        )}

        {/* 3D Canvas Rendering Layer */}
        <CinematicGiftCanvas
          event={activeEvent}
          stage={stage}
          progress={progress}
          screenShake={screenShake}
        />

        {/* Receiver's Profile / Avatar Visible Behind Effect (Pedestal Spotlight — DP & Name only, no 'Receiver' text label) */}
        <div className="absolute inset-x-0 bottom-24 flex flex-col items-center justify-center z-[25] pointer-events-none">
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 30 }}
            animate={{
              scale: stage === 'impact' ? [1, 1.25, 1.05] : 1,
              opacity: 1,
              y: 0,
            }}
            transition={{ type: 'spring', damping: 15 }}
            className="flex flex-col items-center"
          >
            {/* Glowing Spotlight Pedestal */}
            <div className="relative p-1.5 rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-cyan-400 shadow-[0_0_35px_rgba(244,63,94,0.85)] animate-pulse">
              <img
                src={receiverAvatar}
                alt={receiverName}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-white shadow-xl"
              />
            </div>

            {/* Receiver Name */}
            <span className="text-xs font-black text-white mt-2 px-3 py-0.5 rounded-full bg-black/60 border border-white/20 backdrop-blur-md shadow-md">
              {receiverName}
            </span>
          </motion.div>
        </div>

        {/* Top Control Bar: Audio Toggle (Auto-closes when animation completes) */}
        <div
          className="absolute right-4 z-40 flex items-center pointer-events-auto"
          style={{ top: 'calc(var(--safe-top) + 4rem)' }}
        >
          {/* Mute toggle */}
          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition active:scale-95 cursor-pointer"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>

        {/* Stage 5: Final Sender DP + Name & Receiver Name + DP Banner */}
        <AnimatePresence>
          {(stage === 'impact' || stage === 'reveal') && showNames && (
            <motion.div
              initial={{ y: -50, opacity: 0, scale: 0.85 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -30, opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', damping: 16 }}
              className="absolute top-12 inset-x-0 mx-auto w-full max-w-sm px-4 z-30 pointer-events-none"
            >
              <div className="p-0.5 rounded-3xl bg-gradient-to-r from-amber-400 via-pink-500 to-cyan-400 shadow-[0_0_30px_rgba(244,63,94,0.8)]">
                <div className="px-3.5 py-2 rounded-[22px] bg-gradient-to-r from-[#180a29]/95 via-[#0d0418]/95 to-[#180a29]/95 backdrop-blur-xl border border-white/10 flex items-center justify-between gap-2">
                  {/* Sender DP + Name */}
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <img
                      src={senderAvatar}
                      alt={senderName}
                      className="w-10 h-10 rounded-full object-cover border-2 border-amber-400 shrink-0"
                    />
                    <span className="text-xs font-black text-amber-300 truncate">{senderName}</span>
                  </div>

                  {/* Center Gift Effect Label & Combo */}
                  <div className="flex flex-col items-center shrink-0 px-1.5">
                    <div className="flex items-center gap-1">
                      <Sparkles className="w-4 h-4 text-amber-300 animate-spin" style={{ animationDuration: '3s' }} />
                      <span className="text-[11px] font-black text-pink-300 truncate max-w-[90px]">{giftName}</span>
                    </div>
                    <span className="mt-0.5 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-[9px] font-black text-white">
                      x{combo}
                    </span>
                  </div>

                  {/* Receiver Name + DP */}
                  <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                    <span className="text-xs font-black text-cyan-300 truncate">{receiverName}</span>
                    <img
                      src={receiverAvatar}
                      alt={receiverName}
                      className="w-10 h-10 rounded-full object-cover border-2 border-cyan-400 shrink-0"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
};
