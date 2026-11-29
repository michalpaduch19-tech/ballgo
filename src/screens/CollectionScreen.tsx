import React, { useState } from 'react';
import { Award, Check, Coins, HelpCircle, Lock, Sparkles, Trophy } from 'lucide-react';
import { BallId, EffectId, SaveData, TrailId } from '../types/game';
import {
  ACHIEVEMENTS,
  BALLS,
  BALL_MAP,
  COLLECTION_REWARDS,
  EFFECTS,
  RARITY_COLORS,
  THEMES,
  TRAILS,
} from '../data/catalog';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell } from '../components/UIKit';
import { BallPreview3D } from '../components/BallPreview3D';
import { soundEngine } from '../audio/soundEngine';

type CollectionTab = 'balls' | 'fx' | 'rewards' | 'achievements';

interface CollectionScreenProps {
  save: SaveData;
  onBack: () => void;
  onEquipItem: (category: 'balls' | 'trails' | 'effects', id: string) => void;
  onClaimCollectionReward: (rewardId: string) => void;
  onOpenShop: () => void;
}

export const CollectionScreen: React.FC<CollectionScreenProps> = ({
  save,
  onBack,
  onEquipItem,
  onClaimCollectionReward,
  onOpenShop,
}) => {
  const [tab, setTab] = useState<CollectionTab>('balls');
  const [previewBall, setPreviewBall] = useState<BallId>(save.equippedBall);
  const lang = save.settings.language;
  const copy = t(lang);

  const selectedBall = BALL_MAP[previewBall];
  const isSelectedOwned = save.unlockedBalls.includes(previewBall);
  const isMysterySelected = !isSelectedOwned && selectedBall.rarity === 'legendary';

  const getUnlockLabel = (category: 'trails' | 'effects' | 'themes', id: string) => {
    if (category === 'trails') return TRAILS.find((x) => x.id === id)?.name[lang] || id;
    if (category === 'effects') return EFFECTS.find((x) => x.id === id)?.name[lang] || id;
    return THEMES.find((x) => x.id === id)?.name[lang] || id;
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.collection}
        coins={save.coins}
        onBack={onBack}
        rightSlot={
          <span className="text-xs font-mono-num font-bold text-[#FFD45A] bg-white/10 px-2.5 py-1.5 rounded-xl">
            {save.unlockedBalls.length}/{BALLS.length}
          </span>
        }
      />

      {/* 3D Preview Stage when viewing balls */}
      {tab === 'balls' && (
        <div className="px-4 pt-3 pb-2 bg-[#101B30] border-b border-white/10 shrink-0">
          <div className="relative rounded-2xl bg-gradient-to-b from-[#1A2B4B] to-[#111D33] border border-white/10 overflow-hidden">
            {isMysterySelected ? (
              <div className="h-32 flex flex-col items-center justify-center gap-1.5 text-center px-4">
                <HelpCircle className="w-10 h-10 text-[#FFD45A]" />
                <div className="font-display text-sm font-bold text-[#FFD45A]">
                  {copy.mysteryBallLabel}
                </div>
                <div className="text-xs text-[#DCE3EA]/70">{copy.mysteryBallHint}</div>
              </div>
            ) : (
              <BallPreview3D ballId={previewBall} trailId={save.equippedTrail} heightClass="h-32" />
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white truncate">
                {isMysterySelected ? '???' : selectedBall.name[lang]}
              </div>
              <div className="text-[11px] text-[#DCE3EA]/75 truncate">
                {isMysterySelected
                  ? copy.mysteryBallHint
                  : selectedBall.description[lang]}
              </div>
            </div>
            {isSelectedOwned ? (
              <button
                type="button"
                disabled={save.equippedBall === previewBall}
                onClick={() => {
                  soundEngine.play('equip');
                  onEquipItem('balls', previewBall);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:cursor-default ${
                  save.equippedBall === previewBall
                    ? 'bg-[#8A5CF6] text-white'
                    : 'bg-[#52D6A0] text-[#17253D]'
                }`}
              >
                {save.equippedBall === previewBall ? copy.equipped : copy.equip}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onOpenShop();
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#567BFA] text-xs font-bold text-white shrink-0 cursor-pointer"
              >
                {copy.shop}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="px-4 py-2.5 border-b border-white/10 shrink-0 grid grid-cols-4 gap-1.5">
        {(
          [
            ['balls', copy.tabsBalls],
            ['fx', `${copy.tabsTrails}`],
            ['rewards', copy.tabsRewards],
            ['achievements', copy.achievements],
          ] as Array<[CollectionTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setTab(id);
            }}
            className={`min-h-[38px] px-1.5 rounded-xl text-xs font-bold truncate cursor-pointer ${
              tab === id ? 'bg-[#567BFA] text-white' : 'bg-white/8 text-[#DCE3EA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4">
        {tab === 'balls' && (
          <div className="grid grid-cols-3 gap-2.5">
            {BALLS.map((b) => {
              const owned = save.unlockedBalls.includes(b.id);
              const equipped = save.equippedBall === b.id;
              const isMystery = !owned && b.rarity === 'legendary';
              const rc = RARITY_COLORS[b.rarity];
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setPreviewBall(b.id);
                  }}
                  className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 cursor-pointer ${
                    previewBall === b.id
                      ? 'bg-[#567BFA]/22 border-[#567BFA]'
                      : equipped
                        ? 'bg-[#8A5CF6]/18 border-[#8A5CF6]/60'
                        : 'bg-white/6 border-white/10'
                  }`}
                >
                  <div className="relative">
                    {isMystery ? (
                      <div className="w-11 h-11 rounded-full border-2 border-[#FFD45A]/50 bg-[#0B1120] flex items-center justify-center">
                        <HelpCircle className="w-5 h-5 text-[#FFD45A]" />
                      </div>
                    ) : (
                      <div
                        className={`w-11 h-11 rounded-full border-2 ${owned ? '' : 'opacity-45 grayscale'}`}
                        style={{
                          borderColor: rc.color,
                          background: `radial-gradient(circle at 35% 30%, #FFFFFF88, ${b.primaryColor} 55%, ${b.secondaryColor} 100%)`,
                        }}
                      />
                    )}
                    {!owned && (
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#17253D] border border-white/20 flex items-center justify-center">
                        <Lock className="w-3 h-3 text-[#DCE3EA]" />
                      </span>
                    )}
                    {equipped && (
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#52D6A0] text-[#17253D] flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <span className="font-display text-[11px] font-bold text-white truncate max-w-full">
                    {isMystery ? '???' : b.name[lang]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'fx' && (
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="font-display text-xs font-bold text-[#567BFA] mb-2 uppercase">
                {copy.tabsTrails}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {TRAILS.map((tr) => {
                  const owned = save.unlockedTrails.includes(tr.id);
                  const equipped = save.equippedTrail === tr.id;
                  return (
                    <div
                      key={tr.id}
                      className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 ${
                        equipped ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]' : 'bg-white/6 border-white/10'
                      }`}
                    >
                      <div>
                        <div
                          className={`h-2.5 rounded-full ${owned ? '' : 'opacity-40'}`}
                          style={{ background: `linear-gradient(90deg, ${tr.colorA}, ${tr.colorB})` }}
                        />
                        <div className="font-display text-xs font-bold text-white mt-2">
                          {tr.name[lang]}
                        </div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => {
                            soundEngine.play('equip');
                            onEquipItem('trails', tr.id as TrailId);
                          }}
                          className={`min-h-[36px] rounded-xl text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-[#8A5CF6] text-white'
                              : 'bg-[#52D6A0] text-[#17253D]'
                          }`}
                        >
                          {equipped ? copy.equipped : copy.equip}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#DCE3EA]/55 flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>{copy.locked}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="font-display text-xs font-bold text-[#52D6A0] mb-2 uppercase">
                {copy.tabsEffects}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {EFFECTS.map((ef) => {
                  const owned = save.unlockedEffects.includes(ef.id);
                  const equipped = save.equippedEffect === ef.id;
                  return (
                    <div
                      key={ef.id}
                      className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 ${
                        equipped ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]' : 'bg-white/6 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 shrink-0" style={{ color: ef.color }} />
                        <span className="font-display text-xs font-bold text-white truncate">
                          {ef.name[lang]}
                        </span>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => {
                            soundEngine.play('equip');
                            onEquipItem('effects', ef.id as EffectId);
                          }}
                          className={`min-h-[36px] rounded-xl text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-[#8A5CF6] text-white'
                              : 'bg-[#52D6A0] text-[#17253D]'
                          }`}
                        >
                          {equipped ? copy.equipped : copy.equip}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#DCE3EA]/55 flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>{copy.locked}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'rewards' && (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-bold text-[#FFD45A] uppercase px-1">
              {copy.collectionRewardsTitle}
            </h3>
            {COLLECTION_REWARDS.map((rew) => {
              const count = save.unlockedBalls.length;
              const ready = count >= rew.requiredBalls;
              const claimed = save.claimedCollectionRewards.includes(rew.id);
              const pct = Math.min(100, Math.round((count / rew.requiredBalls) * 100));
              return (
                <div
                  key={rew.id}
                  className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                    claimed
                      ? 'bg-white/4 border-white/8 opacity-75'
                      : ready
                        ? 'bg-[#52D6A0]/14 border-[#52D6A0]/50'
                        : 'bg-white/6 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-display text-sm font-bold text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#FFD45A]" />
                        <span>
                          {rew.requiredBalls} {copy.tabsBalls}
                        </span>
                      </div>
                      <div className="text-xs font-bold mt-1 flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 text-[#FFD45A]" />
                        <span className="font-mono-num text-[#FFD45A]">+{rew.coins}</span>
                        {rew.unlockItem && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#52D6A0]">
                              {getUnlockLabel(rew.unlockItem.category, rew.unlockItem.id)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {claimed ? (
                      <span className="px-2.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-[#52D6A0] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>{copy.claimed}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => {
                          soundEngine.play('buy');
                          onClaimCollectionReward(rew.id);
                        }}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed ${
                          ready ? 'bg-[#FFD45A] text-[#17253D]' : 'bg-white/10 text-[#DCE3EA]/45'
                        }`}
                      >
                        {copy.claim}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${ready ? 'bg-[#52D6A0]' : 'bg-[#567BFA]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#DCE3EA]/80">
                      {Math.min(rew.requiredBalls, count)}/{rew.requiredBalls}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="flex flex-col gap-2.5">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = save.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    unlocked ? 'bg-[#52D6A0]/12 border-[#52D6A0]/45' : 'bg-white/6 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Trophy
                      className={`w-5 h-5 shrink-0 ${unlocked ? 'text-[#FFD45A]' : 'text-white/30'}`}
                    />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-white truncate">
                        {ach.name[lang]}
                      </div>
                      <div className="text-[11px] text-[#DCE3EA]/75 truncate">
                        {ach.description[lang]}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-xs font-bold shrink-0 ${
                      unlocked ? 'text-[#52D6A0]' : 'text-[#FFD45A]'
                    }`}
                  >
                    {unlocked ? <Check className="w-4 h-4" /> : `+${ach.rewardCoins}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ScreenShell>
  );
};
