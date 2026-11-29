import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BallId, TrailId } from '../types/game';
import { TRAILS } from '../data/catalog';
import { attachStudioEnvironment, detectSoftwareWebGL } from '../game/glUtils';
import { createBallGroup } from '../game/ballFactory';

interface BallPreview3DProps {
  ballId: BallId;
  trailId?: TrailId;
  heightClass?: string;
}

export const BallPreview3D: React.FC<BallPreview3DProps> = ({
  ballId,
  trailId = 'none',
  heightClass = 'h-44',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rotOffsetRef = useRef({ x: 0.15, y: 0 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 300, el.clientHeight || 180);

    el.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = attachStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      40,
      (el.clientWidth || 300) / (el.clientHeight || 180),
      0.1,
      50,
    );
    camera.position.set(0, 0.45, 3.1);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#E0ECFF', '#1E293B', 0.9);
    const key = new THREE.DirectionalLight('#FFF7E0', 1.4);
    key.position.set(4, 6, 5);
    scene.add(hemi, key);

    const ballGroup = createBallGroup(ballId, 0.72, isSoftwareGl);
    scene.add(ballGroup);

    // Optional trail ring preview
    const trailDef = TRAILS.find((t) => t.id === trailId);
    let trailRing: THREE.Mesh | null = null;
    if (trailDef && trailDef.style !== 'none') {
      trailRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.035, 8, 36),
        new THREE.MeshStandardMaterial({
          color: trailDef.colorA,
          emissive: trailDef.colorB,
          emissiveIntensity: 0.7,
        }),
      );
      trailRing.rotation.x = Math.PI * 0.44;
      scene.add(trailRing);
    }

    let frameId = 0;
    let last = performance.now();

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!dragRef.current.active) {
        rotOffsetRef.current.y += dt * 0.9;
      }
      ballGroup.rotation.y = rotOffsetRef.current.y;
      ballGroup.rotation.x = rotOffsetRef.current.x;
      if (trailRing) {
        trailRing.rotation.z -= dt * 1.1;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || 300;
      const h = el.clientHeight || 180;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      envTex.dispose();
      renderer.dispose();
    };
  }, [ballId, trailId]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} cursor-grab active:cursor-grabbing touch-none`}
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        rotOffsetRef.current.y += dx * 0.015;
        rotOffsetRef.current.x = Math.max(-1.2, Math.min(1.2, rotOffsetRef.current.x + dy * 0.012));
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    />
  );
};
