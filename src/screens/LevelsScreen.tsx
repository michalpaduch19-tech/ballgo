import React, { useState } from 'react';
import { Check, Edit3, Lock, Play, Plus, Star, Trash2, Wrench } from 'lucide-react';
import { CustomLevelDef, LevelDef, SaveData, WorldId } from '../types/game';
import { WORLDS, WORLD_MAP } from '../data/worlds';
import { LEVELS } from '../data/levels';
import { validateCustomLevel } from '../game/modularSegments';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface LevelsScreenProps {
  save: SaveData;
  initialWorld?: WorldId;
  onBack: () => void;
  onStartLevel: (level: LevelDef) => void;
  onStartCustomLevel: (custom: CustomLevelDef) => void;
  onEditCustomLevel: (custom?: CustomLevelDef) => void;
  onDeleteCustomLevel: (id: string) => void;
}

export const LevelsScreen: React.FC<LevelsScreenProps> = ({
  save,
  initialWorld,
  onBack,
  onStartLevel,
  onStartCustomLevel,
  onEditCustomLevel,
  onDeleteCustomLevel,
}) => {
  const [selectedWorld, setSelectedWorld] = useState<WorldId | 'custom'>(
    initialWorld || save.selectedWorld,
  );
  const [focusedLevel, setFocusedLevel] = useState<LevelDef | null>(null);
  const lang = save.settings.language;
  const copy = t(lang);

  const world = selectedWorld === 'custom' ? null : WORLD_MAP[selectedWorld];
  const worldLevels = selectedWorld === 'custom' ? [] : LEVELS.filter((l) => l.worldId === selectedWorld);
  const totalStars = Object.values(save.levelStars).reduce((a, b) => a + b, 0);

  const diffLabel = (d: LevelDef['difficulty']) =>
    d === 'easy'
      ? copy.difficultyEasy
      : d === 'medium'
        ? copy.difficultyMedium
        : d === 'hard'
          ? copy.difficultyHard
          : copy.difficultyExpert;

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.levels}
        coins={save.coins}
        onBack={onBack}
        rightSlot={
          <div className="px-2.5 py-1.5 rounded-xl bg-white/10 text-xs font-mono-num font-bold text-[#FFD45A] flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{totalStars}/{LEVELS.length * 3}</span>
          </div>
        }
      />

      {/* World selector strip + Custom tab */}
      <div className="px-4 pt-3 pb-2 overflow-x-auto shrink-0 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-max">
          {WORLDS.map((w) => {
            const isUnlocked = save.unlockedLevel >= w.unlockRequirementLevel;
            const active = w.id === selectedWorld;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setSelectedWorld(w.id);
                  setFocusedLevel(null);
                }}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#567BFA] text-white shadow'
                    : isUnlocked
                      ? 'bg-white/8 text-[#DCE3EA] hover:bg-white/14'
                      : 'bg-white/4 text-[#DCE3EA]/50'
                }`}
              >
                {!isUnlocked && <Lock className="w-3.5 h-3.5" />}
                <span>{w.name[lang]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setSelectedWorld('custom');
              setFocusedLevel(null);
            }}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedWorld === 'custom'
                ? 'bg-[#52D6A0] text-[#17253D] shadow'
                : 'bg-white/8 text-[#52D6A0] hover:bg-white/14'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{copy.customLevelsTitle}</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3">
        {selectedWorld === 'custom' ? (
          <>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onEditCustomLevel(undefined);
              }}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#52D6A0] to-[#567BFA] font-display text-sm font-bold text-[#17253D] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{copy.levelEditorTitle}</span>
            </button>

            {save.customLevels.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white/6 border border-white/10 text-center text-xs text-[#DCE3EA]/75 leading-relaxed">
                {copy.noCustomLevels}
              </div>
            ) : (
              save.customLevels.map((cl) => {
                const stats = validateCustomLevel(cl);
                const wName = WORLD_MAP[cl.worldId]?.name[lang] || cl.worldId;
                return (
                  <div
                    key={cl.id}
                    className="p-4 rounded-2xl bg-white/6 border border-white/10 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold text-white truncate">
                          {cl.name}
                        </div>
                        <div className="text-xs text-[#DCE3EA]/75 flex items-center gap-2 mt-0.5">
                          <span>{wName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{stats.totalLength} m</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{cl.baseSpeed} m/s</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.play('click');
                          onDeleteCustomLevel(cl.id);
                        }}
                        className="w-9 h-9 rounded-xl bg-[#FF6577]/20 text-[#FF6577] flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label={copy.deleteLevel}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.play('click');
                          onEditCustomLevel(cl);
                        }}
                        className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/16 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{copy.levelEditor}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!stats.valid}
                        onClick={() => {
                          soundEngine.play('click');
                          onStartCustomLevel(cl);
                        }}
                        className="min-h-[42px] rounded-xl bg-[#567BFA] hover:brightness-110 disabled:opacity-45 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{copy.startLevel}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </>
        ) : (
          world && (
            <>
              <div
                className="p-4 rounded-2xl border border-white/12 flex items-center justify-between gap-3"
                style={{
                  background: `linear-gradient(135deg, ${world.skyTop}88 0%, ${world.trackAccent}33 100%)`,
                }}
              >
                <div>
                  <h2 className="font-display text-lg font-bold text-white">{world.name[lang]}</h2>
                  <p className="text-xs text-[#DCE3EA]/85 mt-0.5">{world.subtitle[lang]}</p>
                </div>
                {save.unlockedLevel < world.unlockRequirementLevel && (
                  <div className="px-2.5 py-1 rounded-xl bg-black/40 text-[11px] font-semibold text-[#FFD45A] shrink-0">
                    {copy.unlockHintPrefix} {world.unlockRequirementLevel - 1}
                  </div>
                )}
              </div>

              {worldLevels.map((lvl) => {
                const unlocked = lvl.id <= save.unlockedLevel;
                const stars = save.levelStars[lvl.id] || 0;
                const completed = stars > 0;
                const bestScore = save.levelBestScores[lvl.id];
                const bestTime = save.levelBestTimes[lvl.id];
                const isSelected = focusedLevel?.id === lvl.id;

                const statusLabel = !unlocked
                  ? copy.locked
                  : completed
                    ? copy.completedStatus
                    : copy.available;
                const statusColor = !unlocked
                  ? '#94A3B8'
                  : completed
                    ? '#52D6A0'
                    : '#567BFA';

                return (
                  <div
                    key={lvl.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      unlocked
                        ? isSelected
                          ? 'bg-[#1E3152] border-[#567BFA]'
                          : 'bg-white/6 border-white/10'
                        : 'bg-white/3 border-white/6 opacity-65'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        soundEngine.play('click');
                        setFocusedLevel(isSelected ? null : lvl);
                      }}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center font-display text-lg font-extrabold shrink-0"
                          style={{
                            background: unlocked ? statusColor : 'rgba(255,255,255,0.08)',
                            color: completed ? '#17253D' : '#FFFFFF',
                          }}
                        >
                          {!unlocked ? (
                            <Lock className="w-4 h-4" />
                          ) : completed ? (
                            <Check className="w-5 h-5" />
                          ) : (
                            lvl.id
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-base font-bold text-white truncate">
                              {lvl.id}. {lvl.name[lang]}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold flex items-center gap-1.5 mt-0.5">
                            <span style={{ color: statusColor }}>{statusLabel}</span>
                            <span className="text-[#DCE3EA]/50" aria-hidden="true">·</span>
                            <span className="text-[#DCE3EA]/75">{diffLabel(lvl.difficulty)}</span>
                            <span className="text-[#DCE3EA]/50" aria-hidden="true">·</span>
                            <span className="text-[#DCE3EA]/75 font-mono-num">{lvl.length} m</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              stars >= s ? 'text-[#FFD45A] fill-[#FFD45A]' : 'text-white/20'
                            }`}
                          />
                        ))}
                      </div>
                    </button>

                    {(isSelected || (unlocked && focusedLevel === null && lvl.id === save.unlockedLevel)) && (
                      <div className="px-4 pb-4 pt-2 border-t border-white/10 flex flex-col gap-3">
                        {/* Compact Record & Reward Grid */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="px-3 py-2 rounded-xl bg-white/5 flex items-center justify-between text-xs">
                            <span className="text-[#DCE3EA]/70 font-semibold">{copy.record}</span>
                            <span className="font-mono-num font-bold text-white">
                              {bestScore ? `${bestScore}${bestTime ? ` · ${bestTime}s` : ''}` : '—'}
                            </span>
                          </div>
                          <div className="px-3 py-2 rounded-xl bg-white/5 flex items-center justify-between text-xs">
                            <span className="text-[#DCE3EA]/70 font-semibold">{copy.reward}</span>
                            <span className="font-mono-num font-bold text-[#FFD45A]">
                              +{lvl.rewardCoins}
                            </span>
                          </div>
                        </div>

                        {/* Compact Stars Goals */}
                        <div className="flex flex-col gap-1.5">
                          {lvl.objectives.map((obj) => {
                            const met = stars >= obj.stars;
                            return (
                              <div
                                key={obj.stars}
                                className="flex items-center gap-2 text-xs text-[#DCE3EA]"
                              >
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-mono-num text-[11px] font-bold ${
                                    met
                                      ? 'bg-[#52D6A0] text-[#17253D]'
                                      : 'bg-white/10 text-[#FFD45A]'
                                  }`}
                                >
                                  {met ? <Check className="w-3 h-3" /> : `${obj.stars}★`}
                                </span>
                                <span className="truncate">{obj.description[lang]}</span>
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.play('click');
                            onStartLevel(lvl);
                          }}
                          className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#567BFA] to-[#8A5CF6] hover:brightness-110 active:scale-[0.98] transition-all font-display font-extrabold text-base text-white flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>{copy.startLevel}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )
        )}
      </div>
    </ScreenShell>
  );
};
