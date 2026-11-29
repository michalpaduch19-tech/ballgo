import React, { useState } from 'react';
import { Check, Coins, Sparkles } from 'lucide-react';
import {
  BallId,
  EffectId,
  SaveData,
  ThemeId,
  TrailId,
} from '../types/game';
import { BALLS, EFFECTS, RARITY_COLORS, THEMES, TRAILS } from '../data/catalog';
import { t } from '../i18n/translations';
import { ConfirmModal, ScreenHeader, ScreenShell } from '../components/UIKit';
import { BallPreview3D } from '../components/BallPreview3D';
import { soundEngine } from '../audio/soundEngine';

type ShopTab = 'balls' | 'trails' | 'effects' | 'themes';

interface ShopScreenProps {
  save: SaveData;
  onBack: () => void;
  onBuyItem: (category: ShopTab, id: string, price: number) => boolean;
  onEquipItem: (category: ShopTab, id: string) => void;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({
  save,
  onBack,
  onBuyItem,
  onEquipItem,
}) => {
  const [tab, setTab] = useState<ShopTab>('balls');
  const [previewBall, setPreviewBall] = useState<BallId>(save.equippedBall);
  const [previewTrail, setPreviewTrail] = useState<TrailId>(save.equippedTrail);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [pendingBuy, setPendingBuy] = useState<{
    category: ShopTab;
    id: string;
    name: string;
    price: number;
  } | null>(null);

  const lang = save.settings.language;
  const copy = t(lang);

  const showMsg = (text: string, ok: boolean) => {
    setFeedback({ text, ok });
    window.setTimeout(() => setFeedback(null), 2100);
  };

  const handleAction = (
    category: ShopTab,
    id: string,
    name: string,
    price: number,
    owned: boolean,
    equipped: boolean,
  ) => {
    if (equipped) return;
    if (owned) {
      soundEngine.play('equip');
      onEquipItem(category, id);
      showMsg(copy.equippedSuccess, true);
      return;
    }
    if (save.coins < price) {
      soundEngine.play('gameover');
      showMsg(copy.notEnoughCoins, false);
      return;
    }
    soundEngine.play('click');
    setPendingBuy({ category, id, name, price });
  };

  const confirmPurchase = () => {
    if (!pendingBuy) return;
    const ok = onBuyItem(pendingBuy.category, pendingBuy.id, pendingBuy.price);
    if (ok) {
      soundEngine.play('buy');
      onEquipItem(pendingBuy.category, pendingBuy.id);
      showMsg(copy.purchasedSuccess, true);
    }
    setPendingBuy(null);
  };

  return (
    <ScreenShell>
      <ScreenHeader title={copy.shop} coins={save.coins} onBack={onBack} />

      {/* Interactive 3D Preview Stage */}
      <div className="px-4 pt-3 pb-2 shrink-0 border-b border-white/10 bg-[#101B30]">
        <div className="relative rounded-2xl bg-gradient-to-b from-[#1A2B4B] to-[#111D33] border border-white/10 overflow-hidden">
          <BallPreview3D ballId={previewBall} trailId={previewTrail} heightClass="h-36" />
          <div className="absolute bottom-2 inset-x-0 text-center text-[11px] text-[#DCE3EA]/70 pointer-events-none">
            {copy.previewHint}
          </div>
          {feedback && (
            <div
              className={`absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-xl text-xs font-bold shadow-lg ${
                feedback.ok ? 'bg-[#52D6A0] text-[#17253D]' : 'bg-[#FF6577] text-white'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-4 gap-1.5 mt-3">
          {(
            [
              ['balls', copy.tabsBalls],
              ['trails', copy.tabsTrails],
              ['effects', copy.tabsEffects],
              ['themes', copy.tabsThemes],
            ] as Array<[ShopTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setTab(id);
              }}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#567BFA] text-white'
                  : 'bg-white/8 text-[#DCE3EA] hover:bg-white/14'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Items Grid */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 grid grid-cols-2 gap-3 content-start">
        {tab === 'balls' &&
          BALLS.map((ball) => {
            const owned = save.unlockedBalls.includes(ball.id);
            const equipped = save.equippedBall === ball.id;
            const rarity = RARITY_COLORS[ball.rarity];
            const canAfford = save.coins >= ball.price;
            return (
              <div
                key={ball.id}
                onClick={() => setPreviewBall(ball.id)}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 cursor-pointer transition-all ${
                  equipped
                    ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]'
                    : previewBall === ball.id
                      ? 'bg-white/10 border-[#567BFA]'
                      : 'bg-white/6 border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${ball.primaryColor}, ${ball.secondaryColor})`,
                      }}
                    />
                    <span className="text-[11px] font-semibold" style={{ color: rarity.color }}>
                      {lang === 'pl' ? rarity.labelPl : rarity.labelEn}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-white mt-2">{ball.name[lang]}</div>
                  <p className="text-[11px] text-[#DCE3EA]/75 line-clamp-2 mt-0.5">
                    {ball.description[lang]}
                  </p>
                </div>

                <ShopActionButton
                  owned={owned}
                  equipped={equipped}
                  price={ball.price}
                  canAfford={canAfford}
                  copy={copy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewBall(ball.id);
                    handleAction('balls', ball.id, ball.name[lang], ball.price, owned, equipped);
                  }}
                />
              </div>
            );
          })}

        {tab === 'trails' &&
          TRAILS.map((tr) => {
            const owned = save.unlockedTrails.includes(tr.id);
            const equipped = save.equippedTrail === tr.id;
            const canAfford = save.coins >= tr.price;
            return (
              <div
                key={tr.id}
                onClick={() => setPreviewTrail(tr.id)}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 cursor-pointer transition-all ${
                  equipped
                    ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]'
                    : 'bg-white/6 border-white/10'
                }`}
              >
                <div>
                  <div
                    className="h-3 w-full rounded-full"
                    style={{ background: `linear-gradient(90deg, ${tr.colorA}, ${tr.colorB})` }}
                  />
                  <div className="font-display text-sm font-bold text-white mt-2">{tr.name[lang]}</div>
                  <p className="text-[11px] text-[#DCE3EA]/75 mt-0.5">{tr.description[lang]}</p>
                </div>
                <ShopActionButton
                  owned={owned}
                  equipped={equipped}
                  price={tr.price}
                  canAfford={canAfford}
                  copy={copy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTrail(tr.id);
                    handleAction('trails', tr.id, tr.name[lang], tr.price, owned, equipped);
                  }}
                />
              </div>
            );
          })}

        {tab === 'effects' &&
          EFFECTS.map((ef) => {
            const owned = save.unlockedEffects.includes(ef.id);
            const equipped = save.equippedEffect === ef.id;
            const canAfford = save.coins >= ef.price;
            return (
              <div
                key={ef.id}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                  equipped ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]' : 'bg-white/6 border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5" style={{ color: ef.color }} />
                    <span className="font-display text-sm font-bold text-white">{ef.name[lang]}</span>
                  </div>
                  <p className="text-[11px] text-[#DCE3EA]/75 mt-1">{ef.description[lang]}</p>
                </div>
                <ShopActionButton
                  owned={owned}
                  equipped={equipped}
                  price={ef.price}
                  canAfford={canAfford}
                  copy={copy}
                  onClick={() => handleAction('effects', ef.id as EffectId, ef.name[lang], ef.price, owned, equipped)}
                />
              </div>
            );
          })}

        {tab === 'themes' &&
          THEMES.map((th) => {
            const owned = save.unlockedThemes.includes(th.id);
            const equipped = save.equippedTheme === th.id;
            const canAfford = save.coins >= th.price;
            return (
              <div
                key={th.id}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 ${
                  equipped ? 'bg-[#8A5CF6]/20 border-[#8A5CF6]' : 'bg-white/6 border-white/10'
                }`}
              >
                <div>
                  <div
                    className="h-10 rounded-xl border border-white/15 flex items-center justify-end p-2"
                    style={{ background: th.bgGradient }}
                  >
                    <span className="w-3.5 h-3.5 rounded-full" style={{ background: th.accentColor }} />
                  </div>
                  <div className="font-display text-sm font-bold text-white mt-2">{th.name[lang]}</div>
                  <p className="text-[11px] text-[#DCE3EA]/75 mt-0.5">{th.description[lang]}</p>
                </div>
                <ShopActionButton
                  owned={owned}
                  equipped={equipped}
                  price={th.price}
                  canAfford={canAfford}
                  copy={copy}
                  onClick={() => handleAction('themes', th.id as ThemeId, th.name[lang], th.price, owned, equipped)}
                />
              </div>
            );
          })}
      </div>

      {pendingBuy && (
        <ConfirmModal
          title={copy.confirmBuyTitle}
          body={`${pendingBuy.name} — ${copy.confirmBuyBody}`}
          confirmLabel={`${copy.buy} (${pendingBuy.price})`}
          cancelLabel={copy.cancel}
          extraRow={
            <div className="px-3 py-2 rounded-xl bg-white/6 flex items-center justify-between text-xs">
              <span className="text-[#DCE3EA]/75">{copy.balanceAfter}:</span>
              <span className="font-mono-num font-bold text-[#FFD45A]">
                {save.coins - pendingBuy.price}
              </span>
            </div>
          }
          onConfirm={confirmPurchase}
          onCancel={() => setPendingBuy(null)}
        />
      )}
    </ScreenShell>
  );
};

const ShopActionButton: React.FC<{
  owned: boolean;
  equipped: boolean;
  price: number;
  canAfford: boolean;
  copy: ReturnType<typeof t>;
  onClick: (e: React.MouseEvent) => void;
}> = ({ owned, equipped, price, canAfford, copy, onClick }) => {
  if (equipped) {
    return (
      <button
        type="button"
        disabled
        className="w-full min-h-[38px] rounded-xl bg-[#8A5CF6] text-white text-xs font-bold flex items-center justify-center gap-1"
      >
        <Check className="w-3.5 h-3.5" />
        <span>{copy.equipped}</span>
      </button>
    );
  }
  if (owned) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full min-h-[38px] rounded-xl bg-[#52D6A0] hover:brightness-110 text-[#17253D] text-xs font-bold cursor-pointer"
      >
        {copy.equip}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
        canAfford
          ? 'bg-[#567BFA] hover:brightness-110 text-white'
          : 'bg-white/10 text-[#DCE3EA]/60'
      }`}
    >
      <Coins className="w-3.5 h-3.5 text-[#FFD45A]" />
      <span className="font-mono-num">{price}</span>
    </button>
  );
};
