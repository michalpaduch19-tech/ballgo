export type Language = 'pl' | 'en';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type WorldId =
  | 'sky'
  | 'neon'
  | 'lava'
  | 'ice'
  | 'space'
  | 'nature'
  | 'candy'
  | 'desert';

export type BallId =
  | 'basic'
  | 'lime'
  | 'pink'
  | 'ocean'
  | 'ice'
  | 'marble'
  | 'candy'
  | 'neon'
  | 'fire'
  | 'toxic'
  | 'pixel'
  | 'moon'
  | 'gold'
  | 'crystal'
  | 'cyber'
  | 'meteor'
  | 'shadow'
  | 'solar'
  | 'galaxy'
  | 'rainbow'
  | 'void';

export type TrailId =
  | 'none'
  | 'neon'
  | 'spark'
  | 'smoke'
  | 'crystal'
  | 'rainbow'
  | 'starlight';

export type EffectId = 'classic' | 'prism' | 'burst' | 'frost' | 'nova';

export type ThemeId = 'midnight' | 'aurora' | 'sunset' | 'obsidian';

export type UpgradeId = 'magnet' | 'shield' | 'boost' | 'coinBonus';

export type SurfaceType =
  | 'standard'
  | 'ice'
  | 'boost'
  | 'slow'
  | 'bouncy'
  | 'magnetic'
  | 'sticky'
  | 'fragile';

export type ControlMethod = 'drag' | 'position' | 'joystick';
export type SensitivityPreset = 'low' | 'normal' | 'high' | 'custom';
export type AssistLevel = 'off' | 'gentle' | 'normal';
export type GraphicsPreset = 'auto' | 'low' | 'medium' | 'high';
export type FpsLimit = 30 | 60 | 120;

export type ScreenId =
  | 'menu'
  | 'play'
  | 'levels'
  | 'worlds'
  | 'collection'
  | 'editor'
  | 'shop'
  | 'balls'
  | 'upgrades'
  | 'achievements'
  | 'challenges'
  | 'stats'
  | 'settings';

export type GamePlayState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'checkpoint_recovery'
  | 'gameover'
  | 'victory'
  | 'error';

export type GameMode = 'level' | 'endless' | 'custom';

export interface LocalizedText {
  pl: string;
  en: string;
}

export interface WorldConfig {
  id: WorldId;
  order: number;
  name: LocalizedText;
  subtitle: LocalizedText;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  trackColor: string;
  trackAccent: string;
  edgeColor: string;
  railColor: string;
  obstacleColor: string;
  obstacleAccent: string;
  ambientLight: string;
  keyLight: string;
  pattern: 'grid' | 'stripes' | 'cracks' | 'frost' | 'stars' | 'leaves' | 'candy' | 'sand';
  unlockRequirementLevel: number; // 1 = unlocked from start
  mechanicName: LocalizedText;
  mechanicHint: LocalizedText;
}

export interface WorldRewardDef {
  worldId: WorldId;
  coins: number;
  unlockItem?: { category: 'balls' | 'trails' | 'effects' | 'themes'; id: string };
}

export interface CollectionRewardDef {
  id: string;
  requiredBalls: number;
  coins: number;
  unlockItem?: { category: 'trails' | 'effects' | 'themes'; id: string };
}

export interface BallDef {
  id: BallId;
  name: LocalizedText;
  description: LocalizedText;
  rarity: Rarity;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emissiveColor?: string;
  emissiveIntensity?: number;
  roughness: number;
  metalness: number;
  clearcoat?: number;
  transmission?: number;
  pattern:
    | 'solid'
    | 'neonRing'
    | 'flame'
    | 'ice'
    | 'gold'
    | 'galaxy'
    | 'rainbow'
    | 'crystal'
    | 'cyber'
    | 'meteor'
    | 'ocean'
    | 'shadow'
    | 'lime'
    | 'pink'
    | 'solar'
    | 'moon'
    | 'void'
    | 'pixel'
    | 'toxic'
    | 'candy'
    | 'marble';
}

export interface TrailDef {
  id: TrailId;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  colorA: string;
  colorB: string;
  style: 'none' | 'ribbon' | 'spark' | 'smoke' | 'crystal' | 'rainbow' | 'star';
}

export interface EffectDef {
  id: EffectId;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  color: string;
  secondaryColor: string;
}

export interface ThemeDef {
  id: ThemeId;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  bgGradient: string;
  accentColor: string;
  cardBg: string;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: LocalizedText;
  description: LocalizedText;
  maxLevel: number;
  basePrice: number;
  priceStep: number;
  unitLabel: LocalizedText;
  values: number[];
}

export interface LevelObjective {
  stars: 1 | 2 | 3;
  description: LocalizedText;
  type: 'complete' | 'coins' | 'time' | 'noShieldHit' | 'score';
  targetValue: number;
}

export interface LevelDef {
  id: number;
  worldId: WorldId;
  name: LocalizedText;
  designFocus: LocalizedText;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  length: number; // meters
  baseSpeed: number; // m/s
  trackWidth: number;
  hasGuardrails: boolean;
  rewardCoins: number;
  seed: number;
  objectives: [LevelObjective, LevelObjective, LevelObjective];
}

export interface AchievementDef {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  icon: string;
  target: number;
  rewardCoins: number;
  statKey:
    | 'levelsCompleted'
    | 'totalCoinsCollected'
    | 'totalDistance'
    | 'flawlessLevels'
    | 'ballsUnlockedCount'
    | 'worldsUnlockedCount'
    | 'threeStarLevels'
    | 'gamesPlayed'
    | 'speedRunnerCount';
}

export interface DailyChallenge {
  id: string;
  dateKey: string;
  type: 'collect_coins' | 'complete_levels' | 'distance' | 'single_run_coins' | 'use_powerup' | 'no_shield_level';
  title: LocalizedText;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface GameSettings {
  language: Language;
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  vibrationEnabled: boolean;

  graphicsPreset: GraphicsPreset;
  shadowsEnabled: boolean;
  glowEnabled: boolean;
  particlesEnabled: boolean;
  motionBlurEnabled: boolean;
  fpsLimit: FpsLimit;
  resolutionScale: number; // 0.65..1.0

  controlMethod: ControlMethod;
  sensitivityPreset: SensitivityPreset;
  sensitivityValue: number; // 0..100
  assistLevel: AssistLevel;
  inertiaValue: number; // 0..100
  invertControls: boolean;
  dashButtonEnabled: boolean;

  cameraDistance: number; // 4.5..9.5
  cameraSmoothing: number; // 3..12
  cameraEffects: boolean;
  ghostEnabled: boolean;

  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  reducedEffects: boolean;
  obstacleMarkers: boolean;
}

export interface PlayerStats {
  totalDistance: number;
  bestEndlessDistance: number;
  totalCoinsEarned: number;
  coinsCollectedInRuns: number;
  levelsCompleted: number;
  worldsUnlocked: number;
  gamesPlayed: number;
  bestScore: number;
  playTimeSeconds: number;
  flawlessLevels: number;
  powerupsUsed: number;
  speedRunnerCount: number;
  bestCombo?: number;
  totalNearMisses?: number;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
}

export interface GhostRunData {
  levelId: number;
  duration: number;
  score: number;
  samples: GhostSample[];
}

export type ModularSegmentKind =
  | 'straight'
  | 'curve_left'
  | 'curve_right'
  | 'ramp_up'
  | 'boost_pad'
  | 'ice_bridge'
  | 'bouncy_pad'
  | 'fragile_bridge'
  | 'sticky_zone'
  | 'slalom'
  | 'sweeper'
  | 'jump_hurdle'
  | 'moving_bridge'
  | 'split_bonus'
  | 'checkpoint';

export interface CustomSegmentNode {
  uid: string;
  kind: ModularSegmentKind;
  widthDelta: number; // -1..+1.5
  hasCoins: boolean;
  hasObstacle: boolean;
  rotationAngle: -1 | 0 | 1; // -1 = lean left, 0 = straight, 1 = lean right
}

export interface CustomLevelDef {
  id: string;
  name: string;
  worldId: WorldId;
  baseSpeed: number;
  segments: CustomSegmentNode[];
  updatedAt: number;
}

export interface SaveData {
  version: number;
  coins: number;
  equippedBall: BallId;
  equippedTrail: TrailId;
  equippedEffect: EffectId;
  equippedTheme: ThemeId;
  selectedWorld: WorldId;
  unlockedBalls: BallId[];
  unlockedTrails: TrailId[];
  unlockedEffects: EffectId[];
  unlockedThemes: ThemeId[];
  upgrades: Record<UpgradeId, number>; // 1..5
  unlockedLevel: number; // highest unlocked level 1..40
  levelStars: Record<number, number>; // levelId -> 0..3
  levelBestScores: Record<number, number>;
  levelBestTimes: Record<number, number>;
  ghostRuns: Record<number, GhostRunData>;
  customLevels: CustomLevelDef[];
  unlockedAchievements: string[];
  claimedAchievements: string[];
  claimedWorldRewards: WorldId[];
  claimedCollectionRewards: string[];
  tutorialCompleted: boolean;
  dailyChallengesDate: string;
  dailyChallenges: DailyChallenge[];
  stats: PlayerStats;
  settings: GameSettings;
}

export interface RunSummary {
  mode: GameMode;
  levelId?: number;
  customLevelName?: string;
  worldId: WorldId;
  victory: boolean;
  distance: number;
  score: number;
  coinsCollected: number;
  bonusCoins: number;
  rewardCoins: number;
  durationSeconds: number;
  starsEarned: number;
  objectivesMet: [boolean, boolean, boolean];
  isNewBestDistance: boolean;
  isNewBestScore: boolean;
  prevBestLevelScore?: number;
  usedShield: boolean;
  shieldHits: number;
  powerupsCollected: number;
  hasCheckpoint: boolean;
  maxCombo: number;
  nearMissCount: number;
  ghostSamples?: GhostSample[];
}

export interface HudSnapshot {
  distance: number;
  targetDistance: number;
  coins: number;
  score: number;
  speed: number;
  magnetTimer: number;
  magnetMax: number;
  shieldActive: boolean;
  shieldTimer: number;
  boostTimer: number;
  boostMax: number;
  boostChainCount: number;
  dashCooldown: number;
  dashCooldownMax: number;
  dashActiveTimer: number;
  canActivateBoost: boolean;
  canActivateMagnet: boolean;
  canActivateShield: boolean;
  checkpointIndex: number;
  totalCheckpoints: number;
  ghostActive: boolean;
  comboCount: number;
  comboTimer: number;
  comboMaxTimer: number;
  comboMultiplier: number;
  nearMissCount: number;
  feverActive: boolean;
  isGrounded: boolean;
}

export interface InGameToast {
  id: string;
  text: string;
  tone: 'gold' | 'blue' | 'purple' | 'mint' | 'coral';
}
