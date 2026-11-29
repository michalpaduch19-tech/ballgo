import React from 'react';
import {
  Check,
  Coins,
  Globe,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Sparkles,
} from 'lucide-react';
import { SaveData, WorldId } from '../types/game';
import { WORLDS } from '../data/worlds';
import { BALL_MAP, EFFECTS, THEMES, TRAILS, WORLD_REWARDS } from '../data/catalog';
import { getWorldCompletionCount } from '../storage/saveSystem';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface WorldsScreenProps {
  save: SaveData;
  onBack: () => void;
  onSelectWorld: (worldId: WorldId) => void;
  onOpenLevelsForWorld: (worldId: WorldId) => void;
  onStartEndless: (worldId: WorldId) => void;
  onClaimWorldReward: (worldId: WorldId) => void;
}

export const WorldsScreen: React.FC<WorldsScreenProps> = ({
  save,
  onBack,
  onSelectWorld,
  onOpenLevelsForWorld,
  onStartEndless,
  onClaimWorldReward,
}) => {
  const lang = save.settings.language;
  const copy = t(lang);

  const getRewardItemName = (category: 'balls' | 'trails' | 'effects' | 'themes', id: string) => {
    if (category === 'balls') return BALL_MAP[id as keyof typeof BALL_MAP]?.name[lang] || id;
    if (category === 'trails') return TRAILS.find((x) => x.id === id)?.name[lang] || id;
    if (category === 'effects') return EFFECTS.find((x) => x.id === id)?.name[lang] || id;
    return THEMES.find((x) => x.id === id)?.name[lang] || id;
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.worlds}
        coins={save.coins}
        onBack={onBack}
        rightSlot={
          <div className="px-2.5 py-1.5 rounded-xl bg-white/10 text-xs font-mono-num font-bold text-[#52D6A0] flex items-center gap-1">
            <Globe className="w-3.5 h-3.5" />
            <span>
              {WORLDS.filter((w) => save.unlockedLevel >= w.unlockRequirementLevel).length}/
              {WORLDS.length}
            </span>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3">
        {WORLDS.map((w) => {
          const unlocked = save.unlockedLevel >= w.unlockRequirementLevel;
          const active = save.selectedWorld === w.id;
          const { done, total } = getWorldCompletionCount(save, w.id);
          const worldFinished = done >= total;
          const reward = WORLD_REWARDS.find((r) => r.worldId === w.id);
          const rewardClaimed = save.claimedWorldRewards.includes(w.id);

          return (
            <div
              key={w.id}
              className={`rounded-2xl border overflow-hidden transition-all ${
                active
                  ? 'border-[#567BFA] bg-[#1E3152]/95'
                  : unlocked
                    ? 'border-white/12 bg-white/6'
                    : 'border-white/8 bg-white/3 opacity-70'
              }`}
            >
              {/* Banner */}
              <div
                className="p-3.5 flex items-center justify-between gap-3"
                style={{
                  background: `linear-gradient(135deg, ${w.skyTop}AA 0%, ${w.trackAccent}44 100%)`,
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base font-extrabold text-white truncate">
                      {w.name[lang]}
                    </h2>
                    {active && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#567BFA] text-[10px] font-bold text-white">
                        {copy.equipped}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#DCE3EA]/85 mt-0.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FFD45A] shrink-0" />
                    <span className="font-semibold text-white">{w.mechanicName[lang]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{w.mechanicHint[lang]}</span>
                  </div>
                </div>

                {!unlocked ? (
                  <div className="px-2.5 py-1 rounded-xl bg-black/45 text-[11px] font-bold text-[#FFD45A] flex items-center gap-1 shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {copy.unlockHintPrefix} {w.unlockRequirementLevel}
                    </span>
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-black/35 font-mono-num text-xs font-bold text-[#52D6A0] shrink-0">
                    {done}/{total}
                  </span>
                )}
              </div>

              {/* Body: Progress + World Reward + Actions */}
              <div className="p-3.5 flex flex-col gap-2.5">
                {reward && (
                  <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold text-[#DCE3EA]/70 uppercase tracking-wide">
                        {copy.worldRewardTitle}
                      </div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5 mt-0.5">
                        <Coins className="w-3.5 h-3.5 text-[#FFD45A] shrink-0" />
                        <span className="font-mono-num text-[#FFD45A]">+{reward.coins}</span>
                        {reward.unlockItem && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate text-[#52D6A0]">
                              {getRewardItemName(reward.unlockItem.category, reward.unlockItem.id)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {rewardClaimed ? (
                      <span className="px-2.5 py-1.5 rounded-lg bg-[#52D6A0]/20 text-[#52D6A0] text-[11px] font-bold flex items-center gap-1 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>{copy.claimed}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!worldFinished}
                        onClick={() => {
                          soundEngine.play('buy');
                          onClaimWorldReward(w.id);
                        }}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                          worldFinished
                            ? 'bg-[#FFD45A] text-[#17253D] hover:brightness-110'
                            : 'bg-white/10 text-[#DCE3EA]/45'
                        }`}
                      >
                        {copy.claim}
                      </button>
                    )}
                  </div>
                )}

                {unlocked && (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('equip');
                        onSelectWorld(w.id);
                      }}
                      className={`min-h-[42px] rounded-xl text-xs font-bold cursor-pointer ${
                        active
                          ? 'bg-[#567BFA] text-white'
                          : 'bg-white/10 hover:bg-white/16 text-white'
                      }`}
                    >
                      {active ? copy.equipped : copy.equip}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        onOpenLevelsForWorld(w.id);
                      }}
                      className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/16 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#567BFA]" />
                      <span>{copy.levels}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        onStartEndless(w.id);
                      }}
                      className="min-h-[42px] rounded-xl bg-[#52D6A0]/20 border border-[#52D6A0]/45 hover:bg-[#52D6A0]/30 text-xs font-bold text-[#52D6A0] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <InfinityIcon className="w-3.5 h-3.5" />
                      <span>{copy.endless}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
};
