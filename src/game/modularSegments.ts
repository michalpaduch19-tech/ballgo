import {
  CustomLevelDef,
  CustomSegmentNode,
  LocalizedText,
  ModularSegmentKind,
  SurfaceType,
} from '../types/game';
import {
  GeneratedChunk,
  TrackCheckpoint,
  TrackCoin,
  TrackObstacle,
  TrackSegment,
} from './trackGenerator';

export interface ModularBlueprint {
  kind: ModularSegmentKind;
  name: LocalizedText;
  description: LocalizedText;
  length: number;
  defaultWidth: number;
  dx: number;
  dy: number;
  surface: SurfaceType;
  hasRails: boolean;
  accentColor: string;
}

export const MODULAR_BLUEPRINTS: ModularBlueprint[] = [
  {
    kind: 'straight',
    name: { pl: 'Prosty Tor', en: 'Straight Track' },
    description: { pl: 'Szeroki stabilny odcinek podstawowy', en: 'Wide standard straight deck' },
    length: 14,
    defaultWidth: 7.8,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#567BFA',
  },
  {
    kind: 'curve_left',
    name: { pl: 'Zakręt w Lewo', en: 'Left Shift' },
    description: { pl: 'Przesunięcie toru w lewo', en: 'Shifts track line left' },
    length: 14,
    defaultWidth: 7.4,
    dx: -2.6,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#38BDF8',
  },
  {
    kind: 'curve_right',
    name: { pl: 'Zakręt w Prawo', en: 'Right Shift' },
    description: { pl: 'Przesunięcie toru w prawo', en: 'Shifts track line right' },
    length: 14,
    defaultWidth: 7.4,
    dx: 2.6,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#38BDF8',
  },
  {
    kind: 'ramp_up',
    name: { pl: 'Rampa + Skok', en: 'Boost Ramp' },
    description: { pl: 'Rampa przyspieszająca z bezpiecznym lądowaniem', en: 'Boost ramp with smooth landing' },
    length: 20,
    defaultWidth: 7.6,
    dx: 0,
    dy: 0.6,
    surface: 'boost',
    hasRails: true,
    accentColor: '#52D6A0',
  },
  {
    kind: 'boost_pad',
    name: { pl: 'Strefa Boost', en: 'Boost Zone' },
    description: { pl: 'Długi pas dużego przyspieszenia', en: 'High-speed acceleration pad' },
    length: 15,
    defaultWidth: 7.6,
    dx: 0,
    dy: 0,
    surface: 'boost',
    hasRails: false,
    accentColor: '#52D6A0',
  },
  {
    kind: 'ice_bridge',
    name: { pl: 'Lodowy Most', en: 'Ice Bridge' },
    description: { pl: 'Śliska tafla z barierkami bocznymi', en: 'Low-friction icy bridge' },
    length: 16,
    defaultWidth: 7.4,
    dx: 0,
    dy: 0,
    surface: 'ice',
    hasRails: true,
    accentColor: '#7DD3FC',
  },
  {
    kind: 'bouncy_pad',
    name: { pl: 'Strefa Odbicia', en: 'Bouncy Zone' },
    description: { pl: 'Sprężysta nawierzchnia wybijająca kulkę', en: 'Elastic surface launching the ball' },
    length: 14,
    defaultWidth: 7.8,
    dx: 0,
    dy: 0,
    surface: 'bouncy',
    hasRails: true,
    accentColor: '#FF6577',
  },
  {
    kind: 'fragile_bridge',
    name: { pl: 'Kruchy Most', en: 'Fragile Bridge' },
    description: { pl: 'Pękające płyty znikające po najechaniu', en: 'Cracking tiles that drop shortly after contact' },
    length: 14,
    defaultWidth: 6.8,
    dx: 0,
    dy: 0,
    surface: 'fragile',
    hasRails: false,
    accentColor: '#F87171',
  },
  {
    kind: 'sticky_zone',
    name: { pl: 'Strefa Lepka', en: 'Sticky Zone' },
    description: { pl: 'Gęsta nawierzchnia spowalniająca kulę', en: 'High-drag sticky terrain' },
    length: 14,
    defaultWidth: 7.6,
    dx: 0,
    dy: 0,
    surface: 'sticky',
    hasRails: true,
    accentColor: '#F59E0B',
  },
  {
    kind: 'slalom',
    name: { pl: 'Slalom', en: 'Obstacle Slalom' },
    description: { pl: 'Sekwencja filarów z nagrodą monet', en: 'Alternating pillar slalom' },
    length: 18,
    defaultWidth: 8.0,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#8A5CF6',
  },
  {
    kind: 'sweeper',
    name: { pl: 'Wirująca Zapora', en: 'Sweeper Gauntlet' },
    description: { pl: 'Obracające się ramię i ruchomy blok', en: 'Rotating sweeper hazard' },
    length: 16,
    defaultWidth: 8.0,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#FF6577',
  },
  {
    kind: 'jump_hurdle',
    name: { pl: 'Bariera Skoku', en: 'Jump Hurdle' },
    description: { pl: 'Niska zapora na całą szerokość — przeskocz nad nią', en: 'Full-width low barrier you must jump over' },
    length: 16,
    defaultWidth: 7.8,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#FFD45A',
  },
  {
    kind: 'moving_bridge',
    name: { pl: 'Ruchomy Most', en: 'Moving Bridge' },
    description: { pl: 'Platforma przesuwająca się na boki', en: 'Oscillating side-to-side bridge' },
    length: 14,
    defaultWidth: 6.6,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#38BDF8',
  },
  {
    kind: 'split_bonus',
    name: { pl: 'Rozwidlenie Bonus', en: 'Split Bonus Path' },
    description: { pl: 'Bezpieczny tor + wąska ścieżka z monetą +5', en: 'Safe lane plus high-reward bonus lane' },
    length: 22,
    defaultWidth: 7.8,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: false,
    accentColor: '#FFD45A',
  },
  {
    kind: 'checkpoint',
    name: { pl: 'Bramka Checkpoint', en: 'Checkpoint Gate' },
    description: { pl: 'Bezpieczna platforma zapisująca postęp', en: 'Safe platform saving run checkpoint' },
    length: 10,
    defaultWidth: 8.2,
    dx: 0,
    dy: 0,
    surface: 'standard',
    hasRails: true,
    accentColor: '#52D6A0',
  },
];

export const BLUEPRINT_MAP: Record<ModularSegmentKind, ModularBlueprint> = Object.fromEntries(
  MODULAR_BLUEPRINTS.map((b) => [b.kind, b]),
) as Record<ModularSegmentKind, ModularBlueprint>;

export function createSegmentNode(kind: ModularSegmentKind): CustomSegmentNode {
  return {
    uid: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind,
    widthDelta: 0,
    hasCoins: true,
    hasObstacle: kind === 'slalom' || kind === 'sweeper' || kind === 'jump_hurdle',
    rotationAngle: 0,
  };
}

export function validateCustomLevel(custom: CustomLevelDef): {
  valid: boolean;
  totalLength: number;
  checkpointCount: number;
} {
  const segs = custom.segments || [];
  const totalLength = segs.reduce((sum, node) => sum + (BLUEPRINT_MAP[node.kind]?.length || 14), 0);
  const checkpointCount = segs.filter((s) => s.kind === 'checkpoint').length;
  return {
    valid: segs.length >= 3 && totalLength >= 36,
    totalLength,
    checkpointCount,
  };
}

export function compileCustomLevel(custom: CustomLevelDef): GeneratedChunk {
  const segments: TrackSegment[] = [];
  const obstacles: TrackObstacle[] = [];
  const coins: TrackCoin[] = [];
  const checkpoints: TrackCheckpoint[] = [];

  let z = 6;
  let x = 0;
  let y = 0;
  let segId = 1;
  let obsId = 1;
  let coinId = 1;
  let cpId = 1;

  // Start deck
  const startLen = 16;
  segments.push({
    id: segId++,
    zStart: z,
    zEnd: z - startLen,
    length: startLen,
    centerX: 0,
    width: 8.2,
    yStart: 0,
    yEnd: 0,
    surface: 'standard',
    hasRails: true,
    movingAmp: 0,
    movingSpeed: 0,
    movingPhase: 0,
    isStart: true,
  });
  z -= startLen;

  for (let i = 0; i < custom.segments.length; i++) {
    const node = custom.segments[i];
    const bp = BLUEPRINT_MAP[node.kind] || BLUEPRINT_MAP.straight;
    const width = Math.max(5.0, Math.min(10.5, bp.defaultWidth + node.widthDelta));
    const leanDx = node.rotationAngle * 1.6;

    if (node.kind === 'ramp_up') {
      const rampLen = 9;
      const climb = 1.8;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - rampLen,
        length: rampLen,
        centerX: x,
        width,
        yStart: y,
        yEnd: y + climb,
        surface: 'boost',
        hasRails: true,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      if (node.hasCoins) {
        coins.push({ id: coinId++, x, y: y + climb + 1.2, z: z - rampLen - 1.4, value: 5, collected: false });
      }
      z -= rampLen + 2.8;
      y = Math.max(0, y + 0.6);
      const landLen = 10;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - landLen,
        length: landLen,
        centerX: x + leanDx,
        width: width + 0.6,
        yStart: y,
        yEnd: y,
        surface: 'standard',
        hasRails: false,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      x += leanDx;
      z -= landLen;
      continue;
    }

    if (node.kind === 'split_bonus') {
      const splitLen = 18;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - splitLen,
        length: splitLen,
        centerX: x - 2.4,
        width: 3.1,
        yStart: y,
        yEnd: y,
        surface: 'standard',
        hasRails: false,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - splitLen,
        length: splitLen,
        centerX: x + 2.5,
        width: 2.35,
        yStart: y,
        yEnd: y,
        surface: 'boost',
        hasRails: false,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      if (node.hasCoins) {
        coins.push(
          { id: coinId++, x: x - 2.4, y: y + 0.65, z: z - 9, value: 1, collected: false },
          { id: coinId++, x: x + 2.5, y: y + 0.75, z: z - 9, value: 5, collected: false },
        );
      }
      z -= splitLen;
      segments.push({
        id: segId++,
        zStart: z,
        zEnd: z - 5,
        length: 5,
        centerX: x,
        width: width + 1.2,
        yStart: y,
        yEnd: y,
        surface: 'standard',
        hasRails: false,
        movingAmp: 0,
        movingSpeed: 0,
        movingPhase: 0,
      });
      z -= 5;
      continue;
    }

    const totalDx = bp.dx + leanDx;
    x += totalDx;

    segments.push({
      id: segId++,
      zStart: z,
      zEnd: z - bp.length,
      length: bp.length,
      centerX: x,
      width,
      yStart: y,
      yEnd: y,
      surface: bp.surface,
      hasRails: bp.hasRails,
      movingAmp: node.kind === 'moving_bridge' ? 1.5 : 0,
      movingSpeed: node.kind === 'moving_bridge' ? 1.5 : 0,
      movingPhase: i * 1.1,
    });

    if (node.kind === 'checkpoint') {
      checkpoints.push({
        id: cpId++,
        x,
        y,
        z: z - bp.length * 0.5,
        reached: false,
      });
    }

    if (node.hasCoins) {
      coins.push(
        { id: coinId++, x, y: y + (bp.surface === 'bouncy' ? 1.2 : 0.68), z: z - bp.length * 0.35, value: 1, collected: false },
        { id: coinId++, x, y: y + (bp.surface === 'bouncy' ? 1.2 : 0.68), z: z - bp.length * 0.7, value: node.kind === 'checkpoint' ? 3 : 1, collected: false },
      );
    }

    if (node.hasObstacle && node.kind !== 'checkpoint') {
      if (node.kind === 'jump_hurdle') {
        obstacles.push({
          id: obsId++,
          type: 'hurdle',
          x,
          y,
          z: z - bp.length * 0.52,
          width: width - 0.35,
          height: 0.82,
          depth: 0.55,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        });
        if (node.hasCoins) {
          coins.push({
            id: coinId++,
            x,
            y: y + 1.85,
            z: z - bp.length * 0.52,
            value: 3,
            collected: false,
          });
        }
      } else if (node.kind === 'sweeper') {
        obstacles.push({
          id: obsId++,
          type: 'sweeper',
          x,
          y,
          z: z - bp.length * 0.5,
          width: Math.min(3.4, width * 0.52),
          height: 0.78,
          depth: 0.6,
          moveAmp: 0,
          moveSpeed: 2.1,
          movePhase: i,
        });
      } else {
        obstacles.push({
          id: obsId++,
          type: i % 2 === 0 ? 'pillar' : 'block',
          x: x + (i % 2 === 0 ? -width * 0.24 : width * 0.24),
          y,
          z: z - bp.length * 0.5,
          width: 1.25,
          height: 1.4,
          depth: 1.15,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
        });
      }
    }

    z -= bp.length;
  }

  // Finish platform
  const finLen = 20;
  segments.push({
    id: segId++,
    zStart: z,
    zEnd: z - finLen,
    length: finLen,
    centerX: x,
    width: 7.0,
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
    powerups: [],
    checkpoints,
    nextZ: z - finLen,
    nextX: x,
    nextY: y,
    nextSegmentIndex: segId,
  };
}
