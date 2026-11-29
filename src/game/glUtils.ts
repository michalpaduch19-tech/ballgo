import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WorldId } from '../types/game';

let cachedIsSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = false;
    return false;
  }
}

export function attachStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function createSkyGradientTexture(
  topHex: string,
  bottomHex: string,
  worldId?: WorldId,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.56, bottomHex);
  grad.addColorStop(0.76, bottomHex);
  grad.addColorStop(1, topHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon glow band
  const horizonGlow = ctx.createRadialGradient(w * 0.5, h * 0.58, 12, w * 0.5, h * 0.58, w * 0.85);
  horizonGlow.addColorStop(
    0,
    worldId === 'lava'
      ? 'rgba(255, 130, 50, 0.38)'
      : worldId === 'neon'
        ? 'rgba(138, 92, 246, 0.34)'
        : worldId === 'space'
          ? 'rgba(86, 123, 250, 0.28)'
          : 'rgba(255, 255, 255, 0.24)',
  );
  horizonGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, h);

  if (worldId === 'space' || worldId === 'neon') {
    for (let i = 0; i < 95; i++) {
      const sx = (i * 79 + 23) % w;
      const sy = (i * 113 + 17) % (h * 0.72);
      const r = i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.2 : 0.8;
      ctx.fillStyle = i % 7 === 0 ? '#A5F3FC' : '#FFFFFF';
      ctx.globalAlpha = 0.35 + (i % 5) * 0.12;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (worldId === 'ice') {
    const aurora = ctx.createLinearGradient(0, h * 0.12, w, h * 0.42);
    aurora.addColorStop(0, 'rgba(56, 189, 248, 0)');
    aurora.addColorStop(0.45, 'rgba(82, 214, 160, 0.24)');
    aurora.addColorStop(0.75, 'rgba(165, 243, 252, 0.22)');
    aurora.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, h * 0.1, w, h * 0.35);
  } else if (worldId === 'sky' || worldId === 'nature' || worldId === 'candy') {
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 6; i++) {
      const cx = (i * 53 + 28) % w;
      const cy = h * 0.28 + (i % 3) * 44;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
