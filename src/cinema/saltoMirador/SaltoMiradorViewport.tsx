/**
 * SALTO EN EL MIRADOR — Viewport 3D Cinematográfico y Exportador Universal
 * Pedro Unified Studio · Humanos Estilizados + 8 Acciones Complejas (Parkour · Escalada · Empuje · Lanzamiento · Atrapar IK · Choca 5)
 */

import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildStylizedHumanRig,
  type StylizedHumanRig,
} from '../../humanStudio/StylizedHumanBuilder';
import {
  createDanielProfile,
  createElenaProfile,
} from '../../humanStudio/humanPresets';
import type { VoiceVisemeCue } from '../../audio/voiceEngine';
import type { RenderedMasterMix } from '../../audio/audioMixer';
import type { ScheduledDialogueEntry } from '../../audio/dialogueScheduler';
import {
  buildAutoExportSegments,
  exportUniversalVideo,
} from '../../export/universalExportEngine';
import type {
  ExportAspectRatioId,
  ExportFpsOption,
  ExportModePresetId,
  ExportResolutionId,
  UniversalExportProgressEvent,
  UniversalExportResult,
} from '../../export/universalExportTypes';
import {
  buildSaltoMiradorSet,
  type SaltoMiradorSetHandle,
} from './saltoMiradorSet';
import {
  evaluateSaltoMiradorScene,
  type EvaluatedSaltoMiradorScene,
  type SaltoMiradorProject,
} from './saltoMiradorTimeline';

export interface SaltoMiradorViewportHandle {
  capturePngDataUrl: () => string | null;
  exportRealVideo: (options: {
    startSec: number;
    endSec: number;
    fps: ExportFpsOption;
    mode?: ExportModePresetId;
    resolution?: ExportResolutionId;
    aspectRatio?: ExportAspectRatioId;
    segmented?: boolean;
    masterMix: RenderedMasterMix;
    onProgress: (event: UniversalExportProgressEvent) => void;
    signal?: AbortSignal;
  }) => Promise<UniversalExportResult>;
}

export interface SaltoMiradorViewportProps {
  project: SaltoMiradorProject;
  timeSec: number;
  isPlaying: boolean;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
  onFrameEvaluated?: (frame: EvaluatedSaltoMiradorScene) => void;
  onAdvanceTime?: (nextTimeSec: number) => void;
  className?: string;
}

function createContactShadow(): { mesh: THREE.Mesh; dispose: () => void } {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(28, 22, 34, 0.42)');
    grad.addColorStop(0.58, 'rgba(28, 22, 34, 0.16)');
    grad.addColorStop(1, 'rgba(28, 22, 34, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.CircleGeometry(0.42, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.004;
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

export const SaltoMiradorViewport = forwardRef<
  SaltoMiradorViewportHandle,
  SaltoMiradorViewportProps
>(function SaltoMiradorViewport(
  {
    project,
    timeSec,
    isPlaying,
    visemeMap,
    scheduledDialogues,
    effectiveDurationSec,
    onFrameEvaluated,
    onAdvanceTime,
    className,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const setRef = useRef<SaltoMiradorSetHandle | null>(null);
  const elenaRigRef = useRef<StylizedHumanRig | null>(null);
  const danielRigRef = useRef<StylizedHumanRig | null>(null);
  const elenaShadowRef = useRef<{ mesh: THREE.Mesh; dispose: () => void } | null>(null);
  const danielShadowRef = useRef<{ mesh: THREE.Mesh; dispose: () => void } | null>(null);
  const isSoftwareGlRef = useRef(false);
  const isExportingRef = useRef(false);

  const propsRef = useRef({
    project,
    timeSec,
    isPlaying,
    visemeMap,
    scheduledDialogues,
    effectiveDurationSec,
    onFrameEvaluated,
    onAdvanceTime,
  });
  propsRef.current = {
    project,
    timeSec,
    isPlaying,
    visemeMap,
    scheduledDialogues,
    effectiveDurationSec,
    onFrameEvaluated,
    onAdvanceTime,
  };

  const renderAtTime = useRef<(tSec: number) => EvaluatedSaltoMiradorScene | null>(() => null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 540);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });

    const gl = renderer.getContext();
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
    isSoftwareGlRef.current = isSoftwareGl;

    const maxDpr = isSoftwareGl ? 1 : Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const enableShadows = !isSoftwareGl;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e8b896');
    scene.fog = new THREE.Fog('#e4b596', 14, 48);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.62;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 120);
    camera.position.set(-4.6, 2.55, 5.1);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.5;
    controls.minDistance = 0.7;
    controls.maxDistance = 16;
    controls.target.set(0, 1.35, -0.2);
    controls.enabled = false;
    controlsRef.current = controls;

    // Golden-Hour Rooftop Observatory Set
    const miradorSet = buildSaltoMiradorSet(enableShadows);
    scene.add(miradorSet.root);
    setRef.current = miradorSet;

    // Stylized Low-Poly Redesigned Humans (Elena & Daniel) at LOD 0 for crisp curls, lashes & expressions
    const elenaRig = buildStylizedHumanRig(createElenaProfile(), {
      lod: 0,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(elenaRig.root);
    elenaRigRef.current = elenaRig;

    const danielRig = buildStylizedHumanRig(createDanielProfile(), {
      lod: 0,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(danielRig.root);
    danielRigRef.current = danielRig;

    const elenaShadow = createContactShadow();
    scene.add(elenaShadow.mesh);
    elenaShadowRef.current = elenaShadow;

    const danielShadow = createContactShadow();
    scene.add(danielShadow.mesh);
    danielShadowRef.current = danielShadow;

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const ro = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
      renderAtTime.current(propsRef.current.timeSec);
    });
    ro.observe(container);

    renderAtTime.current(propsRef.current.timeSec);

    return () => {
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      elenaShadow.dispose();
      danielShadow.dispose();
      elenaRig.dispose();
      danielRig.dispose();
      miradorSet.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      setRef.current = null;
      elenaRigRef.current = null;
      danielRigRef.current = null;
      elenaShadowRef.current = null;
      danielShadowRef.current = null;
    };
  }, []);

  const tmpVecA = useRef(new THREE.Vector3());
  const tmpVecB = useRef(new THREE.Vector3());

  renderAtTime.current = (tSec: number) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const miradorSet = setRef.current;
    const elenaRig = elenaRigRef.current;
    const danielRig = danielRigRef.current;
    if (!renderer || !scene || !camera || !miradorSet || !elenaRig || !danielRig) return null;

    const {
      project: proj,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    } = propsRef.current;

    const evaluated = evaluateSaltoMiradorScene({
      timeSec: tSec,
      project: proj,
      elenaProps: elenaRig.proportions,
      danielProps: danielRig.proportions,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    });

    const windStrength = 0.28;
    elenaRig.root.position.set(...evaluated.elena.worldPos);
    elenaRig.root.rotation.y = evaluated.elena.worldYaw;
    elenaRig.applyPhysicalActorFrame(evaluated.elena.frame, tSec, windStrength);

    danielRig.root.position.set(...evaluated.daniel.worldPos);
    danielRig.root.rotation.y = evaluated.daniel.worldYaw;
    danielRig.applyPhysicalActorFrame(evaluated.daniel.frame, tSec, windStrength);

    // Update contact shadows with subtle jump scale modulation
    if (elenaShadowRef.current) {
      const liftE = Math.max(
        0,
        evaluated.elena.worldPos[1] + (evaluated.elena.frame.pelvisPos[1] - elenaRig.proportions.hipY)
      );
      const scE = Math.max(0.52, 1 - liftE * 0.42);
      elenaShadowRef.current.mesh.position.set(
        evaluated.elena.worldPos[0],
        evaluated.elena.worldPos[1] > 0.35 ? 0.564 : 0.004,
        evaluated.elena.worldPos[2]
      );
      elenaShadowRef.current.mesh.scale.set(scE, scE, scE);
    }
    if (danielShadowRef.current) {
      const liftD = Math.max(
        0,
        evaluated.daniel.worldPos[1] + (evaluated.daniel.frame.pelvisPos[1] - danielRig.proportions.hipY)
      );
      const scD = Math.max(0.5, 1 - liftD * 0.44);
      danielShadowRef.current.mesh.position.set(
        evaluated.daniel.worldPos[0],
        0.004,
        evaluated.daniel.worldPos[2]
      );
      danielShadowRef.current.mesh.scale.set(scD, scD, scD);
    }

    // Update dynamic rooftop set (movable relay console + spinning Solar Beacon)
    miradorSet.updateDynamicState({
      relayConsoleX: evaluated.relayConsoleX,
      beaconIgnition: evaluated.beaconIgnition,
      beaconRingAngleRad: evaluated.beaconRingAngleRad,
      goldenRaysEnabled: proj.goldenRaysEnabled,
    });

    // Update Solar Power Core world position cleanly across pedestal -> Elena hand -> parabolic flight -> Daniel catch -> Beacon socket!
    elenaRig.root.updateMatrixWorld(true);
    danielRig.root.updateMatrixWorld(true);
    const core = miradorSet.powerCore;
    const pc = evaluated.powerCore;
    if (pc.mode === 'platform_pedestal') {
      core.position.set(...pc.worldPos);
      core.rotation.set(0.3, tSec * 1.4, 0);
      core.scale.setScalar(1.0);
    } else if (pc.mode === 'elena_hand_r') {
      elenaRig.sockets.hand_r.getWorldPosition(tmpVecA.current);
      core.position.copy(tmpVecA.current);
      core.rotation.set(0.2, tSec * 2.2, 0);
      core.scale.setScalar(0.92);
    } else if (pc.mode === 'flying') {
      core.position.set(...pc.worldPos);
      core.rotation.set(pc.spinRad * 0.4, pc.spinRad, pc.spinRad * 0.25);
      core.scale.setScalar(1.06);
    } else if (pc.mode === 'daniel_hands') {
      danielRig.sockets.hand_l.getWorldPosition(tmpVecA.current);
      danielRig.sockets.hand_r.getWorldPosition(tmpVecB.current);
      core.position.copy(tmpVecA.current).add(tmpVecB.current).multiplyScalar(0.5);
      core.rotation.set(0.2, tSec * 2.6, 0);
      core.scale.setScalar(0.94);
    } else {
      core.position.set(...pc.worldPos);
      core.rotation.set(0, tSec * 3.8, tSec * 1.2);
      core.scale.setScalar(1.0 + pc.pulse * 0.16);
    }

    if (controls) {
      controls.enabled = evaluated.camera.isManual;
    }
    if (!evaluated.camera.isManual) {
      camera.position.set(...evaluated.camera.position);
      if (Math.abs(camera.fov - evaluated.camera.fov) > 0.1) {
        camera.fov = evaluated.camera.fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(...evaluated.camera.target);
    } else if (controls) {
      controls.update();
    }

    renderer.render(scene, camera);
    propsRef.current.onFrameEvaluated?.(evaluated);
    return evaluated;
  };

  useEffect(() => {
    renderAtTime.current(timeSec);
  }, [timeSec, project, visemeMap]);

  // Software-WebGL-safe playback loop (afterDraw pacing on SwiftShader)
  useEffect(() => {
    if (!isPlaying) return;
    let cancelled = false;
    let rafId = 0;
    let timeoutId: number | null = null;
    let lastPerf = performance.now();
    let localTime = propsRef.current.timeSec;

    const step = () => {
      if (cancelled) return;
      if (isExportingRef.current) {
        rafId = window.requestAnimationFrame(step);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;
      localTime += dt;
      const totalDur = propsRef.current.effectiveDurationSec ?? propsRef.current.project.durationSec;
      if (localTime >= totalDur) {
        localTime = totalDur;
        renderAtTime.current(localTime);
        propsRef.current.onAdvanceTime?.(localTime);
        return;
      }
      renderAtTime.current(localTime);
      propsRef.current.onAdvanceTime?.(localTime);

      if (isSoftwareGlRef.current) {
        timeoutId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(step);
        }, 44);
      } else {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [isPlaying]);

  useImperativeHandle(
    ref,
    () => ({
      capturePngDataUrl: () => {
        const renderer = rendererRef.current;
        if (!renderer) return null;
        renderAtTime.current(propsRef.current.timeSec);
        return renderer.domElement.toDataURL('image/png');
      },
      exportRealVideo: async ({
        startSec,
        endSec,
        fps,
        mode,
        resolution = '720p',
        aspectRatio = '16:9',
        segmented = false,
        masterMix,
        onProgress,
        signal,
      }) => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) {
          throw new Error('Viewport 3D no inicializado.');
        }

        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevAspect = camera.aspect;
        const prevPixelRatio = renderer.getPixelRatio();
        const totalDur = propsRef.current.effectiveDurationSec ?? propsRef.current.project.durationSec;
        const rangeDur = Math.max(0.5, endSec - startSec);
        const segments =
          segmented && rangeDur > 26
            ? buildAutoExportSegments(rangeDur, 20).map((seg) => ({
                ...seg,
                startSec: Number((startSec + seg.startSec).toFixed(3)),
                endSec: Number((startSec + seg.endSec).toFixed(3)),
              }))
            : undefined;

        return exportUniversalVideo({
          projectId: propsRef.current.project.id,
          projectTitle: propsRef.current.project.title,
          productionKind: 'salto_mirador',
          durationSec: totalDur,
          range: { startSec, endSec },
          mode,
          resolution,
          aspectRatio,
          fps,
          segments,
          masterMix,
          // INF3.0: producción con diálogo/música → audio obligatorio (sin video mudo silencioso)
          requireAudio: true,
          webglCanvas: renderer.domElement,
          signal,
          onProgress,
          beginExport: (outW, outH) => {
            isExportingRef.current = true;
            renderer.setPixelRatio(1);
            renderer.setSize(outW, outH, false);
            camera.aspect = outW / outH;
            camera.updateProjectionMatrix();
          },
          renderFrame: ({ timeSec: curSec, ctx: ctx2d, width: outW, height: outH }) => {
            const ev = renderAtTime.current(curSec);
            ctx2d.fillStyle = '#e8b896';
            ctx2d.fillRect(0, 0, outW, outH);
            ctx2d.drawImage(renderer.domElement, 0, 0, outW, outH);

            if (ev && ev.titleCardAlpha > 0.02) {
              ctx2d.save();
              ctx2d.fillStyle = `rgba(18, 14, 28, ${ev.titleCardAlpha * 0.84})`;
              ctx2d.fillRect(0, 0, outW, outH);
              ctx2d.globalAlpha = ev.titleCardAlpha;
              ctx2d.fillStyle = '#fffbeb';
              ctx2d.textAlign = 'center';
              ctx2d.font = `700 ${Math.round(outH * 0.052)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText('SALTO EN EL MIRADOR', outW / 2, outH * 0.47);
              ctx2d.fillStyle = '#fbbf24';
              ctx2d.font = `600 ${Math.round(outH * 0.022)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText(
                'PEDRO UNIFIED STUDIO · HUMANOS ESTILIZADOS & ANIMACIONES COMPLEJAS',
                outW / 2,
                outH * 0.55
              );
              ctx2d.restore();
            }

            if (ev?.activeSubtitle) {
              const subText = `${ev.activeSubtitle.speaker}: ${ev.activeSubtitle.text}`;
              ctx2d.font = `600 ${Math.round(outH * 0.028)}px system-ui, -apple-system, sans-serif`;
              ctx2d.textAlign = 'center';
              const textW = Math.min(outW * 0.86, ctx2d.measureText(subText).width + 36);
              const boxH = Math.round(outH * 0.068);
              const boxY = outH - Math.round(outH * 0.14);
              ctx2d.fillStyle = 'rgba(15, 23, 42, 0.84)';
              ctx2d.fillRect((outW - textW) / 2, boxY, textW, boxH);
              ctx2d.fillStyle =
                ev.activeSubtitle.characterId === 'elena-adult-f' ? '#f5d0fe' : '#bbf7d0';
              ctx2d.fillText(subText, outW / 2, boxY + Math.round(boxH * 0.66), outW * 0.84);
            }
          },
          endExport: () => {
            isExportingRef.current = false;
            renderer.setPixelRatio(prevPixelRatio);
            renderer.setSize(prevSize.x, prevSize.y, false);
            camera.aspect = prevAspect;
            camera.updateProjectionMatrix();
            renderAtTime.current(propsRef.current.timeSec);
          },
        });
      },
    }),
    []
  );

  return (
    <div
      ref={containerRef}
      data-testid="salto-mirador-3d-viewport"
      className={`relative h-full w-full overflow-hidden bg-[#e8b896] ${className ?? ''}`}
    />
  );
});

export default SaltoMiradorViewport;
