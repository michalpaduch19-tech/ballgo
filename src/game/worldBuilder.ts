import * as THREE from 'three';
import { SurfaceType, WorldConfig, WorldId } from '../types/game';
import { WORLD_MAP } from '../data/worlds';

const surfaceTextureCache = new Map<string, THREE.CanvasTexture>();
let cachedTrackBumpTex: THREE.CanvasTexture | null = null;
let worldTextureAnisotropy = 4;

export function setWorldTextureAnisotropy(maxAnisotropy: number) {
  worldTextureAnisotropy = Math.max(1, Math.min(8, Math.floor(maxAnisotropy || 1)));
  surfaceTextureCache.forEach((tex) => {
    tex.anisotropy = worldTextureAnisotropy;
    tex.needsUpdate = true;
  });
  if (cachedTrackBumpTex) {
    cachedTrackBumpTex.anisotropy = worldTextureAnisotropy;
    cachedTrackBumpTex.needsUpdate = true;
  }
}

export function getTrackBumpTexture(): THREE.CanvasTexture {
  if (cachedTrackBumpTex) return cachedTrackBumpTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Crisp subtle panel bevels + surface micro-grain for directional specular light
  ctx.strokeStyle = '#555555';
  ctx.lineWidth = 4;
  for (let p = 0; p <= size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.strokeStyle = '#A8A8A8';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  for (let i = 0; i < 420; i++) {
    const rx = (i * 73 + 11) % size;
    const ry = (i * 139 + 29) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = worldTextureAnisotropy;
  cachedTrackBumpTex = tex;
  return tex;
}

export function getTrackSurfaceTexture(
  world: WorldConfig,
  surface: SurfaceType,
): THREE.CanvasTexture {
  const key = `${world.id}_${surface}_hd`;
  const existing = surfaceTextureCache.get(key);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  let baseColor = world.trackColor;
  let accentColor = world.trackAccent;

  if (surface === 'ice') {
    baseColor = '#D2F2FF';
    accentColor = '#38BDF8';
  } else if (surface === 'boost') {
    baseColor = '#142238';
    accentColor = '#52D6A0';
  } else if (surface === 'slow') {
    baseColor = '#3B2854';
    accentColor = '#F59E0B';
  } else if (surface === 'bouncy') {
    baseColor = '#1E3A5F';
    accentColor = '#FF6577';
  } else if (surface === 'magnetic') {
    baseColor = '#281D4D';
    accentColor = '#FFD45A';
  } else if (surface === 'sticky') {
    baseColor = '#45230A';
    accentColor = '#FBBF24';
  } else if (surface === 'fragile') {
    baseColor = '#334155';
    accentColor = '#F87171';
  }

  // Subtle vertical sheen gradient across track tile
  const bgGrad = ctx.createLinearGradient(0, 0, size, 0);
  bgGrad.addColorStop(0, baseColor);
  bgGrad.addColorStop(0.5, baseColor);
  bgGrad.addColorStop(1, baseColor);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle side edge highlight strips on every deck
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(0, 0, 24, size);
  ctx.fillRect(size - 24, 0, 24, size);
  ctx.globalAlpha = 1;

  if (surface === 'boost') {
    ctx.strokeStyle = '#52D6A0';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 78; y < size; y += 160) {
      ctx.beginPath();
      ctx.moveTo(84, y + 60);
      ctx.lineTo(size / 2, y - 34);
      ctx.lineTo(size - 84, y + 60);
      ctx.stroke();
    }
    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 8;
    for (let y = 78; y < size; y += 160) {
      ctx.beginPath();
      ctx.moveTo(110, y + 54);
      ctx.lineTo(size / 2, y - 22);
      ctx.lineTo(size - 110, y + 54);
      ctx.stroke();
    }
  } else if (surface === 'bouncy') {
    ctx.strokeStyle = '#FF6577';
    ctx.lineWidth = 18;
    ctx.strokeRect(32, 32, size - 64, size - 64);
    ctx.strokeStyle = '#FFD45A';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 54, 0, Math.PI * 2);
    ctx.stroke();
  } else if (surface === 'slow') {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
    for (let i = -size; i < size * 2; i += 88) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 40, 0);
      ctx.lineTo(i + 40 + size, size);
      ctx.lineTo(i + size, size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (surface === 'magnetic') {
    ctx.strokeStyle = '#FFD45A';
    ctx.lineWidth = 9;
    for (let r = 56; r <= 180; r += 58) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (surface === 'sticky') {
    ctx.fillStyle = '#F59E0B';
    ctx.globalAlpha = 0.7;
    for (let y = 44; y < size; y += 88) {
      for (let x = 44; x < size; x += 88) {
        ctx.beginPath();
        ctx.arc(x + ((y / 88) % 2) * 26, y, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.45;
    ctx.strokeRect(14, 14, size - 28, size - 28);
    ctx.globalAlpha = 1;
  } else if (surface === 'fragile') {
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 7;
    ctx.globalAlpha = 0.82;
    const cracks = [
      [0, 80, 220, 190, 512, 130],
      [120, 0, 256, 256, 390, 512],
      [512, 300, 280, 330, 40, 480],
      [256, 256, 90, 320, 0, 380],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of cracks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.globalAlpha = 1;
  } else if (surface === 'ice') {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.65;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 89) % size, 0);
      ctx.lineTo(((i * 151) + 120) % size, size);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(size / 2 - 4, 24, 8, 90);
    ctx.fillRect(size / 2 - 4, 280, 8, 90);
    ctx.globalAlpha = 1;
  } else {
    // Rich world-specific standard track texture
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 4;
    for (let x = 0; x <= size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    if (world.pattern === 'stripes') {
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = world.edgeColor;
      ctx.fillRect(36, 0, 12, size);
      ctx.fillRect(size - 48, 0, 12, size);
    } else if (world.pattern === 'cracks') {
      ctx.strokeStyle = '#FF6A1A';
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 20);
      ctx.lineTo(170, 180);
      ctx.lineTo(95, 390);
      ctx.moveTo(size - 60, 80);
      ctx.lineTo(310, 260);
      ctx.lineTo(420, 470);
      ctx.stroke();
    } else if (world.pattern === 'candy') {
      ctx.fillStyle = '#FF7EB3';
      ctx.globalAlpha = 0.2;
      for (let y = 40; y < size; y += 128) {
        ctx.fillRect(0, y, size, 22);
      }
    } else if (world.pattern === 'sand') {
      ctx.strokeStyle = '#D97706';
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 6;
      for (let y = 48; y < size; y += 96) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.33, y + 22, size * 0.66, y - 22, size, y);
        ctx.stroke();
      }
    }

    // Center speed perception lane dashes
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = accentColor;
    ctx.fillRect(size / 2 - 7, 36, 14, 82);
    ctx.fillRect(size / 2 - 7, 292, 14, 82);

    // Outer solid border trim
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, 0, 16, size);
    ctx.fillRect(size - 16, 0, 16, size);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = worldTextureAnisotropy;
  surfaceTextureCache.set(key, tex);
  return tex;
}

export function createHorizonLandmark(worldId: WorldId): THREE.Group {
  const world = WORLD_MAP[worldId];
  const g = new THREE.Group();

  const orbColor =
    worldId === 'lava'
      ? '#FF6A1A'
      : worldId === 'neon'
        ? '#22D3EE'
        : worldId === 'space'
          ? '#8A5CF6'
          : worldId === 'ice'
            ? '#E0F2FE'
            : worldId === 'candy'
              ? '#FF7EB3'
              : '#FFE082';

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 18),
    new THREE.MeshBasicMaterial({
      color: orbColor,
      transparent: true,
      opacity: worldId === 'space' ? 0.92 : 0.72,
      fog: false,
    }),
  );
  g.add(orb);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(17.5, 21.5, 36),
    new THREE.MeshBasicMaterial({
      color: world.edgeColor,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  halo.rotation.x = worldId === 'space' ? Math.PI * 0.36 : 0;
  halo.rotation.z = 0.25;
  g.add(halo);

  if (worldId === 'space' || worldId === 'neon') {
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(24, 25.4, 40),
      new THREE.MeshBasicMaterial({
        color: world.railColor,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    outer.rotation.x = Math.PI * 0.42;
    g.add(outer);
  }

  return g;
}

export function createWorldDecorProp(worldId: WorldId, seed: number): THREE.Group {
  const g = new THREE.Group();
  const s = 0.85 + ((seed % 7) * 0.12);

  switch (worldId) {
    case 'sky': {
      const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85, metalness: 0.0 });
      const rockMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.8 });
      const turfMat = new THREE.MeshStandardMaterial({ color: '#52D6A0', roughness: 0.7 });
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(1.4 * s, 14, 10), cloudMat);
      const p2 = new THREE.Mesh(new THREE.SphereGeometry(1.0 * s, 12, 10), cloudMat);
      p2.position.set(1.1 * s, -0.2, 0.2);
      const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.95 * s, 12, 10), cloudMat);
      p3.position.set(-1.05 * s, -0.25, -0.1);
      const base = new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 1.4 * s, 6), rockMat);
      base.rotation.x = Math.PI;
      base.position.set(0, -1.2 * s, 0);
      const turf = new THREE.Mesh(new THREE.CylinderGeometry(1.0 * s, 0.95 * s, 0.22 * s, 6), turfMat);
      turf.position.set(0, -0.45 * s, 0);
      g.add(p1, p2, p3, base, turf);
      break;
    }
    case 'neon': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#17253D', roughness: 0.22, metalness: 0.85 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#22D3EE',
        emissive: '#8A5CF6',
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.85 * s, 4.4 * s, 0.85 * s), bodyMat);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.96 * s, 0.28 * s, 0.96 * s), glowMat);
      trim.position.y = 1.4 * s;
      const trimLow = new THREE.Mesh(new THREE.BoxGeometry(0.96 * s, 0.22 * s, 0.96 * s), glowMat);
      trimLow.position.y = -0.8 * s;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 * s, 0.08, 8, 24), glowMat);
      ring.position.y = 2.5 * s;
      g.add(col, trim, trimLow, ring);
      break;
    }
    case 'lava': {
      const rockMat = new THREE.MeshStandardMaterial({ color: '#2A1D21', roughness: 0.9, metalness: 0.1 });
      const magmaMat = new THREE.MeshStandardMaterial({
        color: '#FF6A1A',
        emissive: '#FF3B30',
        emissiveIntensity: 1.05,
        roughness: 0.35,
      });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4 * s, 4.8 * s, 6), rockMat);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.82 * s, 0), magmaMat);
      core.position.y = -1.1 * s;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.65 * s, 1.5 * s, 5), rockMat);
      cap.position.set(0.95 * s, -0.8 * s, 0.4 * s);
      const emberRing = new THREE.Mesh(new THREE.TorusGeometry(1.1 * s, 0.06, 8, 20), magmaMat);
      emberRing.rotation.x = Math.PI / 2;
      emberRing.position.y = -0.3 * s;
      g.add(spire, core, cap, emberRing);
      break;
    }
    case 'ice': {
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: '#BAE6FD',
        emissive: '#38BDF8',
        emissiveIntensity: 0.24,
        roughness: 0.12,
        metalness: 0.12,
        clearcoat: 1,
      });
      const baseMat = new THREE.MeshStandardMaterial({ color: '#E0F2FE', roughness: 0.4 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25 * s, 0.7 * s, 0.65 * s, 6), baseMat);
      base.position.y = -1.3 * s;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.75 * s, 4.0 * s, 5), iceMat);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 2.6 * s, 5), iceMat);
      c2.position.set(0.7 * s, -0.4 * s, 0.2);
      c2.rotation.z = -0.35;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 2.1 * s, 5), iceMat);
      c3.position.set(-0.6 * s, -0.6 * s, -0.2);
      c3.rotation.z = 0.3;
      g.add(base, c1, c2, c3);
      break;
    }
    case 'space': {
      const planetMat = new THREE.MeshStandardMaterial({
        color: seed % 2 === 0 ? '#8A5CF6' : '#38BDF8',
        roughness: 0.4,
        metalness: 0.35,
      });
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#FFD45A',
        emissive: '#567BFA',
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.3,
      });
      const planet = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 18, 14), planetMat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.5 * s, 2.1 * s, 28), ringMat);
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.y = 0.3;
      const moon = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38 * s, 0), ringMat);
      moon.position.set(1.9 * s, 0.7 * s, 0);
      g.add(planet, ring, moon);
      break;
    }
    case 'nature': {
      const earthMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.65 });
      const crownMat = new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.6 });
      const base = new THREE.Mesh(new THREE.ConeGeometry(1.35 * s, 1.9 * s, 7), earthMat);
      base.rotation.x = Math.PI;
      base.position.y = -0.95 * s;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.4 * s, 1.35 * s, 0.36 * s, 7), leafMat);
      const tree1 = new THREE.Mesh(new THREE.ConeGeometry(0.85 * s, 2.1 * s, 7), leafMat);
      tree1.position.y = 1.1 * s;
      const tree2 = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 1.6 * s, 7), crownMat);
      tree2.position.y = 2.0 * s;
      g.add(base, top, tree1, tree2);
      break;
    }
    case 'candy': {
      const stickMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35 });
      const candyMat = new THREE.MeshStandardMaterial({
        color: seed % 2 === 0 ? '#FF6577' : '#A855F7',
        roughness: 0.22,
        metalness: 0.12,
      });
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 2.8 * s, 10), stickMat);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(1.05 * s, 1.05 * s, 0.4 * s, 22), candyMat);
      head.rotation.x = Math.PI / 2;
      head.position.y = 1.45 * s;
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.58 * s, 0.1 * s, 8, 20), stickMat);
      swirl.position.set(0, 1.45 * s, 0.22 * s);
      g.add(stick, head, swirl);
      break;
    }
    case 'desert': {
      const sandMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.82 });
      const sunMat = new THREE.MeshStandardMaterial({
        color: '#FFD45A',
        emissive: '#EA580C',
        emissiveIntensity: 0.4,
        roughness: 0.25,
        metalness: 0.6,
      });
      const rock = new THREE.Mesh(new THREE.BoxGeometry(1.35 * s, 3.8 * s, 1.15 * s), sandMat);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 1.3 * s, 4), sunMat);
      cap.position.y = 2.5 * s;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9 * s, 0.65 * s, 1.7 * s), sandMat);
      plinth.position.y = -1.7 * s;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05 * s, 0.06, 8, 18), sunMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.8 * s;
      g.add(rock, cap, plinth, ring);
      break;
    }
  }

  return g;
}

export function createLoadingPlatform(worldId: WorldId): THREE.Group {
  const world = WORLD_MAP[worldId];
  const g = new THREE.Group();

  const surfaceTex = getTrackSurfaceTexture(world, 'standard');
  const bumpTex = getTrackBumpTexture();
  const topMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    map: surfaceTex,
    bumpMap: bumpTex,
    bumpScale: 0.03,
    roughness: worldId === 'ice' ? 0.16 : 0.42,
    metalness: worldId === 'neon' || worldId === 'space' ? 0.45 : 0.18,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: world.edgeColor,
    emissive: world.edgeColor,
    emissiveIntensity: worldId === 'neon' || worldId === 'lava' ? 0.9 : 0.55,
    roughness: 0.25,
    metalness: 0.65,
  });

  const baseMat = new THREE.MeshStandardMaterial({
    color: world.trackColor,
    roughness: 0.5,
    metalness: 0.35,
  });

  const sides = worldId === 'ice' ? 6 : worldId === 'desert' ? 8 : 28;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 0.36, sides), topMat);
  deck.position.y = -0.18;
  deck.receiveShadow = true;
  g.add(deck);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.06, 10, sides === 28 ? 36 : sides), rimMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.02;
  g.add(ring);

  const underCone = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 0.35, 0.65, sides), baseMat);
  underCone.position.y = -0.68;
  g.add(underCone);

  if (worldId === 'sky') {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), cloudMat);
      puff.position.set(Math.cos(a) * 1.85, -0.35, Math.sin(a) * 1.85);
      g.add(puff);
    }
  } else if (worldId === 'neon' || worldId === 'space') {
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.035, 8, 40),
      new THREE.MeshStandardMaterial({
        color: world.railColor,
        emissive: world.railColor,
        emissiveIntensity: 0.85,
      }),
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.25;
    outerRing.name = 'loadingOrbitRing';
    g.add(outerRing);
  } else if (worldId === 'lava') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: '#FF6A1A',
        emissive: '#FF3B30',
        emissiveIntensity: 1.0,
      }),
    );
    core.position.y = -1.1;
    g.add(core);
  } else if (worldId === 'nature') {
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.78, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.7 }),
    );
    turf.position.y = -0.22;
    g.add(turf);
  } else if (worldId === 'candy') {
    const swirl = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.07, 10, 32),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.25 }),
    );
    swirl.rotation.x = Math.PI / 2;
    swirl.position.y = -0.18;
    g.add(swirl);
  }

  return g;
}
