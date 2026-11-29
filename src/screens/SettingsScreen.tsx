import React, { useState } from 'react';
import { Database, Plus, UserCheck } from 'lucide-react';
import {
  AssistLevel,
  ControlMethod,
  FpsLimit,
  GameSettings,
  GraphicsPreset,
  Language,
  SensitivityPreset,
} from '../types/game';
import { DbProfileSummary } from '../storage/saveSystem';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell, SliderRow, ToggleRow } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface SettingsScreenProps {
  settings: GameSettings;
  activeProfileId: string;
  profiles: DbProfileSummary[];
  dbSyncStatus: 'loading' | 'syncing' | 'saved' | 'error';
  onBack: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (displayName: string) => void;
  onReplayTutorial: () => void;
  onResetSettings: () => void;
  onResetProgress: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  activeProfileId,
  profiles,
  dbSyncStatus,
  onBack,
  onUpdateSettings,
  onSelectProfile,
  onCreateProfile,
  onReplayTutorial,
  onResetSettings,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newProfileName, setNewProfileName] = useState('');
  const copy = t(settings.language);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const applySensitivityPreset = (preset: SensitivityPreset) => {
    soundEngine.play('click');
    const val = preset === 'low' ? 30 : preset === 'normal' ? 55 : preset === 'high' ? 85 : settings.sensitivityValue;
    onUpdateSettings({ sensitivityPreset: preset, sensitivityValue: val });
  };

  const applyGraphicsPreset = (preset: GraphicsPreset) => {
    soundEngine.play('click');
    if (preset === 'low') {
      onUpdateSettings({
        graphicsPreset: 'low',
        shadowsEnabled: false,
        glowEnabled: false,
        particlesEnabled: false,
        motionBlurEnabled: false,
        resolutionScale: 0.75,
      });
    } else if (preset === 'medium') {
      onUpdateSettings({
        graphicsPreset: 'medium',
        shadowsEnabled: true,
        glowEnabled: true,
        particlesEnabled: true,
        motionBlurEnabled: false,
        resolutionScale: 0.9,
      });
    } else if (preset === 'high' || preset === 'auto') {
      onUpdateSettings({
        graphicsPreset: preset,
        shadowsEnabled: true,
        glowEnabled: true,
        particlesEnabled: true,
        motionBlurEnabled: true,
        resolutionScale: 1.0,
      });
    }
  };

  return (
    <ScreenShell>
      <ScreenHeader title={copy.settings} onBack={onBack} />

      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-5">
        {notice && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#52D6A0] text-[#17253D] text-xs font-bold text-center">
            {notice}
          </div>
        )}

        {/* Database Profile */}
        <Section title={copy.dbProfileTitle}>
          <div className="p-3.5 rounded-2xl bg-white/6 border border-white/10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#DCE3EA] font-semibold">
                <Database className="w-4 h-4 text-[#52D6A0]" />
                <span>{copy.dbConnectedLabel}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                  dbSyncStatus === 'error'
                    ? 'bg-[#FF6577]/20 text-[#FF6577]'
                    : dbSyncStatus === 'syncing' || dbSyncStatus === 'loading'
                      ? 'bg-[#FFD45A]/20 text-[#FFD45A]'
                      : 'bg-[#52D6A0]/20 text-[#52D6A0]'
                }`}
              >
                {dbSyncStatus === 'error'
                  ? copy.dbErrorLabel
                  : dbSyncStatus === 'syncing' || dbSyncStatus === 'loading'
                    ? copy.dbSyncingLabel
                    : copy.dbSavedLabel}
              </span>
            </div>

            {profiles.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {profiles.map((p) => {
                  const isActive = p.id === activeProfileId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (!isActive) {
                          soundEngine.play('click');
                          onSelectProfile(p.id);
                        }
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#567BFA]/25 border-[#567BFA] text-white'
                          : 'bg-white/5 border-white/8 text-[#DCE3EA] hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserCheck
                          className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#52D6A0]' : 'text-[#DCE3EA]/50'}`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{p.displayName}</div>
                          <div className="font-mono-num text-[10px] text-[#DCE3EA]/70">
                            {copy.levelPrefix} {p.unlockedLevel} · {p.totalStars}★ · {p.coins} {copy.coins}
                          </div>
                        </div>
                      </div>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-md bg-[#52D6A0] text-[#17253D] text-[10px] font-extrabold shrink-0">
                          {copy.dbActiveBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={24}
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder={copy.dbNewProfilePlaceholder}
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#101B30] border border-white/15 text-xs font-semibold text-white placeholder:text-[#DCE3EA]/40 outline-none focus:border-[#567BFA]"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newProfileName.trim();
                  if (!clean) return;
                  soundEngine.play('buy');
                  onCreateProfile(clean);
                  setNewProfileName('');
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#52D6A0] text-[#17253D] text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer hover:brightness-110"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{copy.dbCreateProfileBtn}</span>
              </button>
            </div>
          </div>
        </Section>

        {/* Language */}
        <Section title={copy.languageTitle}>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['pl', 'Polski'],
                ['en', 'English'],
              ] as Array<[Language, string]>
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onUpdateSettings({ language: code });
                }}
                className={`min-h-[44px] rounded-xl text-sm font-bold cursor-pointer ${
                  settings.language === code
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA] hover:bg-white/14'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Section>

        {/* Audio */}
        <Section title={copy.audioTitle}>
          <ToggleRow
            label={copy.musicToggle}
            checked={settings.musicEnabled}
            onChange={(v) => onUpdateSettings({ musicEnabled: v })}
          />
          <SliderRow
            label={copy.musicVolume}
            value={Math.round(settings.musicVolume * 100)}
            suffix="%"
            onChange={(v) => onUpdateSettings({ musicVolume: v / 100 })}
          />
          <ToggleRow
            label={copy.sfxToggle}
            checked={settings.sfxEnabled}
            onChange={(v) => onUpdateSettings({ sfxEnabled: v })}
          />
          <SliderRow
            label={copy.sfxVolume}
            value={Math.round(settings.sfxVolume * 100)}
            suffix="%"
            onChange={(v) => onUpdateSettings({ sfxVolume: v / 100 })}
          />
          <ToggleRow
            label={copy.vibrationToggle}
            checked={settings.vibrationEnabled}
            onChange={(v) => onUpdateSettings({ vibrationEnabled: v })}
          />
        </Section>

        {/* Controls */}
        <Section title={copy.controlsTitle}>
          <div className="text-xs font-semibold text-[#DCE3EA]/75 px-1">{copy.controlMethod}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['drag', copy.methodDrag],
                ['position', copy.methodPosition],
                ['joystick', copy.methodJoystick],
              ] as Array<[ControlMethod, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onUpdateSettings({ controlMethod: m });
                }}
                className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  settings.controlMethod === m
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold text-[#DCE3EA]/75 px-1 pt-1">
            {copy.sensitivityPreset}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['low', copy.sensLow],
                ['normal', copy.sensNormal],
                ['high', copy.sensHigh],
              ] as Array<[SensitivityPreset, string]>
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => applySensitivityPreset(p)}
                className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                  settings.sensitivityPreset === p
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <SliderRow
            label={copy.sensitivitySlider}
            value={settings.sensitivityValue}
            onChange={(v) =>
              onUpdateSettings({ sensitivityPreset: 'custom', sensitivityValue: v })
            }
          />

          <div className="text-xs font-semibold text-[#DCE3EA]/75 px-1 pt-1">{copy.assistLevel}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['off', copy.assistOff],
                ['gentle', copy.assistGentle],
                ['normal', copy.assistNormal],
              ] as Array<[AssistLevel, string]>
            ).map(([lvl, label]) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onUpdateSettings({ assistLevel: lvl });
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                  settings.assistLevel === lvl
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <SliderRow
            label={copy.inertiaSlider}
            value={settings.inertiaValue}
            suffix="%"
            onChange={(v) => onUpdateSettings({ inertiaValue: v })}
          />
          <ToggleRow
            label={copy.invertControls}
            checked={settings.invertControls}
            onChange={(v) => onUpdateSettings({ invertControls: v })}
          />
          <ToggleRow
            label={copy.dashToggle}
            checked={settings.dashButtonEnabled}
            onChange={(v) => onUpdateSettings({ dashButtonEnabled: v })}
          />
        </Section>

        {/* Camera */}
        <Section title={copy.cameraTitle}>
          <SliderRow
            label={copy.cameraDistance}
            value={Math.round(settings.cameraDistance)}
            min={5}
            max={9}
            step={1}
            suffix=" m"
            onChange={(v) => onUpdateSettings({ cameraDistance: v })}
          />
          <SliderRow
            label={copy.cameraSmoothing}
            value={Math.round(settings.cameraSmoothing)}
            min={3}
            max={12}
            step={1}
            onChange={(v) => onUpdateSettings({ cameraSmoothing: v })}
          />
          <ToggleRow
            label={copy.cameraEffects}
            checked={settings.cameraEffects}
            onChange={(v) => onUpdateSettings({ cameraEffects: v })}
          />
          <ToggleRow
            label={copy.ghostRunToggle}
            checked={settings.ghostEnabled}
            onChange={(v) => onUpdateSettings({ ghostEnabled: v })}
          />
        </Section>

        {/* Graphics */}
        <Section title={copy.graphicsTitle}>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['auto', copy.presetAuto],
                ['low', copy.presetLow],
                ['medium', copy.presetMedium],
                ['high', copy.presetHigh],
              ] as Array<[GraphicsPreset, string]>
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => applyGraphicsPreset(p)}
                className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                  settings.graphicsPreset === p
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <ToggleRow
            label={copy.shadowsToggle}
            checked={settings.shadowsEnabled}
            onChange={(v) => onUpdateSettings({ shadowsEnabled: v })}
          />
          <ToggleRow
            label={copy.glowToggle}
            checked={settings.glowEnabled}
            onChange={(v) => onUpdateSettings({ glowEnabled: v })}
          />
          <ToggleRow
            label={copy.particlesToggle}
            checked={settings.particlesEnabled}
            onChange={(v) => onUpdateSettings({ particlesEnabled: v })}
          />
          <ToggleRow
            label={copy.motionBlurToggle}
            checked={settings.motionBlurEnabled}
            onChange={(v) => onUpdateSettings({ motionBlurEnabled: v })}
          />

          <div className="text-xs font-semibold text-[#DCE3EA]/75 px-1 pt-1">{copy.fpsLimit}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {([30, 60, 120] as FpsLimit[]).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onUpdateSettings({ fpsLimit: fps });
                }}
                className={`min-h-[40px] rounded-xl font-mono-num text-xs font-bold cursor-pointer ${
                  settings.fpsLimit === fps
                    ? 'bg-[#567BFA] text-white'
                    : 'bg-white/8 text-[#DCE3EA]'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>

          <SliderRow
            label={copy.resolutionScale}
            value={Math.round(settings.resolutionScale * 100)}
            min={65}
            max={100}
            suffix="%"
            onChange={(v) => onUpdateSettings({ resolutionScale: v / 100 })}
          />
        </Section>

        {/* Accessibility */}
        <Section title={copy.accessibilityTitle}>
          <ToggleRow
            label={copy.reducedMotion}
            checked={settings.reducedMotion}
            onChange={(v) => onUpdateSettings({ reducedMotion: v })}
          />
          <ToggleRow
            label={copy.highContrast}
            checked={settings.highContrast}
            onChange={(v) => onUpdateSettings({ highContrast: v })}
          />
          <ToggleRow
            label={copy.largeText}
            checked={settings.largeText}
            onChange={(v) => onUpdateSettings({ largeText: v })}
          />
          <ToggleRow
            label={copy.reducedEffects}
            checked={settings.reducedEffects}
            onChange={(v) => onUpdateSettings({ reducedEffects: v })}
          />
          <ToggleRow
            label={copy.obstacleMarkers}
            checked={settings.obstacleMarkers}
            onChange={(v) => onUpdateSettings({ obstacleMarkers: v })}
          />
        </Section>

        {/* Tutorial */}
        <Section title={copy.tutorialTitle}>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onReplayTutorial();
            }}
            className="w-full min-h-[46px] rounded-2xl bg-[#567BFA]/25 border border-[#567BFA]/50 hover:bg-[#567BFA]/35 text-sm font-bold text-white cursor-pointer"
          >
            {copy.replayTutorial}
          </button>
        </Section>

        {/* About */}
        <Section title={copy.aboutTitle}>
          <div className="p-4 rounded-2xl bg-white/6 text-xs text-[#DCE3EA]/85 flex flex-col gap-1.5 leading-relaxed">
            <div className="font-display text-sm font-bold text-white">ROLL IT</div>
            <p>{copy.aboutDesc}</p>
            <p className="font-mono-num text-[#567BFA]">{copy.versionLabel}: 1.0.0</p>
            <p>{copy.creditsLabel}</p>
            <p>{copy.privacyLabel}</p>
          </div>
        </Section>

        {/* Reset */}
        <Section title={copy.resetTitle}>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onResetSettings();
                showNotice(copy.resetSettingsDone);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white cursor-pointer"
            >
              {copy.resetSettingsBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setConfirmReset(true);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[#FF6577]/20 border border-[#FF6577]/50 hover:bg-[#FF6577]/30 text-sm font-bold text-[#FF6577] cursor-pointer"
            >
              {copy.resetProgressBtn}
            </button>
          </div>
        </Section>
      </div>

      {/* Reset Progress Confirmation Modal */}
      {confirmReset && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-[360px] rounded-3xl bg-[#17253D] border border-white/15 p-5 shadow-2xl flex flex-col gap-4">
            <h2 className="font-display text-lg font-bold text-white">{copy.resetConfirmTitle}</h2>
            <p className="text-xs text-[#DCE3EA]/85 leading-relaxed">{copy.resetConfirmBody}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setConfirmReset(false);
                }}
                className="min-h-[44px] rounded-xl bg-white/10 text-sm font-semibold text-white cursor-pointer"
              >
                {copy.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('gameover');
                  setConfirmReset(false);
                  onResetProgress();
                  showNotice(copy.resetProgressDone);
                }}
                className="min-h-[44px] rounded-xl bg-[#FF6577] text-sm font-bold text-white cursor-pointer"
              >
                {copy.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </ScreenShell>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="flex flex-col gap-2">
    <h2 className="font-display text-sm font-bold text-[#567BFA] px-1">{title}</h2>
    <div className="flex flex-col gap-2">{children}</div>
  </section>
);
