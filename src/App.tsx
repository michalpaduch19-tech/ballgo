import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BallId,
  CustomLevelDef,
  EffectId,
  GamePlayState,
  GameSettings,
  HudSnapshot,
  InGameToast,
  LevelDef,
  RunSummary,
  SaveData,
  ScreenId,
  ThemeId,
  TrailId,
  UpgradeId,
  WorldId,
} from './types/game';
import { ACHIEVEMENTS, COLLECTION_REWARDS, THEMES, WORLD_REWARDS } from './data/catalog';
import { getLevelById, LEVELS } from './data/levels';
import { WORLDS } from './data/worlds';
import { t } from './i18n/translations';
import {
  computeUnlockedWorldsCount,
  createProfileInDb,
  DbProfileSummary,
  deleteCustomLevelInDb,
  evaluateAchievements,
  fetchSaveFromDb,
  getDefaultSaveData,
  getDefaultSettings,
  getWorldCompletionCount,
  persistSaveToDb,
  resetSaveInDb,
  selectProfileInDb,
} from './storage/saveSystem';
import { soundEngine } from './audio/soundEngine';
import { ActiveRunRequest, GameCanvas } from './components/GameCanvas';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { LevelsScreen } from './screens/LevelsScreen';
import { WorldsScreen } from './screens/WorldsScreen';
import { CollectionScreen } from './screens/CollectionScreen';
import { LevelEditorScreen } from './screens/LevelEditorScreen';
import { ShopScreen } from './screens/ShopScreen';
import { BallsScreen } from './screens/BallsScreen';
import { UpgradesScreen } from './screens/UpgradesScreen';
import { AchievementsScreen, ChallengesScreen, StatsScreen } from './screens/MetaScreens';
import { SettingsScreen } from './screens/SettingsScreen';
import { GameplayOverlay } from './screens/GameplayOverlay';

const INITIAL_HUD: HudSnapshot = {
  distance: 0,
  targetDistance: 0,
  coins: 0,
  score: 0,
  speed: 0,
  magnetTimer: 0,
  magnetMax: 8,
  shieldActive: false,
  shieldTimer: 0,
  boostTimer: 0,
  boostMax: 3,
  boostChainCount: 0,
  dashCooldown: 0,
  dashCooldownMax: 4.5,
  dashActiveTimer: 0,
  canActivateBoost: false,
  canActivateMagnet: false,
  canActivateShield: false,
  checkpointIndex: 0,
  totalCheckpoints: 0,
  ghostActive: false,
  comboCount: 0,
  comboTimer: 0,
  comboMaxTimer: 2.2,
  comboMultiplier: 1,
  nearMissCount: 0,
  feverActive: false,
  isGrounded: true,
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => getDefaultSaveData());
  const [activeProfileId, setActiveProfileId] = useState<string>('default');
  const [profiles, setProfiles] = useState<DbProfileSummary[]>([]);
  const [dbSyncStatus, setDbSyncStatus] = useState<'loading' | 'syncing' | 'saved' | 'error'>('loading');
  const [saveNotice, setSaveNotice] = useState<'migrated' | 'corrupted' | null>(null);
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [returnFromSettings, setReturnFromSettings] = useState<ScreenId>('menu');
  const [levelsInitialWorld, setLevelsInitialWorld] = useState<WorldId | undefined>(undefined);
  const [editingCustomLevel, setEditingCustomLevel] = useState<CustomLevelDef | null>(null);
  const [playState, setPlayState] = useState<GamePlayState>('idle');
  const [runRequest, setRunRequest] = useState<ActiveRunRequest>(() => ({
    runKey: 0,
    mode: 'level',
    worldId: 'sky',
    level: getLevelById(1),
  }));
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [toasts, setToasts] = useState<InGameToast[]>([]);
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [loadProgress, setLoadProgress] = useState<number | null>(0);

  const manualActivatePowerupRef = useRef<((kind: 'magnet' | 'shield' | 'boost') => void) | null>(
    null,
  );
  const manualDashRef = useRef<(() => void) | null>(null);
  const manualJumpRef = useRef<(() => void) | null>(null);
  const respawnAtCheckpointRef = useRef<(() => void) | null>(null);
  const isLaunchingRef = useRef(false);

  const lang = save.settings.language;
  const copy = t(lang);

  const syncSaveToServer = useCallback((next: SaveData) => {
    setDbSyncStatus('syncing');
    void persistSaveToDb(next).then((res) => {
      if (res.ok) {
        setDbSyncStatus('saved');
        if (res.profiles) setProfiles(res.profiles);
      } else {
        setDbSyncStatus('error');
      }
    });
  }, []);

  const hydrateFromServer = useCallback(async () => {
    setDbSyncStatus('loading');
    try {
      const hydrated = await fetchSaveFromDb();
      setSave(hydrated.data);
      setActiveProfileId(hydrated.activeProfileId);
      setProfiles(hydrated.profiles);
      setSaveNotice(hydrated.status === 'ok' ? null : hydrated.status);
      setDbSyncStatus('saved');
    } catch {
      setDbSyncStatus('error');
    }
  }, []);

  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  const updateSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      setSave((prev) => {
        const next = updater(prev);
        syncSaveToServer(next);
        return next;
      });
    },
    [syncSaveToServer],
  );

  const pushToast = useCallback((text: string, tone: InGameToast['tone'] = 'gold') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2000);
  }, []);

  // Sync audio preferences & music context
  useEffect(() => {
    soundEngine.configure({
      musicEnabled: save.settings.musicEnabled,
      musicVolume: save.settings.musicVolume,
      sfxEnabled: save.settings.sfxEnabled,
      sfxVolume: save.settings.sfxVolume,
    });
  }, [
    save.settings.musicEnabled,
    save.settings.musicVolume,
    save.settings.sfxEnabled,
    save.settings.sfxVolume,
  ]);

  useEffect(() => {
    if (screen === 'play') {
      soundEngine.setMusicContext(runRequest.worldId);
      soundEngine.setDucked(playState === 'paused');
    } else {
      soundEngine.setMusicContext('menu');
      soundEngine.setDucked(false);
    }
  }, [screen, playState, runRequest.worldId]);

  // Pause & quick restart keyboard shortcuts
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && screen === 'play' && playState === 'playing') {
        setPlayState('paused');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'play') return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (playState === 'playing') setPlayState('paused');
        else if (playState === 'paused') setPlayState('playing');
      } else if (
        (e.key === 'r' || e.key === 'R') &&
        (playState === 'playing' || playState === 'gameover' || playState === 'paused')
      ) {
        setSummary(null);
        setHud(INITIAL_HUD);
        setLoadProgress(0);
        setRunRequest((prev) => ({
          ...prev,
          runKey: prev.runKey + 1,
        }));
        setPlayState('loading');
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKey);
    };
  }, [screen, playState]);

  // Accessibility classes on root
  const rootClasses = [
    'w-full h-full relative overflow-hidden',
    save.settings.reducedMotion ? 'reduced-motion' : '',
    save.settings.highContrast ? 'high-contrast' : '',
    save.settings.largeText ? 'large-text' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const activeTheme = THEMES.find((th) => th.id === save.equippedTheme) || THEMES[0];

  const startLevel = (level: LevelDef, forceTutorial = false) => {
    if (isLaunchingRef.current) return;
    isLaunchingRef.current = true;
    soundEngine.unlock();
    setSummary(null);
    setHud(INITIAL_HUD);
    setLoadProgress(0);
    setRunRequest((prev) => ({
      runKey: prev.runKey + 1,
      mode: 'level',
      worldId: level.worldId,
      level,
    }));
    setScreen('play');
    setPlayState('loading');
    if (forceTutorial || (!save.tutorialCompleted && level.id === 1)) {
      setTutorialStep(0);
    } else {
      setTutorialStep(null);
    }
  };

  const startEndless = (worldId: WorldId) => {
    if (isLaunchingRef.current) return;
    isLaunchingRef.current = true;
    soundEngine.unlock();
    setSummary(null);
    setHud(INITIAL_HUD);
    setLoadProgress(0);
    setTutorialStep(null);
    setRunRequest((prev) => ({
      runKey: prev.runKey + 1,
      mode: 'endless',
      worldId,
    }));
    setScreen('play');
    setPlayState('loading');
  };

  const startCustomLevel = (custom: CustomLevelDef) => {
    if (isLaunchingRef.current) return;
    isLaunchingRef.current = true;
    soundEngine.unlock();
    setSummary(null);
    setHud(INITIAL_HUD);
    setLoadProgress(0);
    setTutorialStep(null);
    setRunRequest((prev) => ({
      runKey: prev.runKey + 1,
      mode: 'custom',
      worldId: custom.worldId,
      customLevel: custom,
    }));
    setScreen('play');
    setPlayState('loading');
  };

  const handleRestart = () => {
    if (isLaunchingRef.current) return;
    isLaunchingRef.current = true;
    setSummary(null);
    setHud(INITIAL_HUD);
    setLoadProgress(0);
    setRunRequest((prev) => ({
      ...prev,
      runKey: prev.runKey + 1,
    }));
    setPlayState('loading');
  };

  const handleResumeCheckpoint = () => {
    setSummary(null);
    setPlayState('checkpoint_recovery');
    respawnAtCheckpointRef.current?.();
    window.setTimeout(() => {
      setPlayState((prev) => (prev === 'checkpoint_recovery' ? 'playing' : prev));
    }, 650);
  };

  const handleRunReady = useCallback(() => {
    isLaunchingRef.current = false;
    setPlayState((prev) => (prev === 'loading' ? 'playing' : prev));
  }, []);

  const handleRunError = useCallback(() => {
    isLaunchingRef.current = false;
    setPlayState('error');
  }, []);

  const handleStuckRecovered = useCallback(() => {
    pushToast(copy.stuckRecovered, 'blue');
  }, [copy.stuckRecovered, pushToast]);

  const handleCoinPickup = useCallback(
    (amount: number) => {
      pushToast(`+${amount}`, 'gold');
    },
    [pushToast],
  );

  const handleCheckpointReached = useCallback(
    (index: number) => {
      pushToast(`${copy.checkpointReached} (${index})`, 'mint');
    },
    [copy.checkpointReached, pushToast],
  );

  const handleShieldSave = useCallback(() => {
    pushToast(copy.shieldSaved, 'blue');
  }, [copy.shieldSaved, pushToast]);

  const handleNearMiss = useCallback(
    (bonusScore: number) => {
      pushToast(`${copy.nearMissToast} +${bonusScore}`, 'blue');
    },
    [copy.nearMissToast, pushToast],
  );

  const handleAirBonus = useCallback(
    (bonusScore: number) => {
      pushToast(`${copy.airBonusToast} +${bonusScore}`, 'mint');
    },
    [copy.airBonusToast, pushToast],
  );

  const handleHurdleClear = useCallback(
    (bonusScore: number) => {
      pushToast(`${copy.hurdleClearToast} +${bonusScore}`, 'gold');
    },
    [copy.hurdleClearToast, pushToast],
  );

  const handleFeverStart = useCallback(() => {
    pushToast(copy.feverLabel, 'coral');
  }, [copy.feverLabel, pushToast]);

  const handleRunEnd = useCallback(
    (rawSummary: RunSummary) => {
      setSave((prev) => {
        const prevWorlds = computeUnlockedWorldsCount(prev.unlockedLevel);
        const isNewBestDist =
          rawSummary.mode === 'endless' &&
          rawSummary.distance > prev.stats.bestEndlessDistance;
        const isNewBestScore = rawSummary.score > prev.stats.bestScore;

        const earnedTotal =
          rawSummary.coinsCollected + rawSummary.bonusCoins + rawSummary.rewardCoins;

        const nextLevelStars = { ...prev.levelStars };
        const nextLevelBestScores = { ...prev.levelBestScores };
        const nextLevelBestTimes = { ...prev.levelBestTimes };
        const nextGhostRuns = { ...prev.ghostRuns };
        let nextUnlockedLevel = prev.unlockedLevel;
        let nextFlawless = prev.stats.flawlessLevels;
        let nextSpeedRunner = prev.stats.speedRunnerCount || 0;
        const prevBestLevelScore =
          rawSummary.mode === 'level' && rawSummary.levelId
            ? prev.levelBestScores[rawSummary.levelId]
            : undefined;

        if (rawSummary.mode === 'level' && rawSummary.levelId) {
          if (rawSummary.score > (nextLevelBestScores[rawSummary.levelId] || 0)) {
            nextLevelBestScores[rawSummary.levelId] = rawSummary.score;
          }
        }

        if (rawSummary.victory && rawSummary.mode === 'level' && rawSummary.levelId) {
          const prevStars = nextLevelStars[rawSummary.levelId] || 0;
          if (rawSummary.starsEarned > prevStars) {
            nextLevelStars[rawSummary.levelId] = rawSummary.starsEarned;
          }
          const prevBestTime = nextLevelBestTimes[rawSummary.levelId];
          if (!prevBestTime || rawSummary.durationSeconds < prevBestTime) {
            nextLevelBestTimes[rawSummary.levelId] = rawSummary.durationSeconds;
          }
          if (rawSummary.ghostSamples && rawSummary.ghostSamples.length > 1) {
            const existingGhost = nextGhostRuns[rawSummary.levelId];
            if (
              !existingGhost ||
              rawSummary.durationSeconds <= existingGhost.duration ||
              rawSummary.score > existingGhost.score
            ) {
              nextGhostRuns[rawSummary.levelId] = {
                levelId: rawSummary.levelId,
                duration: rawSummary.durationSeconds,
                score: rawSummary.score,
                samples: rawSummary.ghostSamples,
              };
            }
          }
          if (rawSummary.levelId >= nextUnlockedLevel && rawSummary.levelId < LEVELS.length) {
            nextUnlockedLevel = rawSummary.levelId + 1;
          }
          if (rawSummary.shieldHits === 0) {
            nextFlawless += 1;
          }
          if (rawSummary.durationSeconds <= 20) {
            nextSpeedRunner += 1;
          }
        }

        // Update daily challenges
        const nextChallenges = prev.dailyChallenges.map((ch) => {
          if (ch.claimed) return ch;
          let progress = ch.progress;
          if (ch.type === 'collect_coins') progress += rawSummary.coinsCollected;
          else if (ch.type === 'complete_levels' && rawSummary.victory) progress += 1;
          else if (ch.type === 'distance') progress += rawSummary.distance;
          else if (ch.type === 'single_run_coins')
            progress = Math.max(progress, rawSummary.coinsCollected);
          else if (ch.type === 'use_powerup') progress += rawSummary.powerupsCollected;
          else if (ch.type === 'no_shield_level' && rawSummary.victory && rawSummary.shieldHits === 0)
            progress += 1;
          return { ...ch, progress: Math.min(ch.target, progress) };
        });

        const draft: SaveData = {
          ...prev,
          coins: prev.coins + earnedTotal,
          unlockedLevel: nextUnlockedLevel,
          levelStars: nextLevelStars,
          levelBestScores: nextLevelBestScores,
          levelBestTimes: nextLevelBestTimes,
          ghostRuns: nextGhostRuns,
          tutorialCompleted: prev.tutorialCompleted || rawSummary.distance > 20,
          dailyChallenges: nextChallenges,
          stats: {
            ...prev.stats,
            totalDistance: prev.stats.totalDistance + rawSummary.distance,
            bestEndlessDistance: Math.max(
              prev.stats.bestEndlessDistance,
              rawSummary.mode === 'endless' ? rawSummary.distance : 0,
            ),
            totalCoinsEarned: prev.stats.totalCoinsEarned + earnedTotal,
            coinsCollectedInRuns: prev.stats.coinsCollectedInRuns + rawSummary.coinsCollected,
            gamesPlayed: prev.stats.gamesPlayed + 1,
            bestScore: Math.max(prev.stats.bestScore, rawSummary.score),
            playTimeSeconds: prev.stats.playTimeSeconds + rawSummary.durationSeconds,
            flawlessLevels: nextFlawless,
            powerupsUsed: prev.stats.powerupsUsed + rawSummary.powerupsCollected,
            speedRunnerCount: nextSpeedRunner,
            bestCombo: Math.max(prev.stats.bestCombo || 0, rawSummary.maxCombo || 0),
            totalNearMisses: (prev.stats.totalNearMisses || 0) + (rawSummary.nearMissCount || 0),
          },
        };

        const { nextSave, newlyUnlockedIds } = evaluateAchievements(draft);
        syncSaveToServer(nextSave);

        const nextWorlds = computeUnlockedWorldsCount(nextSave.unlockedLevel);
        if (nextWorlds > prevWorlds) {
          const unlockedWorld = WORLDS[nextWorlds - 1];
          pushToast(
            `${copy.newWorldUnlocked} ${unlockedWorld.name[nextSave.settings.language]}`,
            'purple',
          );
        }

        if (newlyUnlockedIds.length > 0) {
          soundEngine.play('achievement');
          newlyUnlockedIds.forEach((aid) => {
            const ach = ACHIEVEMENTS.find((a) => a.id === aid);
            if (ach) {
              pushToast(
                `${copy.achievementUnlocked} ${ach.name[nextSave.settings.language]}`,
                'mint',
              );
            }
          });
        }

        setSummary({
          ...rawSummary,
          isNewBestDistance: isNewBestDist,
          isNewBestScore: isNewBestScore,
          prevBestLevelScore,
        });
        setPlayState(rawSummary.victory ? 'victory' : 'gameover');

        return nextSave;
      });
    },
    [copy.achievementUnlocked, copy.newWorldUnlocked, pushToast, syncSaveToServer],
  );

  // Shop / Collection actions
  const handleBuyItem = (
    category: 'balls' | 'trails' | 'effects' | 'themes',
    id: string,
    price: number,
  ): boolean => {
    let success = false;
    updateSave((prev) => {
      if (prev.coins < price) return prev;
      let next: SaveData = {
        ...prev,
        coins: prev.coins - price,
      };
      if (category === 'balls') {
        const bid = id as BallId;
        if (prev.unlockedBalls.includes(bid)) return prev;
        next.unlockedBalls = [...prev.unlockedBalls, bid];
      } else if (category === 'trails') {
        const tid = id as TrailId;
        if (prev.unlockedTrails.includes(tid)) return prev;
        next.unlockedTrails = [...prev.unlockedTrails, tid];
      } else if (category === 'effects') {
        const eid = id as EffectId;
        if (prev.unlockedEffects.includes(eid)) return prev;
        next.unlockedEffects = [...prev.unlockedEffects, eid];
      } else {
        const thid = id as ThemeId;
        if (prev.unlockedThemes.includes(thid)) return prev;
        next.unlockedThemes = [...prev.unlockedThemes, thid];
      }
      success = true;
      const evaluated = evaluateAchievements(next);
      next = evaluated.nextSave;
      return next;
    });
    return success;
  };

  const handleEquipItem = (
    category: 'balls' | 'trails' | 'effects' | 'themes',
    id: string,
  ) => {
    updateSave((prev) => {
      if (category === 'balls') return { ...prev, equippedBall: id as BallId };
      if (category === 'trails') return { ...prev, equippedTrail: id as TrailId };
      if (category === 'effects') return { ...prev, equippedEffect: id as EffectId };
      return { ...prev, equippedTheme: id as ThemeId };
    });
  };

  const handleUpgrade = (id: UpgradeId, price: number): boolean => {
    let ok = false;
    updateSave((prev) => {
      const curr = prev.upgrades[id] || 1;
      if (curr >= 5 || prev.coins < price) return prev;
      ok = true;
      return {
        ...prev,
        coins: prev.coins - price,
        upgrades: {
          ...prev.upgrades,
          [id]: curr + 1,
        },
      };
    });
    return ok;
  };

  const handleClaimChallenge = (id: string) => {
    updateSave((prev) => {
      const ch = prev.dailyChallenges.find((c) => c.id === id);
      if (!ch || ch.claimed || ch.progress < ch.target) return prev;
      return {
        ...prev,
        coins: prev.coins + ch.rewardCoins,
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + ch.rewardCoins,
        },
        dailyChallenges: prev.dailyChallenges.map((c) =>
          c.id === id ? { ...c, claimed: true } : c,
        ),
      };
    });
  };

  const handleClaimWorldReward = (worldId: WorldId) => {
    updateSave((prev) => {
      if (prev.claimedWorldRewards.includes(worldId)) return prev;
      const { done, total } = getWorldCompletionCount(prev, worldId);
      if (done < total) return prev;
      const reward = WORLD_REWARDS.find((r) => r.worldId === worldId);
      if (!reward) return prev;

      let next: SaveData = {
        ...prev,
        coins: prev.coins + reward.coins,
        claimedWorldRewards: [...prev.claimedWorldRewards, worldId],
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + reward.coins,
        },
      };
      if (reward.unlockItem) {
        const { category, id } = reward.unlockItem;
        if (category === 'balls' && !next.unlockedBalls.includes(id as BallId)) {
          next.unlockedBalls = [...next.unlockedBalls, id as BallId];
        } else if (category === 'trails' && !next.unlockedTrails.includes(id as TrailId)) {
          next.unlockedTrails = [...next.unlockedTrails, id as TrailId];
        } else if (category === 'effects' && !next.unlockedEffects.includes(id as EffectId)) {
          next.unlockedEffects = [...next.unlockedEffects, id as EffectId];
        } else if (category === 'themes' && !next.unlockedThemes.includes(id as ThemeId)) {
          next.unlockedThemes = [...next.unlockedThemes, id as ThemeId];
        }
      }
      next = evaluateAchievements(next).nextSave;
      return next;
    });
  };

  const handleClaimCollectionReward = (rewardId: string) => {
    updateSave((prev) => {
      if (prev.claimedCollectionRewards.includes(rewardId)) return prev;
      const reward = COLLECTION_REWARDS.find((r) => r.id === rewardId);
      if (!reward || prev.unlockedBalls.length < reward.requiredBalls) return prev;

      const next: SaveData = {
        ...prev,
        coins: prev.coins + reward.coins,
        claimedCollectionRewards: [...prev.claimedCollectionRewards, rewardId],
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + reward.coins,
        },
      };
      if (reward.unlockItem) {
        const { category, id } = reward.unlockItem;
        if (category === 'trails' && !next.unlockedTrails.includes(id as TrailId)) {
          next.unlockedTrails = [...next.unlockedTrails, id as TrailId];
        } else if (category === 'effects' && !next.unlockedEffects.includes(id as EffectId)) {
          next.unlockedEffects = [...next.unlockedEffects, id as EffectId];
        } else if (category === 'themes' && !next.unlockedThemes.includes(id as ThemeId)) {
          next.unlockedThemes = [...next.unlockedThemes, id as ThemeId];
        }
      }
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    updateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const handleSaveCustomLevel = (custom: CustomLevelDef) => {
    updateSave((prev) => {
      const exists = prev.customLevels.some((l) => l.id === custom.id);
      const nextCustomLevels = exists
        ? prev.customLevels.map((l) => (l.id === custom.id ? custom : l))
        : [custom, ...prev.customLevels];
      return { ...prev, customLevels: nextCustomLevels };
    });
  };

  const handleDeleteCustomLevel = (id: string) => {
    void deleteCustomLevelInDb(id);
    updateSave((prev) => ({
      ...prev,
      customLevels: prev.customLevels.filter((l) => l.id !== id),
    }));
  };

  const activeGhostData =
    runRequest.mode === 'level' && runRequest.level
      ? save.ghostRuns[runRequest.level.id] || null
      : null;

  return (
    <div className={rootClasses} style={{ background: activeTheme.bgGradient }}>
      {/* Always-mounted 3D Engine */}
      <GameCanvas
        isPlayingScreen={screen === 'play'}
        playState={playState}
        runRequest={runRequest}
        equippedBall={save.equippedBall}
        equippedTrail={save.equippedTrail}
        equippedEffect={save.equippedEffect}
        showcaseWorld={save.selectedWorld}
        upgrades={save.upgrades}
        settings={save.settings}
        ghostData={activeGhostData}
        manualActivatePowerupRef={manualActivatePowerupRef}
        manualDashRef={manualDashRef}
        manualJumpRef={manualJumpRef}
        respawnAtCheckpointRef={respawnAtCheckpointRef}
        onHudUpdate={setHud}
        onCoinPickup={handleCoinPickup}
        onCheckpointReached={handleCheckpointReached}
        onRunEnd={handleRunEnd}
        onShieldSave={handleShieldSave}
        onRunReady={handleRunReady}
        onRunError={handleRunError}
        onStuckRecovered={handleStuckRecovered}
        onLoadProgress={setLoadProgress}
        onNearMiss={handleNearMiss}
        onAirBonus={handleAirBonus}
        onHurdleClear={handleHurdleClear}
        onFeverStart={handleFeverStart}
      />

      {dbSyncStatus === 'error' && screen !== 'play' && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-[400px] px-4 py-2.5 rounded-2xl bg-[#17253D] border border-[#FF6577]/65 shadow-xl flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#FF6577]">{copy.dbErrorLabel}</span>
          <button
            type="button"
            onClick={() => void hydrateFromServer()}
            className="px-2.5 py-1 rounded-lg bg-[#FF6577] text-xs font-bold text-white shrink-0 cursor-pointer"
          >
            {copy.dbRetryBtn}
          </button>
        </div>
      )}

      {saveNotice && screen === 'menu' && dbSyncStatus !== 'error' && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-[400px] px-4 py-2.5 rounded-2xl bg-[#17253D] border border-[#52D6A0]/55 shadow-xl flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#DCE3EA]">
            {saveNotice === 'migrated' ? copy.saveMigratedNotice : copy.saveCorruptedNotice}
          </span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="text-xs font-bold text-[#52D6A0] shrink-0 cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      )}

      {screen === 'menu' && (
        <MainMenuScreen
          save={save}
          onNavigate={(next) => {
            if (next === 'editor') setEditingCustomLevel(null);
            if (next === 'levels') setLevelsInitialWorld(undefined);
            setReturnFromSettings('menu');
            setScreen(next);
          }}
          onSelectWorld={(worldId) =>
            updateSave((prev) => ({ ...prev, selectedWorld: worldId }))
          }
          onStartLevel={(lvl) => startLevel(lvl)}
          onStartEndless={(wId) => startEndless(wId)}
        />
      )}

      {screen === 'play' && (
        <GameplayOverlay
          save={save}
          runKey={runRequest.runKey}
          loadProgress={loadProgress}
          mode={runRequest.mode}
          worldId={runRequest.worldId}
          level={runRequest.level}
          customLevelName={runRequest.customLevel?.name}
          playState={playState}
          hud={hud}
          summary={summary}
          toasts={toasts}
          tutorialStep={tutorialStep}
          onPause={() => setPlayState('paused')}
          onResume={() => setPlayState('playing')}
          onRestart={handleRestart}
          onResumeCheckpoint={handleResumeCheckpoint}
          onOpenSettingsFromPause={() => {
            setReturnFromSettings('play');
            setScreen('settings');
          }}
          onExitToMenu={() => {
            isLaunchingRef.current = false;
            setPlayState('idle');
            setScreen('menu');
          }}
          onNextLevel={() => {
            const nextId = Math.min(LEVELS.length, (runRequest.level?.id || 1) + 1);
            startLevel(getLevelById(nextId));
          }}
          onOpenStats={() => {
            isLaunchingRef.current = false;
            setPlayState('idle');
            setScreen('stats');
          }}
          onActivatePowerup={(kind) => manualActivatePowerupRef.current?.(kind)}
          onDash={() => manualDashRef.current?.()}
          onJump={() => manualJumpRef.current?.()}
          onAdvanceTutorial={() => {
            if (tutorialStep === null) return;
            if (tutorialStep >= 4) {
              setTutorialStep(null);
              updateSave((prev) => ({ ...prev, tutorialCompleted: true }));
            } else {
              setTutorialStep(tutorialStep + 1);
            }
          }}
          onSkipTutorial={() => {
            setTutorialStep(null);
            updateSave((prev) => ({ ...prev, tutorialCompleted: true }));
          }}
        />
      )}

      {screen === 'levels' && (
        <LevelsScreen
          save={save}
          initialWorld={levelsInitialWorld}
          onBack={() => setScreen('menu')}
          onStartLevel={(lvl) => startLevel(lvl)}
          onStartCustomLevel={(cl) => startCustomLevel(cl)}
          onEditCustomLevel={(cl) => {
            setEditingCustomLevel(cl || null);
            setScreen('editor');
          }}
          onDeleteCustomLevel={handleDeleteCustomLevel}
        />
      )}

      {screen === 'worlds' && (
        <WorldsScreen
          save={save}
          onBack={() => setScreen('menu')}
          onSelectWorld={(worldId) =>
            updateSave((prev) => ({ ...prev, selectedWorld: worldId }))
          }
          onOpenLevelsForWorld={(worldId) => {
            setLevelsInitialWorld(worldId);
            setScreen('levels');
          }}
          onStartEndless={(wId) => startEndless(wId)}
          onClaimWorldReward={handleClaimWorldReward}
        />
      )}

      {screen === 'collection' && (
        <CollectionScreen
          save={save}
          onBack={() => setScreen('menu')}
          onEquipItem={(cat, id) => handleEquipItem(cat, id)}
          onClaimCollectionReward={handleClaimCollectionReward}
          onOpenShop={() => setScreen('shop')}
        />
      )}

      {screen === 'editor' && (
        <LevelEditorScreen
          save={save}
          initialLevel={editingCustomLevel}
          onBack={() => setScreen('menu')}
          onSaveCustomLevel={handleSaveCustomLevel}
          onTestCustomLevel={(cl) => startCustomLevel(cl)}
        />
      )}

      {screen === 'shop' && (
        <ShopScreen
          save={save}
          onBack={() => setScreen('menu')}
          onBuyItem={handleBuyItem}
          onEquipItem={handleEquipItem}
        />
      )}

      {screen === 'balls' && (
        <BallsScreen
          save={save}
          onBack={() => setScreen('menu')}
          onEquipBall={(id) => handleEquipItem('balls', id)}
          onBuyBall={(id, price) => handleBuyItem('balls', id, price)}
        />
      )}

      {screen === 'upgrades' && (
        <UpgradesScreen
          save={save}
          onBack={() => setScreen('menu')}
          onUpgrade={handleUpgrade}
        />
      )}

      {screen === 'achievements' && (
        <AchievementsScreen save={save} onBack={() => setScreen('menu')} />
      )}

      {screen === 'challenges' && (
        <ChallengesScreen
          save={save}
          onBack={() => setScreen('menu')}
          onClaimChallenge={handleClaimChallenge}
        />
      )}

      {screen === 'stats' && (
        <StatsScreen save={save} onBack={() => setScreen('menu')} />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={save.settings}
          activeProfileId={activeProfileId}
          profiles={profiles}
          dbSyncStatus={dbSyncStatus}
          onBack={() => setScreen(returnFromSettings)}
          onUpdateSettings={handleUpdateSettings}
          onSelectProfile={(profileId) => {
            setDbSyncStatus('loading');
            void selectProfileInDb(profileId)
              .then((hydrated) => {
                setSave(hydrated.data);
                setActiveProfileId(hydrated.activeProfileId);
                setProfiles(hydrated.profiles);
                setDbSyncStatus('saved');
              })
              .catch(() => setDbSyncStatus('error'));
          }}
          onCreateProfile={(displayName) => {
            setDbSyncStatus('loading');
            void createProfileInDb(displayName, save.settings.language)
              .then((hydrated) => {
                setSave(hydrated.data);
                setActiveProfileId(hydrated.activeProfileId);
                setProfiles(hydrated.profiles);
                setDbSyncStatus('saved');
              })
              .catch(() => setDbSyncStatus('error'));
          }}
          onReplayTutorial={() => startLevel(getLevelById(1), true)}
          onResetSettings={() =>
            updateSave((prev) => ({ ...prev, settings: getDefaultSettings() }))
          }
          onResetProgress={() => {
            setDbSyncStatus('syncing');
            void resetSaveInDb(save.settings.language)
              .then((hydrated) => {
                setSave(hydrated.data);
                setProfiles(hydrated.profiles);
                setDbSyncStatus('saved');
              })
              .catch(() => setDbSyncStatus('error'));
          }}
        />
      )}
    </div>
  );
}
