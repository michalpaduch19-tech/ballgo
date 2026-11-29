import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Check,
  Coins,
  Ghost,
  Home,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Star,
  Wind,
  Zap,
} from 'lucide-react';
import {
  GameMode,
  GamePlayState,
  HudSnapshot,
  InGameToast,
  LevelDef,
  RunSummary,
  SaveData,
  WorldId,
} from '../types/game';
import { WORLD_MAP } from '../data/worlds';
import { LEVELS } from '../data/levels';
import { t } from '../i18n/translations';
import { ConfirmModal } from '../components/UIKit';
import { RollItLogo } from '../components/RollItLogo';
import { BallPreview3D } from '../components/BallPreview3D';
import { soundEngine } from '../audio/soundEngine';

interface GameplayOverlayProps {
  save: SaveData;
  runKey: number;
  loadProgress: number | null;
  mode: GameMode;
  worldId: WorldId;
  level?: LevelDef;
  customLevelName?: string;
  playState: GamePlayState;
  hud: HudSnapshot;
  summary: RunSummary | null;
  toasts: InGameToast[];
  tutorialStep: number | null; // 0..4 or null
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onResumeCheckpoint: () => void;
  onOpenSettingsFromPause: () => void;
  onExitToMenu: () => void;
  onNextLevel: () => void;
  onOpenStats: () => void;
  onActivatePowerup: (kind: 'magnet' | 'shield' | 'boost') => void;
  onDash: () => void;
  onJump: () => void;
  onAdvanceTutorial: () => void;
  onSkipTutorial: () => void;
}

export const GameplayOverlay: React.FC<GameplayOverlayProps> = ({
  save,
  runKey,
  loadProgress,
  mode,
  worldId,
  level,
  customLevelName,
  playState,
  hud,
  summary,
  toasts,
  tutorialStep,
  onPause,
  onResume,
  onRestart,
  onResumeCheckpoint,
  onOpenSettingsFromPause,
  onExitToMenu,
  onNextLevel,
  onOpenStats,
  onActivatePowerup,
  onDash,
  onJump,
  onAdvanceTutorial,
  onSkipTutorial,
}) => {
  const [showRunStats, setShowRunStats] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [skipVictoryEffects, setSkipVictoryEffects] = useState(false);
  const worldCfg = WORLD_MAP[worldId];

  useEffect(() => {
    if (playState !== 'victory') {
      setSkipVictoryEffects(false);
    }
  }, [playState]);

  const lang = save.settings.language;
  const copy = t(lang);

  const progressPct =
    (mode === 'level' || mode === 'custom') && hud.targetDistance > 0
      ? Math.min(100, Math.round((hud.distance / hud.targetDistance) * 100))
      : 0;

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 26 }).map((_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 7) * 0.14}s`,
        duration: `${1.8 + (i % 5) * 0.35}s`,
        color: ['#FFD45A', '#567BFA', '#52D6A0', '#FF6577', '#8A5CF6'][i % 5],
      })),
    [],
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col items-center justify-between">
      {/* Subtle speed-lines vignette during active boost */}
      {playState === 'playing' &&
        hud.boostTimer > 0 &&
        save.settings.motionBlurEnabled &&
        !save.settings.reducedMotion && (
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              boxShadow: 'inset 0 0 90px rgba(82, 214, 160, 0.32)',
            }}
          />
        )}

      {/* Top HUD Bar (hidden during loading screen for clean §72 presentation) */}
      {playState !== 'loading' ? (
      <div className="w-full max-w-[460px] px-4 pt-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 pointer-events-auto">
          {/* Distance & Mode Pill */}
          <div className="px-3.5 py-2 rounded-2xl bg-[#17253D]/88 border border-white/12 flex items-center gap-3">
            <div>
              <div className="text-[10px] font-semibold text-[#DCE3EA]/70 leading-none truncate max-w-[120px]">
                {mode === 'level' && level
                  ? `${copy.levelPrefix} ${level.id}`
                  : mode === 'custom'
                    ? customLevelName || copy.customLevelsTitle
                    : copy.endlessMode}
              </div>
              <div className="font-mono-num text-base font-bold text-white tabular-nums mt-0.5">
                {hud.distance} m
              </div>
            </div>
            {(mode === 'level' || mode === 'custom') && hud.totalCheckpoints > 0 && (
              <div className="pl-2.5 border-l border-white/15">
                <div className="text-[10px] font-semibold text-[#52D6A0] leading-none">
                  {copy.checkpointLabel}
                </div>
                <div className="font-mono-num text-xs font-bold text-white tabular-nums mt-0.5">
                  {hud.checkpointIndex}/{hud.totalCheckpoints}
                </div>
              </div>
            )}
          </div>

          {/* Coins */}
          <div className="px-3.5 py-2 rounded-2xl bg-[#17253D]/88 border border-[#FFD45A]/35 flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-[#FFD45A]" />
            <span className="font-mono-num text-base font-bold text-[#FFD45A] tabular-nums">
              {hud.coins}
            </span>
          </div>

          {/* Pause Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onPause();
            }}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#17253D]/88 border border-white/15 hover:bg-[#1E3152] active:scale-95 transition-transform flex items-center justify-center text-white cursor-pointer"
            aria-label={copy.pause}
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>

        {/* Level Progress Bar */}
        {(mode === 'level' || mode === 'custom') && hud.targetDistance > 0 && (
          <div className="w-full h-2 rounded-full bg-[#17253D]/80 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#567BFA] to-[#52D6A0] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Active Power-Up Timers & Ghost Badge */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {hud.ghostActive && (
            <div className="px-2.5 py-1 rounded-xl bg-[#17253D]/90 border border-[#38BDF8]/55 flex items-center gap-1 text-xs font-bold text-[#38BDF8]">
              <Ghost className="w-3.5 h-3.5" />
              <span>{copy.ghostLabel}</span>
            </div>
          )}
          {hud.magnetTimer > 0 && (
            <PowerupTimerBadge
              icon={<Magnet className="w-3.5 h-3.5 text-[#FFD45A]" />}
              label={copy.magnetLabel}
              seconds={hud.magnetTimer}
              color="#FFD45A"
            />
          )}
          {hud.shieldActive && (
            <PowerupTimerBadge
              icon={<Shield className="w-3.5 h-3.5 text-[#38BDF8]" />}
              label={copy.shieldLabel}
              seconds={hud.shieldTimer}
              color="#38BDF8"
            />
          )}
          {hud.boostTimer > 0 && (
            <PowerupTimerBadge
              icon={<Zap className="w-3.5 h-3.5 text-[#52D6A0]" />}
              label={hud.boostChainCount >= 2 ? copy.boostDoubleLabel : copy.boostLabel}
              seconds={hud.boostTimer}
              color={hud.boostChainCount >= 2 ? '#FFD45A' : '#52D6A0'}
            />
          )}
          {hud.dashActiveTimer > 0 && (
            <PowerupTimerBadge
              icon={<Wind className="w-3.5 h-3.5 text-[#38BDF8]" />}
              label={copy.dashLabel}
              seconds={hud.dashActiveTimer}
              color="#38BDF8"
            />
          )}
          {hud.comboCount >= 2 && (
            <div
              className="px-2.5 py-1 rounded-xl bg-[#17253D]/92 border flex items-center gap-2 text-xs font-mono-num font-extrabold"
              style={{
                borderColor: hud.feverActive ? '#FF6577' : '#FFD45A',
                color: hud.feverActive ? '#FF6577' : '#FFD45A',
              }}
            >
              <span>
                {hud.feverActive ? copy.feverLabel : `${copy.comboLabel} x${hud.comboMultiplier}`}
              </span>
              <span className="text-[10px] text-white/85">({hud.comboCount})</span>
              <div className="w-9 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.comboTimer / Math.max(0.1, hud.comboMaxTimer)) * 100))}%`,
                    backgroundColor: hud.feverActive ? '#FF6577' : '#FFD45A',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Short World Mechanic Hint at run start */}
        {playState === 'playing' && hud.distance < 35 && worldCfg && (
          <div className="self-center px-3 py-1 rounded-xl bg-[#17253D]/88 border border-white/15 flex items-center gap-1.5 text-[11px] text-[#DCE3EA]">
            <Sparkles className="w-3.5 h-3.5 text-[#FFD45A] shrink-0" />
            <span className="font-bold text-white">{worldCfg.mechanicName[lang]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[200px]">{worldCfg.mechanicHint[lang]}</span>
          </div>
        )}

        {/* Non-blocking Toasts */}
        <div className="flex flex-col items-center gap-1.5 mt-1">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="px-3 py-1 rounded-xl bg-[#17253D]/92 border border-white/15 text-xs font-bold shadow-md"
              style={{
                color:
                  toast.tone === 'gold'
                    ? '#FFD45A'
                    : toast.tone === 'mint'
                      ? '#52D6A0'
                      : toast.tone === 'coral'
                        ? '#FF6577'
                        : toast.tone === 'purple'
                          ? '#8A5CF6'
                          : '#567BFA',
              }}
            >
              {toast.text}
            </div>
          ))}
        </div>
      </div>
      ) : (
        <div />
      )}

      {/* Bottom: Interactive Tutorial + Ready Power-up Triggers + Subtle Control Hint */}
      {playState !== 'loading' ? (
      <div className="w-full max-w-[460px] px-4 pb-5 flex flex-col gap-2.5 items-center">
        {tutorialStep !== null && playState === 'playing' && (
          <div className="w-full p-3.5 rounded-2xl bg-[#17253D]/92 border border-[#567BFA]/60 shadow-xl pointer-events-auto flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-bold text-[#567BFA]">
                {tutorialStep + 1} / 5
              </span>
              <button
                type="button"
                onClick={onSkipTutorial}
                className="text-xs font-semibold text-[#DCE3EA]/75 hover:text-white cursor-pointer"
              >
                {copy.skipTutorial}
              </button>
            </div>
            <p className="text-xs text-white leading-relaxed">
              {copy.tutorialSteps[tutorialStep]}
            </p>
            <button
              type="button"
              onClick={onAdvanceTutorial}
              className="self-end min-h-[34px] px-4 rounded-xl bg-[#567BFA] text-xs font-bold text-white cursor-pointer"
            >
              {tutorialStep === 4 ? copy.confirm : copy.nextStep}
            </button>
          </div>
        )}

        {/* Ready Upgraded Power-up Buttons + Dash Action */}
        {playState === 'playing' && (
          <div className="w-full flex items-end justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
              {hud.canActivateMagnet && (
                <button
                  type="button"
                  onClick={() => onActivatePowerup('magnet')}
                  className="min-h-[44px] px-3 rounded-2xl bg-[#17253D]/92 border border-[#FFD45A]/60 text-xs font-bold text-[#FFD45A] flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Magnet className="w-4 h-4" />
                  <span>{copy.magnetLabel}</span>
                </button>
              )}
              {hud.canActivateShield && (
                <button
                  type="button"
                  onClick={() => onActivatePowerup('shield')}
                  className="min-h-[44px] px-3 rounded-2xl bg-[#17253D]/92 border border-[#38BDF8]/60 text-xs font-bold text-[#38BDF8] flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>{copy.shieldLabel}</span>
                </button>
              )}
              {hud.canActivateBoost && (
                <button
                  type="button"
                  onClick={() => onActivatePowerup('boost')}
                  className="min-h-[44px] px-3 rounded-2xl bg-[#17253D]/92 border border-[#52D6A0]/60 text-xs font-bold text-[#52D6A0] flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>{copy.boostLabel}</span>
                </button>
              )}
            </div>

            <div className="flex items-end gap-2 pointer-events-auto">
              {save.settings.dashButtonEnabled && (
                <button
                  type="button"
                  disabled={hud.dashCooldown > 0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (hud.dashCooldown <= 0) onDash();
                  }}
                  className={`min-h-[54px] min-w-[70px] px-3 rounded-2xl border font-display text-xs font-extrabold flex flex-col items-center justify-center gap-0.5 transition-all touch-none select-none cursor-pointer disabled:cursor-default ${
                    hud.dashCooldown > 0
                      ? 'bg-[#17253D]/80 border-white/15 text-[#DCE3EA]/55'
                      : 'bg-gradient-to-br from-[#38BDF8] to-[#567BFA] border-white/30 text-white shadow-lg shadow-[#38BDF8]/25 active:scale-95'
                  }`}
                >
                  <Wind className="w-4 h-4" />
                  <span className="font-mono-num">
                    {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : copy.dashLabel}
                  </span>
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onJump();
                }}
                className={`min-h-[60px] min-w-[82px] px-3.5 rounded-2xl border font-display text-xs font-extrabold flex flex-col items-center justify-center gap-0.5 transition-all touch-none select-none cursor-pointer active:scale-95 ${
                  hud.isGrounded
                    ? 'bg-gradient-to-br from-[#FFD45A] to-[#F59E0B] border-white/40 text-[#0B1220] shadow-lg shadow-[#F59E0B]/30'
                    : 'bg-[#17253D]/88 border-[#FFD45A]/40 text-[#FFD45A]'
                }`}
              >
                <ArrowUp className="w-5 h-5 stroke-[2.6]" />
                <span>{copy.jumpLabel}</span>
              </button>
            </div>
          </div>
        )}

        {playState === 'playing' && hud.distance < 18 && tutorialStep === null && (
          <div className="px-3 py-1 rounded-xl bg-black/45 text-[11px] text-[#DCE3EA]/80">
            {copy.desktopHint}
          </div>
        )}
      </div>
      ) : (
        <div />
      )}

      {/* §72 PROFESSIONAL ANIMATED 3D LOADING SCREEN OVERLAY */}
      {playState === 'loading' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between pointer-events-auto select-none">
          {/* Top Branding & World/Level Title */}
          <div className="w-full pt-8 pb-10 px-4 flex flex-col items-center gap-2.5 bg-gradient-to-b from-[#08101E]/80 via-[#08101E]/35 to-transparent">
            <RollItLogo size="lg" className="animate-logo-float" />
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <span
                className="px-3 py-1 rounded-xl text-xs font-display font-bold border bg-[#0D1626]/75"
                style={{ borderColor: `${worldCfg.edgeColor}88`, color: '#FFFFFF' }}
              >
                {worldCfg.name[lang]}
              </span>
              <span className="px-3 py-1 rounded-xl text-xs font-display font-bold bg-[#17253D]/85 border border-white/15 text-[#FFD45A]">
                {mode === 'level' && level
                  ? `${copy.levelPrefix} ${level.id}`
                  : mode === 'custom'
                    ? customLevelName || copy.customLevelsTitle
                    : copy.endlessMode}
              </span>
            </div>
          </div>

          {/* Center left unobstructed so live 3D bouncing ball & world platform shine */}
          <div className="flex-1" />

          {/* Bottom Real Progress Bar & Tip */}
          <div className="w-full pb-8 pt-12 px-5 flex flex-col items-center gap-3 bg-gradient-to-t from-[#08101E]/90 via-[#08101E]/55 to-transparent">
            <div className="w-full max-w-[360px] flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#DCE3EA]">
                <span>{copy.loadingLevel}</span>
                {typeof loadProgress === 'number' && (
                  <span className="font-mono-num font-bold text-white tabular-nums">
                    {Math.round(Math.max(0, Math.min(1, loadProgress)) * 100)}%
                  </span>
                )}
              </div>
              <div className="w-full h-3 rounded-full bg-[#0D1626]/90 border border-white/15 overflow-hidden p-0.5">
                {typeof loadProgress === 'number' ? (
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.max(8, Math.round(Math.max(0, Math.min(1, loadProgress)) * 100))}%`,
                      background: `linear-gradient(90deg, ${worldCfg.trackAccent}, ${worldCfg.edgeColor})`,
                    }}
                  />
                ) : (
                  <div
                    className="h-full rounded-full animate-loading-indeterminate"
                    style={{
                      background: `linear-gradient(90deg, ${worldCfg.trackAccent}, ${worldCfg.edgeColor})`,
                    }}
                  />
                )}
              </div>
            </div>

            <div className="px-4 py-1.5 rounded-xl bg-[#17253D]/80 border border-white/10 text-xs text-[#DCE3EA] text-center max-w-[360px]">
              {copy.loadingTips[Math.abs(runKey) % copy.loadingTips.length]}
            </div>
          </div>
        </div>
      )}

      {/* CHECKPOINT RECOVERY OVERLAY */}
      {playState === 'checkpoint_recovery' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55 pointer-events-none">
          <div className="animate-modal-in px-5 py-3 rounded-2xl bg-[#17253D] border border-[#52D6A0]/60 text-sm font-bold text-[#52D6A0] shadow-xl">
            {copy.checkpointRecovering}
          </div>
        </div>
      )}

      {/* ERROR MODAL */}
      {playState === 'error' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/80 pointer-events-auto">
          <div className="animate-modal-in w-full max-w-[340px] rounded-3xl bg-[#17253D] border border-[#FF6577]/45 p-6 shadow-2xl flex flex-col items-center gap-4 text-center">
            <AlertTriangle className="w-10 h-10 text-[#FF6577]" />
            <p className="text-sm font-semibold text-white">{copy.loadingError}</p>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onExitToMenu();
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[#567BFA] font-display font-bold text-white cursor-pointer"
            >
              {copy.mainMenu}
            </button>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {playState === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
          <div className="animate-modal-in w-full max-w-[360px] rounded-3xl bg-[#17253D] border border-white/15 p-6 shadow-2xl flex flex-col gap-3">
            <h2 className="font-display text-2xl font-extrabold text-white text-center mb-1">
              {copy.pause}
            </h2>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onResume();
              }}
              className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#567BFA] to-[#8A5CF6] font-display font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{copy.resume}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onRestart();
              }}
              className="w-full min-h-[48px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{copy.restart}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onOpenSettingsFromPause();
              }}
              className="w-full min-h-[48px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>{copy.settings}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                if (hud.distance > 15) {
                  setConfirmExit(true);
                } else {
                  onExitToMenu();
                }
              }}
              className="w-full min-h-[48px] rounded-2xl bg-[#FF6577]/20 border border-[#FF6577]/45 hover:bg-[#FF6577]/30 font-display font-bold text-[#FF6577] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>{copy.mainMenu}</span>
            </button>
          </div>
        </div>
      )}

      {confirmExit && (
        <div className="pointer-events-auto">
          <ConfirmModal
            title={copy.confirmExitTitle}
            body={copy.confirmExitBody}
            confirmLabel={copy.confirm}
            cancelLabel={copy.cancel}
            danger
            onConfirm={() => {
              setConfirmExit(false);
              onExitToMenu();
            }}
            onCancel={() => setConfirmExit(false)}
          />
        </div>
      )}

      {/* GAME OVER MODAL */}
      {playState === 'gameover' && summary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 pointer-events-auto">
          <div className="animate-modal-in w-full max-w-[380px] rounded-3xl bg-[#17253D] border border-white/15 p-6 shadow-2xl flex flex-col gap-4">
            <div className="text-center">
              <div className="font-display text-2xl font-extrabold text-[#FF6577]">
                {copy.gameOver}
              </div>
              {(summary.isNewBestDistance || summary.isNewBestScore) && (
                <div className="mt-1.5 inline-block px-3 py-1 rounded-xl bg-[#FFD45A] text-[#17253D] text-xs font-extrabold">
                  {copy.newRecord}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <MetricBox label={copy.distance} value={`${summary.distance} m`} />
              <MetricBox label={copy.score} value={summary.score.toLocaleString()} />
              <MetricBox
                label={copy.coins}
                value={`+${summary.coinsCollected + summary.bonusCoins}`}
                color="#FFD45A"
              />
              <MetricBox
                label={copy.record}
                value={
                  summary.mode === 'endless'
                    ? `${Math.max(summary.distance, save.stats.bestEndlessDistance)} m`
                    : `${Math.max(summary.score, save.stats.bestScore)}`
                }
                color="#567BFA"
              />
            </div>

            {showRunStats && (
              <div className="p-3 rounded-2xl bg-white/6 text-xs text-[#DCE3EA] flex flex-col gap-1">
                <div className="flex justify-between">
                  <span>{copy.earnedCoins}:</span>
                  <span className="font-mono-num font-bold text-[#FFD45A]">
                    +{summary.coinsCollected}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{copy.bonusCoinsLabel}:</span>
                  <span className="font-mono-num font-bold text-[#52D6A0]">
                    +{summary.bonusCoins}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{copy.statPlayTime}:</span>
                  <span className="font-mono-num font-bold">{summary.durationSeconds}s</span>
                </div>
                <div className="flex justify-between">
                  <span>{copy.statBestCombo}:</span>
                  <span className="font-mono-num font-bold text-[#FFD45A]">{summary.maxCombo}</span>
                </div>
                <div className="flex justify-between">
                  <span>{copy.statNearMisses}:</span>
                  <span className="font-mono-num font-bold text-[#38BDF8]">{summary.nearMissCount}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {summary.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('checkpoint');
                    onResumeCheckpoint();
                  }}
                  className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#52D6A0] to-[#38BDF8] font-display font-extrabold text-[#17253D] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{copy.resumeCheckpoint}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onRestart();
                }}
                className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#567BFA] to-[#8A5CF6] font-display font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{copy.playAgain}</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onExitToMenu();
                  }}
                  className="min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>{copy.mainMenu}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    if (showRunStats) onOpenStats();
                    else setShowRunStats(true);
                  }}
                  className="min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>{copy.stats}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {playState === 'victory' && summary && (
        <div
          onClick={() => setSkipVictoryEffects(true)}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 pointer-events-auto overflow-hidden"
        >
          {!skipVictoryEffects &&
            !save.settings.reducedMotion &&
            !save.settings.reducedEffects &&
            confettiPieces.map((c) => (
              <span
                key={c.id}
                className="confetti-piece fixed top-0 w-2.5 h-4 rounded-sm pointer-events-none"
                style={{
                  left: c.left,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                  animationDuration: c.duration,
                }}
              />
            ))}

          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in relative w-full max-w-[390px] rounded-3xl bg-[#17253D] border border-[#52D6A0]/40 p-6 shadow-2xl flex flex-col gap-4"
          >
            {!skipVictoryEffects && !save.settings.reducedMotion && !save.settings.reducedEffects && (
              <button
                type="button"
                onClick={() => setSkipVictoryEffects(true)}
                className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold text-[#DCE3EA]/80 hover:text-white cursor-pointer"
              >
                {copy.skipAnim}
              </button>
            )}
            <div className="text-center">
              <div className="text-xs font-bold text-[#52D6A0]">
                {summary.mode === 'custom'
                  ? summary.customLevelName || copy.customLevelsTitle
                  : `${copy.levelPrefix} ${summary.levelId}`}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
                {copy.levelComplete}
              </h2>
            </div>

            {/* §85 Equipped 3D Ball Trophy Stage */}
            <div className="rounded-2xl bg-[#0D1626]/70 border border-white/10 overflow-hidden">
              <BallPreview3D
                ballId={save.equippedBall}
                trailId={save.equippedTrail}
                heightClass="h-24"
              />
            </div>

            {/* Stars Row */}
            <div className="flex items-center justify-center gap-3 py-0.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-9 h-9 transition-transform ${
                    summary.starsEarned >= s
                      ? 'text-[#FFD45A] fill-[#FFD45A] scale-110'
                      : 'text-white/15'
                  }`}
                />
              ))}
            </div>

            {/* Objectives breakdown */}
            {level && summary.mode === 'level' && (
              <div className="p-3.5 rounded-2xl bg-white/6 flex flex-col gap-2">
                {level.objectives.map((obj, idx) => {
                  const ok = summary.objectivesMet[idx];
                  return (
                    <div key={obj.stars} className="flex items-center gap-2 text-xs">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          ok ? 'bg-[#52D6A0] text-[#17253D]' : 'bg-white/10 text-white/40'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                      <span className={ok ? 'text-white font-semibold' : 'text-[#DCE3EA]/55'}>
                        {obj.description[lang]}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <MetricBox label={copy.score} value={summary.score.toLocaleString()} />
              <MetricBox
                label={copy.reward}
                value={`+${summary.coinsCollected + summary.bonusCoins + summary.rewardCoins}`}
                color="#FFD45A"
              />
              {summary.mode === 'level' && summary.levelId && (
                <>
                  <MetricBox
                    label={copy.bestAttempt}
                    value={Math.max(
                      summary.score,
                      summary.prevBestLevelScore || 0,
                      save.levelBestScores[summary.levelId] || 0,
                    ).toLocaleString()}
                    color="#567BFA"
                  />
                  <MetricBox
                    label={copy.fastestTime}
                    value={`${save.levelBestTimes[summary.levelId] || summary.durationSeconds}s`}
                    color="#38BDF8"
                  />
                </>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              {summary.mode === 'level' && (summary.levelId || 0) < LEVELS.length && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onNextLevel();
                  }}
                  className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#52D6A0] to-[#567BFA] font-display font-bold text-[#17253D] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{copy.nextLevel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onRestart();
                  }}
                  className="min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{copy.repeatLevel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onExitToMenu();
                  }}
                  className="min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 font-display font-bold text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>{copy.mainMenu}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PowerupTimerBadge: React.FC<{
  icon: React.ReactNode;
  label: string;
  seconds: number;
  color: string;
}> = ({ icon, label, seconds, color }) => (
  <div
    className="px-2.5 py-1 rounded-xl bg-[#17253D]/90 border flex items-center gap-1.5 text-xs font-mono-num font-bold"
    style={{ borderColor: `${color}88`, color }}
  >
    {icon}
    <span>{label}</span>
    <span>{seconds.toFixed(1)}s</span>
  </div>
);

const MetricBox: React.FC<{ label: string; value: string; color?: string }> = ({
  label,
  value,
  color = '#FFFFFF',
}) => (
  <div className="p-3 rounded-2xl bg-white/6 border border-white/8 text-center">
    <div className="text-[11px] text-[#DCE3EA]/70">{label}</div>
    <div className="font-mono-num text-lg font-extrabold mt-0.5 tabular-nums" style={{ color }}>
      {value}
    </div>
  </div>
);
