import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Flame,
  Globe,
  Infinity as InfinityIcon,
  Layers,
  Play,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Wrench,
  Zap,
} from 'lucide-react';
import { LevelDef, SaveData, ScreenId, WorldId } from '../types/game';
import { t } from '../i18n/translations';
import { WORLD_MAP, WORLDS } from '../data/worlds';
import { getLevelById, LEVELS } from '../data/levels';
import { BALL_MAP } from '../data/catalog';
import { RollItLogo } from '../components/RollItLogo';
import { CoinBadge } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface MainMenuScreenProps {
  save: SaveData;
  onNavigate: (screen: ScreenId) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onStartLevel: (level: LevelDef) => void;
  onStartEndless: (worldId: WorldId) => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  save,
  onNavigate,
  onSelectWorld,
  onStartLevel,
  onStartEndless,
}) => {
  const [showModePicker, setShowModePicker] = useState(false);
  const lang = save.settings.language;
  const copy = t(lang);

  const currentWorldIdx = WORLDS.findIndex((w) => w.id === save.selectedWorld);
  const activeWorld = WORLD_MAP[save.selectedWorld] || WORLDS[0];
  const equippedBallDef = BALL_MAP[save.equippedBall];
  const nextPlayableLevel = getLevelById(Math.min(LEVELS.length, save.unlockedLevel));
  const completedLevelsCount = Object.keys(save.levelStars).filter(
    (k) => (save.levelStars[Number(k)] || 0) > 0,
  ).length;
  const totalStars = Object.values(save.levelStars).reduce((a, b) => a + b, 0);

  const unclaimedChallenges = save.dailyChallenges.filter(
    (c) => !c.claimed && c.progress >= c.target,
  ).length;

  const cycleWorld = (dir: -1 | 1) => {
    soundEngine.play('click');
    const nextIdx = (currentWorldIdx + dir + WORLDS.length) % WORLDS.length;
    const candidate = WORLDS[nextIdx];
    if (save.unlockedLevel >= candidate.unlockRequirementLevel) {
      onSelectWorld(candidate.id);
    } else {
      const unlocked = WORLDS.filter((w) => save.unlockedLevel >= w.unlockRequirementLevel);
      const uIdx = unlocked.findIndex((w) => w.id === save.selectedWorld);
      const nextU = unlocked[(uIdx + dir + unlocked.length) % unlocked.length];
      if (nextU) onSelectWorld(nextU.id);
    }
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col items-center justify-between pointer-events-none">
      {/* Top Bar: Logo, Coins, Stats, Settings */}
      <div className="w-full max-w-[460px] px-4 pt-4 flex items-center justify-between gap-2 pointer-events-auto">
        <RollItLogo variant="primary" size="md" />
        <div className="flex items-center gap-2">
          <CoinBadge amount={save.coins} />
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onNavigate('stats');
            }}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#17253D]/90 border border-white/15 hover:bg-[#1E3152] active:scale-95 transition-transform flex items-center justify-center text-[#567BFA] cursor-pointer"
            aria-label={copy.stats}
          >
            <BarChart3 className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onNavigate('settings');
            }}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#17253D]/90 border border-white/15 hover:bg-[#1E3152] active:scale-95 transition-transform flex items-center justify-center text-white cursor-pointer"
            aria-label={copy.settings}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Console leaving 3D center ball stage clean */}
      <div className="w-full max-w-[460px] px-4 mt-auto mb-3 pointer-events-auto">
        {/* Active World + Active Ball + Campaign Progress Strip */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#17253D]/88 border border-white/12 mb-2.5">
          <button
            type="button"
            onClick={() => cycleWorld(-1)}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            aria-label="Previous world"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-center min-w-0 flex-1">
            <div className="text-xs font-bold text-[#567BFA] truncate">
              {activeWorld.name[lang]}
            </div>
            <div className="text-[11px] font-mono-num text-[#DCE3EA]/85 flex items-center justify-center gap-1.5 truncate">
              <span className="truncate font-sans font-semibold text-white">
                {equippedBallDef.name[lang]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{completedLevelsCount}/{LEVELS.length}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FFD45A] flex items-center gap-0.5">
                <Star className="w-3 h-3 fill-current" />
                {totalStars}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => cycleWorld(1)}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            aria-label="Next world"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Dominant GRAJ CTA + Quick Endless */}
        <div className="flex items-stretch gap-2 mb-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setShowModePicker(true);
            }}
            className="flex-1 min-h-[60px] rounded-2xl bg-gradient-to-r from-[#567BFA] to-[#8A5CF6] hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-[#567BFA]/30 flex items-center justify-center gap-2.5 font-display text-2xl font-extrabold tracking-wide text-white cursor-pointer"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>{copy.play}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onStartEndless(activeWorld.id);
            }}
            className="min-h-[60px] px-4 rounded-2xl bg-[#52D6A0]/20 border border-[#52D6A0]/55 hover:bg-[#52D6A0]/30 active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5 text-[#52D6A0] cursor-pointer"
          >
            <InfinityIcon className="w-5 h-5" />
            <span className="text-[10px] font-display font-extrabold tracking-wide">
              {copy.endless}
            </span>
          </button>
        </div>

        {/* Clean 4x2 Short-Label Navigation Grid */}
        <div className="grid grid-cols-4 gap-2 pb-1.5">
          <MenuTile
            icon={<Layers className="w-5 h-5 text-[#567BFA]" />}
            label={copy.levels}
            onClick={() => onNavigate('levels')}
          />
          <MenuTile
            icon={<Globe className="w-5 h-5 text-[#38BDF8]" />}
            label={copy.worlds}
            onClick={() => onNavigate('worlds')}
          />
          <MenuTile
            icon={<CircleDot className="w-5 h-5 text-[#8A5CF6]" />}
            label={copy.balls}
            onClick={() => onNavigate('balls')}
          />
          <MenuTile
            icon={<ShoppingBag className="w-5 h-5 text-[#FFD45A]" />}
            label={copy.shop}
            onClick={() => onNavigate('shop')}
          />
          <MenuTile
            icon={<Zap className="w-5 h-5 text-[#52D6A0]" />}
            label={copy.upgrades}
            onClick={() => onNavigate('upgrades')}
          />
          <MenuTile
            icon={<BookOpen className="w-5 h-5 text-[#FFD45A]" />}
            label={copy.collection}
            onClick={() => onNavigate('collection')}
          />
          <MenuTile
            icon={<Flame className="w-5 h-5 text-[#FF6577]" />}
            label={copy.challenges}
            badge={unclaimedChallenges > 0 ? unclaimedChallenges : undefined}
            onClick={() => onNavigate('challenges')}
          />
          <MenuTile
            icon={<Wrench className="w-5 h-5 text-[#52D6A0]" />}
            label={copy.levelEditor}
            onClick={() => onNavigate('editor')}
          />
        </div>
      </div>

      {/* Mode Picker Modal */}
      {showModePicker && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
          <div className="animate-modal-in w-full max-w-[380px] rounded-3xl bg-[#17253D] border border-white/15 p-5 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-white">
                {copy.modeSelectTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setShowModePicker(false);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-[#DCE3EA] cursor-pointer"
              >
                {copy.close}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setShowModePicker(false);
                onStartLevel(nextPlayableLevel);
              }}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-[#567BFA]/25 to-[#8A5CF6]/25 border border-[#567BFA]/50 hover:border-[#567BFA] text-left flex items-center gap-3.5 active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#567BFA] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-bold text-white">{copy.levelMode}</div>
                <div className="text-xs text-[#DCE3EA]/80 mt-0.5 truncate">
                  {copy.continueLevel} {nextPlayableLevel.id} · {nextPlayableLevel.name[lang]}
                </div>
              </div>
              <Play className="w-5 h-5 text-white shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setShowModePicker(false);
                onStartEndless(activeWorld.id);
              }}
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-[#52D6A0]/20 to-[#567BFA]/20 border border-[#52D6A0]/45 hover:border-[#52D6A0] text-left flex items-center gap-3.5 active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#52D6A0] flex items-center justify-center shrink-0">
                <InfinityIcon className="w-5 h-5 text-[#17253D]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-bold text-white">
                  {copy.endlessMode}
                </div>
                <div className="text-xs text-[#DCE3EA]/80 mt-0.5 truncate">
                  {activeWorld.name[lang]} · {copy.record}: {save.stats.bestEndlessDistance} m
                </div>
              </div>
              <Sparkles className="w-5 h-5 text-[#52D6A0] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setShowModePicker(false);
                onNavigate('levels');
              }}
              className="w-full min-h-[44px] rounded-2xl bg-white/8 hover:bg-white/14 text-xs font-bold text-white cursor-pointer"
            >
              {copy.levels} (1–{LEVELS.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const MenuTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  badge?: number;
  onClick: () => void;
}> = ({ icon, label, badge, onClick }) => (
  <button
    type="button"
    onClick={() => {
      soundEngine.play('click');
      onClick();
    }}
    className="relative min-h-[58px] px-1.5 py-2 rounded-2xl bg-[#17253D]/90 border border-white/12 hover:bg-[#1E3152] active:scale-95 transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
  >
    {icon}
    <span className="text-[11px] font-bold text-white truncate max-w-full">{label}</span>
    {badge !== undefined && (
      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded-full bg-[#52D6A0] text-[#17253D] text-[10px] font-extrabold">
        {badge}
      </span>
    )}
  </button>
);
