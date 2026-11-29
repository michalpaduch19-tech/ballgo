import * as THREE from 'three';
import { BALL_MAP } from '../data/catalog';
import { BallDef, BallId } from '../types/game';

const ballTextureCache = new Map<BallId, THREE.CanvasTexture>();
let ballTextureAnisotropy = 4;

let cachedBallBumpTex: THREE.CanvasTexture | null = null;

export function setBallTextureAnisotropy(maxAnisotropy: number) {
  ballTextureAnisotropy = Math.max(1, Math.min(8, Math.floor(maxAnisotropy || 1)));
  ballTextureCache.forEach((tex) => {
    tex.anisotropy = ballTextureAnisotropy;
    tex.needsUpdate = true;
  });
  if (cachedBallBumpTex) {
    cachedBallBumpTex.anisotropy = ballTextureAnisotropy;
    cachedBallBumpTex.needsUpdate = true;
  }
}

function getBallMicroBumpTexture(): THREE.CanvasTexture {
  if (cachedBallBumpTex) return cachedBallBumpTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 65; i++) {
    const x = (i * 59 + 19) % size;
    const y = (i * 97 + 31) % size;
    const r = 4 + (i % 5) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = ballTextureAnisotropy;
  cachedBallBumpTex = tex;
  return tex;
}

function createBallPatternTexture(def: BallDef): THREE.CanvasTexture {
  const cached = ballTextureCache.get(def.id);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, def.primaryColor);
  baseGrad.addColorStop(1, def.secondaryColor);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  switch (def.pattern) {
    case 'solid':
    case 'lime':
    case 'pink': {
      ctx.fillStyle = def.secondaryColor;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(0, size * 0.42, size, size * 0.16);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.16;
      ctx.fillRect(0, size * 0.22, size, 12);
      ctx.globalAlpha = 1;
      break;
    }
    case 'neonRing':
    case 'cyber': {
      ctx.fillStyle = def.primaryColor;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = def.secondaryColor;
      ctx.lineWidth = 14;
      for (let y = 64; y < size; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 9;
      for (let x = 64; x < size; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      break;
    }
    case 'flame':
    case 'solar': {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.6);
      grad.addColorStop(0, def.accentColor);
      grad.addColorStop(0.5, def.secondaryColor);
      grad.addColorStop(1, def.primaryColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = def.accentColor;
      for (let i = 0; i < 14; i++) {
        const y = (i / 14) * size;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse((i * 83) % size, y, 68, 22, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'ice':
    case 'crystal': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.58;
      for (let i = 0; i < 20; i++) {
        const x1 = (i * 107) % size;
        const y1 = (i * 193) % size;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + 110) % size, (y1 + 74) % size);
        ctx.lineTo((x1 + 42) % size, (y1 + 150) % size);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'rainbow': {
      const rGrad = ctx.createLinearGradient(0, 0, size, 0);
      rGrad.addColorStop(0.0, '#FF6577');
      rGrad.addColorStop(0.2, '#FFD45A');
      rGrad.addColorStop(0.4, '#52D6A0');
      rGrad.addColorStop(0.6, '#38BDF8');
      rGrad.addColorStop(0.8, '#567BFA');
      rGrad.addColorStop(1.0, '#8A5CF6');
      ctx.fillStyle = rGrad;
      ctx.fillRect(0, 0, size, size);
      break;
    }
    case 'galaxy':
    case 'void': {
      ctx.fillStyle = def.primaryColor;
      ctx.fillRect(0, 0, size, size);
      const neb = ctx.createLinearGradient(0, size * 0.25, size, size * 0.75);
      neb.addColorStop(0, 'transparent');
      neb.addColorStop(0.5, def.secondaryColor);
      neb.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 75; i++) {
        ctx.fillStyle = i % 3 === 0 ? def.accentColor : '#FFFFFF';
        const sx = (i * 137 + 31) % size;
        const sy = (i * 223 + 67) % size;
        ctx.fillRect(sx, sy, i % 4 === 0 ? 5 : 3, i % 4 === 0 ? 5 : 3);
      }
      break;
    }
    case 'pixel': {
      const step = 64;
      const palette = [def.primaryColor, def.secondaryColor, def.accentColor, '#17253D'];
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const idx = ((x / step) * 3 + (y / step) * 5) % palette.length;
          ctx.fillStyle = palette[idx];
          ctx.fillRect(x, y, step, step);
        }
      }
      break;
    }
    case 'candy': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = def.primaryColor;
      for (let i = -size; i < size * 2; i += 88) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 40, 0);
        ctx.lineTo(i + 40 + size, size);
        ctx.lineTo(i + size, size);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = def.accentColor;
      for (let i = -size + 44; i < size * 2; i += 176) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 20, 0);
        ctx.lineTo(i + 20 + size, size);
        ctx.lineTo(i + size, size);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'marble':
    case 'moon':
    case 'meteor':
    case 'ocean': {
      ctx.globalAlpha = 0.48;
      for (let i = 0; i < 16; i++) {
        ctx.strokeStyle = i % 2 === 0 ? def.accentColor : def.secondaryColor;
        ctx.lineWidth = def.pattern === 'marble' ? 6 : 11;
        ctx.beginPath();
        const y0 = (i * 58) % size;
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(size * 0.3, (y0 + 80) % size, size * 0.7, (y0 + 220) % size, size, (y0 + 50) % size);
        ctx.stroke();
      }
      if (def.pattern === 'moon') {
        for (let c = 0; c < 12; c++) {
          ctx.fillStyle = def.secondaryColor;
          ctx.beginPath();
          ctx.arc((c * 119 + 44) % size, (c * 173 + 60) % size, 16 + (c % 4) * 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'toxic':
    case 'shadow':
    case 'gold': {
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 12;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = ballTextureAnisotropy;
  ballTextureCache.set(def.id, tex);
  return tex;
}

export function createBallGroup(
  ballId: BallId,
  radius = 0.5,
  isSoftwareGl = false,
): THREE.Group {
  const def = BALL_MAP[ballId] || BALL_MAP.basic;
  const group = new THREE.Group();
  const map = createBallPatternTexture(def);
  const useBump =
    def.pattern === 'moon' ||
    def.pattern === 'meteor' ||
    def.pattern === 'marble' ||
    def.pattern === 'crystal';

  // 1. Primary spherical shell
  const shellGeo = new THREE.SphereGeometry(radius, 36, 26);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map,
    bumpMap: useBump ? getBallMicroBumpTexture() : null,
    bumpScale: useBump ? 0.028 : 0,
    roughness: def.roughness,
    metalness: def.metalness,
    clearcoat: def.clearcoat ?? 0.45,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
    emissive: def.emissiveColor ? new THREE.Color(def.emissiveColor) : new THREE.Color(0x000000),
    emissiveIntensity: def.emissiveIntensity ?? 0,
    transmission: !isSoftwareGl && def.transmission ? def.transmission : 0,
    transparent: Boolean(def.transmission && isSoftwareGl),
    opacity: def.transmission && isSoftwareGl ? 0.72 : 1,
    ior: 1.5,
    thickness: 0.8,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  group.add(shellMesh);

  // 2. Secondary structural trim: equatorial precision band (varied roughness/metalness)
  const bandGeo = new THREE.TorusGeometry(radius * 0.99, radius * 0.045, 10, 32);
  const bandMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: Math.min(1, Math.max(0.1, def.roughness + 0.25)),
    metalness: def.metalness > 0.5 ? 0.2 : 0.85,
    emissive: def.emissiveColor ? new THREE.Color(def.accentColor) : new THREE.Color(0x000000),
    emissiveIntensity: def.emissiveIntensity ? def.emissiveIntensity * 0.7 : 0,
  });
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  bandMesh.rotation.x = Math.PI / 2;
  group.add(bandMesh);

  // 3. Polar hub caps (gives clear visual roll perception!)
  const capGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.28, radius * 0.08, 16);
  const capMat = new THREE.MeshStandardMaterial({
    color: def.secondaryColor,
    roughness: 0.22,
    metalness: 0.75,
    emissive: def.emissiveColor ? new THREE.Color(def.secondaryColor) : new THREE.Color(0x000000),
    emissiveIntensity: def.emissiveIntensity ? def.emissiveIntensity * 0.5 : 0,
  });

  const capTop = new THREE.Mesh(capGeo, capMat);
  capTop.position.y = radius * 0.95;
  group.add(capTop);

  const capBottom = new THREE.Mesh(capGeo, capMat);
  capBottom.position.y = -radius * 0.95;
  group.add(capBottom);

  // 4. Outer accent detail for special / legendary balls (floating halo or crystal crown)
  if (
    def.id === 'void' ||
    def.id === 'solar' ||
    def.id === 'galaxy' ||
    def.id === 'neon' ||
    def.id === 'cyber'
  ) {
    const ringGeo = new THREE.TorusGeometry(radius * 1.18, radius * 0.032, 8, 36);
    const ringMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: new THREE.Color(def.accentColor),
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.8,
    });
    const halo = new THREE.Mesh(ringGeo, ringMat);
    halo.rotation.x = Math.PI * 0.38;
    halo.rotation.y = Math.PI * 0.15;
    halo.name = 'ballHalo';
    group.add(halo);
  }

  return group;
}

export function createCoinGroup(value: 1 | 3 | 5 = 1): THREE.Group {
  const group = new THREE.Group();

  const isBonus = value === 5;
  const isLarge = value === 3;
  const scale = isBonus ? 1.4 : isLarge ? 1.28 : 1.0;

  const primaryColor = isBonus ? '#C084FC' : '#FFD45A';
  const emissiveColor = isBonus ? '#8A5CF6' : isLarge ? '#F97316' : '#F59E0B';
  const innerColor = isBonus ? '#FFD45A' : '#FFFBEB';

  // Outer rim
  const bodyGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20);
  bodyGeo.rotateX(Math.PI / 2);
  const goldMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    emissive: emissiveColor,
    emissiveIntensity: isBonus ? 0.55 : isLarge ? 0.38 : 0.28,
    roughness: 0.18,
    metalness: 0.9,
  });
  const body = new THREE.Mesh(bodyGeo, goldMat);
  body.castShadow = false;
  group.add(body);

  // Inner recessed ring
  const ringGeo = new THREE.TorusGeometry(0.24, 0.035, 8, 20);
  const ringMat = new THREE.MeshStandardMaterial({
    color: innerColor,
    emissive: isBonus ? '#FFD45A' : '#000000',
    emissiveIntensity: isBonus ? 0.45 : 0,
    roughness: 0.3,
    metalness: 0.7,
  });
  const ringFront = new THREE.Mesh(ringGeo, ringMat);
  ringFront.position.z = 0.04;
  group.add(ringFront);

  const ringBack = new THREE.Mesh(ringGeo, ringMat);
  ringBack.position.z = -0.04;
  group.add(ringBack);

  if (isLarge || isBonus) {
    const outerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.025, 8, 24),
      ringMat,
    );
    group.add(outerHalo);
  }

  // Center diamond emblem
  const gemGeo = new THREE.OctahedronGeometry(isBonus ? 0.16 : 0.12, 0);
  gemGeo.scale(1, 1, 0.5);
  const gem = new THREE.Mesh(gemGeo, ringMat);
  group.add(gem);

  group.scale.setScalar(scale);
  return group;
}
