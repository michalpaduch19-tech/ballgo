import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type Request, type Response } from 'express';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'rollit.db');
const PROFILE_COOKIE = 'rollit_profile';

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS player_profiles (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    save_json TEXT NOT NULL,
    coins INTEGER NOT NULL DEFAULT 50,
    unlocked_level INTEGER NOT NULL DEFAULT 1,
    total_stars INTEGER NOT NULL DEFAULT 0,
    best_score INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_levels (
    id TEXT PRIMARY KEY,
    author_profile_id TEXT NOT NULL,
    name TEXT NOT NULL,
    world_id TEXT NOT NULL,
    base_speed REAL NOT NULL,
    segments_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_custom_levels_author
    ON custom_levels(author_profile_id, updated_at DESC);
`);

interface ProfileRow {
  id: string;
  display_name: string;
  save_json: string;
  coins: number;
  unlocked_level: number;
  total_stars: number;
  best_score: number;
  updated_at: number;
}

interface CustomLevelRow {
  id: string;
  author_profile_id: string;
  name: string;
  world_id: string;
  base_speed: number;
  segments_json: string;
  updated_at: number;
}

interface CustomLevelPayload {
  id: string;
  name: string;
  worldId: string;
  baseSpeed: number;
  segments: unknown[];
  updatedAt: number;
}

interface SavePayload {
  version?: number;
  coins?: number;
  unlockedLevel?: number;
  levelStars?: Record<string, number>;
  customLevels?: CustomLevelPayload[];
  stats?: {
    bestScore?: number;
    [key: string]: unknown;
  };
  settings?: {
    language?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createServerDefaultSave(language: 'pl' | 'en' = 'pl'): SavePayload {
  return {
    version: 4,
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
    dailyChallengesDate: getTodayKey(),
    dailyChallenges: [],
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
    settings: {
      language,
    },
  };
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function extractMetrics(save: SavePayload): {
  coins: number;
  unlockedLevel: number;
  totalStars: number;
  bestScore: number;
} {
  const coins = Math.max(0, Math.floor(Number(save.coins) || 0));
  const unlockedLevel = Math.max(1, Math.floor(Number(save.unlockedLevel) || 1));
  const starsObj = save.levelStars && typeof save.levelStars === 'object' ? save.levelStars : {};
  const totalStars = Object.values(starsObj).reduce((acc, v) => acc + (Number(v) || 0), 0);
  const bestScore = Math.max(0, Math.floor(Number(save.stats?.bestScore) || 0));
  return { coins, unlockedLevel, totalStars, bestScore };
}

function setProfileCookie(res: Response, profileId: string) {
  res.cookie(PROFILE_COOKIE, profileId, {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 365 * 24 * 60 * 60 * 1000,
  });
}

function ensureDefaultProfile(): ProfileRow {
  const existing = db
    .prepare('SELECT * FROM player_profiles WHERE id = ?')
    .get('default') as ProfileRow | undefined;
  if (existing) return existing;

  const anyRow = db
    .prepare('SELECT * FROM player_profiles ORDER BY updated_at DESC LIMIT 1')
    .get() as ProfileRow | undefined;
  if (anyRow) return anyRow;

  const now = Date.now();
  const initialSave = createServerDefaultSave('pl');
  const metrics = extractMetrics(initialSave);
  db.prepare(
    `INSERT INTO player_profiles (id, display_name, save_json, coins, unlocked_level, total_stars, best_score, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    'default',
    'Gracz 1',
    JSON.stringify(initialSave),
    metrics.coins,
    metrics.unlockedLevel,
    metrics.totalStars,
    metrics.bestScore,
    now,
  );

  return db
    .prepare('SELECT * FROM player_profiles WHERE id = ?')
    .get('default') as unknown as ProfileRow;
}

function resolveActiveProfile(req: Request): ProfileRow {
  const headerId = typeof req.headers['x-profile-id'] === 'string' ? req.headers['x-profile-id'].trim() : '';
  const queryId = typeof req.query.profileId === 'string' ? req.query.profileId.trim() : '';
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieId = cookies[PROFILE_COOKIE] || '';
  const candidateId = headerId || queryId || cookieId || 'default';

  const row = db
    .prepare('SELECT * FROM player_profiles WHERE id = ?')
    .get(candidateId) as ProfileRow | undefined;
  if (row) return row;

  return ensureDefaultProfile();
}

function listProfilesSummary() {
  const rows = db
    .prepare(
      'SELECT id, display_name, coins, unlocked_level, total_stars, best_score, updated_at FROM player_profiles ORDER BY updated_at DESC',
    )
    .all() as Array<Omit<ProfileRow, 'save_json'>>;

  return rows.map((r) => ({
    id: r.id,
    displayName: r.display_name,
    coins: r.coins,
    unlockedLevel: r.unlocked_level,
    totalStars: r.total_stars,
    bestScore: r.best_score,
    updatedAt: r.updated_at,
  }));
}

function loadCustomLevelsForProfile(profileId: string): CustomLevelPayload[] {
  const rows = db
    .prepare(
      'SELECT id, author_profile_id, name, world_id, base_speed, segments_json, updated_at FROM custom_levels WHERE author_profile_id = ? ORDER BY updated_at DESC',
    )
    .all(profileId) as unknown as CustomLevelRow[];

  const levels: CustomLevelPayload[] = [];
  for (const r of rows) {
    try {
      const segments = JSON.parse(r.segments_json);
      if (Array.isArray(segments)) {
        levels.push({
          id: r.id,
          name: r.name,
          worldId: r.world_id,
          baseSpeed: r.base_speed,
          segments,
          updatedAt: r.updated_at,
        });
      }
    } catch {
      // Skip malformed row safely
    }
  }
  return levels;
}

function syncCustomLevels(profileId: string, customLevels: unknown[]) {
  const incomingIds = new Set<string>();
  const upsertStmt = db.prepare(`
    INSERT INTO custom_levels (id, author_profile_id, name, world_id, base_speed, segments_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      world_id = excluded.world_id,
      base_speed = excluded.base_speed,
      segments_json = excluded.segments_json,
      updated_at = excluded.updated_at
  `);

  for (const item of customLevels) {
    if (!item || typeof item !== 'object') continue;
    const lvl = item as Partial<CustomLevelPayload>;
    if (!lvl.id || !Array.isArray(lvl.segments)) continue;
    const id = String(lvl.id);
    incomingIds.add(id);
    upsertStmt.run(
      id,
      profileId,
      String(lvl.name || 'Custom Track').slice(0, 48),
      String(lvl.worldId || 'sky'),
      Number(lvl.baseSpeed) || 14.5,
      JSON.stringify(lvl.segments),
      Number(lvl.updatedAt) || Date.now(),
    );
  }

  const existing = db
    .prepare('SELECT id FROM custom_levels WHERE author_profile_id = ?')
    .all(profileId) as Array<{ id: string }>;
  const delStmt = db.prepare('DELETE FROM custom_levels WHERE id = ? AND author_profile_id = ?');
  for (const row of existing) {
    if (!incomingIds.has(row.id)) {
      delStmt.run(row.id, profileId);
    }
  }
}

function hydrateProfileResponse(row: ProfileRow) {
  let parsed: SavePayload = createServerDefaultSave('pl');
  try {
    const raw = JSON.parse(row.save_json) as SavePayload;
    if (raw && typeof raw === 'object') {
      parsed = raw;
    }
  } catch {
    parsed = createServerDefaultSave('pl');
  }

  const dbCustomLevels = loadCustomLevelsForProfile(row.id);
  if (dbCustomLevels.length > 0 || !Array.isArray(parsed.customLevels)) {
    parsed.customLevels = dbCustomLevels;
  }

  return {
    activeProfileId: row.id,
    displayName: row.display_name,
    updatedAt: row.updated_at,
    profiles: listProfilesSummary(),
    save: parsed,
  };
}

async function startServer() {
  ensureDefaultProfile();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, engine: 'sqlite', dbPath: 'data/rollit.db' });
  });

  app.get('/api/profiles', (req: Request, res: Response) => {
    const active = resolveActiveProfile(req);
    setProfileCookie(res, active.id);
    res.json({
      activeProfileId: active.id,
      profiles: listProfilesSummary(),
    });
  });

  app.post('/api/profiles', (req: Request, res: Response) => {
    const rawName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const lang = req.body?.language === 'en' ? 'en' : 'pl';
    const displayName = (rawName || (lang === 'pl' ? 'Nowy Gracz' : 'New Player')).slice(0, 24);
    const id = `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const freshSave = createServerDefaultSave(lang);
    const metrics = extractMetrics(freshSave);

    db.prepare(
      `INSERT INTO player_profiles (id, display_name, save_json, coins, unlocked_level, total_stars, best_score, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      displayName,
      JSON.stringify(freshSave),
      metrics.coins,
      metrics.unlockedLevel,
      metrics.totalStars,
      metrics.bestScore,
      now,
    );

    const created = db
      .prepare('SELECT * FROM player_profiles WHERE id = ?')
      .get(id) as unknown as ProfileRow;
    setProfileCookie(res, id);
    res.status(201).json(hydrateProfileResponse(created));
  });

  app.post('/api/profiles/select', (req: Request, res: Response) => {
    const targetId = typeof req.body?.profileId === 'string' ? req.body.profileId.trim() : '';
    if (!targetId) {
      res.status(400).json({ error: 'profileId is required' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM player_profiles WHERE id = ?')
      .get(targetId) as ProfileRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    setProfileCookie(res, row.id);
    res.json(hydrateProfileResponse(row));
  });

  app.get('/api/save', (req: Request, res: Response) => {
    const row = resolveActiveProfile(req);
    setProfileCookie(res, row.id);
    res.json(hydrateProfileResponse(row));
  });

  app.put('/api/save', (req: Request, res: Response) => {
    const row = resolveActiveProfile(req);
    const body = req.body as { save?: SavePayload; displayName?: string };
    const savePayload = body && body.save && typeof body.save === 'object' ? body.save : (req.body as SavePayload);

    if (!savePayload || typeof savePayload !== 'object' || typeof savePayload.coins !== 'number') {
      res.status(400).json({ error: 'Invalid save payload' });
      return;
    }

    const nextName =
      typeof body?.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 24)
        : row.display_name;

    const now = Date.now();
    const metrics = extractMetrics(savePayload);

    if (Array.isArray(savePayload.customLevels)) {
      syncCustomLevels(row.id, savePayload.customLevels);
    }

    db.prepare(
      `UPDATE player_profiles
       SET display_name = ?, save_json = ?, coins = ?, unlocked_level = ?, total_stars = ?, best_score = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      nextName,
      JSON.stringify(savePayload),
      metrics.coins,
      metrics.unlockedLevel,
      metrics.totalStars,
      metrics.bestScore,
      now,
      row.id,
    );

    setProfileCookie(res, row.id);
    res.json({
      ok: true,
      activeProfileId: row.id,
      updatedAt: now,
      profiles: listProfilesSummary(),
    });
  });

  app.post('/api/save/reset', (req: Request, res: Response) => {
    const row = resolveActiveProfile(req);
    const lang = req.body?.language === 'en' ? 'en' : 'pl';
    const freshSave = createServerDefaultSave(lang);
    const now = Date.now();
    const metrics = extractMetrics(freshSave);

    db.prepare('DELETE FROM custom_levels WHERE author_profile_id = ?').run(row.id);
    db.prepare(
      `UPDATE player_profiles
       SET save_json = ?, coins = ?, unlocked_level = ?, total_stars = ?, best_score = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      JSON.stringify(freshSave),
      metrics.coins,
      metrics.unlockedLevel,
      metrics.totalStars,
      metrics.bestScore,
      now,
      row.id,
    );

    const updated = db
      .prepare('SELECT * FROM player_profiles WHERE id = ?')
      .get(row.id) as unknown as ProfileRow;
    setProfileCookie(res, row.id);
    res.json(hydrateProfileResponse(updated));
  });

  app.delete('/api/custom-levels/:id', (req: Request, res: Response) => {
    const row = resolveActiveProfile(req);
    const levelId = String(req.params.id || '').trim();
    if (!levelId) {
      res.status(400).json({ error: 'Missing level id' });
      return;
    }

    db.prepare('DELETE FROM custom_levels WHERE id = ? AND author_profile_id = ?').run(levelId, row.id);
    const hydrated = hydrateProfileResponse(row);
    if (Array.isArray(hydrated.save.customLevels)) {
      hydrated.save.customLevels = hydrated.save.customLevels.filter((l) => l.id !== levelId);
    }
    db.prepare('UPDATE player_profiles SET save_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(hydrated.save),
      Date.now(),
      row.id,
    );
    res.json({ ok: true, id: levelId });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROLL IT server + SQLite DB running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ROLL IT server:', err);
  process.exit(1);
});
