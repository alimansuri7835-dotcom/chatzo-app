import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Gamepad2 } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export type FunGameId = 'ludo' | 'sheep_fight' | 'fruit_cut' | 'pool_game' | 'bubble_shooter';

export type CoinGameHubId =
  | 'crazy_zoo'
  | 'animal'
  | 'rocket'
  | 'diamond_hunt'
  | 'slots'
  | 'dice'
  | 'wheel'
  | 'cards';

export type GameHubId = CoinGameHubId;

interface FunGameItem {
  id: FunGameId;
  name: string;
  iconSrc: string;
  fallbackGlyph: string;
  statusText: string;
  available: boolean;
}

interface CoinGameItem {
  id: CoinGameHubId;
  name: string;
  iconSrc: string;
  fallbackGlyph: string;
  multiplier: string;
}

const FUN_GAMES: FunGameItem[] = [
  {
    id: 'ludo',
    name: 'Ludo',
    iconSrc: '/assets/games/ludo_fun_icon.jpg',
    fallbackGlyph: '🎲',
    statusText: 'Play Now',
    available: true,
  },
  {
    id: 'bubble_shooter',
    name: 'Bubble Shooter',
    iconSrc: '/assets/games/diamond_hunt_icon.png',
    fallbackGlyph: '🫧',
    statusText: 'Play Now',
    available: true,
  },
  {
    id: 'sheep_fight',
    name: 'Sheep Fight',
    iconSrc: '/assets/games/sheep_fight_icon.jpg',
    fallbackGlyph: '🐑',
    statusText: 'Play Now',
    available: true,
  },
  {
    id: 'fruit_cut',
    name: 'Fruit Cut',
    iconSrc: '/assets/games/fruit_cut_icon.jpg',
    fallbackGlyph: '🍉',
    statusText: 'Coming Soon',
    available: false,
  },
  {
    id: 'pool_game',
    name: 'Pool Game',
    iconSrc: '/assets/games/pool_game_icon.jpg',
    fallbackGlyph: '🎱',
    statusText: 'Coming Soon',
    available: false,
  },
];

const CHATZO_COIN_GAMES: CoinGameItem[] = [
  {
    id: 'crazy_zoo',
    name: 'Crazy Zoo',
    iconSrc: '/assets/games/crazy_zoo_icon.png',
    fallbackGlyph: '🦁',
    multiplier: 'Up to 100x',
  },
  {
    id: 'diamond_hunt',
    name: 'Diamond Hunt',
    iconSrc: '/assets/games/diamond_hunt_icon.png',
    fallbackGlyph: '💎',
    multiplier: 'Up to 45x',
  },
  {
    id: 'animal',
    name: 'Animal Safari',
    iconSrc: '/assets/games/animal_safari_icon.png',
    fallbackGlyph: '🐘',
    multiplier: 'Up to 45x',
  },
  {
    id: 'rocket',
    name: 'Rocket Crash',
    iconSrc: '/assets/games/rocket_crash_icon.png',
    fallbackGlyph: '🚀',
    multiplier: 'Up to 50x',
  },
];

interface RoomGameHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (gameId: CoinGameHubId) => void;
  onSelectFunGame?: (funGameId: FunGameId) => void;
}

export const RoomGameHubModal: React.FC<RoomGameHubModalProps> = ({
  isOpen,
  onClose,
  onSelectGame,
  onSelectFunGame,
}) => {
  const [failedIcons, setFailedIcons] = useState<Record<string, boolean>>({});

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-85 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="w-full max-w-[400px] rounded-[28px] bg-white border border-[#E2E8F0] p-4 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] flex flex-col max-h-[90vh] overflow-hidden relative font-['Plus_Jakarta_Sans',sans-serif]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] shadow-[0_4px_12px_rgba(99,102,241,0.3)] flex items-center justify-center text-white shrink-0">
                  <Gamepad2 className="w-4.5 h-4.5 stroke-[2.25]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-[#0F172A] tracking-tight truncate">
                    Chatzo Game Hub
                  </h3>
                  <p className="text-[11px] text-[#64748B] font-medium truncate">
                    Fun Games &amp; Chatzo Diamond Games
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close Chatzo Game Hub"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#6366F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Two-Section Grid: All 8 Games Visible Together */}
            <div className="py-3.5 overflow-y-auto no-scrollbar space-y-3.5 flex-1">
              {/* SECTION 1: FUN GAMES */}
              <section aria-labelledby="hub-fun-games-heading">
                <div className="flex items-baseline justify-between mb-2 px-0.5">
                  <h4
                    id="hub-fun-games-heading"
                    className="text-xs font-extrabold text-[#0F172A] tracking-tight"
                  >
                    Fun Games
                  </h4>
                  <span className="text-[10.5px] font-medium text-[#64748B]">
                    Party Board · Arcade
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {FUN_GAMES.map((game) => {
                    const hasFailed = Boolean(failedIcons[game.id]);
                    return (
                      <motion.button
                        key={game.id}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.94 }}
                        transition={{ duration: 0.14 }}
                        type="button"
                        aria-label={`Play ${game.name}`}
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectFunGame?.(game.id);
                        }}
                        className={`group flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6366F1] transition-opacity duration-150 ${
                          game.available ? 'opacity-100' : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div
                          className={`relative w-13 h-13 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#F8FAFC] ring-1 transition-[box-shadow,ring-color] duration-150 ${
                            game.available
                              ? 'ring-[#6366F1]/40 shadow-[0_4px_12px_rgba(99,102,241,0.16)] group-hover:ring-[#6366F1]'
                              : 'ring-[#E2E8F0] shadow-xs group-hover:ring-slate-300'
                          }`}
                        >
                          {!hasFailed ? (
                            <img
                              src={game.iconSrc}
                              alt={game.name}
                              referrerPolicy="no-referrer"
                              draggable={false}
                              onError={() =>
                                setFailedIcons((prev) => ({ ...prev, [game.id]: true }))
                              }
                              className={`w-full h-full object-cover select-none ${
                                game.available ? '' : 'saturate-90'
                              }`}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
                              <span className="text-2xl leading-none">{game.fallbackGlyph}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-center text-center w-full min-w-0">
                          <span className="text-[10px] sm:text-[11px] font-extrabold text-[#0F172A] leading-tight whitespace-nowrap">
                            {game.name}
                          </span>
                          <span
                            className={`text-[9px] font-bold leading-tight whitespace-nowrap ${
                              game.available ? 'text-[#059669]' : 'text-[#64748B]'
                            }`}
                          >
                            {game.statusText}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>

              <div className="border-t border-[#E2E8F0]" />

              {/* SECTION 2: CHATZO COIN GAMES */}
              <section aria-labelledby="hub-coin-games-heading">
                <div className="flex items-baseline justify-between mb-2 px-0.5">
                  <h4
                    id="hub-coin-games-heading"
                    className="text-xs font-extrabold text-[#0F172A] tracking-tight"
                  >
                    Chatzo Diamond Games
                  </h4>
                  <span className="text-[10.5px] font-medium text-[#64748B]">
                    Live Multipliers
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {CHATZO_COIN_GAMES.map((game) => {
                    const hasFailed = Boolean(failedIcons[game.id]);
                    return (
                      <motion.button
                        key={game.id}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.94 }}
                        transition={{ duration: 0.14 }}
                        type="button"
                        aria-label={`Play ${game.name}`}
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectGame(game.id);
                        }}
                        className="group flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6366F1]"
                      >
                        <div className="relative w-13 h-13 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#F8FAFC] ring-1 ring-[#E2E8F0] shadow-[0_4px_12px_rgba(15,23,42,0.08)] group-hover:ring-[#6366F1] group-hover:shadow-[0_6px_16px_rgba(99,102,241,0.18)] transition-[box-shadow,ring-color] duration-150">
                          {!hasFailed ? (
                            <img
                              src={game.iconSrc}
                              alt={game.name}
                              referrerPolicy="no-referrer"
                              draggable={false}
                              onError={() =>
                                setFailedIcons((prev) => ({ ...prev, [game.id]: true }))
                              }
                              className="w-full h-full object-cover select-none"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
                              <span className="text-2xl leading-none">{game.fallbackGlyph}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-center text-center w-full min-w-0">
                          <span className="text-[10px] sm:text-[11px] font-extrabold text-[#0F172A] leading-tight whitespace-nowrap">
                            {game.name}
                          </span>
                          <span className="text-[9px] font-extrabold text-[#D97706] tabular-nums leading-tight whitespace-nowrap">
                            {game.multiplier}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Footer */}
            <div className="pt-2.5 border-t border-[#E2E8F0] text-center shrink-0">
              <span className="text-[11px] text-[#64748B] font-medium">
                Synced with your chatroom wallet
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
