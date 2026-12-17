import React, { useEffect, useState } from 'react';
import {
  Sliders,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  Loader2,
  Power,
  Activity,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { User } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { isOfficialDiamondAdmin } from '../../services/adminDiamondGrantService';
import {
  AllGameWinStats,
  CONTROLLED_GAME_IDS,
  CONTROLLED_GAME_META,
  ControlledGameId,
  createDefaultWinControlConfig,
  createEmptyAllGameWinStats,
  GameModeOverride,
  GameWinControlConfig,
  resetGameWinStats,
  saveGameWinControlConfig,
  subscribeToAllGameWinStats,
  subscribeToGameWinControlConfig,
  WIN_CONTROL_MODE_META,
  WinControlMode,
} from '../../services/gameWinControllerService';

interface AdminGameWinControlSectionProps {
  currentUser: User | null | undefined;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MODE_ORDER: WinControlMode[] = ['strict', 'balanced', 'promo'];

function formatActualRtp(totalBet: number, totalPayout: number): string {
  if (totalBet <= 0) return '—';
  const pct = (totalPayout / totalBet) * 100;
  return `${pct.toFixed(1)}%`;
}

export const AdminGameWinControlSection: React.FC<AdminGameWinControlSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const isAuthorized = isOfficialDiamondAdmin(currentUser);

  const [config, setConfig] = useState<GameWinControlConfig>(() => createDefaultWinControlConfig());
  const [stats, setStats] = useState<AllGameWinStats>(() => createEmptyAllGameWinStats());
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthorized) return;
    const unsubCfg = subscribeToGameWinControlConfig((nextCfg) => {
      setConfig(nextCfg);
    });
    const unsubStats = subscribeToAllGameWinStats((nextStats) => {
      setStats(nextStats);
    });
    return () => {
      unsubCfg();
      unsubStats();
    };
  }, [isAuthorized]);

  if (!isAuthorized) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center space-x-2">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>Access restricted strictly to Master Admin (78350001).</span>
      </div>
    );
  }

  const persistConfig = async (
    next: Omit<GameWinControlConfig, 'updatedAtMs' | 'updatedByAdminId'>,
    successMessage: string
  ) => {
    setIsSaving(true);
    try {
      const saved = await saveGameWinControlConfig(currentUser, next);
      setConfig(saved);
      soundEngine.playSuccess();
      showToast(successMessage, 'success');
    } catch (err: any) {
      soundEngine.playError();
      showToast(err?.message || 'Failed to save Win Control settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleMaster = () => {
    soundEngine.playClick();
    void persistConfig(
      {
        masterEnabled: !config.masterEnabled,
        mode: config.mode,
        games: config.games,
      },
      !config.masterEnabled
        ? 'Winning Controller ENABLED across active games.'
        : 'Winning Controller PAUSED globally.'
    );
  };

  const handleSelectGlobalMode = (nextMode: WinControlMode) => {
    if (nextMode === config.mode) return;
    soundEngine.playClick();
    void persistConfig(
      {
        masterEnabled: config.masterEnabled,
        mode: nextMode,
        games: config.games,
      },
      `Global Win Mode switched to ${WIN_CONTROL_MODE_META[nextMode].label} (${WIN_CONTROL_MODE_META[nextMode].targetRtpLabel}).`
    );
  };

  const handleToggleGame = (gameId: ControlledGameId) => {
    soundEngine.playClick();
    const prev = config.games[gameId];
    const nextGames = {
      ...config.games,
      [gameId]: {
        ...prev,
        enabled: !prev.enabled,
      },
    };
    void persistConfig(
      {
        masterEnabled: config.masterEnabled,
        mode: config.mode,
        games: nextGames,
      },
      `${CONTROLLED_GAME_META[gameId].name} controller ${!prev.enabled ? 'enabled' : 'disabled'}.`
    );
  };

  const handleGameOverrideChange = (gameId: ControlledGameId, modeOverride: GameModeOverride) => {
    soundEngine.playClick();
    const prev = config.games[gameId];
    if (prev.modeOverride === modeOverride) return;
    const nextGames = {
      ...config.games,
      [gameId]: {
        ...prev,
        modeOverride,
      },
    };
    const modeLabel =
      modeOverride === 'inherit'
        ? `Global (${WIN_CONTROL_MODE_META[config.mode].label})`
        : WIN_CONTROL_MODE_META[modeOverride].label;
    void persistConfig(
      {
        masterEnabled: config.masterEnabled,
        mode: config.mode,
        games: nextGames,
      },
      `${CONTROLLED_GAME_META[gameId].name} set to ${modeLabel}.`
    );
  };

  const handleResetStats = async () => {
    if (!confirmReset) {
      soundEngine.playClick();
      setConfirmReset(true);
      return;
    }
    setIsResetting(true);
    try {
      await resetGameWinStats(currentUser);
      setConfirmReset(false);
      soundEngine.playSuccess();
      showToast('Live Bet / Payout / Net Profit counters reset to 0.', 'success');
    } catch (err: any) {
      soundEngine.playError();
      showToast(err?.message || 'Failed to reset game counters.', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const globalProfitPositive = stats.global.netProfit >= 0;

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Header Banner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-500/30 shadow-md space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <Sliders className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-xs font-black tracking-wide uppercase">
                Live Game Winning Controller
              </h3>
            </div>
            <p className="text-[10.5px] text-slate-300 mt-0.5 leading-snug">
              Master Admin (78350001) real-time RTP &amp; house-edge engine for Crazy Zoo, Diamond
              Hunt, Animal Safari, and Rocket Crash.
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleToggleMaster}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider flex items-center space-x-1.5 shrink-0 transition cursor-pointer disabled:opacity-60 ${
              config.masterEnabled
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/30'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Power className="w-3.5 h-3.5" />
            )}
            <span>{config.masterEnabled ? 'Engine ON' : 'Engine OFF'}</span>
          </button>
        </div>

        {/* Live Global Counters: Total Bet vs Total Payout vs Net Profit */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
              Total Bet
            </div>
            <div className="text-sm font-black text-white tabular-nums mt-0.5">
              {stats.global.totalBet.toLocaleString()} 💎
            </div>
            <div className="text-[9px] text-slate-400 tabular-nums">
              {stats.global.roundsPlayed.toLocaleString()} rounds
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
              Total Payout
            </div>
            <div className="text-sm font-black text-amber-300 tabular-nums mt-0.5">
              {stats.global.totalPayout.toLocaleString()} 💎
            </div>
            <div className="text-[9px] text-slate-400 tabular-nums">
              Player winnings paid
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-1">
              {globalProfitPositive ? (
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              ) : (
                <TrendingDown className="w-3 h-3 text-rose-400" />
              )}
              <span>Net Profit</span>
            </div>
            <div
              className={`text-sm font-black tabular-nums mt-0.5 ${
                globalProfitPositive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {globalProfitPositive ? '+' : ''}
              {stats.global.netProfit.toLocaleString()} 💎
            </div>
            <div className="text-[9px] text-slate-400">House balance delta</div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-1">
              <Activity className="w-3 h-3 text-sky-400" />
              <span>Actual RTP</span>
            </div>
            <div className="text-sm font-black text-sky-300 tabular-nums mt-0.5">
              {formatActualRtp(stats.global.totalBet, stats.global.totalPayout)}
            </div>
            <div className="text-[9px] text-slate-400">
              Target: {WIN_CONTROL_MODE_META[config.mode].targetRtpLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Global Mode Selector */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Global House-Edge Mode</span>
          </div>
          <span className="text-[10px] font-bold text-slate-500">Applies instantly live</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MODE_ORDER.map((modeKey) => {
            const meta = WIN_CONTROL_MODE_META[modeKey];
            const isSelected = config.mode === modeKey;
            return (
              <button
                key={modeKey}
                type="button"
                disabled={isSaving}
                onClick={() => handleSelectGlobalMode(modeKey)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                  isSelected
                    ? modeKey === 'strict'
                      ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500/30'
                      : modeKey === 'balanced'
                      ? 'bg-indigo-50 border-indigo-600 ring-1 ring-indigo-500/30'
                      : 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-[#0F172A]">{meta.label}</span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="text-[10.5px] font-black text-indigo-700 mt-0.5 tabular-nums">
                  {meta.targetRtpLabel}
                </div>
                <p className="text-[10px] text-[#64748B] mt-1 leading-snug">{meta.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Per-Game Controls & Live Counters */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
            Per-Game Toggle &amp; Live Profit Breakdown
          </div>

          <div className="flex items-center space-x-1.5">
            {confirmReset && (
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={isResetting}
              onClick={handleResetStats}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center space-x-1 transition cursor-pointer disabled:opacity-60 ${
                confirmReset
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
              }`}
            >
              {isResetting ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RotateCcw className="w-3 h-3" />
              )}
              <span>{confirmReset ? 'Confirm Reset Counters' : 'Reset Counters'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {CONTROLLED_GAME_IDS.map((gameId) => {
            const meta = CONTROLLED_GAME_META[gameId];
            const gameCfg = config.games[gameId];
            const counter = stats.games[gameId];
            const isPositive = counter.netProfit >= 0;
            const effectiveMode: WinControlMode =
              gameCfg.modeOverride === 'inherit' ? config.mode : gameCfg.modeOverride;

            return (
              <div
                key={gameId}
                className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-black text-[#0F172A]">{meta.name}</span>
                      <span className="text-[9.5px] font-bold text-[#64748B] px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0]">
                        {meta.shortLabel}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#64748B] mt-0.5">
                      Effective:{' '}
                      <strong className="text-[#0F172A]">
                        {config.masterEnabled && gameCfg.enabled
                          ? `${WIN_CONTROL_MODE_META[effectiveMode].label} (${WIN_CONTROL_MODE_META[effectiveMode].targetRtpLabel})`
                          : 'Uncontrolled (Natural)'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <select
                      aria-label={`${meta.name} mode override`}
                      value={gameCfg.modeOverride}
                      disabled={isSaving}
                      onChange={(e) =>
                        handleGameOverrideChange(gameId, e.target.value as GameModeOverride)
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[10.5px] font-bold text-[#0F172A] outline-none cursor-pointer"
                    >
                      <option value="inherit">Inherit Global</option>
                      <option value="strict">Strict (~65%)</option>
                      <option value="balanced">Balanced (~78%)</option>
                      <option value="promo">Promo (~88%)</option>
                    </select>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggleGame(gameId)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer disabled:opacity-60 ${
                        gameCfg.enabled
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-slate-300 hover:bg-slate-400 text-slate-800'
                      }`}
                    >
                      {gameCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Live Bet / Payout / Net Profit Row */}
                <div className="grid grid-cols-4 gap-1.5 pt-1.5 border-t border-[#E2E8F0]">
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-[#E2E8F0]">
                    <div className="text-[9px] font-bold text-[#64748B] uppercase">Bet</div>
                    <div className="text-[11px] font-black text-[#0F172A] tabular-nums">
                      {counter.totalBet.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-[#E2E8F0]">
                    <div className="text-[9px] font-bold text-[#64748B] uppercase">Payout</div>
                    <div className="text-[11px] font-black text-amber-600 tabular-nums">
                      {counter.totalPayout.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-[#E2E8F0]">
                    <div className="text-[9px] font-bold text-[#64748B] uppercase">Profit</div>
                    <div
                      className={`text-[11px] font-black tabular-nums ${
                        isPositive ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {counter.netProfit.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-[#E2E8F0]">
                    <div className="text-[9px] font-bold text-[#64748B] uppercase">Live RTP</div>
                    <div className="text-[11px] font-black text-indigo-600 tabular-nums">
                      {formatActualRtp(counter.totalBet, counter.totalPayout)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Guardrails Overview */}
      <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-[10.5px] text-indigo-950 space-y-1">
        <div className="font-black uppercase tracking-wider text-indigo-900">
          Active Engine Guardrails
        </div>
        <div className="text-indigo-900/90 leading-relaxed">
          • <strong>Shared Firestore Round Lock &amp; Broadcast:</strong> Winning slots and Rocket
          Crash multipliers lock atomically in shared Firestore transactions (immutable once locked)
          and broadcast identically to all players in the room.
        </div>
        <div className="text-indigo-900/90 leading-relaxed">
          • <strong>Strict Collected-Bets &amp; House Pool Cap:</strong> Total round payout is
          strictly capped against collected round bets and live house pool margin so a single
          high-multiplier hit never drains excess coins in a low-bet round.
        </div>
        <div className="text-indigo-900/90 leading-relaxed">
          • <strong>Auto-Resetting 24h Net-Win Tracker:</strong> Tracks each user&apos;s daily net
          profit (<code>dailyCoinsWon - dailyCoinsBet</code>) across all 4 games and automatically
          resets every 24h / daily cycle so yesterday&apos;s wins never throttle today&apos;s play.
        </div>
      </div>
    </div>
  );
};
