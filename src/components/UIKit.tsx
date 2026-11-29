import React from 'react';
import { ArrowLeft, Coins } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface ScreenHeaderProps {
  title: string;
  coins?: number;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  coins,
  onBack,
  rightSlot,
}) => {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 shrink-0 border-b border-white/10 bg-[#17253D]/95">
      <button
        type="button"
        onClick={() => {
          soundEngine.play('click');
          onBack();
        }}
        className="min-h-[44px] min-w-[44px] px-3 rounded-2xl bg-white/10 hover:bg-white/16 active:scale-95 transition-transform flex items-center justify-center gap-1.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Back"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>

      <h1 className="font-display text-lg font-bold tracking-tight text-white truncate text-center">
        {title}
      </h1>

      <div className="flex items-center gap-2 shrink-0">
        {typeof coins === 'number' && <CoinBadge amount={coins} />}
        {rightSlot}
      </div>
    </header>
  );
};

export const CoinBadge: React.FC<{ amount: number }> = ({ amount }) => {
  return (
    <div className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-[#1E2F4D] border border-[#FFD45A]/35 flex items-center gap-1.5 shrink-0">
      <span className="w-5 h-5 rounded-full bg-[#FFD45A] text-[#17253D] flex items-center justify-center shrink-0">
        <Coins className="w-3.5 h-3.5" />
      </span>
      <span className="font-mono-num text-sm font-bold text-[#FFD45A] tabular-nums whitespace-nowrap">
        {amount.toLocaleString()}
      </span>
    </div>
  );
};

interface ScreenShellProps {
  children: React.ReactNode;
  themeBg?: string;
}

export const ScreenShell: React.FC<ScreenShellProps> = ({ children, themeBg }) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-0 sm:p-4 bg-[#0D1626]/80">
      <div
        className="animate-screen-in w-full h-full sm:max-w-[440px] sm:max-h-[860px] sm:rounded-3xl border border-white/12 shadow-2xl flex flex-col overflow-hidden text-white"
        style={{
          background: themeBg || 'linear-gradient(165deg, #17253D 0%, #0E1829 100%)',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  extraRow?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ title, body, confirmLabel, cancelLabel, danger = false, extraRow, onConfirm, onCancel }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
    <div className="animate-modal-in w-full max-w-[360px] rounded-3xl bg-[#17253D] border border-white/15 p-5 shadow-2xl flex flex-col gap-3.5">
      <h2 className="font-display text-lg font-bold text-white">{title}</h2>
      <p className="text-xs text-[#DCE3EA]/85 leading-relaxed">{body}</p>
      {extraRow}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onCancel();
          }}
          className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/16 text-sm font-semibold text-white cursor-pointer"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[44px] rounded-xl text-sm font-bold cursor-pointer ${
            danger
              ? 'bg-[#FF6577] hover:brightness-110 text-white'
              : 'bg-[#567BFA] hover:brightness-110 text-white'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, checked, onChange }) => {
  return (
    <button
      type="button"
      onClick={() => {
        soundEngine.play('click');
        onChange(!checked);
      }}
      className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/6 hover:bg-white/10 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
    >
      <span className="text-sm font-medium text-[#DCE3EA]">{label}</span>
      <span
        className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
          checked ? 'bg-[#52D6A0]' : 'bg-white/20'
        }`}
      >
        <span
          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
};

export const SliderRow: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min = 0, max = 100, step = 1, suffix = '', onChange }) => {
  return (
    <div className="w-full px-4 py-3 rounded-2xl bg-white/6 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-[#DCE3EA]">{label}</span>
        <span className="font-mono-num text-xs font-bold text-[#567BFA] tabular-nums">
          {Math.round(value)}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#567BFA] cursor-pointer h-2"
      />
    </div>
  );
};
