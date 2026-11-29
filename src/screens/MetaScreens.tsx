import React from 'react';
import {
  Award,
  Check,
  Coins,
  Compass,
  Flag,
  Flame,
  Route,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { SaveData } from '../types/game';
import { ACHIEVEMENTS, BALLS } from '../data/catalog';
import { LEVELS } from '../data/levels';
import { computeUnlockedWorldsCount } from '../storage/saveSystem';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

export const AchievementsScreen: React.FC<{
  save: SaveData;
  onBack: () => void;
}> = ({ save, onBack }) => {
  const lang = save.settings.language;
  const copy = t(lang);

  const completedLevels = Object.keys(save.levelStars).filter(
    (k) => (save.levelStars[Number(k)] || 0) > 0,
  ).length;
  const threeStarCount = Object.keys(save.levelStars).filter(
    (k) => (save.levelStars[Number(k)] || 0) >= 3,
  ).length;
  const worldsUnlockedCount = computeUnlockedWorldsCount(save.unlockedLevel);

  const statValues = {
    levelsCompleted: completedLevels,
    totalCoinsCollected: save.stats.coinsCollectedInRuns,
    totalDistance: Math.floor(save.stats.totalDistance),
    flawlessLevels: save.stats.flawlessLevels,
    ballsUnlockedCount: save.unlockedBalls.length,
    worldsUnlockedCount,
    threeStarLevels: threeStarCount,
    gamesPlayed: save.stats.gamesPlayed,
    speedRunnerCount: save.stats.speedRunnerCount || 0,
  };

  const renderIcon = (icon: string, unlocked: boolean) => {
    const cls = `w-5 h-5 ${unlocked ? 'text-[#FFD45A]' : 'text-[#DCE3EA]/50'}`;
    switch (icon) {
      case 'flag':
        return <Flag className={cls} />;
      case 'coins':
        return <Coins className={cls} />;
      case 'route':
        return <Route className={cls} />;
      case 'shield':
        return <Shield className={cls} />;
      case 'shopping-bag':
        return <ShoppingBag className={cls} />;
      case 'compass':
        return <Compass className={cls} />;
      case 'award':
        return <Award className={cls} />;
      case 'star':
        return <Star className={cls} />;
      case 'flame':
        return <Flame className={cls} />;
      case 'zap':
        return <Zap className={cls} />;
      default:
        return <Sparkles className={cls} />;
    }
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.achievements}
        coins={save.coins}
        onBack={onBack}
        rightSlot={
          <span className="text-xs font-mono-num font-bold text-[#FFD45A] bg-white/10 px-2.5 py-1.5 rounded-xl">
            {save.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </span>
        }
      />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = save.unlockedAchievements.includes(ach.id);
          const currentVal = Math.min(ach.target, statValues[ach.statKey]);
          const pct = Math.min(100, Math.round((currentVal / ach.target) * 100));

          return (
            <div
              key={ach.id}
              className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                unlocked
                  ? 'bg-[#52D6A0]/12 border-[#52D6A0]/45'
                  : 'bg-white/6 border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      unlocked ? 'bg-[#17253D] border border-[#FFD45A]/45' : 'bg-white/8'
                    }`}
                  >
                    {renderIcon(ach.icon, unlocked)}
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-white">
                      {ach.name[lang]}
                    </h2>
                    <p className="text-xs text-[#DCE3EA]/75 mt-0.5">{ach.description[lang]}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 font-mono-num text-xs font-bold">
                  {unlocked ? (
                    <span className="px-2 py-1 rounded-lg bg-[#52D6A0] text-[#17253D] flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />+{ach.rewardCoins}
                    </span>
                  ) : (
                    <span className="text-[#FFD45A] flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />+{ach.rewardCoins}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${unlocked ? 'bg-[#52D6A0]' : 'bg-[#567BFA]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-[#DCE3EA]/80 tabular-nums">
                  {currentVal}/{ach.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
};

export const ChallengesScreen: React.FC<{
  save: SaveData;
  onBack: () => void;
  onClaimChallenge: (id: string) => void;
}> = ({ save, onBack, onClaimChallenge }) => {
  const lang = save.settings.language;
  const copy = t(lang);

  return (
    <ScreenShell>
      <ScreenHeader title={copy.challenges} coins={save.coins} onBack={onBack} />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3">
        <p className="text-xs text-[#DCE3EA]/75 px-1">{copy.localChallengesNote}</p>

        {save.dailyChallenges.map((ch) => {
          const done = ch.progress >= ch.target;
          const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
          return (
            <div
              key={ch.id}
              className={`p-4 rounded-2xl border flex flex-col gap-3 ${
                ch.claimed
                  ? 'bg-white/4 border-white/8 opacity-75'
                  : done
                    ? 'bg-[#52D6A0]/14 border-[#52D6A0]/50'
                    : 'bg-white/6 border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-white">{ch.title[lang]}</h2>
                  <div className="font-mono-num text-xs text-[#FFD45A] mt-1 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    <span>+{ch.rewardCoins}</span>
                  </div>
                </div>

                {ch.claimed ? (
                  <span className="px-3 py-1.5 rounded-xl bg-white/10 text-[#DCE3EA]/70 text-xs font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{copy.claimed}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!done}
                    onClick={() => {
                      soundEngine.play('buy');
                      onClaimChallenge(ch.id);
                    }}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed ${
                      done
                        ? 'bg-[#52D6A0] text-[#17253D] hover:brightness-110'
                        : 'bg-white/10 text-[#DCE3EA]/50'
                    }`}
                  >
                    {copy.claim}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${done ? 'bg-[#52D6A0]' : 'bg-[#567BFA]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-[#DCE3EA]/80 tabular-nums">
                  {Math.min(ch.target, Math.floor(ch.progress))}/{ch.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
};

export const StatsScreen: React.FC<{
  save: SaveData;
  onBack: () => void;
}> = ({ save, onBack }) => {
  const lang = save.settings.language;
  const copy = t(lang);

  const completedLevels = Object.keys(save.levelStars).filter(
    (k) => (save.levelStars[Number(k)] || 0) > 0,
  ).length;
  const worldsUnlocked = computeUnlockedWorldsCount(save.unlockedLevel);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${mins}m ${String(rem).padStart(2, '0')}s`;
  };

  const rows: Array<{ label: string; value: string; accent?: string }> = [
    { label: copy.statTotalDistance, value: `${Math.floor(save.stats.totalDistance).toLocaleString()} m` },
    { label: copy.statBestDistance, value: `${Math.floor(save.stats.bestEndlessDistance).toLocaleString()} m`, accent: '#FFD45A' },
    { label: copy.statTotalCoins, value: save.stats.totalCoinsEarned.toLocaleString(), accent: '#FFD45A' },
    { label: copy.statCollectedCoins, value: save.stats.coinsCollectedInRuns.toLocaleString() },
    { label: copy.statCompletedLevels, value: `${completedLevels} / ${LEVELS.length}`, accent: '#52D6A0' },
    { label: copy.statUnlockedWorlds, value: `${worldsUnlocked} / 8` },
    { label: copy.statGamesPlayed, value: save.stats.gamesPlayed.toLocaleString() },
    { label: copy.statBestScore, value: save.stats.bestScore.toLocaleString(), accent: '#567BFA' },
    { label: copy.statBestCombo, value: `${save.stats.bestCombo || 0}x`, accent: '#FFD45A' },
    { label: copy.statNearMisses, value: (save.stats.totalNearMisses || 0).toLocaleString(), accent: '#38BDF8' },
    { label: copy.statBallsCount, value: `${save.unlockedBalls.length} / ${BALLS.length}` },
    { label: copy.statAchievementsCount, value: `${save.unlockedAchievements.length} / ${ACHIEVEMENTS.length}` },
    { label: copy.statPlayTime, value: formatTime(save.stats.playTimeSeconds) },
  ];

  return (
    <ScreenShell>
      <ScreenHeader title={copy.stats} coins={save.coins} onBack={onBack} />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-2">
        {rows.map((r) => (
          <div
            key={r.label}
            className="px-4 py-3.5 rounded-2xl bg-white/6 border border-white/8 flex items-center justify-between gap-3"
          >
            <span className="text-sm font-medium text-[#DCE3EA]">{r.label}</span>
            <span
              className="font-mono-num text-sm font-bold tabular-nums"
              style={{ color: r.accent || '#FFFFFF' }}
            >
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </ScreenShell>
  );
};
