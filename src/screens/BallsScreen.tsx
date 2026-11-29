import React, { useState } from 'react';
import { Check, Coins, Lock } from 'lucide-react';
import { BallId, Rarity, SaveData } from '../types/game';
import { BALLS, BALL_MAP, RARITY_COLORS } from '../data/catalog';
import { t } from '../i18n/translations';
import { ConfirmModal, ScreenHeader, ScreenShell } from '../components/UIKit';
import { BallPreview3D } from '../components/BallPreview3D';
import { soundEngine } from '../audio/soundEngine';

interface BallsScreenProps {
  save: SaveData;
  onBack: () => void;
  onEquipBall: (id: BallId) => void;
  onBuyBall: (id: BallId, price: number) => boolean;
}

export const BallsScreen: React.FC<BallsScreenProps> = ({
  save,
  onBack,
  onEquipBall,
  onBuyBall,
}) => {
  const [selectedId, setSelectedId] = useState<BallId>(save.equippedBall);
  const [filter, setFilter] = useState<'all' | Rarity>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmBuy, setConfirmBuy] = useState(false);

  const lang = save.settings.language;
  const copy = t(lang);
  const selected = BALL_MAP[selectedId];
  const rarityInfo = RARITY_COLORS[selected.rarity];
  const isOwned = save.unlockedBalls.includes(selected.id);
  const isEquipped = save.equippedBall === selected.id;

  const filtered = filter === 'all' ? BALLS : BALLS.filter((b) => b.rarity === filter);

  const handlePrimary = () => {
    if (isEquipped) return;
    if (isOwned) {
      soundEngine.play('equip');
      onEquipBall(selected.id);
      return;
    }
    if (save.coins < selected.price) {
      soundEngine.play('gameover');
      setNotice(copy.notEnoughCoins);
      window.setTimeout(() => setNotice(null), 1800);
      return;
    }
    soundEngine.play('click');
    setConfirmBuy(true);
  };

  const handleConfirmPurchase = () => {
    if (onBuyBall(selected.id, selected.price)) {
      soundEngine.play('buy');
      onEquipBall(selected.id);
    }
    setConfirmBuy(false);
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.balls}
        coins={save.coins}
        onBack={onBack}
        rightSlot={
          <span className="text-xs font-mono-num font-bold text-[#DCE3EA] bg-white/10 px-2.5 py-1.5 rounded-xl">
            {save.unlockedBalls.length}/{BALLS.length}
          </span>
        }
      />

      {/* Selected Ball 3D Stage */}
      <div className="p-4 bg-[#101B30] border-b border-white/10 shrink-0">
        <div className="rounded-2xl bg-gradient-to-b from-[#1A2B4B] to-[#111D33] border border-white/10 overflow-hidden">
          <BallPreview3D ballId={selected.id} trailId={save.equippedTrail} heightClass="h-40" />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-white">{selected.name[lang]}</h2>
              <span className="text-xs font-semibold" style={{ color: rarityInfo.color }}>
                {lang === 'pl' ? rarityInfo.labelPl : rarityInfo.labelEn}
              </span>
            </div>
            <p className="text-xs text-[#DCE3EA]/80 mt-0.5">{selected.description[lang]}</p>
          </div>

          <button
            type="button"
            disabled={isEquipped}
            onClick={handlePrimary}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 cursor-pointer disabled:cursor-default ${
              isEquipped
                ? 'bg-[#8A5CF6] text-white'
                : isOwned
                  ? 'bg-[#52D6A0] text-[#17253D]'
                  : save.coins >= selected.price
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/10 text-[#DCE3EA]/60'
            }`}
          >
            {isEquipped ? (
              <>
                <Check className="w-4 h-4" />
                <span>{copy.equipped}</span>
              </>
            ) : isOwned ? (
              <span>{copy.equip}</span>
            ) : (
              <>
                <Coins className="w-3.5 h-3.5 text-[#FFD45A]" />
                <span className="font-mono-num">{selected.price}</span>
              </>
            )}
          </button>
        </div>
        {notice && (
          <div className="mt-2 text-xs font-bold text-[#FF6577] text-center">{notice}</div>
        )}

        {/* Rarity Filter */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['all', 'common', 'uncommon', 'rare', 'epic', 'legendary'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setFilter(r);
              }}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                filter === r
                  ? 'bg-[#567BFA] text-white'
                  : 'bg-white/8 text-[#DCE3EA]/80 hover:bg-white/14'
              }`}
            >
              {r === 'all'
                ? copy.allRarities
                : lang === 'pl'
                  ? RARITY_COLORS[r].labelPl
                  : RARITY_COLORS[r].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* 21 Balls Collection Grid */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 grid grid-cols-3 gap-2.5 content-start">
        {filtered.map((b) => {
          const owned = save.unlockedBalls.includes(b.id);
          const equipped = save.equippedBall === b.id;
          const active = selectedId === b.id;
          const rc = RARITY_COLORS[b.rarity];
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setSelectedId(b.id);
              }}
              className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                active
                  ? 'bg-[#567BFA]/22 border-[#567BFA]'
                  : equipped
                    ? 'bg-[#8A5CF6]/18 border-[#8A5CF6]/60'
                    : 'bg-white/6 border-white/10'
              }`}
            >
              <div className="relative">
                <div
                  className="w-11 h-11 rounded-full border-2 shadow-inner"
                  style={{
                    borderColor: rc.color,
                    background: `radial-gradient(circle at 35% 30%, #FFFFFF88, ${b.primaryColor} 55%, ${b.secondaryColor} 100%)`,
                  }}
                />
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
                {b.name[lang]}
              </span>
            </button>
          );
        })}
      </div>

      {confirmBuy && (
        <ConfirmModal
          title={copy.confirmBuyTitle}
          body={`${selected.name[lang]} — ${copy.confirmBuyBody}`}
          confirmLabel={`${copy.buy} (${selected.price})`}
          cancelLabel={copy.cancel}
          extraRow={
            <div className="px-3 py-2 rounded-xl bg-white/6 flex items-center justify-between text-xs">
              <span className="text-[#DCE3EA]/75">{copy.balanceAfter}:</span>
              <span className="font-mono-num font-bold text-[#FFD45A]">
                {save.coins - selected.price}
              </span>
            </div>
          }
          onConfirm={handleConfirmPurchase}
          onCancel={() => setConfirmBuy(false)}
        />
      )}
    </ScreenShell>
  );
};
