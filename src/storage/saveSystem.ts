import {
  DailyChallenge,
  GameSettings,
  SaveData,
  WorldId,
} from '../types/game';
import { ACHIEVEMENTS } from '../data/catalog';
import { LEVELS } from '../data/levels';
import { WORLDS } from '../data/worlds';

export const SAVE_VERSION = 4;

export interface DbProfileSummary {
  id: string;
  displayName: string;
  coins: number;
  unlockedLevel: number;
  totalStars: number;
  bestScore: number;
  updatedAt: number;
}

export type SaveLoadStatus = 'ok' | 'migrated' | 'corrupted';

export interface HydratedDbSave {
  activeProfileId: string;
  displayName: string;
  profiles: DbProfileSummary[];
  data: SaveData;
  status: SaveLoadStatus;
}

export function getDefaultSettings(): GameSettings {
  return {
    language: 'pl',
    musicEnabled: true,
    musicVolume: 0.45,
    sfxEnabled: true,
    sfxVolume: 0.75,
    vibrationEnabled: true,

    graphicsPreset: 'auto',
    shadowsEnabled: true,
    glowEnabled: true,
    particlesEnabled: true,
    motionBlurEnabled: true,
    fpsLimit: 60,
    resolutionScale: 1.0,

    controlMethod: 'drag',
    sensitivityPreset: 'normal',
    sensitivityValue: 55,
    assistLevel: 'gentle',
    inertiaValue: 35,
    invertControls: false,
    dashButtonEnabled: true,

    cameraDistance: 6.4,
    cameraSmoothing: 7.5,
    cameraEffects: true,
    ghostEnabled: true,

    reducedMotion: false,
    highContrast: false,
    largeText: false,
    reducedEffects: false,
    obstacleMarkers: false,
  };
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function seededIndex(seed: number, mod: number): number {
  const x = Math.sin(seed) * 10000;
  return Math.floor((x - Math.floor(x)) * mod);
}

export function generateDailyChallenges(dateKey = getTodayKey()): DailyChallenge[] {
  const numericSeed = dateKey
    .split('')
    .reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 17), 0);

  const templates: Array<Omit<DailyChallenge, 'id' | 'dateKey' | 'progress' | 'claimed'>> = [
    {
      type: 'collect_coins',
      title: { pl: 'Zbierz 50 monet w rozgrywkach', en: 'Collect 50 coins across runs' },
      target: 50,
      rewardCoins: 65,
    },
    {
      type: 'complete_levels',
      title: { pl: 'Ukończ 2 poziomy', en: 'Complete 2 levels' },
      target: 2,
      rewardCoins: 80,
    },
    {
      type: 'distance',
      title: { pl: 'Przebyj 600 m łącznego dystansu', en: 'Travel 600m total distance' },
      target: 600,
      rewardCoins: 75,
    },
    {
      type: 'single_run_coins',
      title: { pl: 'Zbierz 15 monet w jednej rozgrywce', en: 'Collect 15 coins in a single run' },
      target: 15,
      rewardCoins: 70,
    },
    {
      type: 'use_powerup',
      title: { pl: 'Użyj lub zbierz 3 ulepszenia na torze', en: 'Use or pick up 3 power-ups' },
      target: 3,
      rewardCoins: 60,
    },
    {
      type: 'no_shield_level',
      title: { pl: 'Ukończ poziom bez uderzenia w przeszkodę', en: 'Complete a level without hitting obstacles' },
      target: 1,
      rewardCoins: 90,
    },
  ];

  const picked: number[] = [];
  let offset = 0;
  while (picked.length < 3) {
    const idx = seededIndex(numericSeed + offset * 31, templates.length);
    if (!picked.includes(idx)) {
      picked.push(idx);
    }
    offset++;
  }

  return picked.map((idx, slot) => {
    const tpl = templates[idx];
    return {
      ...tpl,
      id: `${dateKey}_${slot}_${tpl.type}`,
      dateKey,
      progress: 0,
      claimed: false,
    };
  });
}

export function getDefaultSaveData(): SaveData {
  const today = getTodayKey();
  return {
    version: SAVE_VERSION,
    coins: 50,
    equippedBall: 'basic',
    equippedTrail: 'none',
    equippedEffect: 'classic',
    equippedTheme: 'midnight',
    selectedWorld: 'sky',
    unlockedBalls: ['basic'],
    unlockedTrails: ['none'],
    unlockedEffects: ['classic'],
    unlockedThemes: ['midnight'],
    upgrades: {
      magnet: 1,
      shield: 1,
      boost: 1,
      coinBonus: 1,
    },
    unlockedLevel: 1,
    levelStars: {},
    levelBestScores: {},
    levelBestTimes: {},
    ghostRuns: {},
    customLevels: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedWorldRewards: [],
    claimedCollectionRewards: [],
    tutorialCompleted: false,
    dailyChallengesDate: today,
    dailyChallenges: generateDailyChallenges(today),
    stats: {
      totalDistance: 0,
      bestEndlessDistance: 0,
      totalCoinsEarned: 50,
      coinsCollectedInRuns: 0,
      levelsCompleted: 0,
      worldsUnlocked: 1,
      gamesPlayed: 0,
      bestScore: 0,
      playTimeSeconds: 0,
      flawlessLevels: 0,
      powerupsUsed: 0,
      speedRunnerCount: 0,
      bestCombo: 0,
      totalNearMisses: 0,
    },
    settings: getDefaultSettings(),
  };
}

export function normalizeSaveData(parsed: Partial<SaveData> | null | undefined): {
  data: SaveData;
  status: SaveLoadStatus;
} {
  const fallback = getDefaultSaveData();
  if (!parsed || typeof parsed !== 'object' || typeof parsed.coins !== 'number') {
    return { data: fallback, status: 'corrupted' };
  }

  const prevVersion = typeof parsed.version === 'number' ? parsed.version : 1;
  const status: SaveLoadStatus = prevVersion < SAVE_VERSION ? 'migrated' : 'ok';

  const today = getTodayKey();
  const isSameDay =
    parsed.dailyChallengesDate === today &&
    Array.isArray(parsed.dailyChallenges) &&
    parsed.dailyChallenges.length === 3;

  const merged: SaveData = {
    ...fallback,
    ...parsed,
    version: SAVE_VERSION,
    coins: Math.max(0, Math.floor(parsed.coins)),
    unlockedLevel: Math.max(1, Math.min(LEVELS.length, Math.floor(parsed.unlockedLevel || 1))),
    upgrades: {
      ...fallback.upgrades,
      ...(parsed.upgrades || {}),
    },
    stats: {
      ...fallback.stats,
      ...(parsed.stats || {}),
    },
    settings: {
      ...fallback.settings,
      ...(parsed.settings || {}),
    },
    unlockedBalls:
      Array.isArray(parsed.unlockedBalls) && parsed.unlockedBalls.length > 0
        ? parsed.unlockedBalls
        : ['basic'],
    unlockedTrails:
      Array.isArray(parsed.unlockedTrails) && parsed.unlockedTrails.length > 0
        ? parsed.unlockedTrails
        : ['none'],
    unlockedEffects:
      Array.isArray(parsed.unlockedEffects) && parsed.unlockedEffects.length > 0
        ? parsed.unlockedEffects
        : ['classic'],
    unlockedThemes:
      Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
        ? parsed.unlockedThemes
        : ['midnight'],
    levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
    levelBestScores:
      parsed.levelBestScores && typeof parsed.levelBestScores === 'object'
        ? parsed.levelBestScores
        : {},
    levelBestTimes:
      parsed.levelBestTimes && typeof parsed.levelBestTimes === 'object'
        ? parsed.levelBestTimes
        : {},
    ghostRuns: parsed.ghostRuns && typeof parsed.ghostRuns === 'object' ? parsed.ghostRuns : {},
    customLevels: Array.isArray(parsed.customLevels) ? parsed.customLevels : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    claimedWorldRewards: Array.isArray(parsed.claimedWorldRewards) ? parsed.claimedWorldRewards : [],
    claimedCollectionRewards: Array.isArray(parsed.claimedCollectionRewards)
      ? parsed.claimedCollectionRewards
      : [],
    dailyChallengesDate: today,
    dailyChallenges: isSameDay ? parsed.dailyChallenges! : generateDailyChallenges(today),
  };

  return { data: merged, status };
}

interface RawServerResponse {
  activeProfileId?: string;
  displayName?: string;
  profiles?: DbProfileSummary[];
  save?: Partial<SaveData>;
}

function parseServerHydration(payload: RawServerResponse): HydratedDbSave {
  const { data, status } = normalizeSaveData(payload.save);
  return {
    activeProfileId: payload.activeProfileId || 'default',
    displayName: payload.displayName || 'Gracz 1',
    profiles: Array.isArray(payload.profiles) ? payload.profiles : [],
    data,
    status,
  };
}

let persistQueue: Promise<{ ok: boolean; profiles?: DbProfileSummary[] }> = Promise.resolve({
  ok: true,
});

export async function fetchSaveFromDb(): Promise<HydratedDbSave> {
  const res = await fetch('/api/save', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`DB load failed (${res.status})`);
  }
  const json = (await res.json()) as RawServerResponse;
  const hydrated = parseServerHydration(json);
  if (hydrated.status === 'migrated') {
    void persistSaveToDb(hydrated.data);
  }
  return hydrated;
}

export function persistSaveToDb(
  data: SaveData,
): Promise<{ ok: boolean; profiles?: DbProfileSummary[] }> {
  persistQueue = persistQueue
    .catch(() => ({ ok: false }))
    .then(async () => {
      try {
        const res = await fetch('/api/save', {
          method: 'PUT',
          credentials: 'include',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ save: data }),
        });
        if (!res.ok) return { ok: false };
        const json = (await res.json()) as { profiles?: DbProfileSummary[] };
        return { ok: true, profiles: json.profiles };
      } catch {
        return { ok: false };
      }
    });
  return persistQueue;
}

export async function resetSaveInDb(language: 'pl' | 'en'): Promise<HydratedDbSave> {
  const res = await fetch('/api/save/reset', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ language }),
  });
  if (!res.ok) {
    throw new Error(`DB reset failed (${res.status})`);
  }
  const json = (await res.json()) as RawServerResponse;
  return parseServerHydration(json);
}

export async function createProfileInDb(
  displayName: string,
  language: 'pl' | 'en',
): Promise<HydratedDbSave> {
  const res = await fetch('/api/profiles', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ displayName, language }),
  });
  if (!res.ok) {
    throw new Error(`Create profile failed (${res.status})`);
  }
  const json = (await res.json()) as RawServerResponse;
  return parseServerHydration(json);
}

export async function selectProfileInDb(profileId: string): Promise<HydratedDbSave> {
  const res = await fetch('/api/profiles/select', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ profileId }),
  });
  if (!res.ok) {
    throw new Error(`Select profile failed (${res.status})`);
  }
  const json = (await res.json()) as RawServerResponse;
  return parseServerHydration(json);
}

export async function deleteCustomLevelInDb(levelId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/custom-levels/${encodeURIComponent(levelId)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function computeUnlockedWorldsCount(unlockedLevel: number): number {
  return WORLDS.filter((w) => unlockedLevel >= w.unlockRequirementLevel).length;
}

export function getWorldCompletionCount(save: SaveData, worldId: WorldId): { done: number; total: number } {
  const lvls = LEVELS.filter((l) => l.worldId === worldId);
  const done = lvls.filter((l) => (save.levelStars[l.id] || 0) > 0).length;
  return { done, total: lvls.length };
}

export function evaluateAchievements(save: SaveData): {
  nextSave: SaveData;
  newlyUnlockedIds: string[];
  bonusCoins: number;
} {
  const completedCount = Object.keys(save.levelStars).filter((k) => (save.levelStars[Number(k)] || 0) > 0).length;
  const threeStarCount = Object.keys(save.levelStars).filter((k) => (save.levelStars[Number(k)] || 0) >= 3).length;
  const worldsUnlockedCount = computeUnlockedWorldsCount(save.unlockedLevel);

  const statValues = {
    levelsCompleted: completedCount,
    totalCoinsCollected: save.stats.coinsCollectedInRuns,
    totalDistance: Math.floor(save.stats.totalDistance),
    flawlessLevels: save.stats.flawlessLevels,
    ballsUnlockedCount: save.unlockedBalls.length,
    worldsUnlockedCount,
    threeStarLevels: threeStarCount,
    gamesPlayed: save.stats.gamesPlayed,
    speedRunnerCount: save.stats.speedRunnerCount || 0,
  };

  const newlyUnlockedIds: string[] = [];
  let bonusCoins = 0;
  const nextUnlocked = [...save.unlockedAchievements];
  const nextClaimed = [...save.claimedAchievements];

  for (const ach of ACHIEVEMENTS) {
    const val = statValues[ach.statKey];
    if (val >= ach.target && !nextUnlocked.includes(ach.id)) {
      nextUnlocked.push(ach.id);
      nextClaimed.push(ach.id);
      newlyUnlockedIds.push(ach.id);
      bonusCoins += ach.rewardCoins;
    }
  }

  const nextSave: SaveData = {
    ...save,
    coins: save.coins + bonusCoins,
    unlockedAchievements: nextUnlocked,
    claimedAchievements: nextClaimed,
    stats: {
      ...save.stats,
      levelsCompleted: completedCount,
      worldsUnlocked: worldsUnlockedCount,
      totalCoinsEarned: save.stats.totalCoinsEarned + bonusCoins,
    },
  };

  return { nextSave, newlyUnlockedIds, bonusCoins };
}
