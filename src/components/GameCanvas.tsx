import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  BallId,
  CustomLevelDef,
  EffectId,
  GameMode,
  GamePlayState,
  GameSettings,
  GhostRunData,
  GhostSample,
  HudSnapshot,
  LevelDef,
  RunSummary,
  TrailId,
  UpgradeId,
  WorldId,
} from '../types/game';
import { WORLD_MAP } from '../data/worlds';
import { EFFECTS, TRAILS, UPGRADES } from '../data/catalog';
import { attachStudioEnvironment, createSkyGradientTexture, detectSoftwareWebGL } from '../game/glUtils';
import { createBallGroup, createCoinGroup, setBallTextureAnisotropy } from '../game/ballFactory';
import {
  createHorizonLandmark,
  createLoadingPlatform,
  createWorldDecorProp,
  getTrackBumpTexture,
  getTrackSurfaceTexture,
  setWorldTextureAnisotropy,
} from '../game/worldBuilder';
import {
  buildNextTrackModule,
  generateLevelTrack,
  SeededRng,
  TrackCheckpoint,
  TrackCoin,
  TrackObstacle,
  TrackPowerup,
  TrackSegment,
} from '../game/trackGenerator';
import { compileCustomLevel, validateCustomLevel } from '../game/modularSegments';
import { soundEngine, triggerHaptic } from '../audio/soundEngine';

export interface ActiveRunRequest {
  runKey: number;
  mode: GameMode;
  worldId: WorldId;
  level?: LevelDef;
  customLevel?: CustomLevelDef;
}

interface GameCanvasProps {
  isPlayingScreen: boolean;
  playState: GamePlayState;
  runRequest: ActiveRunRequest;
  equippedBall: BallId;
  equippedTrail: TrailId;
  equippedEffect: EffectId;
  showcaseWorld: WorldId;
  upgrades: Record<UpgradeId, number>;
  settings: GameSettings;
  ghostData: GhostRunData | null;
  manualActivatePowerupRef: React.MutableRefObject<((kind: 'magnet' | 'shield' | 'boost') => void) | null>;
  manualDashRef?: React.MutableRefObject<(() => void) | null>;
  manualJumpRef?: React.MutableRefObject<(() => void) | null>;
  respawnAtCheckpointRef: React.MutableRefObject<(() => void) | null>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onCoinPickup: (amount: number) => void;
  onCheckpointReached: (index: number) => void;
  onRunEnd: (summary: RunSummary) => void;
  onShieldSave: () => void;
  onRunReady: () => void;
  onRunError: (reason: string) => void;
  onStuckRecovered: () => void;
  onLoadProgress?: (progress: number | null) => void;
  onNearMiss?: (bonusScore: number) => void;
  onAirBonus?: (bonusScore: number) => void;
  onHurdleClear?: (bonusScore: number) => void;
  onFeverStart?: () => void;
}

interface SegmentMeshRecord {
  seg: TrackSegment;
  group: THREE.Group;
  deckMat: THREE.MeshStandardMaterial;
  currentCenterX: number;
  currentYOffset: number;
  currentTilt: number;
  fragileTimer: number;
  broken: boolean;
  triggered: boolean;
  bonusActivated: boolean;
}

interface ObstacleMeshRecord {
  obs: TrackObstacle;
  mesh: THREE.Group;
  currentX: number;
  currentY: number;
  currentAngle: number;
  destroyed: boolean;
  nearMissed: boolean;
  hurdleCleared: boolean;
}

interface CoinMeshRecord {
  coin: TrackCoin;
  mesh: THREE.Group;
}

interface PowerupMeshRecord {
  pwr: TrackPowerup;
  mesh: THREE.Group;
}

interface CheckpointMeshRecord {
  cp: TrackCheckpoint;
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _rollAxis = new THREE.Vector3();

export const GameCanvas: React.FC<GameCanvasProps> = ({
  isPlayingScreen,
  playState,
  runRequest,
  equippedBall,
  equippedTrail,
  equippedEffect,
  showcaseWorld,
  upgrades,
  settings,
  ghostData,
  manualActivatePowerupRef,
  manualDashRef,
  manualJumpRef,
  respawnAtCheckpointRef,
  onHudUpdate,
  onCoinPickup,
  onCheckpointReached,
  onRunEnd,
  onShieldSave,
  onRunReady,
  onRunError,
  onStuckRecovered,
  onLoadProgress,
  onNearMiss,
  onAirBonus,
  onHurdleClear,
  onFeverStart,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // Latest props synced to refs so WebGL mount stays permanent without flicker
  const stateRef = useRef({
    isPlayingScreen,
    playState,
    runRequest,
    equippedBall,
    equippedTrail,
    equippedEffect,
    showcaseWorld,
    upgrades,
    settings,
    ghostData,
    onHudUpdate,
    onCoinPickup,
    onCheckpointReached,
    onRunEnd,
    onShieldSave,
    onRunReady,
    onRunError,
    onStuckRecovered,
    onLoadProgress,
    onNearMiss,
    onAirBonus,
    onHurdleClear,
    onFeverStart,
  });
  stateRef.current = {
    isPlayingScreen,
    playState,
    runRequest,
    equippedBall,
    equippedTrail,
    equippedEffect,
    showcaseWorld,
    upgrades,
    settings,
    ghostData,
    onHudUpdate,
    onCoinPickup,
    onCheckpointReached,
    onRunEnd,
    onShieldSave,
    onRunReady,
    onRunError,
    onStuckRecovered,
    onLoadProgress,
    onNearMiss,
    onAirBonus,
    onHurdleClear,
    onFeverStart,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && stateRef.current.settings.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const applyRendererQuality = () => {
      const s = stateRef.current.settings;
      const presetScale =
        s.graphicsPreset === 'low' ? 0.72 : s.graphicsPreset === 'medium' ? 0.88 : 1.0;
      const finalScale = Math.min(1, s.resolutionScale * presetScale);
      const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2) * finalScale;
      renderer.setPixelRatio(Math.max(0.65, maxDpr));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.shadowMap.enabled =
        !isSoftwareGl && s.shadowsEnabled && s.graphicsPreset !== 'low';
    };
    applyRendererQuality();

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    setBallTextureAnisotropy(maxAniso);
    setWorldTextureAnisotropy(maxAniso);

    const scene = new THREE.Scene();
    const envTex = attachStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      260,
    );

    // 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight('#DCEBFF', '#1E293B', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF6E0', 1.45);
    keyLight.position.set(12, 24, 14);
    keyLight.castShadow = !isSoftwareGl;
    const shadowRes = isSoftwareGl ? 512 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 75;
    const d = 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight('#8A5CF6', 0.55);
    rimLight.position.set(-10, 8, -14);
    scene.add(rimLight);

    const ballGlowLight = new THREE.PointLight('#567BFA', 0, 12, 1.5);
    scene.add(ballGlowLight);

    // World root groups
    const showcaseGroup = new THREE.Group();
    const loadingGroup = new THREE.Group();
    const gameGroup = new THREE.Group();
    const fxGroup = new THREE.Group();
    const ambientGroup = new THREE.Group();
    scene.add(showcaseGroup);
    scene.add(loadingGroup);
    scene.add(gameGroup);
    scene.add(fxGroup);
    scene.add(ambientGroup);

    // Active ball & shield visual
    let activeBallMesh: THREE.Group | null = null;
    let currentBallIdLoaded: BallId | null = null;

    const shieldGeo = new THREE.SphereGeometry(0.74, 24, 18);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#567BFA',
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      wireframe: false,
    });
    const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    shieldBubble.visible = false;

    const magnetRingGeo = new THREE.TorusGeometry(0.85, 0.04, 8, 28);
    const magnetRingMat = new THREE.MeshStandardMaterial({
      color: '#FFD45A',
      emissive: '#FFD45A',
      emissiveIntensity: 0.8,
    });
    const magnetRing = new THREE.Mesh(magnetRingGeo, magnetRingMat);
    magnetRing.rotation.x = Math.PI / 2;
    magnetRing.visible = false;

    const dashAuraGeo = new THREE.TorusGeometry(0.68, 0.055, 8, 28);
    const dashAuraMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.72,
    });
    const dashAuraRing = new THREE.Mesh(dashAuraGeo, dashAuraMat);
    dashAuraRing.rotation.x = Math.PI / 2;
    dashAuraRing.visible = false;

    // Contact shadow grounding disc
    const shadowDiscGeo = new THREE.CircleGeometry(0.55, 20);
    shadowDiscGeo.rotateX(-Math.PI / 2);
    const shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);

    // Translucent non-colliding Ghost Run mesh
    const ghostGeo = new THREE.SphereGeometry(0.46, 18, 14);
    const ghostMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.38,
      roughness: 0.2,
      metalness: 0.1,
      depthWrite: false,
    });
    const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    ghostMesh.visible = false;

    const ensureBallLoaded = (ballId: BallId, parent: THREE.Group) => {
      if (currentBallIdLoaded !== ballId || !activeBallMesh) {
        if (activeBallMesh && activeBallMesh.parent) {
          activeBallMesh.parent.remove(activeBallMesh);
        }
        activeBallMesh = createBallGroup(ballId, 0.5, isSoftwareGl);
        currentBallIdLoaded = ballId;
      }
      if (activeBallMesh.parent !== parent) {
        parent.add(activeBallMesh);
      }
      if (shieldBubble.parent !== activeBallMesh) {
        activeBallMesh.add(shieldBubble);
      }
      if (magnetRing.parent !== activeBallMesh) {
        activeBallMesh.add(magnetRing);
      }
      if (dashAuraRing.parent !== activeBallMesh) {
        activeBallMesh.add(dashAuraRing);
      }
    };

    // Showcase pedestal
    const pedestalGeo = new THREE.CylinderGeometry(1.45, 1.85, 0.55, 28);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#17253D',
      roughness: 0.25,
      metalness: 0.65,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.35;
    pedestal.receiveShadow = true;
    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.05, 10, 36),
      new THREE.MeshStandardMaterial({
        color: '#567BFA',
        emissive: '#567BFA',
        emissiveIntensity: 0.85,
      }),
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = -0.08;
    showcaseGroup.add(pedestal, pedRing);

    const disposeObject3D = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
    };

    const showcaseProps: THREE.Group[] = [];
    const loadingDecor: THREE.Group[] = [];
    let loadingPlatform: THREE.Group | null = null;
    let loadingWorldId: WorldId | null = null;
    let currentSkyWorld: WorldId | null = null;
    let skyTex: THREE.CanvasTexture | null = null;
    let horizonLandmark: THREE.Group | null = null;

    // Pooled ambient atmospheric motes per world
    const ambientMoteGeo = new THREE.OctahedronGeometry(0.065, 0);
    const ambientCount = isSoftwareGl ? 9 : 18;
    const ambientMotes: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      rx: number;
      ry: number;
      rz: number;
      speed: number;
    }> = [];
    for (let i = 0; i < ambientCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.55,
      });
      const mesh = new THREE.Mesh(ambientMoteGeo, mat);
      ambientGroup.add(mesh);
      ambientMotes.push({
        mesh,
        mat,
        rx: ((i * 37) % 100) / 100 - 0.5,
        ry: ((i * 53) % 100) / 100,
        rz: ((i * 71) % 100) / 100,
        speed: 0.6 + (i % 4) * 0.25,
      });
    }
    let ambientColorWorld: WorldId | null = null;

    const applyWorldAtmosphere = (worldId: WorldId) => {
      const world = WORLD_MAP[worldId];
      if (currentSkyWorld !== worldId) {
        skyTex?.dispose();
        skyTex = createSkyGradientTexture(world.skyTop, world.skyBottom, worldId);
        scene.background = skyTex;
        scene.fog = new THREE.FogExp2(world.fogColor, world.fogDensity);
        hemiLight.color.set(world.ambientLight);
        keyLight.color.set(world.keyLight);
        currentSkyWorld = worldId;

        if (horizonLandmark) {
          scene.remove(horizonLandmark);
          disposeObject3D(horizonLandmark);
        }
        horizonLandmark = createHorizonLandmark(worldId);
        horizonLandmark.position.set(0, 18, -110);
        scene.add(horizonLandmark);

        // Refresh showcase props
        showcaseProps.forEach((p) => {
          showcaseGroup.remove(p);
          disposeObject3D(p);
        });
        showcaseProps.length = 0;
        for (let i = 0; i < 8; i++) {
          const prop = createWorldDecorProp(worldId, i * 13 + 5);
          const angle = (i / 8) * Math.PI * 2;
          const dist = 6.5 + (i % 3) * 2.4;
          prop.position.set(
            Math.cos(angle) * dist,
            -0.8 + (i % 3) * 1.4,
            Math.sin(angle) * dist - 2,
          );
          prop.scale.setScalar(0.65);
          showcaseGroup.add(prop);
          showcaseProps.push(prop);
        }
      }

      if (ambientColorWorld !== worldId) {
        ambientColorWorld = worldId;
        const cA =
          worldId === 'lava'
            ? '#FF6A1A'
            : worldId === 'ice'
              ? '#E0F2FE'
              : worldId === 'neon'
                ? '#22D3EE'
                : worldId === 'nature'
                  ? '#A3E635'
                  : worldId === 'candy'
                    ? '#FDE047'
                    : worldId === 'desert'
                      ? '#FDE68A'
                      : worldId === 'space'
                        ? '#A5B4FC'
                        : '#FFFFFF';
        const cB = world.edgeColor;
        ambientMotes.forEach((m, idx) => {
          m.mat.color.set(idx % 2 === 0 ? cA : cB);
        });
      }
    };

    const ensureLoadingScene = (worldId: WorldId, ballId: BallId) => {
      applyWorldAtmosphere(worldId);
      if (loadingWorldId !== worldId) {
        loadingWorldId = worldId;
        if (loadingPlatform) {
          loadingGroup.remove(loadingPlatform);
          disposeObject3D(loadingPlatform);
        }
        loadingPlatform = createLoadingPlatform(worldId);
        loadingPlatform.position.set(0, -0.02, 0);
        loadingGroup.add(loadingPlatform);

        loadingDecor.forEach((p) => {
          loadingGroup.remove(p);
          disposeObject3D(p);
        });
        loadingDecor.length = 0;
        for (let i = 0; i < 6; i++) {
          const prop = createWorldDecorProp(worldId, i * 19 + 3);
          const angle = (i / 6) * Math.PI * 2 + 0.35;
          const dist = 7.2 + (i % 2) * 2.6;
          prop.position.set(
            Math.cos(angle) * dist,
            -0.5 + (i % 3) * 1.3,
            Math.sin(angle) * dist - 3.5,
          );
          prop.scale.setScalar(0.62);
          loadingGroup.add(prop);
          loadingDecor.push(prop);
        }
      }
      ensureBallLoaded(ballId, loadingGroup);
      shieldBubble.visible = false;
      magnetRing.visible = false;
    };

    // Particle pool
    const particles: ParticleItem[] = [];
    const particleGeo = new THREE.OctahedronGeometry(0.11, 0);
    const spawnParticles = (
      pos: THREE.Vector3,
      colorA: string,
      colorB: string,
      count: number,
      speed = 4.5,
    ) => {
      const s = stateRef.current.settings;
      if (!s.particlesEnabled || s.reducedEffects || particles.length > 140) return;
      const actualCount = isSoftwareGl ? Math.min(4, count) : count;
      for (let i = 0; i < actualCount; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? colorA : colorB,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.copy(pos);
        fxGroup.add(mesh);
        const angle = Math.random() * Math.PI * 2;
        const up = Math.random() * speed * 0.8 + 1.2;
        const horiz = (Math.random() * 0.8 + 0.3) * speed;
        particles.push({
          mesh,
          vx: Math.cos(angle) * horiz,
          vy: up,
          vz: Math.sin(angle) * horiz,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.3,
        });
      }
    };

    // Trail nodes
    const trailNodes: Array<{ mesh: THREE.Mesh; life: number }> = [];
    const trailGeo = new THREE.SphereGeometry(0.22, 10, 8);
    let trailSpawnAccum = 0;

    // Gameplay world state
    const segRecords: SegmentMeshRecord[] = [];
    const obsRecords: ObstacleMeshRecord[] = [];
    const coinRecords: CoinMeshRecord[] = [];
    const pwrRecords: PowerupMeshRecord[] = [];
    const cpRecords: CheckpointMeshRecord[] = [];
    const decorRecords: THREE.Group[] = [];

    let endlessRng = new SeededRng(4242);
    let endlessNextZ = 0;
    let endlessNextX = 0;
    let endlessNextY = 0;
    let endlessNextId = 100;
    let endlessDiff = 0.2;

    const clearGameWorld = () => {
      segRecords.forEach((r) => {
        gameGroup.remove(r.group);
        disposeObject3D(r.group);
      });
      obsRecords.forEach((r) => {
        gameGroup.remove(r.mesh);
        disposeObject3D(r.mesh);
      });
      coinRecords.forEach((r) => {
        gameGroup.remove(r.mesh);
        disposeObject3D(r.mesh);
      });
      pwrRecords.forEach((r) => {
        gameGroup.remove(r.mesh);
        disposeObject3D(r.mesh);
      });
      cpRecords.forEach((r) => {
        gameGroup.remove(r.group);
        disposeObject3D(r.group);
      });
      decorRecords.forEach((d) => {
        gameGroup.remove(d);
        disposeObject3D(d);
      });
      trailNodes.forEach((t) => {
        fxGroup.remove(t.mesh);
        (t.mesh.material as THREE.Material).dispose();
      });
      particles.forEach((p) => {
        fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      });

      segRecords.length = 0;
      obsRecords.length = 0;
      coinRecords.length = 0;
      pwrRecords.length = 0;
      cpRecords.length = 0;
      decorRecords.length = 0;
      trailNodes.length = 0;
      particles.length = 0;
    };

    const addSegmentVisual = (seg: TrackSegment, worldId: WorldId, isGapEdge = false) => {
      const world = WORLD_MAP[worldId];
      const g = new THREE.Group();
      const dy = seg.yEnd - seg.yStart;
      const slopeLen = Math.hypot(seg.length, dy);
      const slopeAngle = Math.atan2(dy, seg.length);

      const tex = getTrackSurfaceTexture(world, seg.surface);
      const bumpTex = getTrackBumpTexture();
      const isTranslucent =
        seg.surface === 'fragile' || Boolean(seg.isTimed) || Boolean(seg.isBonus);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: isTranslucent ? null : bumpTex,
        bumpScale: 0.032,
        transparent: isTranslucent,
        opacity: seg.isBonus ? 0.25 : seg.surface === 'fragile' ? 0.9 : 1,
        roughness: seg.surface === 'ice' ? 0.14 : seg.surface === 'sticky' ? 0.85 : 0.48,
        metalness: seg.surface === 'boost' || seg.surface === 'magnetic' ? 0.38 : 0.14,
        emissive:
          seg.heatPulse
            ? new THREE.Color('#FF5A1F')
            : seg.triggerAction
              ? new THREE.Color('#38BDF8')
              : seg.surface === 'boost'
                ? new THREE.Color('#52D6A0')
                : seg.surface === 'bouncy'
                  ? new THREE.Color('#FF6577')
                  : seg.surface === 'magnetic'
                    ? new THREE.Color('#8A5CF6')
                    : seg.surface === 'fragile'
                      ? new THREE.Color('#F87171')
                      : new THREE.Color(0x000000),
        emissiveIntensity: seg.surface === 'standard' && !seg.heatPulse && !seg.triggerAction ? 0 : 0.22,
      });

      const deckGeo = new THREE.BoxGeometry(seg.width, 0.55, slopeLen);
      const deck = new THREE.Mesh(deckGeo, bodyMat);
      deck.position.y = -0.275;
      deck.receiveShadow = true;
      g.add(deck);

      // Architectural under-deck spine for solid 3D depth
      if (!isTranslucent) {
        const keelColor = new THREE.Color(world.trackColor).multiplyScalar(0.55);
        const keelMat = new THREE.MeshStandardMaterial({
          color: keelColor,
          roughness: 0.5,
          metalness: 0.4,
        });
        const keel = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(1.0, seg.width * 0.44), 0.36, slopeLen * 0.96),
          keelMat,
        );
        keel.position.y = -0.7;
        g.add(keel);
      }

      // Glowing edge curbs
      const curbMat = new THREE.MeshStandardMaterial({
        color: seg.isFinish ? '#FFD45A' : world.edgeColor,
        emissive: seg.isFinish ? '#FFD45A' : world.edgeColor,
        emissiveIntensity: stateRef.current.settings.glowEnabled ? 0.45 : 0.1,
        roughness: 0.3,
      });
      const curbGeo = new THREE.BoxGeometry(0.18, 0.62, slopeLen);
      const leftCurb = new THREE.Mesh(curbGeo, curbMat);
      leftCurb.position.set(-seg.width / 2 + 0.08, -0.22, 0);
      const rightCurb = new THREE.Mesh(curbGeo, curbMat);
      rightCurb.position.set(seg.width / 2 - 0.08, -0.22, 0);
      g.add(leftCurb, rightCurb);

      if (seg.hasRails) {
        const railMat = new THREE.MeshStandardMaterial({
          color: world.railColor,
          roughness: 0.3,
          metalness: 0.3,
        });
        const railGeo = new THREE.BoxGeometry(0.16, 0.42, slopeLen);
        const rL = new THREE.Mesh(railGeo, railMat);
        rL.position.set(-seg.width / 2 + 0.08, 0.25, 0);
        const rR = new THREE.Mesh(railGeo, railMat);
        rR.position.set(seg.width / 2 - 0.08, 0.25, 0);
        g.add(rL, rR);
      }

      if (isGapEdge && !seg.isFinish) {
        // High-visibility end-of-deck warning strip before jump gaps
        const edgeMat = new THREE.MeshStandardMaterial({
          color: '#FFD45A',
          emissive: '#FF8C1A',
          emissiveIntensity: 0.72,
          roughness: 0.25,
        });
        const endStrip = new THREE.Mesh(
          new THREE.BoxGeometry(seg.width - 0.3, 0.14, 0.36),
          edgeMat,
        );
        endStrip.position.set(0, 0.01, -slopeLen / 2 + 0.18);
        g.add(endStrip);
      }

      if (seg.isFinish) {
        // Upgraded Finish Arch Gate with beacons & spinning trophy ring
        const archMat = new THREE.MeshStandardMaterial({
          color: '#FFD45A',
          emissive: '#F59E0B',
          emissiveIntensity: 0.58,
          roughness: 0.22,
          metalness: 0.72,
        });
        const beaconMat = new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          emissive: '#52D6A0',
          emissiveIntensity: 0.9,
          roughness: 0.15,
        });
        const pillarGeo = new THREE.BoxGeometry(0.48, 3.8, 0.48);
        const pL = new THREE.Mesh(pillarGeo, archMat);
        pL.position.set(-seg.width / 2 + 0.35, 1.9, 0);
        const pR = new THREE.Mesh(pillarGeo, archMat);
        pR.position.set(seg.width / 2 - 0.35, 1.9, 0);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(seg.width, 0.55, 0.55), archMat);
        bar.position.set(0, 3.8, 0);
        const capGeo = new THREE.OctahedronGeometry(0.36, 0);
        const capL = new THREE.Mesh(capGeo, beaconMat);
        capL.position.set(-seg.width / 2 + 0.35, 4.25, 0);
        const capR = new THREE.Mesh(capGeo, beaconMat);
        capR.position.set(seg.width / 2 - 0.35, 4.25, 0);
        const trophyRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.09, 10, 28),
          archMat,
        );
        trophyRing.position.set(0, 2.1, 0);
        trophyRing.name = 'finishTrophyRing';
        g.add(pL, pR, bar, capL, capR, trophyRing);
      }

      g.position.set(
        seg.centerX,
        (seg.yStart + seg.yEnd) * 0.5,
        (seg.zStart + seg.zEnd) * 0.5,
      );
      g.rotation.x = slopeAngle;

      gameGroup.add(g);
      segRecords.push({
        seg,
        group: g,
        deckMat: bodyMat,
        currentCenterX: seg.centerX,
        currentYOffset: 0,
        currentTilt: 0,
        fragileTimer: -1,
        broken: false,
        triggered: false,
        bonusActivated: !seg.isBonus,
      });

      // Side environmental props every ~2 segments
      if (seg.id % 2 === 0 && !seg.isStart && !seg.isFinish) {
        const side = seg.id % 4 === 0 ? -1 : 1;
        const prop = createWorldDecorProp(worldId, seg.id * 17);
        prop.position.set(
          seg.centerX + side * (seg.width / 2 + 6.5 + (seg.id % 3) * 1.8),
          seg.yStart + ((seg.id % 5) - 2) * 0.9,
          (seg.zStart + seg.zEnd) * 0.5,
        );
        gameGroup.add(prop);
        decorRecords.push(prop);
      }
    };

    const addObstacleVisual = (obs: TrackObstacle, worldId: WorldId) => {
      const world = WORLD_MAP[worldId];
      const g = new THREE.Group();

      const bodyMat = new THREE.MeshStandardMaterial({
        color: world.obstacleColor,
        roughness: 0.32,
        metalness: 0.35,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: world.obstacleAccent,
        emissive: world.obstacleAccent,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });

      if (obs.type === 'pillar') {
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.width * 0.45, obs.width * 0.52, obs.height, 14),
          bodyMat,
        );
        mesh.position.y = obs.height * 0.5;
        mesh.castShadow = true;
        const cap = new THREE.Mesh(
          new THREE.TorusGeometry(obs.width * 0.46, 0.07, 8, 16),
          accentMat,
        );
        cap.rotation.x = Math.PI / 2;
        cap.position.y = obs.height * 0.78;
        g.add(mesh, cap);
      } else if (obs.type === 'sweeper') {
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.9, 12), accentMat);
        hub.position.y = 0.45;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width, obs.height, obs.depth),
          bodyMat,
        );
        bar.position.y = 0.5;
        bar.castShadow = true;
        g.add(hub, bar);
      } else if (obs.type === 'vertical_gate') {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width, obs.height, obs.depth),
          bodyMat,
        );
        bar.position.y = obs.height * 0.5;
        bar.castShadow = true;
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width + 0.06, 0.2, obs.depth + 0.06),
          accentMat,
        );
        trim.position.y = 0.14;
        g.add(bar, trim);
      } else if (obs.type === 'hurdle') {
        const pylonMat = new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.35,
          metalness: 0.55,
        });
        const warnMat = new THREE.MeshStandardMaterial({
          color: '#FBBF24',
          emissive: '#F59E0B',
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.2,
        });
        const postGeo = new THREE.BoxGeometry(0.28, obs.height + 0.14, obs.depth + 0.16);
        const postL = new THREE.Mesh(postGeo, pylonMat);
        postL.position.set(-obs.width * 0.5 + 0.14, (obs.height + 0.14) * 0.5, 0);
        postL.castShadow = true;
        const postR = new THREE.Mesh(postGeo, pylonMat);
        postR.position.set(obs.width * 0.5 - 0.14, (obs.height + 0.14) * 0.5, 0);
        postR.castShadow = true;

        const baseSkirt = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width - 0.2, obs.height * 0.52, obs.depth * 0.72),
          bodyMat,
        );
        baseSkirt.position.y = obs.height * 0.28;
        baseSkirt.castShadow = true;

        const topBar = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width - 0.08, 0.24, obs.depth + 0.08),
          warnMat,
        );
        topBar.position.y = obs.height - 0.12;
        topBar.castShadow = true;

        const chevronGeo = new THREE.ConeGeometry(0.14, 0.24, 4);
        const chevronL = new THREE.Mesh(chevronGeo, accentMat);
        chevronL.position.set(-obs.width * 0.24, obs.height + 0.16, 0);
        const chevronC = new THREE.Mesh(chevronGeo, warnMat);
        chevronC.position.set(0, obs.height + 0.2, 0);
        const chevronR = new THREE.Mesh(chevronGeo, accentMat);
        chevronR.position.set(obs.width * 0.24, obs.height + 0.16, 0);

        g.add(postL, postR, baseSkirt, topBar, chevronL, chevronC, chevronR);
      } else if (obs.type === 'laser_bar') {
        const emitterMat = new THREE.MeshStandardMaterial({
          color: '#0F172A',
          roughness: 0.28,
          metalness: 0.7,
        });
        const beamMat = new THREE.MeshStandardMaterial({
          color: '#FF4769',
          emissive: '#FF2A55',
          emissiveIntensity: 0.95,
          roughness: 0.15,
        });
        const emitterGeo = new THREE.CylinderGeometry(0.22, 0.28, obs.height + 0.25, 12);
        const emitterL = new THREE.Mesh(emitterGeo, emitterMat);
        emitterL.position.set(-obs.width * 0.5 + 0.18, (obs.height + 0.25) * 0.5, 0);
        const emitterR = new THREE.Mesh(emitterGeo, emitterMat);
        emitterR.position.set(obs.width * 0.5 - 0.18, (obs.height + 0.25) * 0.5, 0);

        const capGeo = new THREE.TorusGeometry(0.22, 0.055, 8, 16);
        const capL = new THREE.Mesh(capGeo, beamMat);
        capL.rotation.x = Math.PI / 2;
        capL.position.set(-obs.width * 0.5 + 0.18, obs.height + 0.05, 0);
        const capR = new THREE.Mesh(capGeo, beamMat);
        capR.rotation.x = Math.PI / 2;
        capR.position.set(obs.width * 0.5 - 0.18, obs.height + 0.05, 0);

        const beamGeo = new THREE.CylinderGeometry(0.11, 0.11, obs.width - 0.28, 12);
        const beamTop = new THREE.Mesh(beamGeo, beamMat);
        beamTop.rotation.z = Math.PI / 2;
        beamTop.position.y = obs.height - 0.12;

        const beamLow = new THREE.Mesh(beamGeo, beamMat);
        beamLow.rotation.z = Math.PI / 2;
        beamLow.position.y = obs.height * 0.42;

        g.add(emitterL, emitterR, capL, capR, beamTop, beamLow);
      } else {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width, obs.height, obs.depth),
          bodyMat,
        );
        box.position.y = obs.height * 0.5;
        box.castShadow = true;
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(obs.width + 0.05, 0.18, obs.depth + 0.05),
          accentMat,
        );
        stripe.position.y = obs.height * 0.72;
        g.add(box, stripe);
      }

      // Accessibility high-visibility beacon marker
      if (stateRef.current.settings.obstacleMarkers) {
        const beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshBasicMaterial({ color: '#FFD45A' }),
        );
        beacon.position.y = obs.height + 0.55;
        g.add(beacon);
      }

      g.position.set(obs.x, obs.y, obs.z);
      gameGroup.add(g);
      obsRecords.push({
        obs,
        mesh: g,
        currentX: obs.x,
        currentY: obs.y,
        currentAngle: 0,
        destroyed: false,
        nearMissed: false,
        hurdleCleared: false,
      });
    };

    const addCoinVisual = (coin: TrackCoin) => {
      const mesh = createCoinGroup(coin.value);
      mesh.position.set(coin.x, coin.y, coin.z);
      gameGroup.add(mesh);
      coinRecords.push({ coin, mesh });
    };

    const addPowerupVisual = (pwr: TrackPowerup) => {
      const g = new THREE.Group();
      const color =
        pwr.kind === 'magnet' ? '#FFD45A' : pwr.kind === 'shield' ? '#38BDF8' : '#52D6A0';
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.4, 0),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.75,
          roughness: 0.15,
          metalness: 0.5,
        }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.045, 8, 24),
        new THREE.MeshBasicMaterial({ color }),
      );
      g.add(core, ring);
      g.position.set(pwr.x, pwr.y, pwr.z);
      gameGroup.add(g);
      pwrRecords.push({ pwr, mesh: g });
    };

    const addCheckpointVisual = (cp: TrackCheckpoint) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: '#567BFA',
        emissive: '#567BFA',
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.6,
      });
      const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.8, 12);
      const pL = new THREE.Mesh(postGeo, mat);
      pL.position.set(-2.3, 1.4, 0);
      const pR = new THREE.Mesh(postGeo, mat);
      pR.position.set(2.3, 1.4, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 0.24), mat);
      bar.position.set(0, 2.8, 0);
      g.add(pL, pR, bar);
      g.position.set(cp.x, cp.y, cp.z);
      gameGroup.add(g);
      cpRecords.push({ cp, group: g, mat });
    };

    // Active run simulation variables
    const ballPos = new THREE.Vector3(0, 0.5, 0);
    let vx = 0;
    let vy = 0;
    let vz = -14;
    let runTime = 0;
    let runScore = 0;
    let runCoins = 0;
    let runShieldHits = 0;
    let runPowerupsCollected = 0;
    let runEnded = false;
    let invulnTimer = 0;

    let magnetTimer = 0;
    let magnetMax = 8;
    let shieldActive = false;
    let shieldTimer = 0;
    let boostTimer = 0;
    let boostMax = 3;
    let boostChainCount = 0;
    let onBoostSurfaceLast = false;
    let dashActiveTimer = 0;
    let dashCooldown = 0;
    const DASH_COOLDOWN_MAX = 4.5;
    let readyMagnet = false;
    let readyShield = false;
    let readyBoost = false;

    const COMBO_MAX_TIMER = 2.2;
    let comboCount = 0;
    let comboTimer = 0;
    let maxCombo = 0;
    let nearMissCount = 0;
    let wasFever = false;
    let wasGroundedPrev = true;
    let airborneDuration = 0;
    let coyoteTimer = 0;
    let jumpBufferTimer = 0;

    const getComboMultiplier = (c: number) =>
      c >= 12 ? 5 : c >= 8 ? 4 : c >= 5 ? 3 : c >= 2 ? 2 : 1;

    let currentRunKey = -1;
    let shakeTimer = 0;
    let lastHudEmit = 0;
    let stuckTimer = 0;
    let customTargetLength = 0;

    // Ghost recording & playback state
    let ghostSamples: GhostSample[] = [];
    let lastGhostSampleTime = -1;
    let activeGhostSamples: GhostSample[] = [];
    let ghostCursor = 0;

    // Auto-scaling quality state
    let slowFrameCount = 0;
    let autoQualityDowngraded = false;

    let savedCheckpoint: {
      x: number;
      y: number;
      z: number;
    } | null = null;
    let checkpointsReachedCount = 0;
    let totalCheckpointsCount = 0;

    // Input state
    let pointerDown = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let pointerStartTime = 0;
    let swipeJumpTriggered = false;
    let dragAccumX = 0;
    let pointerNormX = 0; // -1..1
    let joystickNormX = 0; // -1..1
    let keyLeft = false;
    let keyRight = false;

    const triggerJump = () => {
      if (stateRef.current.playState !== 'playing' || runEnded) return;
      jumpBufferTimer = 0.14;
    };
    if (manualJumpRef) {
      manualJumpRef.current = triggerJump;
    }

    const triggerDash = () => {
      const s = stateRef.current.settings;
      if (stateRef.current.playState !== 'playing' || runEnded) return;
      if (dashCooldown > 0 || dashActiveTimer > 0) return;
      dashActiveTimer = 0.28;
      dashCooldown = DASH_COOLDOWN_MAX;
      soundEngine.play('boost');
      triggerHaptic(s.vibrationEnabled, 24);
      spawnParticles(ballPos, '#38BDF8', '#FFFFFF', 14, 6);
    };
    if (manualDashRef) {
      manualDashRef.current = triggerDash;
    }

    const activatePowerup = (kind: 'magnet' | 'shield' | 'boost') => {
      const upg = stateRef.current.upgrades;
      const s = stateRef.current.settings;
      if (kind === 'magnet' && readyMagnet) {
        readyMagnet = false;
        magnetMax = 6 + upg.magnet * 1.8;
        magnetTimer = magnetMax;
        soundEngine.play('magnet');
        triggerHaptic(s.vibrationEnabled, 18);
        runPowerupsCollected++;
      } else if (kind === 'shield' && readyShield) {
        readyShield = false;
        shieldActive = true;
        shieldTimer = UPGRADES.find((u) => u.id === 'shield')!.values[upg.shield - 1] || 10;
        soundEngine.play('shield');
        triggerHaptic(s.vibrationEnabled, 18);
        runPowerupsCollected++;
      } else if (kind === 'boost' && readyBoost) {
        readyBoost = false;
        boostMax = UPGRADES.find((u) => u.id === 'boost')!.values[upg.boost - 1] || 3;
        boostChainCount = boostTimer > 0 ? 2 : 1;
        boostTimer = boostMax;
        soundEngine.play('boost');
        triggerHaptic(s.vibrationEnabled, 22);
        runPowerupsCollected++;
      }
    };
    manualActivatePowerupRef.current = activatePowerup;

    const respawnAtCheckpoint = () => {
      if (!savedCheckpoint) return;
      const req = stateRef.current.runRequest;
      ballPos.set(savedCheckpoint.x, savedCheckpoint.y + 0.65, savedCheckpoint.z);
      vx = 0;
      vy = 0;
      vz = -(req.level?.baseSpeed || req.customLevel?.baseSpeed || 15.0);
      invulnTimer = 1.6;
      dashActiveTimer = 0;
      dashCooldown = 0;
      boostTimer = 0;
      boostChainCount = 0;
      runEnded = false;
      shakeTimer = 0;
      stuckTimer = 0;
      comboCount = 0;
      comboTimer = 0;
      wasFever = false;
      wasGroundedPrev = true;
      airborneDuration = 0;
      coyoteTimer = 0;
      jumpBufferTimer = 0;

      // Restore fragile bridges
      for (let i = 0; i < segRecords.length; i++) {
        const r = segRecords[i];
        if (r.seg.surface === 'fragile') {
          r.broken = false;
          r.fragileTimer = -1;
          r.group.visible = true;
          r.group.position.x = r.seg.centerX;
          r.group.position.y = (r.seg.yStart + r.seg.yEnd) * 0.5;
          r.deckMat.opacity = 0.9;
        }
      }

      for (let i = 0; i < obsRecords.length; i++) {
        const o = obsRecords[i];
        if (o.destroyed) {
          o.destroyed = false;
          o.mesh.visible = true;
        }
      }

      if (activeBallMesh) {
        activeBallMesh.position.copy(ballPos);
      }
      camera.position.set(
        ballPos.x * 0.75,
        ballPos.y + 3.8,
        ballPos.z + stateRef.current.settings.cameraDistance,
      );
      camera.lookAt(ballPos.x * 0.85, ballPos.y + 0.55, ballPos.z - 8.5);
    };
    respawnAtCheckpointRef.current = respawnAtCheckpoint;

    let disposed = false;

    const nextYieldFrame = () =>
      new Promise<void>((resolve) => {
        if (isSoftwareGl) {
          window.setTimeout(resolve, 16);
        } else {
          requestAnimationFrame(() => resolve());
        }
      });

    const setupRunAsync = async (buildToken: number) => {
      const {
        runRequest: req,
        equippedBall: ballId,
        upgrades: upg,
        settings: s,
        ghostData: gData,
      } = stateRef.current;

      try {
        stateRef.current.onLoadProgress?.(0.15);
        clearGameWorld();

        const startSpd =
          req.mode === 'level' && req.level
            ? req.level.baseSpeed
            : req.mode === 'custom' && req.customLevel
              ? req.customLevel.baseSpeed || 15.0
              : 15.0;

        ballPos.set(0, 0.52, 0);
        vx = 0;
        vy = 0;
        vz = -startSpd;
        runTime = 0;
        runScore = 0;
        runCoins = 0;
        runShieldHits = 0;
        runPowerupsCollected = 0;
        runEnded = false;
        invulnTimer = 0;
        shakeTimer = 0;
        stuckTimer = 0;
        customTargetLength = 0;
        savedCheckpoint = null;
        checkpointsReachedCount = 0;
        totalCheckpointsCount = 0;
        comboCount = 0;
        comboTimer = 0;
        maxCombo = 0;
        nearMissCount = 0;
        wasFever = false;
        wasGroundedPrev = true;
        airborneDuration = 0;
        coyoteTimer = 0;
        jumpBufferTimer = 0;

        ghostSamples = [];
        lastGhostSampleTime = -1;
        activeGhostSamples =
          req.mode === 'level' && gData && gData.samples.length > 1 ? gData.samples : [];
        ghostCursor = 0;

        magnetTimer = 0;
        magnetMax = 6 + upg.magnet * 1.8;
        shieldActive = false;
        shieldTimer = 0;
        boostTimer = 0;
        boostMax = UPGRADES.find((u) => u.id === 'boost')!.values[upg.boost - 1] || 3;
        boostChainCount = 0;
        onBoostSurfaceLast = false;
        dashActiveTimer = 0;
        dashCooldown = 0;

        // Grant 1 starter active charge if upgraded >= Level 2
        readyMagnet = upg.magnet >= 2;
        readyShield = upg.shield >= 2;
        readyBoost = upg.boost >= 2;

        applyWorldAtmosphere(req.worldId);
        getTrackSurfaceTexture(WORLD_MAP[req.worldId], 'standard');

        // Build track data for selected mode
        let pendingSegments: TrackSegment[] = [];
        let pendingObstacles: TrackObstacle[] = [];
        let pendingCoins: TrackCoin[] = [];
        let pendingPowerups: TrackPowerup[] = [];
        let pendingCheckpoints: TrackCheckpoint[] = [];

        if (req.mode === 'level' && req.level) {
          const data = generateLevelTrack(req.level);
          pendingSegments = data.segments;
          pendingObstacles = data.obstacles;
          pendingCoins = data.coins;
          pendingPowerups = data.powerups;
          pendingCheckpoints = data.checkpoints;
          totalCheckpointsCount = data.checkpoints.length;
        } else if (req.mode === 'custom' && req.customLevel) {
          const compiled = compileCustomLevel(req.customLevel);
          pendingSegments = compiled.segments;
          pendingObstacles = compiled.obstacles;
          pendingCoins = compiled.coins;
          pendingCheckpoints = compiled.checkpoints;
          totalCheckpointsCount = compiled.checkpoints.length;
          customTargetLength = Math.max(40, validateCustomLevel(req.customLevel).totalLength);
        } else {
          endlessRng = new SeededRng(Date.now() % 1000000);
          endlessDiff = 0.35;
          pendingSegments.push({
            id: 1,
            zStart: 6,
            zEnd: -16,
            length: 22,
            centerX: 0,
            width: 8.0,
            yStart: 0,
            yEnd: 0,
            surface: 'standard',
            hasRails: true,
            movingAmp: 0,
            movingSpeed: 0,
            movingPhase: 0,
            isStart: true,
          });
          for (let i = 0; i < 4; i++) {
            pendingCoins.push({ id: i + 1, x: 0, y: 0.65, z: -4 - i * 2.5, value: 1, collected: false });
          }
          endlessNextZ = -16;
          endlessNextX = 0;
          endlessNextY = 0;
          endlessNextId = 10;

          for (let c = 0; c < 6; c++) {
            const chunk = buildNextTrackModule({
              rng: endlessRng,
              worldId: req.worldId,
              difficulty: endlessDiff,
              baseWidth: 7.8,
              forceRails: false,
              startZ: endlessNextZ,
              startX: endlessNextX,
              startY: endlessNextY,
              segIdStart: endlessNextId,
              obsIdStart: endlessNextId * 10,
              coinIdStart: endlessNextId * 20,
              pwrIdStart: endlessNextId * 30,
              allowGaps: true,
              allowMoving: true,
              allowAdvanced: true,
            });
            pendingSegments.push(...chunk.segments);
            pendingObstacles.push(...chunk.obstacles);
            pendingCoins.push(...chunk.coins);
            pendingPowerups.push(...chunk.powerups);
            endlessNextZ = chunk.nextZ;
            endlessNextX = chunk.nextX;
            endlessNextY = chunk.nextY;
            endlessNextId += 25;
          }
        }

        await nextYieldFrame();
        if (disposed || currentRunKey !== buildToken) return;

        // Stage 2: Build 3D track decks & world props
        stateRef.current.onLoadProgress?.(0.5);
        for (let i = 0; i < pendingSegments.length; i++) {
          const sg = pendingSegments[i];
          const nextSg = pendingSegments[i + 1];
          const isGapEdge = Boolean(nextSg && nextSg.zStart < sg.zEnd - 0.5);
          addSegmentVisual(sg, req.worldId, isGapEdge);
        }

        await nextYieldFrame();
        if (disposed || currentRunKey !== buildToken) return;

        // Stage 3: Build obstacles, coins, powerups, and checkpoints
        stateRef.current.onLoadProgress?.(0.82);
        pendingObstacles.forEach((o) => addObstacleVisual(o, req.worldId));
        pendingCoins.forEach((c) => addCoinVisual(c));
        pendingPowerups.forEach((p) => addPowerupVisual(p));
        pendingCheckpoints.forEach((cp) => addCheckpointVisual(cp));

        if (segRecords.length === 0) {
          throw new Error('Empty track segments');
        }

        await nextYieldFrame();
        if (disposed || currentRunKey !== buildToken) return;

        // Stage 4: Precompile shaders & position ball/camera
        ensureBallLoaded(ballId, gameGroup);
        activeBallMesh!.position.copy(ballPos);
        activeBallMesh!.rotation.set(0, 0, 0);
        gameGroup.add(contactShadow);

        if (ghostMesh.parent !== gameGroup) {
          gameGroup.add(ghostMesh);
        }
        ghostMesh.visible = req.mode === 'level' && s.ghostEnabled && activeGhostSamples.length > 1;
        if (activeGhostSamples.length > 0) {
          ghostMesh.position.set(
            activeGhostSamples[0].x,
            activeGhostSamples[0].y,
            activeGhostSamples[0].z,
          );
        }

        camera.position.set(0, 4.4, s.cameraDistance);
        camera.lookAt(0, 0.7, -8);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }

        stateRef.current.onHudUpdate({
          distance: 0,
          targetDistance:
            req.mode === 'level'
              ? req.level?.length || 0
              : req.mode === 'custom'
                ? customTargetLength
                : 0,
          coins: 0,
          score: 0,
          speed: Math.abs(vz),
          magnetTimer,
          magnetMax,
          shieldActive,
          shieldTimer,
          boostTimer,
          boostMax,
          boostChainCount,
          dashCooldown,
          dashCooldownMax: DASH_COOLDOWN_MAX,
          dashActiveTimer,
          canActivateBoost: readyBoost,
          canActivateMagnet: readyMagnet,
          canActivateShield: readyShield,
          checkpointIndex: checkpointsReachedCount,
          totalCheckpoints: totalCheckpointsCount,
          ghostActive: Boolean(ghostMesh.visible),
          comboCount: 0,
          comboTimer: 0,
          comboMaxTimer: COMBO_MAX_TIMER,
          comboMultiplier: 1,
          nearMissCount: 0,
          feverActive: false,
          isGrounded: true,
        });

        stateRef.current.onLoadProgress?.(1.0);
        stateRef.current.onRunReady();
      } catch (err) {
        if (disposed || currentRunKey !== buildToken) return;
        runEnded = true;
        stateRef.current.onRunError(err instanceof Error ? err.message : 'Track setup failed');
      }
    };

    const finishRun = (victory: boolean) => {
      if (runEnded) return;
      runEnded = true;
      const { runRequest: req, upgrades: upg, settings: s } = stateRef.current;
      const dist = Math.max(0, Math.floor(-ballPos.z));
      const bonusPct = UPGRADES.find((u) => u.id === 'coinBonus')!.values[upg.coinBonus - 1] || 0;
      const bonusCoins = Math.floor((runCoins * bonusPct) / 100);

      let starsEarned = 0;
      const objectivesMet: [boolean, boolean, boolean] = [false, false, false];
      let rewardCoins = 0;

      if (victory && req.mode === 'level' && req.level) {
        starsEarned = 1;
        objectivesMet[0] = true;
        const target2 = req.level.objectives[1].targetValue;
        const target3 = req.level.objectives[2].targetValue;
        if (runCoins >= target2) {
          starsEarned = 2;
          objectivesMet[1] = true;
        }
        if (runCoins >= target3 && runShieldHits === 0) {
          starsEarned = 3;
          objectivesMet[2] = true;
        }
        rewardCoins = req.level.rewardCoins;
        soundEngine.play('victory');
        triggerHaptic(s.vibrationEnabled, [25, 40, 35]);
      } else if (victory && req.mode === 'custom' && req.customLevel) {
        starsEarned = 3;
        rewardCoins = 15;
        soundEngine.play('victory');
        triggerHaptic(s.vibrationEnabled, [25, 40, 35]);
      } else {
        soundEngine.play('gameover');
        triggerHaptic(s.vibrationEnabled, [40, 30, 50]);
      }

      if (victory && req.mode === 'level') {
        ghostSamples.push({
          t: Number(runTime.toFixed(2)),
          x: Number(ballPos.x.toFixed(2)),
          y: Number(ballPos.y.toFixed(2)),
          z: Number(ballPos.z.toFixed(2)),
        });
      }

      stateRef.current.onRunEnd({
        mode: req.mode,
        levelId: req.level?.id,
        customLevelName: req.customLevel?.name,
        worldId: req.worldId,
        victory,
        distance: dist,
        score: Math.floor(runScore),
        coinsCollected: runCoins,
        bonusCoins,
        rewardCoins,
        durationSeconds: Math.max(1, Math.round(runTime)),
        starsEarned,
        objectivesMet,
        isNewBestDistance: false,
        isNewBestScore: false,
        usedShield: runShieldHits > 0,
        shieldHits: runShieldHits,
        powerupsCollected: runPowerupsCollected,
        hasCheckpoint: savedCheckpoint !== null && (req.mode === 'level' || req.mode === 'custom'),
        maxCombo,
        nearMissCount,
        ghostSamples: victory && req.mode === 'level' ? ghostSamples : undefined,
      });
    };

    // Input handlers on canvas
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      pointerDown = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      pointerStartTime = performance.now();
      swipeJumpTriggered = false;
      const rect = dom.getBoundingClientRect();
      pointerNormX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      dragAccumX += dx;
      const rect = dom.getBoundingClientRect();
      pointerNormX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      joystickNormX = THREE.MathUtils.clamp(joystickNormX + dx / 65, -1, 1);

      if (!swipeJumpTriggered && dy < -36 && performance.now() - pointerStartTime < 260) {
        swipeJumpTriggered = true;
        lastPointerY = e.clientY;
        triggerJump();
      }
    };
    const onPointerUp = () => {
      pointerDown = false;
      joystickNormX = 0;
      swipeJumpTriggered = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (stateRef.current.isPlayingScreen && stateRef.current.playState === 'playing') {
          e.preventDefault();
          triggerJump();
        }
      }
      if (e.key === ' ' || e.key === 'Shift') {
        if (stateRef.current.isPlayingScreen && stateRef.current.playState === 'playing') {
          e.preventDefault();
          triggerDash();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      applyRendererQuality();
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    dom.addEventListener('webglcontextlost', onContextLost);

    // Main loop
    let frameId = 0;
    let lastTime = performance.now();
    let lastRenderTime = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const {
        isPlayingScreen: inPlay,
        playState: pState,
        runRequest: req,
        equippedBall: ballId,
        equippedTrail: trailId,
        equippedEffect: effectId,
        showcaseWorld: scWorld,
        upgrades: upg,
        settings: s,
      } = stateRef.current;

      // FPS limiter check on GPU devices
      const minFrameMs = s.fpsLimit === 30 ? 32 : s.fpsLimit === 60 ? 15.5 : 0;
      if (!isSoftwareGl && minFrameMs > 0 && now - lastRenderTime < minFrameMs * 0.85) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderTime = now;

      if (!inPlay) {
        // Showcase mode
        showcaseGroup.visible = true;
        loadingGroup.visible = false;
        gameGroup.visible = false;
        fxGroup.visible = false;
        ambientGroup.visible = false;

        applyWorldAtmosphere(scWorld);
        ensureBallLoaded(ballId, showcaseGroup);
        shieldBubble.visible = false;
        magnetRing.visible = false;
        dashAuraRing.visible = false;

        ballGlowLight.position.set(0, 0.9, 0.4);
        ballGlowLight.color.set(WORLD_MAP[scWorld].edgeColor);
        ballGlowLight.intensity = s.glowEnabled && !isSoftwareGl ? 1.15 : 0;

        if (horizonLandmark) {
          horizonLandmark.position.set(0, 16, -98);
          horizonLandmark.rotation.y += rawDt * 0.05;
        }

        const tSec = now * 0.001;
        const bob = s.reducedMotion ? 0 : Math.sin(tSec * 2.0) * 0.08;
        activeBallMesh!.position.set(0, 0.55 + bob, 0);
        if (!s.reducedMotion) {
          activeBallMesh!.rotation.y += rawDt * 0.85;
          activeBallMesh!.rotation.x = Math.sin(tSec * 0.6) * 0.14;
        }
        const halo = activeBallMesh!.getObjectByName('ballHalo');
        if (halo && !s.reducedMotion) {
          halo.rotation.z += rawDt * 1.2;
        }

        // Gentle showcase props drift
        if (!s.reducedMotion) {
          showcaseProps.forEach((p, idx) => {
            p.rotation.y += rawDt * 0.18 * (idx % 2 === 0 ? 1 : -1);
            p.position.y += Math.sin(tSec * 1.1 + idx) * rawDt * 0.15;
          });
        }

        const camSway = s.reducedMotion ? 0 : Math.sin(tSec * 0.45) * 0.55;
        camera.fov = THREE.MathUtils.damp(camera.fov, 50, 6, rawDt);
        camera.updateProjectionMatrix();
        camera.position.set(camSway, 2.0, 4.4);
        camera.lookAt(0, 0.45, 0);

        keyLight.position.set(8, 14, 10);
        keyLight.target.position.set(0, 0, 0);
      } else if (pState === 'loading') {
        // Live 3D Animated Loading Scene (§72)
        showcaseGroup.visible = false;
        loadingGroup.visible = true;
        gameGroup.visible = false;
        fxGroup.visible = false;

        if (req.runKey !== currentRunKey) {
          currentRunKey = req.runKey;
          setupRunAsync(req.runKey);
        }

        ensureLoadingScene(req.worldId, ballId);
        dashAuraRing.visible = false;
        ballGlowLight.position.set(0, 0.9, 0.4);
        ballGlowLight.color.set(WORLD_MAP[req.worldId].edgeColor);
        ballGlowLight.intensity = s.glowEnabled && !isSoftwareGl ? 1.15 : 0;
        if (horizonLandmark) {
          horizonLandmark.position.set(0, 18, -105);
          horizonLandmark.rotation.y += rawDt * 0.05;
        }
        const tSec = now * 0.001;
        const bounce = s.reducedMotion ? 0 : Math.abs(Math.sin(tSec * 2.7)) * 0.24;
        activeBallMesh!.position.set(0, 0.52 + bounce, 0);
        if (!s.reducedMotion) {
          activeBallMesh!.rotation.x -= rawDt * 2.1;
          activeBallMesh!.rotation.y += rawDt * 0.65;
        }
        const halo = activeBallMesh!.getObjectByName('ballHalo');
        if (halo && !s.reducedMotion) {
          halo.rotation.z += rawDt * 1.4;
        }
        const orbitRing = loadingPlatform?.getObjectByName('loadingOrbitRing');
        if (orbitRing && !s.reducedMotion) {
          orbitRing.rotation.z += rawDt * 0.8;
        }
        if (!s.reducedMotion) {
          loadingDecor.forEach((p, idx) => {
            p.rotation.y += rawDt * 0.22 * (idx % 2 === 0 ? 1 : -1);
            p.position.y += Math.sin(tSec * 1.15 + idx) * rawDt * 0.16;
          });
        }

        // Ambient world particles on loading backdrop
        const showAmbient = s.particlesEnabled && !s.reducedEffects && !s.reducedMotion;
        ambientGroup.visible = showAmbient;
        if (showAmbient) {
          for (let i = 0; i < ambientMotes.length; i++) {
            const m = ambientMotes[i];
            const fallDir = req.worldId === 'lava' ? 1 : req.worldId === 'ice' ? -1 : 0.2;
            const yPhase = ((tSec * 0.22 * m.speed * fallDir + m.ry) % 1 + 1) % 1;
            m.mesh.position.set(
              m.rx * 11,
              yPhase * 5.2 - 1.2,
              -2.5 - m.rz * 8,
            );
            m.mesh.rotation.y = tSec * m.speed;
          }
        }

        const camSway = s.reducedMotion ? 0 : Math.sin(tSec * 0.55) * 0.38;
        camera.fov = THREE.MathUtils.damp(camera.fov, 52, 6, rawDt);
        camera.updateProjectionMatrix();
        camera.position.set(camSway, 1.85, 4.95);
        camera.lookAt(0, 0.5, 0);

        keyLight.position.set(7, 13, 9);
        keyLight.target.position.set(0, 0.3, 0);
      } else {
        // Gameplay mode
        showcaseGroup.visible = false;
        loadingGroup.visible = false;
        gameGroup.visible = true;
        fxGroup.visible = true;

        if (req.runKey !== currentRunKey) {
          currentRunKey = req.runKey;
          setupRunAsync(req.runKey);
        }

        // Dynamic performance auto-scaling when graphicsPreset === 'auto'
        if (!isSoftwareGl && s.graphicsPreset === 'auto' && !autoQualityDowngraded) {
          if (rawDt > 0.028 && pState === 'playing') {
            slowFrameCount++;
            if (slowFrameCount >= 45) {
              autoQualityDowngraded = true;
              renderer.shadowMap.enabled = false;
              renderer.setPixelRatio(1);
            }
          } else if (slowFrameCount > 0) {
            slowFrameCount = Math.max(0, slowFrameCount - 1);
          }
        }

        if (pState === 'playing' && !runEnded) {
          if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - rawDt);
          if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - rawDt);
          if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - rawDt);
          if (shieldTimer > 0) {
            shieldTimer = Math.max(0, shieldTimer - rawDt);
            if (shieldTimer <= 0) shieldActive = false;
          }
          if (boostTimer > 0) {
            boostTimer = Math.max(0, boostTimer - rawDt);
            if (boostTimer <= 0) boostChainCount = 0;
          }
          if (dashActiveTimer > 0) dashActiveTimer = Math.max(0, dashActiveTimer - rawDt);
          if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - rawDt);
          if (comboTimer > 0) {
            comboTimer = Math.max(0, comboTimer - rawDt);
            if (comboTimer <= 0) {
              comboCount = 0;
              wasFever = false;
            }
          }

          // Fixed physics sub-stepping (120Hz nominal) for framerate-independent control & collisions
          const FIXED_STEP = 1 / 120;
          const steps = Math.max(1, Math.min(6, Math.round(rawDt / FIXED_STEP)));
          const dt = rawDt / steps;

          let activeSeg: SegmentMeshRecord | null = null;
          let groundY = -999;
          let surface: SegmentMeshRecord['seg']['surface'] = 'standard';

          for (let step = 0; step < steps && !runEnded; step++) {
            runTime += dt;

            // NaN / invalid coordinates failsafe
            if (!Number.isFinite(ballPos.x) || !Number.isFinite(ballPos.y) || !Number.isFinite(ballPos.z)) {
              if (savedCheckpoint) {
                ballPos.set(savedCheckpoint.x, savedCheckpoint.y + 0.65, savedCheckpoint.z);
              } else {
                ballPos.set(0, 0.65, 0);
              }
              vx = 0;
              vy = 0;
              vz = -(req.level?.baseSpeed || req.customLevel?.baseSpeed || 14.5);
              invulnTimer = 1.2;
              stateRef.current.onStuckRecovered();
            }

            // Update moving/timed/fragile segments & find ground below ball
            activeSeg = null;
            groundY = -999;

            for (let i = 0; i < segRecords.length; i++) {
              const rec = segRecords[i];
              const seg = rec.seg;
              if (rec.broken) continue;
              if (seg.isBonus && !rec.bonusActivated) continue;

              if (seg.isTimed) {
                const cycle = Math.sin(runTime * 1.9 + (seg.timeOffset || 0));
                const active = cycle > -0.25;
                rec.group.visible = active;
                if (!active) continue;
                rec.deckMat.opacity = cycle < 0.15 ? 0.5 + 0.35 * Math.sin(runTime * 20) : 1.0;
              }

              if (seg.movingAmp > 0) {
                rec.currentCenterX =
                  seg.centerX + Math.sin(runTime * seg.movingSpeed + seg.movingPhase) * seg.movingAmp;
                rec.group.position.x = rec.currentCenterX;
              }

              if (seg.verticalAmp && seg.verticalAmp > 0) {
                rec.currentYOffset =
                  Math.sin(runTime * (seg.verticalSpeed || 1.4) + (seg.verticalPhase || 0)) *
                  seg.verticalAmp;
                rec.group.position.y = (seg.yStart + seg.yEnd) * 0.5 + rec.currentYOffset;
              }

              if (seg.tiltAmp && seg.tiltAmp > 0) {
                rec.currentTilt =
                  Math.sin(runTime * (seg.tiltSpeed || 1.45) + (seg.tiltPhase || 0)) * seg.tiltAmp;
                rec.group.rotation.z = rec.currentTilt;
              }

              if (seg.heatPulse) {
                const pulse = Math.sin(runTime * 2.4) * 0.5 + 0.5;
                rec.deckMat.emissiveIntensity = 0.15 + pulse * 0.45;
              }

              if (seg.surface === 'fragile' && rec.fragileTimer >= 0) {
                rec.fragileTimer += dt;
                rec.group.position.x = rec.seg.centerX + Math.sin(runTime * 55) * 0.08;
                rec.deckMat.opacity = Math.max(0.2, 0.9 - rec.fragileTimer * 1.1);
                if (rec.fragileTimer >= 0.55) {
                  rec.broken = true;
                  rec.group.visible = false;
                  soundEngine.play('bounce');
                  spawnParticles(ballPos, '#F87171', '#FFFFFF', 10, 4.5);
                  continue;
                }
              }

              if (ballPos.z <= seg.zStart + 0.35 && ballPos.z >= seg.zEnd - 0.35) {
                const halfW = seg.width * 0.5 + 0.12;
                if (Math.abs(ballPos.x - rec.currentCenterX) <= halfW) {
                  const progress = THREE.MathUtils.clamp(
                    (seg.zStart - ballPos.z) / Math.max(0.01, seg.length),
                    0,
                    1,
                  );
                  const yAtZ = THREE.MathUtils.lerp(seg.yStart, seg.yEnd, progress) + rec.currentYOffset;
                  if (yAtZ > groundY) {
                    groundY = yAtZ;
                    activeSeg = rec;
                  }
                }
              }
            }

            // Surface & airborne status + coyote-time jump execution + Air-Time landing bonus
            surface = activeSeg?.seg.surface || 'standard';
            const isGrounded = activeSeg !== null && ballPos.y <= groundY + 0.62 && vy <= 1.5;
            coyoteTimer = isGrounded ? 0.12 : Math.max(0, coyoteTimer - dt);
            jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);

            if (jumpBufferTimer > 0 && coyoteTimer > 0) {
              vy = req.worldId === 'space' ? 8.6 : 10.6;
              coyoteTimer = 0;
              jumpBufferTimer = 0;
              soundEngine.play('jump');
              triggerHaptic(s.vibrationEnabled, 14);
              spawnParticles(ballPos, '#FFFFFF', '#567BFA', 8, 4.2);
            }

            if (!isGrounded) {
              airborneDuration += dt;
            } else {
              if (!wasGroundedPrev && airborneDuration >= 0.58) {
                const airPts = 40 * getComboMultiplier(comboCount);
                runScore += airPts;
                spawnParticles(ballPos, '#FFFFFF', '#52D6A0', 8, 3.8);
                stateRef.current.onAirBonus?.(airPts);
              }
              airborneDuration = 0;
            }
            wasGroundedPrev = isGrounded;
            const airMul = isGrounded ? 1.0 : 0.65; // Crisp mid-air steering over hurdles & gaps

            // Triggered shortcut / color-shift pads
            if (isGrounded && activeSeg && activeSeg.seg.triggerAction && !activeSeg.triggered) {
              activeSeg.triggered = true;
              activeSeg.deckMat.emissive.set('#52D6A0');
              activeSeg.deckMat.emissiveIntensity = 0.55;
              soundEngine.play('checkpoint');
              spawnParticles(ballPos, '#52D6A0', '#FFD45A', 12, 5);
              if (activeSeg.seg.triggerGroupId) {
                for (let k = 0; k < segRecords.length; k++) {
                  const target = segRecords[k];
                  if (target.seg.isBonus && target.seg.triggerGroupId === activeSeg.seg.triggerGroupId) {
                    target.bonusActivated = true;
                    target.deckMat.opacity = 1.0;
                    target.deckMat.emissiveIntensity = 0.42;
                  }
                }
              }
            }

            // Double boost chaining when hitting boost surfaces
            const onBoostPadNow = isGrounded && surface === 'boost';
            if (onBoostPadNow && !onBoostSurfaceLast) {
              if (boostTimer > 0 || dashActiveTimer > 0) {
                boostChainCount = 2;
                boostTimer = Math.max(boostTimer, 2.2);
                soundEngine.play('boost');
                spawnParticles(ballPos, '#FFD45A', '#52D6A0', 12, 5.5);
              } else {
                boostChainCount = 1;
                boostTimer = Math.max(boostTimer, 1.35);
              }
            }
            onBoostSurfaceLast = onBoostPadNow;

            // Steering input calculation
            const sensFactor = 0.55 + (s.sensitivityValue / 100) * 1.45;
            const sign = s.invertControls ? -1 : 1;
            let targetVx = 0;

            if (keyLeft) targetVx -= 11.5 * sensFactor * sign * airMul;
            if (keyRight) targetVx += 11.5 * sensFactor * sign * airMul;

            if (s.controlMethod === 'drag') {
              if (Math.abs(dragAccumX) > 0.1) {
                const impulse = (dragAccumX / 16) * sensFactor * sign * airMul;
                vx += impulse;
                dragAccumX = 0;
              }
            } else if (s.controlMethod === 'position' && pointerDown && activeSeg) {
              const desiredX =
                activeSeg.currentCenterX + pointerNormX * (activeSeg.seg.width * 0.45) * sign;
              targetVx += (desiredX - ballPos.x) * 8.5 * sensFactor * airMul;
            } else if (s.controlMethod === 'joystick' && pointerDown) {
              targetVx += joystickNormX * 12.5 * sensFactor * sign * airMul;
            }

            if (isGrounded && activeSeg && surface === 'fragile' && activeSeg.fragileTimer < 0) {
              activeSeg.fragileTimer = 0;
            }

            const inertiaFactor = 0.25 + (s.inertiaValue / 100) * 0.75;
            const worldIceSlide = req.worldId === 'ice' && isGrounded ? 0.65 : 1.0;
            const lateralDamp =
              surface === 'ice' && isGrounded
                ? 1.5
                : surface === 'sticky' && isGrounded
                  ? 19.0
                  : (12.5 - inertiaFactor * 6.5) * worldIceSlide;

            const steerMul = surface === 'sticky' && isGrounded ? 0.65 : 1.0;

            if (keyLeft || keyRight || (s.controlMethod !== 'drag' && pointerDown)) {
              vx = THREE.MathUtils.damp(vx, targetVx * steerMul, lateralDamp, dt);
            } else {
              vx = THREE.MathUtils.damp(vx, 0, lateralDamp * 0.72, dt);
            }

            // Tilting bridge gravity drift
            if (isGrounded && activeSeg && activeSeg.currentTilt !== 0) {
              vx -= Math.sin(activeSeg.currentTilt) * 14.5 * dt;
            }

            // Sky world periodic crosswind on unrailed segments
            if (req.worldId === 'sky' && activeSeg && !activeSeg.seg.hasRails) {
              const windCycle = Math.sin(runTime * 0.72);
              if (Math.abs(windCycle) > 0.78) {
                vx += Math.sign(windCycle) * 2.1 * dt;
              }
            }

            // Assist nudge near unrailed edges
            if (activeSeg && !activeSeg.seg.hasRails && s.assistLevel !== 'off') {
              const halfW = activeSeg.seg.width * 0.5;
              const relX = ballPos.x - activeSeg.currentCenterX;
              const threshold = halfW * 0.72;
              if (Math.abs(relX) > threshold) {
                const strength = s.assistLevel === 'normal' ? 14 : 6.5;
                vx -= Math.sign(relX) * strength * dt;
              }
            }

            // Forward speed + Momentum (downhill acceleration / uphill climb) + Dash + Double Boost
            const baseSpd =
              req.mode === 'level' && req.level
                ? req.level.baseSpeed
                : req.mode === 'custom' && req.customLevel
                  ? req.customLevel.baseSpeed || 15.0
                  : Math.min(29, 15.0 + (-ballPos.z / 75) * 1.3);

            let desiredSpd = baseSpd;
            if (isGrounded && activeSeg) {
              const slope = (activeSeg.seg.yEnd - activeSeg.seg.yStart) / Math.max(0.5, activeSeg.seg.length);
              if (slope < -0.04) desiredSpd *= 1 + Math.min(0.26, Math.abs(slope) * 1.1);
              else if (slope > 0.04 && surface !== 'boost') desiredSpd *= Math.max(0.82, 1 - slope * 0.65);
            }

            if (dashActiveTimer > 0) {
              desiredSpd = Math.min(32, desiredSpd + 11.5);
            } else if (boostTimer > 0) {
              desiredSpd *= boostChainCount >= 2 ? 1.58 : 1.38;
            } else if (surface === 'boost' && isGrounded) {
              desiredSpd *= 1.32;
            } else if (surface === 'slow' && isGrounded) {
              const lavaPulse = activeSeg?.seg.heatPulse ? (Math.sin(runTime * 2.4) > 0.35 ? 0.58 : 0.88) : 0.68;
              desiredSpd *= lavaPulse;
            } else if (surface === 'sticky' && isGrounded) {
              desiredSpd *= 0.72;
            }
            desiredSpd = THREE.MathUtils.clamp(desiredSpd, 8, 32);

            vz = THREE.MathUtils.damp(vz, -desiredSpd, dashActiveTimer > 0 ? 18 : 4.5, dt);

            // Special surface triggers
            if (isGrounded && surface === 'bouncy') {
              vy = 9.4;
              soundEngine.play('bounce');
              triggerHaptic(s.vibrationEnabled, 16);
            }

            // Stuck / stall failsafe
            if (isGrounded && Math.abs(vz) < 1.8 && runTime > 1.0) {
              stuckTimer += dt;
              if (stuckTimer > 1.0) {
                stuckTimer = 0;
                invulnTimer = 1.0;
                vz = -baseSpd;
                vy = 2.5;
                if (activeSeg) {
                  ballPos.x = THREE.MathUtils.lerp(ballPos.x, activeSeg.currentCenterX, 0.5);
                }
                stateRef.current.onStuckRecovered();
              }
            } else {
              stuckTimer = Math.max(0, stuckTimer - dt * 2);
            }

            // Gravity & vertical integration (Space world has lower gravity)
            const gravity = req.worldId === 'space' ? 14.5 : 22.0;
            vy -= gravity * dt;
            ballPos.x += vx * dt;
            ballPos.y += vy * dt;
            ballPos.z += vz * dt;

            // Ground clamping & rails (preserve natural ramp upward takeoff velocity)
            if (activeSeg && ballPos.y <= groundY + 0.5 && ballPos.y >= groundY - 0.85 && vy <= 0) {
              const segDy = activeSeg.seg.yEnd - activeSeg.seg.yStart;
              const slopeRate = segDy / Math.max(0.1, activeSeg.seg.length);
              ballPos.y = groundY + 0.5;
              // Allow ramp climb momentum at exit of upward slope
              vy = slopeRate > 0.05 && ballPos.z <= activeSeg.seg.zEnd + 0.9 ? Math.abs(vz) * slopeRate : 0;

              if (activeSeg.seg.hasRails) {
                const limit = activeSeg.seg.width * 0.5 - 0.55;
                const rel = ballPos.x - activeSeg.currentCenterX;
                if (Math.abs(rel) > limit) {
                  ballPos.x = activeSeg.currentCenterX + Math.sign(rel) * limit;
                  vx = -vx * 0.35;
                }
              }
            }

            // Checkpoints trigger
            for (let i = 0; i < cpRecords.length; i++) {
              const cpRec = cpRecords[i];
              if (cpRec.cp.reached) continue;
              if (ballPos.z <= cpRec.cp.z + 0.85 && Math.abs(ballPos.x - cpRec.cp.x) <= 4.5) {
                cpRec.cp.reached = true;
                cpRec.mat.color.set('#52D6A0');
                cpRec.mat.emissive.set('#52D6A0');
                checkpointsReachedCount++;
                savedCheckpoint = {
                  x: cpRec.cp.x,
                  y: cpRec.cp.y,
                  z: cpRec.cp.z,
                };
                soundEngine.play('checkpoint');
                triggerHaptic(s.vibrationEnabled, [16, 20]);
                spawnParticles(cpRec.group.position, '#52D6A0', '#FFD45A', 12, 5);
                stateRef.current.onCheckpointReached(checkpointsReachedCount);
              }
            }

            // Check finish platform
            if (activeSeg?.seg.isFinish && ballPos.z <= activeSeg.seg.zStart - 3.5) {
              finishRun(true);
              break;
            }

            // Check fall off track
            const fallThreshold = (activeSeg ? groundY : ballPos.y) < -100 ? -4.5 : groundY - 4.2;
            if (ballPos.y < -5.5 || (activeSeg === null && ballPos.y < fallThreshold && vy < -4)) {
              if (shieldActive) {
                shieldActive = false;
                shieldTimer = 0;
                invulnTimer = 1.4;
                runShieldHits++;
                soundEngine.play('shieldBreak');
                triggerHaptic(s.vibrationEnabled, [30, 30]);
                stateRef.current.onShieldSave();

                const nearest =
                  segRecords.find(
                    (r) => ballPos.z <= r.seg.zStart + 2 && ballPos.z >= r.seg.zEnd - 2,
                  ) || segRecords[0];
                if (nearest) {
                  ballPos.x = nearest.currentCenterX;
                  ballPos.y = nearest.seg.yStart + 1.5;
                  vy = 4.2;
                  vx = 0;
                }
              } else {
                soundEngine.play('fall');
                finishRun(false);
                break;
              }
            }

            runScore += Math.abs(vz) * dt * 2.5;

            // Obstacles update & collision per sub-step for frame-rate independence
            for (let i = 0; i < obsRecords.length; i++) {
              const rec = obsRecords[i];
              if (rec.destroyed) continue;
              const obs = rec.obs;
              if (obs.type === 'mover') {
                rec.currentX = obs.x + Math.sin(runTime * obs.moveSpeed + obs.movePhase) * obs.moveAmp;
                rec.mesh.position.x = rec.currentX;
              } else if (obs.type === 'sweeper') {
                rec.currentAngle = runTime * obs.moveSpeed + obs.movePhase;
                rec.mesh.rotation.y = rec.currentAngle;
              } else if (obs.type === 'vertical_gate') {
                rec.currentY =
                  obs.y + (Math.sin(runTime * obs.moveSpeed + obs.movePhase) * 0.5 + 0.5) * obs.moveAmp;
                rec.mesh.position.y = rec.currentY;
              }

              if (Math.abs(ballPos.z - obs.z) > 3.5) continue;

              let hit = false;
              const r = 0.44;
              if (obs.type === 'sweeper') {
                const dx = ballPos.x - obs.x;
                const dz = ballPos.z - obs.z;
                const cos = Math.cos(-rec.currentAngle);
                const sin = Math.sin(-rec.currentAngle);
                const lx = dx * cos - dz * sin;
                const lz = dx * sin + dz * cos;
                if (
                  Math.abs(lx) < obs.width * 0.5 + r &&
                  Math.abs(lz) < obs.depth * 0.5 + r &&
                  ballPos.y - r < rec.currentY + obs.height
                ) {
                  hit = true;
                }
              } else {
                const halfW = obs.width * 0.5 + r;
                const halfD = obs.depth * 0.5 + r;
                if (
                  Math.abs(ballPos.x - rec.currentX) < halfW &&
                  Math.abs(ballPos.z - obs.z) < halfD &&
                  ballPos.y - r < rec.currentY + obs.height &&
                  ballPos.y + r > rec.currentY
                ) {
                  hit = true;
                }
              }

              if (hit && invulnTimer <= 0) {
                // Dash breaks standard blocks/pillars, but sweepers/vertical gates still require dodging or shield!
                if (dashActiveTimer > 0 && (obs.type === 'block' || obs.type === 'pillar')) {
                  rec.destroyed = true;
                  rec.mesh.visible = false;
                  runScore += 60;
                  shakeTimer = 0.16;
                  soundEngine.play('bounce');
                  triggerHaptic(s.vibrationEnabled, 20);
                  spawnParticles(rec.mesh.position, '#38BDF8', '#FFD45A', 14, 6.5);
                } else if (shieldActive) {
                  shieldActive = false;
                  shieldTimer = 0;
                  invulnTimer = 1.3;
                  runShieldHits++;
                  shakeTimer = 0.25;
                  soundEngine.play('shieldBreak');
                  triggerHaptic(s.vibrationEnabled, [30, 35]);
                  spawnParticles(ballPos, '#38BDF8', '#FFFFFF', 14, 6);
                  stateRef.current.onShieldSave();
                } else {
                  shakeTimer = 0.35;
                  spawnParticles(ballPos, '#FF6577', '#FFD45A', 18, 7);
                  finishRun(false);
                  break;
                }
              } else if (
                !hit &&
                !rec.hurdleCleared &&
                !rec.destroyed &&
                (obs.type === 'hurdle' || obs.type === 'laser_bar') &&
                obs.z > ballPos.z + 0.45 &&
                obs.z < ballPos.z + 2.2
              ) {
                if (
                  ballPos.y - r >= rec.currentY + obs.height * 0.85 &&
                  Math.abs(ballPos.x - rec.currentX) <= obs.width * 0.5 + 0.65
                ) {
                  rec.hurdleCleared = true;
                  rec.nearMissed = true;
                  comboCount++;
                  comboTimer = COMBO_MAX_TIMER;
                  maxCombo = Math.max(maxCombo, comboCount);
                  const mul = getComboMultiplier(comboCount);
                  const pts = 50 * mul;
                  runScore += pts;
                  soundEngine.play('nearMiss');
                  triggerHaptic(s.vibrationEnabled, 12);
                  spawnParticles(ballPos, '#FFD45A', '#52D6A0', 10, 4.8);
                  stateRef.current.onHurdleClear?.(pts);
                  if (mul >= 5 && !wasFever) {
                    wasFever = true;
                    soundEngine.play('fever');
                    spawnParticles(ballPos, '#FFD45A', '#FF6577', 16, 6);
                    stateRef.current.onFeverStart?.();
                  }
                }
              } else if (
                !hit &&
                !rec.nearMissed &&
                !rec.destroyed &&
                obs.z > ballPos.z + 0.65 &&
                obs.z < ballPos.z + 2.3
              ) {
                const nearLat =
                  Math.abs(ballPos.x - rec.currentX) < obs.width * 0.5 + 1.25 &&
                  Math.abs(ballPos.y - rec.currentY) < obs.height + 1.1;
                if (nearLat) {
                  rec.nearMissed = true;
                  comboCount++;
                  comboTimer = COMBO_MAX_TIMER;
                  maxCombo = Math.max(maxCombo, comboCount);
                  nearMissCount++;
                  const mul = getComboMultiplier(comboCount);
                  const pts = 35 * mul;
                  runScore += pts;
                  soundEngine.play('nearMiss');
                  triggerHaptic(s.vibrationEnabled, 10);
                  spawnParticles(ballPos, '#38BDF8', '#FFD45A', 8, 4.5);
                  stateRef.current.onNearMiss?.(pts);
                  if (mul >= 5 && !wasFever) {
                    wasFever = true;
                    soundEngine.play('fever');
                    spawnParticles(ballPos, '#FFD45A', '#FF6577', 16, 6);
                    stateRef.current.onFeverStart?.();
                  }
                }
              }
            }
          }

          // Distance & Ghost recording / playback
          const dist = Math.max(0, -ballPos.z);

          if (req.mode === 'level' && !runEnded) {
            if (runTime - lastGhostSampleTime >= 0.12 && ghostSamples.length < 750) {
              lastGhostSampleTime = runTime;
              ghostSamples.push({
                t: Number(runTime.toFixed(2)),
                x: Number(ballPos.x.toFixed(2)),
                y: Number(ballPos.y.toFixed(2)),
                z: Number(ballPos.z.toFixed(2)),
              });
            }

            if (s.ghostEnabled && activeGhostSamples.length > 1) {
              const lastSample = activeGhostSamples[activeGhostSamples.length - 1];
              if (runTime <= lastSample.t) {
                while (
                  ghostCursor < activeGhostSamples.length - 2 &&
                  activeGhostSamples[ghostCursor + 1].t < runTime
                ) {
                  ghostCursor++;
                }
                const a = activeGhostSamples[ghostCursor];
                const b = activeGhostSamples[ghostCursor + 1];
                const span = Math.max(0.001, b.t - a.t);
                const alpha = THREE.MathUtils.clamp((runTime - a.t) / span, 0, 1);
                ghostMesh.position.set(
                  THREE.MathUtils.lerp(a.x, b.x, alpha),
                  THREE.MathUtils.lerp(a.y, b.y, alpha),
                  THREE.MathUtils.lerp(a.z, b.z, alpha),
                );
                ghostMesh.visible = true;
              } else {
                ghostMesh.visible = false;
              }
            } else {
              ghostMesh.visible = false;
            }
          } else {
            ghostMesh.visible = false;
          }

          // Update ball visual rotation (physically accurate rolling)
          if (activeBallMesh) {
            activeBallMesh.position.copy(ballPos);
            _rollAxis.set(vz, 0, -vx);
            const moveSpeed = _rollAxis.length();
            if (moveSpeed > 0.05) {
              _rollAxis.normalize();
              _tmpQuat.setFromAxisAngle(_rollAxis, (moveSpeed * rawDt) / 0.5);
              activeBallMesh.quaternion.premultiply(_tmpQuat);
            }
            shieldBubble.visible = shieldActive || invulnTimer > 0;
            shieldBubble.material.opacity = invulnTimer > 0 ? 0.55 : 0.32;
            magnetRing.visible = magnetTimer > 0 || surface === 'magnetic';
            magnetRing.rotation.z += rawDt * 3.5;

            const isFeverNow = getComboMultiplier(comboCount) >= 5;
            const showDashAura = dashActiveTimer > 0 || boostTimer > 0 || isFeverNow;
            dashAuraRing.visible = showDashAura;
            if (showDashAura) {
              dashAuraMat.color.set(
                dashActiveTimer > 0 ? '#38BDF8' : isFeverNow ? '#FF6577' : '#52D6A0',
              );
              dashAuraRing.rotation.z -= rawDt * 5.5;
              const pulse = 1 + Math.sin(runTime * 16) * 0.08;
              dashAuraRing.scale.setScalar(pulse);
            }

            ballGlowLight.position.set(ballPos.x, ballPos.y + 0.65, ballPos.z);
            ballGlowLight.color.set(
              dashActiveTimer > 0
                ? '#38BDF8'
                : isFeverNow
                  ? '#FF6577'
                  : boostTimer > 0
                    ? '#52D6A0'
                    : WORLD_MAP[req.worldId].edgeColor,
            );
            ballGlowLight.intensity =
              s.glowEnabled && !isSoftwareGl ? (showDashAura ? 2.4 : 1.15) : 0;

            if (activeSeg) {
              contactShadow.visible = true;
              const hDelta = Math.max(0, ballPos.y - (groundY + 0.5));
              contactShadow.position.set(ballPos.x, groundY + 0.03, ballPos.z);
              contactShadow.scale.setScalar(Math.max(0.35, 1 - hDelta * 0.2));
            } else {
              contactShadow.visible = false;
            }
          }

          // Spin finish gate trophy ring if present
          const lastSegRec = segRecords[segRecords.length - 1];
          if (lastSegRec?.seg.isFinish) {
            const trophyRing = lastSegRec.group.getObjectByName('finishTrophyRing');
            if (trophyRing) {
              trophyRing.rotation.y += rawDt * 1.8;
            }
          }

          // Trail particles
          const trailDef = TRAILS.find((tr) => tr.id === trailId) || TRAILS[0];
          if (trailDef.style !== 'none' && s.particlesEnabled && !s.reducedEffects) {
            trailSpawnAccum += rawDt;
            if (trailSpawnAccum >= (isSoftwareGl ? 0.08 : 0.035)) {
              trailSpawnAccum = 0;
              const tMat = new THREE.MeshBasicMaterial({
                color: trailDef.style === 'rainbow'
                  ? new THREE.Color().setHSL((runTime * 0.8) % 1, 0.9, 0.6)
                  : Math.random() > 0.5
                    ? trailDef.colorA
                    : trailDef.colorB,
                transparent: true,
                opacity: 0.72,
              });
              const tMesh = new THREE.Mesh(trailGeo, tMat);
              tMesh.position.set(
                ballPos.x + (Math.random() - 0.5) * 0.25,
                ballPos.y - 0.15,
                ballPos.z + 0.45,
              );
              fxGroup.add(tMesh);
              trailNodes.push({ mesh: tMesh, life: 0 });
            }
          }

          // Coins spin, magnet pull, and pickup
          const magnetRadius =
            magnetTimer > 0
              ? UPGRADES.find((u) => u.id === 'magnet')!.values[upg.magnet - 1] || 4.5
              : surface === 'magnetic'
                ? 5.5
                : 0;
          const effectDef = EFFECTS.find((ef) => ef.id === effectId) || EFFECTS[0];

          for (let i = 0; i < coinRecords.length; i++) {
            const rec = coinRecords[i];
            if (rec.coin.collected) continue;
            rec.mesh.rotation.y += rawDt * 3.0;

            const distSq = _tmpVec.set(
              rec.mesh.position.x - ballPos.x,
              rec.mesh.position.y - ballPos.y,
              rec.mesh.position.z - ballPos.z,
            ).lengthSq();

            if (magnetRadius > 0 && distSq < magnetRadius * magnetRadius) {
              rec.mesh.position.lerp(ballPos, Math.min(1, rawDt * 9.5));
            }

            if (distSq < 1.15 * 1.15) {
              rec.coin.collected = true;
              rec.mesh.visible = false;
              const val = rec.coin.value || 1;
              runCoins += val;
              comboCount++;
              comboTimer = COMBO_MAX_TIMER;
              maxCombo = Math.max(maxCombo, comboCount);
              const mul = getComboMultiplier(comboCount);
              runScore += 25 * val * mul;
              soundEngine.playCoin(comboCount);
              triggerHaptic(s.vibrationEnabled, 8);
              spawnParticles(rec.mesh.position, effectDef.color, effectDef.secondaryColor, 8, 4.2);
              stateRef.current.onCoinPickup(val);
              if (mul >= 5 && !wasFever) {
                wasFever = true;
                soundEngine.play('fever');
                spawnParticles(ballPos, '#FFD45A', '#FF6577', 16, 6);
                stateRef.current.onFeverStart?.();
              }
            }
          }

          // Power-ups spin & pickup
          for (let i = 0; i < pwrRecords.length; i++) {
            const rec = pwrRecords[i];
            if (rec.pwr.collected) continue;
            rec.mesh.rotation.y += rawDt * 2.4;
            rec.mesh.rotation.x += rawDt * 1.2;

            const dSq =
              (rec.mesh.position.x - ballPos.x) ** 2 +
              (rec.mesh.position.y - ballPos.y) ** 2 +
              (rec.mesh.position.z - ballPos.z) ** 2;

            if (dSq < 1.3 * 1.3) {
              rec.pwr.collected = true;
              rec.mesh.visible = false;
              runPowerupsCollected++;
              runScore += 40;

              if (rec.pwr.kind === 'magnet') {
                magnetMax = 6 + upg.magnet * 1.8;
                magnetTimer = magnetMax;
                soundEngine.play('magnet');
                spawnParticles(rec.mesh.position, '#FFD45A', '#FFFFFF', 12, 5);
              } else if (rec.pwr.kind === 'shield') {
                shieldActive = true;
                shieldTimer = UPGRADES.find((u) => u.id === 'shield')!.values[upg.shield - 1] || 10;
                soundEngine.play('shield');
                spawnParticles(rec.mesh.position, '#38BDF8', '#FFFFFF', 12, 5);
              } else {
                boostMax = UPGRADES.find((u) => u.id === 'boost')!.values[upg.boost - 1] || 3;
                boostTimer = boostMax;
                soundEngine.play('boost');
                spawnParticles(rec.mesh.position, '#52D6A0', '#FFFFFF', 12, 5);
              }
              triggerHaptic(s.vibrationEnabled, 18);
            }
          }

          // Endless streaming ahead & cleanup behind
          if (req.mode === 'endless') {
            if (ballPos.z - 115 < endlessNextZ) {
              endlessDiff = Math.min(1.0, 0.35 + (-ballPos.z / 550) * 0.65);
              const width = Math.max(6.4, 8.2 - endlessDiff * 1.6);
              const chunk = buildNextTrackModule({
                rng: endlessRng,
                worldId: req.worldId,
                difficulty: endlessDiff,
                baseWidth: width,
                forceRails: false,
                startZ: endlessNextZ,
                startX: endlessNextX,
                startY: endlessNextY,
                segIdStart: endlessNextId,
                obsIdStart: endlessNextId * 10,
                coinIdStart: endlessNextId * 20,
                pwrIdStart: endlessNextId * 30,
                allowGaps: true,
                allowMoving: true,
                allowAdvanced: true,
              });
              for (let i = 0; i < chunk.segments.length; i++) {
                const sg = chunk.segments[i];
                const nextSg = chunk.segments[i + 1];
                const isGapEdge = Boolean(nextSg && nextSg.zStart < sg.zEnd - 0.5);
                addSegmentVisual(sg, req.worldId, isGapEdge);
              }
              chunk.obstacles.forEach((ob) => addObstacleVisual(ob, req.worldId));
              chunk.coins.forEach((co) => addCoinVisual(co));
              chunk.powerups.forEach((pw) => addPowerupVisual(pw));
              endlessNextZ = chunk.nextZ;
              endlessNextX = chunk.nextX;
              endlessNextY = chunk.nextY;
              endlessNextId += 25;
            }

            // Cull objects far behind ball
            const cullZ = ballPos.z + 28;
            for (let i = segRecords.length - 1; i >= 0; i--) {
              if (segRecords[i].seg.zEnd > cullZ) {
                gameGroup.remove(segRecords[i].group);
                disposeObject3D(segRecords[i].group);
                segRecords.splice(i, 1);
              }
            }
            for (let i = obsRecords.length - 1; i >= 0; i--) {
              if (obsRecords[i].obs.z > cullZ) {
                gameGroup.remove(obsRecords[i].mesh);
                obsRecords.splice(i, 1);
              }
            }
            for (let i = coinRecords.length - 1; i >= 0; i--) {
              if (coinRecords[i].coin.z > cullZ) {
                gameGroup.remove(coinRecords[i].mesh);
                coinRecords.splice(i, 1);
              }
            }
            for (let i = pwrRecords.length - 1; i >= 0; i--) {
              if (pwrRecords[i].pwr.z > cullZ) {
                gameGroup.remove(pwrRecords[i].mesh);
                pwrRecords.splice(i, 1);
              }
            }
          }

          // HUD update throttled (~15Hz)
          if (now - lastHudEmit > 65) {
            lastHudEmit = now;
            stateRef.current.onHudUpdate({
              distance: Math.floor(dist),
              targetDistance:
                req.mode === 'level'
                  ? req.level?.length || 0
                  : req.mode === 'custom'
                    ? customTargetLength
                    : 0,
              coins: runCoins,
              score: Math.floor(runScore),
              speed: Math.abs(vz),
              magnetTimer,
              magnetMax,
              shieldActive,
              shieldTimer,
              boostTimer,
              boostMax,
              boostChainCount,
              dashCooldown,
              dashCooldownMax: DASH_COOLDOWN_MAX,
              dashActiveTimer,
              canActivateBoost: readyBoost,
              canActivateMagnet: readyMagnet,
              canActivateShield: readyShield,
              checkpointIndex: checkpointsReachedCount,
              totalCheckpoints: totalCheckpointsCount,
              ghostActive: Boolean(ghostMesh.visible),
              comboCount,
              comboTimer,
              comboMaxTimer: COMBO_MAX_TIMER,
              comboMultiplier: getComboMultiplier(comboCount),
              nearMissCount,
              feverActive: getComboMultiplier(comboCount) >= 5,
              isGrounded: wasGroundedPrev,
            });
          }
        }

        // Update transient particles & trail (paused when game is paused)
        if (pState === 'playing') {
          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life += rawDt;
            if (p.life >= p.maxLife) {
              fxGroup.remove(p.mesh);
              (p.mesh.material as THREE.Material).dispose();
              particles.splice(i, 1);
              continue;
            }
            p.vy -= 9.5 * rawDt;
            p.mesh.position.x += p.vx * rawDt;
            p.mesh.position.y += p.vy * rawDt;
            p.mesh.position.z += p.vz * rawDt;
            const prog = p.life / p.maxLife;
            (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - prog;
            p.mesh.scale.setScalar(1 - prog * 0.7);
          }

          for (let i = trailNodes.length - 1; i >= 0; i--) {
            const tr = trailNodes[i];
            tr.life += rawDt;
            if (tr.life >= 0.35) {
              fxGroup.remove(tr.mesh);
              (tr.mesh.material as THREE.Material).dispose();
              trailNodes.splice(i, 1);
              continue;
            }
            const p = tr.life / 0.35;
            tr.mesh.scale.setScalar(1 - p * 0.8);
            (tr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - p);
          }
        }

        // Smooth chase camera driven by settings
        const baseFov = s.cameraEffects && !s.reducedMotion ? 62 + Math.min(6, Math.abs(vx) * 0.25) : 62;
        const speedFovAdd =
          dashActiveTimer > 0 && s.cameraEffects
            ? 11
            : boostTimer > 0 && s.cameraEffects
              ? boostChainCount >= 2
                ? 11
                : 8
              : 0;
        const targetFov = baseFov + speedFovAdd;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, rawDt);
        camera.updateProjectionMatrix();

        const shakeX =
          shakeTimer > 0 && !s.reducedMotion ? (Math.random() - 0.5) * 0.25 * (shakeTimer * 3) : 0;
        const shakeY =
          shakeTimer > 0 && !s.reducedMotion ? (Math.random() - 0.5) * 0.22 * (shakeTimer * 3) : 0;

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          ballPos.x * 0.75 + shakeX,
          s.cameraSmoothing,
          rawDt,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          ballPos.y + 3.45 + s.cameraDistance * 0.1 + shakeY,
          Math.max(4, s.cameraSmoothing - 1),
          rawDt,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          ballPos.z + s.cameraDistance,
          12,
          rawDt,
        );

        _tmpVec.set(ballPos.x * 0.85, ballPos.y + 0.55, ballPos.z - 8.5);
        camera.lookAt(_tmpVec);
        if (s.cameraEffects && !s.reducedMotion) {
          camera.rotateZ(THREE.MathUtils.clamp(-vx * 0.004, -0.05, 0.05));
        }

        // Ambient world particles during active run
        const showPlayAmbient = s.particlesEnabled && !s.reducedEffects && !s.reducedMotion;
        ambientGroup.visible = showPlayAmbient;
        if (showPlayAmbient) {
          const tSec = now * 0.001;
          const fallDir = req.worldId === 'lava' ? 1 : req.worldId === 'ice' ? -1 : 0.15;
          for (let i = 0; i < ambientMotes.length; i++) {
            const m = ambientMotes[i];
            const yPhase = ((tSec * 0.25 * m.speed * fallDir + m.ry) % 1 + 1) % 1;
            const zSpan = 26;
            const zRel = ((ballPos.z - (m.rz * zSpan + 4)) % zSpan + zSpan) % zSpan;
            m.mesh.position.set(
              ballPos.x + m.rx * 14,
              ballPos.y - 1.5 + yPhase * 7.5,
              ballPos.z - zRel - 2,
            );
            m.mesh.rotation.y = tSec * m.speed;
          }
        }

        // Move shadow light & horizon landmark with camera/ball
        keyLight.position.set(ballPos.x + 10, ballPos.y + 22, ballPos.z + 10);
        keyLight.target.position.copy(ballPos);
        if (horizonLandmark) {
          horizonLandmark.position.set(
            camera.position.x * 0.42,
            camera.position.y + 18,
            camera.position.z - 125,
          );
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('webglcontextlost', onContextLost);

      clearGameWorld();
      loadingDecor.forEach((p) => {
        loadingGroup.remove(p);
        disposeObject3D(p);
      });
      if (loadingPlatform) {
        loadingGroup.remove(loadingPlatform);
        disposeObject3D(loadingPlatform);
      }
      showcaseProps.forEach((p) => {
        showcaseGroup.remove(p);
        disposeObject3D(p);
      });
      if (horizonLandmark) {
        scene.remove(horizonLandmark);
        disposeObject3D(horizonLandmark);
      }
      scene.remove(ballGlowLight);
      ambientMotes.forEach((m) => m.mat.dispose());
      ambientMoteGeo.dispose();
      envTex.dispose();
      skyTex?.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      shieldGeo.dispose();
      shieldMat.dispose();
      magnetRingGeo.dispose();
      magnetRingMat.dispose();
      dashAuraGeo.dispose();
      dashAuraMat.dispose();
      shadowDiscGeo.dispose();
      shadowDiscMat.dispose();
      ghostGeo.dispose();
      ghostMat.dispose();
      particleGeo.dispose();
      trailGeo.dispose();
      renderer.dispose();
    };
  }, [manualActivatePowerupRef, manualDashRef, respawnAtCheckpointRef]);

  return <div ref={mountRef} className="fixed inset-0 z-0 w-full h-full overflow-hidden" />;
};
