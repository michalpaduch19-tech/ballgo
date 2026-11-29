import React, { useState } from 'react';
import { Coins, Magnet, Shield, TrendingUp, Zap } from 'lucide-react';
import { SaveData, UpgradeId } from '../types/game';
import { UPGRADES } from '../data/catalog';
import { t } from '../i18n/translations';
import { ConfirmModal, ScreenHeader, ScreenShell } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface UpgradesScreenProps {
  save: SaveData;
  onBack: () => void;
  onUpgrade: (id: UpgradeId, price: number) => boolean;
}

export const UpgradesScreen: React.FC<UpgradesScreenProps> = ({
  save,
  onBack,
  onUpgrade,
}) => {
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [pendingUpgrade, setPendingUpgrade] = useState<{
    id: UpgradeId;
    name: string;
    price: number;
  } | null>(null);
  const lang = save.settings.language;
  const copy = t(lang);

  const iconFor = (id: UpgradeId) => {
    switch (id) {
      case 'magnet':
        return <Magnet className="w-6 h-6 text-[#FFD45A]" />;
      case 'shield':
        return <Shield className="w-6 h-6 text-[#38BDF8]" />;
      case 'boost':
        return <Zap className="w-6 h-6 text-[#52D6A0]" />;
      case 'coinBonus':
        return <TrendingUp className="w-6 h-6 text-[#8A5CF6]" />;
    }
  };

  return (
    <ScreenShell>
      <ScreenHeader title={copy.upgrades} coins={save.coins} onBack={onBack} />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3">
        {toast && (
          <div
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold text-center ${
              toast.ok ? 'bg-[#52D6A0] text-[#17253D]' : 'bg-[#FF6577] text-white'
            }`}
          >
            {toast.text}
          </div>
        )}

        {UPGRADES.map((upg) => {
          const level = save.upgrades[upg.id] || 1;
          const isMax = level >= upg.maxLevel;
          const price = upg.basePrice + (level - 1) * upg.priceStep;
          const canAfford = save.coins >= price;
          const currVal = upg.values[level - 1];
          const nextVal = !isMax ? upg.values[level] : null;

          return (
            <div
              key={upg.id}
              className="p-4 rounded-2xl bg-white/6 border border-white/10 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#17253D] border border-white/12 flex items-center justify-center shrink-0">
                    {iconFor(upg.id)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base font-bold text-white">
                        {upg.name[lang]}
                      </h2>
                      <span className="font-mono-num text-xs font-bold text-[#567BFA]">
                        Lv.{level}/{upg.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-[#DCE3EA]/80 mt-0.5">{upg.description[lang]}</p>
                  </div>
                </div>
              </div>

              {/* Level pips */}
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: upg.maxLevel }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2 rounded-full ${
                      idx < level ? 'bg-[#52D6A0]' : 'bg-white/12'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="text-xs font-mono-num text-[#DCE3EA]">
                  <span>
                    {currVal} {upg.unitLabel[lang]}
                  </span>
                  {nextVal !== null && (
                    <span className="text-[#52D6A0]"> → {nextVal} {upg.unitLabel[lang]}</span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isMax}
                  onClick={() => {
                    if (isMax) return;
                    if (!canAfford) {
                      soundEngine.play('gameover');
                      setToast({ text: copy.notEnoughCoins, ok: false });
                      window.setTimeout(() => setToast(null), 1800);
                      return;
                    }
                    soundEngine.play('click');
                    setPendingUpgrade({ id: upg.id, name: upg.name[lang], price });
                  }}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-default ${
                    isMax
                      ? 'bg-[#52D6A0]/20 text-[#52D6A0] border border-[#52D6A0]/40'
                      : canAfford
                        ? 'bg-[#567BFA] hover:brightness-110 text-white'
                        : 'bg-white/10 text-[#DCE3EA]/55'
                  }`}
                >
                  {isMax ? (
                    <span>{copy.maxLevel}</span>
                  ) : (
                    <>
                      <span>{copy.upgrade}</span>
                      <Coins className="w-3.5 h-3.5 text-[#FFD45A]" />
                      <span className="font-mono-num">{price}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {pendingUpgrade && (
        <ConfirmModal
          title={copy.confirmBuyTitle}
          body={`${pendingUpgrade.name} — ${copy.confirmBuyBody}`}
          confirmLabel={`${copy.upgrade} (${pendingUpgrade.price})`}
          cancelLabel={copy.cancel}
          extraRow={
            <div className="px-3 py-2 rounded-xl bg-white/6 flex items-center justify-between text-xs">
              <span className="text-[#DCE3EA]/75">{copy.balanceAfter}:</span>
              <span className="font-mono-num font-bold text-[#FFD45A]">
                {save.coins - pendingUpgrade.price}
              </span>
            </div>
          }
          onConfirm={() => {
            if (onUpgrade(pendingUpgrade.id, pendingUpgrade.price)) {
              soundEngine.play('upgrade');
              setToast({ text: copy.upgradedSuccess, ok: true });
              window.setTimeout(() => setToast(null), 1600);
            }
            setPendingUpgrade(null);
          }}
          onCancel={() => setPendingUpgrade(null)}
        />
      )}
    </ScreenShell>
  );
};
