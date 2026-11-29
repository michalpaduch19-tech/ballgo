import { LevelDef, SurfaceType, WorldId } from '../types/game';

export interface TrackSegment {
  id: number;
  zStart: number; // closer to 0
  zEnd: number;   // more negative
  length: number;
  centerX: number;
  width: number;
  yStart: number;
  yEnd: number;
  surface: SurfaceType;
  hasRails: boolean;
  movingAmp: number;
  movingSpeed: number;
  movingPhase: number;
  isTimed?: boolean;
  timeOffset?: number;
  verticalAmp?: number;
  verticalSpeed?: number;
  verticalPhase?: number;
  tiltAmp?: number;
  tiltSpeed?: number;
  tiltPhase?: number;
  triggerAction?: 'boost_wave' | 'color_shift' | 'bonus_bridge';
  triggerGroupId?: string;
  isBonus?: boolean;
  heatPulse?: boolean;
  isStart?: boolean;
  isFinish?: boolean;
}

export interface TrackObstacle {
  id: number;
  type: 'block' | 'pillar' | 'mover' | 'sweeper' | 'vertical_gate' | 'hurdle' | 'laser_bar';
  x: number;
  y: number; // base Y on track
  z: number;
  width: number;
  height: number;
  depth: number;
  moveAmp: number;
  moveSpeed: number;
  movePhase: number;
}

export interface TrackCoin {
  id: number;
  x: number;
  y: number;
  z: number;
  value: 1 | 3 | 5;
  collected: boolean;
}

export interface TrackPowerup {
  id: number;
  kind: 'magnet' | 'shield' | 'boost';
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface TrackCheckpoint {
  id: number;
  z: number;
  x: number;
  y: number;
  reached: boolean;
}

export interface GeneratedChunk {
  segments: TrackSegment[];
  obstacles: TrackObstacle[];
  coins: TrackCoin[];
  powerups: TrackPowerup[];
  checkpoints: TrackCheckpoint[];
  nextZ: number;
  nextX: number;
  nextY: number;
  nextSegmentIndex: number;
}

export class SeededRng {
  private state: number;
  constructor(seed: number) {
    this.state = seed % 2147483647;
    if (this.state <= 0) this.state += 2147483646;
  }
  next(): number {
    this.state = (this.state * 16807) % 2147483647;
    return (this.state - 1) / 2147483646;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export function generateLevelTrack(level: LevelDef): GeneratedChunk {
  const rng = new SeededRng(level.seed);
  const segments: TrackSegment[] = [];
  const obstacles: TrackObstacle[] = [];
  const coins: TrackCoin[] = [];
  const powerups: TrackPowerup[] = [];
  const checkpoints: TrackCheckpoint[] = [];

  let z = 6;
  let x = 0;
  let y = 0;
  let segId = 1;
  let obsId = 1;
  let coinId = 1;
  let pwrId = 1;
  let cpId = 1;

  // Start safe platform
  const startLen = 20;
  segments.push({
    id: segId++,
    zStart: z,
    zEnd: z - startLen,
    length: startLen,
    centerX: 0,
    width: level.trackWidth + 1.2,
    yStart: 0,
    yEnd: 0,
    surface: 'standard',
    hasRails: true,
    movingAmp: 0,
    movingSpeed: 0,
    movingPhase: 0,
    isStart: true,
  });

  // Lead-in coins on start platform
  for (let i = 0; i < 4; i++) {
    coins.push({
      id: coinId++,
      x: 0,
      y: 0.65,
      z: -3 - i * 2.5,
      value: 1,
      collected: false,
    });
  }

  z -= startLen;

  const targetZ = -level.length;
  const difficultyNum =
    level.difficulty === 'easy' ? 0.35 : level.difficulty === 'medium' ? 0.62 : level.difficulty === 'hard' ? 0.85 : 1.0;

  const cpMilestones =
    level.difficulty === 'easy'
      ? [-level.length * 0.28, -level.length * 0.56, -level.length * 0.8]
      : level.difficulty === 'medium'
        ? [-level.length * 0.42, -level.length * 0.76]
        : [-level.length * 0.58];
  let cpIndex = 0;

  while (z > targetZ) {
    const chunk = buildNextTrackModule({
      rng,
      worldId: level.worldId,
      difficulty: difficultyNum,
      baseWidth: level.trackWidth,
      forceRails: level.hasGuardrails,
      startZ: z,
      startX: x,
      startY: y,
      segIdStart: segId,
      obsIdStart: obsId,
      coinIdStart: coinId,
      pwrIdStart: pwrId,
      allowGaps: level.id >= 2,
      allowMoving: level.id >= 2,
      allowAdvanced: true,
    });

    segments.push(...chunk.segments);
    obstacles.push(...chunk.obstacles);
    coins.push(...chunk.coins);
    powerups.push(...chunk.powerups);

    z = chunk.nextZ;
    x = chunk.nextX;
    y = chunk.nextY;
    segId += chunk.segments.length;
    obsId += chunk.obstacles.length;
    coinId += chunk.coins.length;
    pwrId += chunk.powerups.length;

    // Place a safe checkpoint platform right after milestone thresholds
    if (cpIndex < cpMilestones.length && z <= cpMilestones[cpIndex]) {
      cpIndex++;
      const cpLen = 10;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - cpLen,
        length: cpLen,
        centerX: x,
        width: level.trackWidth + 1.0,
        yStart: y,
        yEnd: y,
        surface: 'standard',
        hasRails: true,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      checkpoints.push({
        id: cpId++,
        z: z - cpLen * 0.5,
        x,
        y,
        reached: false,
      });
      coins.push({
        id: coinId++,
        x,
        y: y + 0.7,
        z: z - cpLen * 0.5,
        value: 3,
        collected: false,
      });
      z -= cpLen;
    }
  }

  // Finish platform
  const finLen = 22;
  segments.push({
    id: segId++,
    zStart: z,
    zEnd: z - finLen,
    length: finLen,
    centerX: x,
    width: level.trackWidth + 2.0,
    yStart: y,
    yEnd: y,
    surface: 'standard',
    hasRails: true,
    movingAmp: 0,
    movingSpeed: 0,
    movingPhase: 0,
    isFinish: true,
  });

  return {
    segments,
    obstacles,
    coins,
    powerups,
    checkpoints,
    nextZ: z - finLen,
    nextX: x,
    nextY: y,
    nextSegmentIndex: segId,
  };
}

interface ModuleInput {
  rng: SeededRng;
  worldId: WorldId;
  difficulty: number; // 0..1
  baseWidth: number;
  forceRails: boolean;
  startZ: number;
  startX: number;
  startY: number;
  segIdStart: number;
  obsIdStart: number;
  coinIdStart: number;
  pwrIdStart: number;
  allowGaps: boolean;
  allowMoving: boolean;
  allowAdvanced?: boolean;
}

export function buildNextTrackModule(input: ModuleInput): GeneratedChunk {
  const { rng, worldId, difficulty, baseWidth, forceRails } = input;
  const segments: TrackSegment[] = [];
  const obstacles: TrackObstacle[] = [];
  const coins: TrackCoin[] = [];
  const powerups: TrackPowerup[] = [];

  let z = input.startZ;
  let x = input.startX;
  let y = input.startY;
  let segId = input.segIdStart;
  let obsId = input.obsIdStart;
  let coinId = input.coinIdStart;
  let pwrId = input.pwrIdStart;

  const allowAdv = input.allowAdvanced ?? true;

  // Pick a balanced module archetype (with strong focus on jump hurdles & obstacle gauntlets)
  const roll = rng.next();
  let archetype:
    | 'straight_slalom'
    | 'curve_shift'
    | 'ramp_jump'
    | 'special_surface'
    | 'moving_bridge'
    | 'sweeper_gauntlet'
    | 'hurdle_run'
    | 'gauntlet_maze'
    | 'split_paths'
    | 'fragile_bridge'
    | 'sticky_zone'
    | 'timed_bridge'
    | 'multi_level'
    | 'vertical_elevator'
    | 'rollercoaster_wave'
    | 'triggered_shortcut'
    | 'tilting_deck'
    | 'twin_boost_jump'
    | 'zigzag_bridge'
    | 'arch_slalom' = 'straight_slalom';

  if (roll < 0.14) archetype = 'hurdle_run';
  else if (roll < 0.26) archetype = 'straight_slalom';
  else if (roll < 0.35) archetype = 'gauntlet_maze';
  else if (roll < 0.43) archetype = 'curve_shift';
  else if (roll < 0.5 && input.allowGaps) archetype = 'ramp_jump';
  else if (roll < 0.57) archetype = 'special_surface';
  else if (roll < 0.63 && input.allowMoving) archetype = 'moving_bridge';
  else if (roll < 0.69 && allowAdv) archetype = 'split_paths';
  else if (roll < 0.74 && allowAdv) archetype = 'multi_level';
  else if (roll < 0.79 && allowAdv && input.allowMoving) archetype = 'vertical_elevator';
  else if (roll < 0.84 && allowAdv) archetype = 'rollercoaster_wave';
  else if (roll < 0.88 && allowAdv) archetype = 'triggered_shortcut';
  else if (roll < 0.91 && allowAdv) archetype = 'tilting_deck';
  else if (roll < 0.94 && allowAdv && input.allowGaps) archetype = 'twin_boost_jump';
  else if (roll < 0.96 && allowAdv) archetype = 'zigzag_bridge';
  else if (roll < 0.975 && allowAdv) archetype = 'arch_slalom';
  else if (roll < 0.985 && allowAdv && input.allowGaps) archetype = 'fragile_bridge';
  else if (roll < 0.993 && allowAdv && input.allowGaps) archetype = 'timed_bridge';
  else archetype = 'sweeper_gauntlet';

  // World-flavored surface/archetype override
  if (worldId === 'lava' && roll > 0.52 && roll < 0.58) archetype = 'special_surface';
  if (worldId === 'candy' && roll > 0.51 && roll < 0.56) archetype = 'sticky_zone';
  if (worldId === 'space' && input.allowGaps && roll > 0.44 && roll < 0.5) archetype = 'twin_boost_jump';
  if (worldId === 'desert' && roll > 0.79 && roll < 0.85 && allowAdv) archetype = 'rollercoaster_wave';
  if (worldId === 'neon' && roll > 0.14 && roll < 0.22) archetype = 'hurdle_run';

  if (archetype === 'hurdle_run') {
    const hurdleCount = difficulty > 0.6 ? 3 : 2;
    const len = hurdleCount === 3 ? 36 : 26;
    const w = baseWidth + 0.4;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: w,
      yStart: y,
      yEnd: y,
      surface: difficulty > 0.75 && worldId === 'neon' ? 'boost' : 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    for (let i = 0; i < hurdleCount; i++) {
      const hz = z - 7.5 - i * 11.5;
      const isLaser = worldId === 'neon' || worldId === 'space' || (i % 2 === 1 && difficulty > 0.45);
      obstacles.push({
        id: obsId++,
        type: isLaser ? 'laser_bar' : 'hurdle',
        x,
        y,
        z: hz,
        width: w - 0.35,
        height: isLaser ? 0.86 : 0.8,
        depth: 0.55,
        moveAmp: 0,
        moveSpeed: 0,
        movePhase: i,
      });

      // Jump-arc reward coin centered directly above the hurdle
      coins.push({
        id: coinId++,
        x: x + ((i % 3) - 1) * 0.9,
        y: y + 1.9,
        z: hz,
        value: i === hurdleCount - 1 ? 5 : 3,
        collected: false,
      });

      // Side pillar between hurdles on harder stages
      if (difficulty > 0.5 && i < hurdleCount - 1) {
        const px = x + (i % 2 === 0 ? -w * 0.26 : w * 0.26);
        obstacles.push({
          id: obsId++,
          type: 'pillar',
          x: px,
          y,
          z: hz - 5.75,
          width: 1.25,
          height: 1.55,
          depth: 1.25,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        });
      }
    }
    z -= len;
  } else if (archetype === 'gauntlet_maze') {
    const len = 30;
    const w = baseWidth + 0.6;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: w,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    // Twin side blocks forcing center thread
    obstacles.push(
      {
        id: obsId++,
        type: 'block',
        x: x - w * 0.29,
        y,
        z: z - 6.5,
        width: w * 0.28,
        height: 1.5,
        depth: 1.3,
        moveAmp: 0,
        moveSpeed: 0,
        movePhase: 0,
      },
      {
        id: obsId++,
        type: 'block',
        x: x + w * 0.29,
        y,
        z: z - 6.5,
        width: w * 0.28,
        height: 1.5,
        depth: 1.3,
        moveAmp: 0,
        moveSpeed: 0,
        movePhase: 0,
      },
    );

    // Fast moving block in mid-section
    obstacles.push({
      id: obsId++,
      type: 'mover',
      x,
      y,
      z: z - 14,
      width: 1.65,
      height: 1.35,
      depth: 1.2,
      moveAmp: (w - 2.0) * 0.44,
      moveSpeed: 2.25 + difficulty * 1.15,
      movePhase: rng.range(0, Math.PI * 2),
    });

    // Full-width jump hurdle at the end of the maze
    obstacles.push({
      id: obsId++,
      type: difficulty > 0.65 ? 'laser_bar' : 'hurdle',
      x,
      y,
      z: z - 23.5,
      width: w - 0.35,
      height: 0.84,
      depth: 0.55,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
    });

    coins.push(
      { id: coinId++, x, y: y + 0.68, z: z - 6.5, value: 3, collected: false },
      { id: coinId++, x: x - w * 0.22, y: y + 0.68, z: z - 14, value: 1, collected: false },
      { id: coinId++, x, y: y + 1.9, z: z - 23.5, value: 5, collected: false },
    );

    z -= len;
  } else if (archetype === 'straight_slalom') {
    const len = rng.range(24, 32);
    const w = baseWidth;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: w,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    const count = difficulty > 0.65 ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const oz = z - 4.5 - i * ((len - 7.5) / count);
      const isJumpBar = i === count - 1 && rng.next() > 0.35;
      if (isJumpBar) {
        obstacles.push({
          id: obsId++,
          type: difficulty > 0.7 ? 'laser_bar' : 'hurdle',
          x,
          y,
          z: oz,
          width: w - 0.35,
          height: 0.82,
          depth: 0.55,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        });
        coins.push({
          id: coinId++,
          x,
          y: y + 1.9,
          z: oz,
          value: 3,
          collected: false,
        });
      } else {
        const laneOffset = (i % 2 === 0 ? -1 : 1) * rng.range(0.9, w * 0.32);
        const obsW = rng.range(1.35, Math.min(2.6, w * 0.36));
        const useVertGate = allowAdv && i === 1 && rng.next() > 0.45;
        obstacles.push({
          id: obsId++,
          type: useVertGate ? 'vertical_gate' : rng.next() > 0.45 ? 'block' : 'pillar',
          x: useVertGate ? x : x + laneOffset,
          y,
          z: oz,
          width: useVertGate ? Math.min(w * 0.72, 4.4) : obsW,
          height: 1.45,
          depth: 1.2,
          moveAmp: useVertGate ? 1.65 : 0,
          moveSpeed: useVertGate ? 2.1 + difficulty * 0.85 : 0,
          movePhase: rng.range(0, Math.PI * 2),
        });

        // Add an extra opposite-lane pillar on higher difficulties for tight weaving
        if (!useVertGate && difficulty > 0.55 && i % 2 === 0) {
          obstacles.push({
            id: obsId++,
            type: 'pillar',
            x: x - Math.sign(laneOffset || 1) * (w * 0.34),
            y,
            z: oz,
            width: 1.1,
            height: 1.5,
            depth: 1.1,
            moveAmp: 0,
            moveSpeed: 0,
            movePhase: 0,
          });
        }

        const safeX = useVertGate ? x : x - Math.sign(laneOffset || 1) * (w * 0.14);
        coins.push({
          id: coinId++,
          x: safeX,
          y: y + 0.65,
          z: oz,
          value: i === count - 2 && rng.next() > 0.5 ? 3 : 1,
          collected: false,
        });
      }
    }

    z -= len;
  } else if (archetype === 'curve_shift') {
    const steps = 3;
    const stepLen = 9.5;
    const shiftDir = x > 2.5 ? -1 : x < -2.5 ? 1 : rng.next() > 0.5 ? 1 : -1;
    const shiftPerStep = shiftDir * rng.range(1.1, 1.7);

    for (let s = 0; s < steps; s++) {
      x += shiftPerStep;
      const stepW = baseWidth * 0.94;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - stepLen,
        length: stepLen,
        centerX: x,
        width: stepW,
        yStart: y,
        yEnd: y,
        surface: 'standard',
        hasRails: forceRails || s === 0,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      if (s === 1 || (difficulty > 0.6 && s === 2)) {
        const obsOffset = (s % 2 === 0 ? -1 : 1) * stepW * 0.24;
        obstacles.push({
          id: obsId++,
          type: s === 2 ? 'block' : 'pillar',
          x: x + obsOffset,
          y,
          z: z - stepLen * 0.5,
          width: 1.3,
          height: 1.45,
          depth: 1.15,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        });
      }
      coins.push({
        id: coinId++,
        x,
        y: y + 0.65,
        z: z - stepLen * 0.5,
        value: s === 1 ? 3 : 1,
        collected: false,
      });
      z -= stepLen;
    }
  } else if (archetype === 'ramp_jump') {
    const rampLen = 9;
    const climb = 1.8;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - rampLen,
      length: rampLen,
      centerX: x,
      width: baseWidth,
      yStart: y,
      yEnd: y + climb,
      surface: 'boost',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    const gap = 3.2;
    for (let c = 0; c < 3; c++) {
      coins.push({
        id: coinId++,
        x,
        y: y + climb + 1.1 + (c === 1 ? 0.55 : 0),
        z: z - rampLen - 0.6 - c * 1.1,
        value: c === 1 ? 5 : 1,
        collected: false,
      });
    }

    z -= rampLen + gap;
    const landY = Math.max(0, y + 0.6);
    const landLen = 14;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - landLen,
      length: landLen,
      centerX: x,
      width: baseWidth + 0.9,
      yStart: landY,
      yEnd: landY,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    z -= landLen;
    y = landY;
  } else if (archetype === 'special_surface') {
    const len = 18;
    const worldPool: SurfaceType[] =
      worldId === 'ice'
        ? ['ice', 'boost', 'bouncy']
        : worldId === 'neon' || worldId === 'space'
          ? ['boost', 'magnetic', 'bouncy']
          : worldId === 'lava' || worldId === 'desert'
            ? ['boost', 'slow', 'bouncy']
            : ['boost', 'ice', 'bouncy', 'magnetic'];

    const surface = rng.pick(worldPool);
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: baseWidth,
      yStart: y,
      yEnd: y,
      surface,
      hasRails: surface === 'ice' || forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      heatPulse: worldId === 'lava' && surface === 'slow',
    });

    for (let i = 0; i < 4; i++) {
      coins.push({
        id: coinId++,
        x: x + Math.sin(i * 1.1) * (baseWidth * 0.22),
        y: y + (surface === 'bouncy' ? 1.4 : 0.65),
        z: z - 3.5 - i * 3.5,
        value: i === 2 ? 3 : 1,
        collected: false,
      });
    }

    if (surface !== 'bouncy') {
      obstacles.push(
        {
          id: obsId++,
          type: 'pillar',
          x: x + (rng.next() > 0.5 ? baseWidth * 0.24 : -baseWidth * 0.24),
          y,
          z: z - len * 0.35,
          width: 1.15,
          height: 1.5,
          depth: 1.15,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        },
        {
          id: obsId++,
          type: difficulty > 0.45 ? 'hurdle' : 'mover',
          x,
          y,
          z: z - len * 0.72,
          width: difficulty > 0.45 ? baseWidth - 0.35 : 1.45,
          height: difficulty > 0.45 ? 0.82 : 1.35,
          depth: difficulty > 0.45 ? 0.55 : 1.1,
          moveAmp: difficulty > 0.45 ? 0 : (baseWidth - 2.0) * 0.42,
          moveSpeed: difficulty > 0.45 ? 0 : 2.1 + difficulty * 0.9,
          movePhase: 0.7,
        },
      );
    }

    z -= len;
  } else if (archetype === 'split_paths') {
    // Entry hub
    const hubLen = 6;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - hubLen,
      length: hubLen,
      centerX: x,
      width: baseWidth + 1.4,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    z -= hubLen;

    // Two parallel lanes: Left safe wide lane, Right narrower boost bonus lane
    const splitLen = 18;
    const bonusOnRight = rng.next() > 0.5;
    const safeOffset = (bonusOnRight ? -1 : 1) * 2.95;
    const bonusOffset = (bonusOnRight ? 1 : -1) * 3.05;

    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - splitLen,
      length: splitLen,
      centerX: x + safeOffset,
      width: 3.7,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - splitLen,
      length: splitLen,
      centerX: x + bonusOffset,
      width: 2.85,
      yStart: y,
      yEnd: y,
      surface: 'boost',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    // Safe lane regular coins + obstacles
    coins.push(
      { id: coinId++, x: x + safeOffset, y: y + 0.65, z: z - 5, value: 1, collected: false },
      { id: coinId++, x: x + safeOffset, y: y + 0.65, z: z - 13, value: 1, collected: false },
    );
    obstacles.push(
      {
        id: obsId++,
        type: 'pillar',
        x: x + safeOffset + (bonusOnRight ? -0.65 : 0.65),
        y,
        z: z - 6.5,
        width: 0.95,
        height: 1.45,
        depth: 0.95,
        moveAmp: 0,
        moveSpeed: 0,
        movePhase: 0,
      },
      {
        id: obsId++,
        type: 'hurdle',
        x: x + safeOffset,
        y,
        z: z - 13,
        width: 3.3,
        height: 0.78,
        depth: 0.5,
        moveAmp: 0,
        moveSpeed: 0,
        movePhase: 0,
      },
    );

    // Bonus lane high-value coins (+3 and +5)
    coins.push(
      { id: coinId++, x: x + bonusOffset, y: y + 0.7, z: z - 5.5, value: 3, collected: false },
      { id: coinId++, x: x + bonusOffset, y: y + 0.75, z: z - 9.5, value: 5, collected: false },
      { id: coinId++, x: x + bonusOffset, y: y + 0.7, z: z - 13.5, value: 3, collected: false },
    );

    z -= splitLen;

    // Rejoin hub
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - hubLen,
      length: hubLen,
      centerX: x,
      width: baseWidth + 1.6,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    z -= hubLen;
  } else if (archetype === 'fragile_bridge') {
    // Safe half + 2 fragile bridge plates side-by-side or sequential with generous landing
    const segLen = 7.5;
    for (let i = 0; i < 2; i++) {
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - segLen,
        length: segLen,
        centerX: x,
        width: baseWidth * 0.9,
        yStart: y,
        yEnd: y,
        surface: 'fragile',
        hasRails: false,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      coins.push({
        id: coinId++,
        x: x + (i % 2 === 0 ? -0.9 : 0.9),
        y: y + 0.7,
        z: z - segLen * 0.5,
        value: 3,
        collected: false,
      });
      z -= segLen;
    }

    // Recovery safe pad
    const padLen = 8;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - padLen,
      length: padLen,
      centerX: x,
      width: baseWidth,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    z -= padLen;
  } else if (archetype === 'sticky_zone') {
    const len = 14;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: baseWidth,
      yStart: y,
      yEnd: y,
      surface: 'sticky',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    obstacles.push({
      id: obsId++,
      type: 'mover',
      x,
      y,
      z: z - len * 0.5,
      width: 1.25,
      height: 1.2,
      depth: 1.0,
      moveAmp: (baseWidth - 1.5) * 0.4,
      moveSpeed: 1.5 + difficulty * 0.8,
      movePhase: rng.range(0, Math.PI * 2),
    });

    coins.push(
      { id: coinId++, x: x - 1.1, y: y + 0.65, z: z - 4, value: 1, collected: false },
      { id: coinId++, x: x + 1.1, y: y + 0.65, z: z - 10, value: 3, collected: false },
    );

    z -= len;
  } else if (archetype === 'timed_bridge') {
    // 2 timed segments side-by-side with opposite phases so one is always solid!
    const len = 14;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x - 1.65,
      width: 2.75,
      yStart: y,
      yEnd: y,
      surface: 'ice',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      isTimed: true,
      timeOffset: 0,
    });
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x + 1.65,
      width: 2.75,
      yStart: y,
      yEnd: y,
      surface: 'boost',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      isTimed: true,
      timeOffset: Math.PI,
    });

    coins.push(
      { id: coinId++, x: x - 1.65, y: y + 0.7, z: z - len * 0.5, value: 3, collected: false },
      { id: coinId++, x: x + 1.65, y: y + 0.7, z: z - len * 0.5, value: 5, collected: false },
    );

    z -= len;
  } else if (archetype === 'moving_bridge') {
    const len = 14;
    const amp = 1.4 + difficulty * 0.8;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: Math.max(3.8, baseWidth * 0.82),
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: false,
      movingAmp: amp,
      movingSpeed: 1.35 + difficulty * 0.5,
      movingPhase: rng.range(0, Math.PI * 2),
    });

    coins.push({
      id: coinId++,
      x,
      y: y + 0.7,
      z: z - len * 0.5,
      value: 3,
      collected: false,
    });

    z -= len;
  } else if (archetype === 'multi_level') {
    // Lower safe deck + elevated bonus upper deck via ramp
    const rampLen = 8;
    const upperY = y + 2.25;
    const upperOffset = (rng.next() > 0.5 ? 1 : -1) * 1.45;
    // Entry hub
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - rampLen,
      length: rampLen,
      centerX: x,
      width: baseWidth + 1.2,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    // Steep side boost ramp up to skywalk
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - rampLen,
      length: rampLen,
      centerX: x + upperOffset,
      width: 2.4,
      yStart: y + 0.08,
      yEnd: upperY,
      surface: 'boost',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    z -= rampLen;

    const deckLen = 16;
    // Lower wide route
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - deckLen,
      length: deckLen,
      centerX: x - upperOffset * 0.45,
      width: baseWidth * 0.9,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    // Upper bonus skywalk
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - deckLen,
      length: deckLen,
      centerX: x + upperOffset,
      width: 2.35,
      yStart: upperY,
      yEnd: upperY,
      surface: 'boost',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    coins.push(
      { id: coinId++, x: x - upperOffset * 0.45, y: y + 0.65, z: z - 5, value: 1, collected: false },
      { id: coinId++, x: x - upperOffset * 0.45, y: y + 0.65, z: z - 11, value: 1, collected: false },
      { id: coinId++, x: x + upperOffset, y: upperY + 0.7, z: z - 4.5, value: 3, collected: false },
      { id: coinId++, x: x + upperOffset, y: upperY + 0.75, z: z - 8.5, value: 5, collected: false },
      { id: coinId++, x: x + upperOffset, y: upperY + 0.7, z: z - 12.5, value: 3, collected: false },
    );
    z -= deckLen;

    // Gentle rejoin landing pad (wide so upper & lower land safely)
    const rejoinLen = 9;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - rejoinLen,
      length: rejoinLen,
      centerX: x,
      width: baseWidth + 1.8,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    z -= rejoinLen;
  } else if (archetype === 'vertical_elevator') {
    const len = 14;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: Math.max(4.0, baseWidth * 0.92),
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      verticalAmp: 0.95 + difficulty * 0.4,
      verticalSpeed: 1.45,
      verticalPhase: rng.range(0, Math.PI * 2),
    });
    coins.push(
      { id: coinId++, x, y: y + 1.25, z: z - len * 0.35, value: 3, collected: false },
      { id: coinId++, x, y: y + 1.25, z: z - len * 0.7, value: 3, collected: false },
    );
    z -= len;
  } else if (archetype === 'rollercoaster_wave') {
    // Downhill momentum dive -> boost climb -> flat landing
    const dropLen = 12;
    const dropDepth = 2.6;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - dropLen,
      length: dropLen,
      centerX: x,
      width: baseWidth + 0.4,
      yStart: y,
      yEnd: y - dropDepth,
      surface: 'standard',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    coins.push({ id: coinId++, x, y: y - dropDepth * 0.5 + 0.7, z: z - dropLen * 0.5, value: 1, collected: false });
    z -= dropLen;
    y -= dropDepth;

    const climbLen = 12;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - climbLen,
      length: climbLen,
      centerX: x,
      width: baseWidth + 0.4,
      yStart: y,
      yEnd: y + dropDepth,
      surface: 'boost',
      hasRails: true,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    coins.push({ id: coinId++, x, y: y + dropDepth * 0.5 + 0.75, z: z - climbLen * 0.5, value: 5, collected: false });
    z -= climbLen;
    y += dropDepth;
  } else if (archetype === 'triggered_shortcut') {
    const groupKey = `trig_${segId}`;
    const trigLen = 8;
    // Trigger pad switches color & activates glowing bonus shortcut bridge ahead
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - trigLen,
      length: trigLen,
      centerX: x,
      width: baseWidth + 0.6,
      yStart: y,
      yEnd: y,
      surface: 'magnetic',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      triggerAction: 'bonus_bridge',
      triggerGroupId: groupKey,
    });
    z -= trigLen;

    const laneLen = 14;
    // Main left lane
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - laneLen,
      length: laneLen,
      centerX: x - 1.5,
      width: 3.1,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    // Trigger-revealed glowing boost shortcut lane on right
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - laneLen,
      length: laneLen,
      centerX: x + 2.0,
      width: 2.5,
      yStart: y,
      yEnd: y,
      surface: 'boost',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      isBonus: true,
      triggerGroupId: groupKey,
    });
    coins.push(
      { id: coinId++, x: x - 1.5, y: y + 0.65, z: z - laneLen * 0.5, value: 1, collected: false },
      { id: coinId++, x: x + 2.0, y: y + 0.75, z: z - 4.5, value: 3, collected: false },
      { id: coinId++, x: x + 2.0, y: y + 0.75, z: z - 9.5, value: 5, collected: false },
    );
    z -= laneLen;
  } else if (archetype === 'tilting_deck') {
    const len = 15;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: Math.max(4.4, baseWidth),
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: false,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
      tiltAmp: 0.12 + difficulty * 0.06,
      tiltSpeed: 1.45,
      tiltPhase: rng.range(0, Math.PI * 2),
    });
    coins.push(
      { id: coinId++, x: x - 1.2, y: y + 0.7, z: z - 5, value: 3, collected: false },
      { id: coinId++, x: x + 1.2, y: y + 0.7, z: z - 10, value: 3, collected: false },
    );
    z -= len;
  } else if (archetype === 'twin_boost_jump') {
    // Two consecutive boost ramps with mid-air coin arcs and wide safe landing pads
    for (let j = 0; j < 2; j++) {
      const rLen = 7.5;
      const climb = 1.45;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - rLen,
        length: rLen,
        centerX: x,
        width: baseWidth,
        yStart: y,
        yEnd: y + climb,
        surface: 'boost',
        hasRails: true,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      const gap = 2.8;
      coins.push(
        { id: coinId++, x, y: y + climb + 1.15, z: z - rLen - gap * 0.5, value: j === 1 ? 5 : 3, collected: false },
      );
      z -= rLen + gap;
      const landLen = 10;
      const landY = Math.max(0, y + 0.4);
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - landLen,
        length: landLen,
        centerX: x,
        width: baseWidth + 1.0,
        yStart: landY,
        yEnd: landY,
        surface: j === 0 ? 'boost' : 'standard',
        hasRails: forceRails,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      z -= landLen;
      y = landY;
    }
  } else if (archetype === 'zigzag_bridge') {
    const stepLen = 7.2;
    const dir = x > 2 ? -1 : x < -2 ? 1 : rng.next() > 0.5 ? 1 : -1;
    const shifts = [dir * 1.4, -dir * 1.4, dir * 1.2, 0];
    for (let s = 0; s < shifts.length; s++) {
      x += shifts[s];
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - stepLen,
        length: stepLen,
        centerX: x,
        width: Math.max(4.1, baseWidth * 0.88),
        yStart: y,
        yEnd: y,
        surface: s === 1 ? 'ice' : s === 2 ? 'boost' : 'standard',
        hasRails: forceRails || s === 0,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      coins.push({
        id: coinId++,
        x,
        y: y + 0.68,
        z: z - stepLen * 0.5,
        value: s === 2 ? 3 : 1,
        collected: false,
      });
      z -= stepLen;
    }
  } else if (archetype === 'arch_slalom') {
    const len = 22;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: baseWidth + 0.6,
      yStart: y,
      yEnd: y,
      surface: worldId === 'ice' ? 'ice' : 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });
    for (let i = 0; i < 5; i++) {
      const oz = z - 3.5 - i * 4.2;
      const side = i % 2 === 0 ? -1 : 1;
      const ox = x + side * (baseWidth * 0.25);
      const isJumpObs = i === 3;
      obstacles.push({
        id: obsId++,
        type: isJumpObs ? 'hurdle' : i === 1 ? 'vertical_gate' : 'pillar',
        x: isJumpObs || i === 1 ? x : ox,
        y,
        z: oz,
        width: isJumpObs ? baseWidth + 0.25 : i === 1 ? Math.min(baseWidth * 0.68, 4.2) : 1.2,
        height: isJumpObs ? 0.82 : 1.5,
        depth: isJumpObs ? 0.55 : 1.1,
        moveAmp: i === 1 ? 1.65 : 0,
        moveSpeed: i === 1 ? 2.15 + difficulty * 0.75 : 0,
        movePhase: i,
      });
      coins.push({
        id: coinId++,
        x: isJumpObs || i === 1 ? x : x - side * (baseWidth * 0.25),
        y: y + (isJumpObs ? 1.85 : 0.68),
        z: oz,
        value: isJumpObs || i === 4 ? 3 : 1,
        collected: false,
      });
    }
    z -= len;
  } else {
    // sweeper_gauntlet (upgraded with more sweepers + hurdle finale)
    const len = 26;
    const w = baseWidth + 0.4;
    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - len,
      length: len,
      centerX: x,
      width: w,
      yStart: y,
      yEnd: y,
      surface: 'standard',
      hasRails: forceRails,
      movingAmp: 0,
      movingSpeed: 0,
      movingPhase: 0,
    });

    obstacles.push({
      id: obsId++,
      type: 'mover',
      x,
      y,
      z: z - 6.0,
      width: 1.6,
      height: 1.3,
      depth: 1.15,
      moveAmp: (w - 1.8) * 0.44,
      moveSpeed: 2.1 + difficulty * 1.2,
      movePhase: rng.range(0, Math.PI * 2),
    });

    obstacles.push({
      id: obsId++,
      type: 'sweeper',
      x,
      y,
      z: z - 13.5,
      width: Math.min(3.8, w * 0.58),
      height: 0.78,
      depth: 0.6,
      moveAmp: 0,
      moveSpeed: (rng.next() > 0.5 ? 1 : -1) * (2.1 + difficulty * 1.0),
      movePhase: rng.range(0, Math.PI * 2),
    });

    obstacles.push({
      id: obsId++,
      type: difficulty > 0.55 ? 'laser_bar' : 'hurdle',
      x,
      y,
      z: z - 21.0,
      width: w - 0.35,
      height: 0.84,
      depth: 0.55,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
    });

    coins.push(
      { id: coinId++, x: x - w * 0.25, y: y + 0.65, z: z - 9.5, value: 1, collected: false },
      { id: coinId++, x: x + w * 0.25, y: y + 0.65, z: z - 9.5, value: 3, collected: false },
      { id: coinId++, x, y: y + 1.9, z: z - 21.0, value: 5, collected: false },
    );

    z -= len;
  }

  // Occasional power-up orb
  if (rng.next() < 0.22) {
    const kinds: Array<'magnet' | 'shield' | 'boost'> = ['magnet', 'shield', 'boost'];
    powerups.push({
      id: pwrId++,
      kind: rng.pick(kinds),
      x,
      y: y + 0.75,
      z: z + 3.5,
      collected: false,
    });
  }

  return {
    segments,
    obstacles,
    coins,
    powerups,
    checkpoints: [],
    nextZ: z,
    nextX: x,
    nextY: y,
    nextSegmentIndex: segId,
  };
}
