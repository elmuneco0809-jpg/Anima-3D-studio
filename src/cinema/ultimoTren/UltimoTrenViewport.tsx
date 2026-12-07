/**
 * ÚLTIMO TREN A LAS 00:04 — Viewport 3D Cinematográfico y Exportador Universal
 * Pedro Unified Studio · Humanos Low-Poly Realistas + Estación Nocturna + Expreso 00:04
 *
 * - Monta el Andén 04 (Estación Mirador), los rigs realistas low-poly de Elena y Daniel,
 *   el maletín sellado con transferencia dinámica entre Socket_HandR (2-bone IK) y el
 *   Expreso Norte con barrido luminoso dorado y puertas corredizas.
 * - Exportador conectado a Universal Export Engine 2.0 (audio estéreo obligatorio, subtítulos
 *   limpios y validación estricta Hotfix 01.4.1).
 */

import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildStylizedHumanRig,
  type StylizedHumanRig,
} from '../../humanStudio/StylizedHumanBuilder';
import type { HumanLodLevel } from '../../humanStudio/humanTypes';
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
  buildCourierBriefcase,
  buildUltimoTrenStationSet,
  type UltimoTrenSetHandle,
} from './ultimoTrenSet';
import {
  evaluateUltimoTrenScene,
  type EvaluatedUltimoTrenScene,
  type UltimoTrenProject,
} from './ultimoTrenTimeline';

export interface UltimoTrenViewportHandle {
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

export interface UltimoTrenViewportProps {
  project: UltimoTrenProject;
  timeSec: number;
  isPlaying: boolean;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
  onFrameEvaluated?: (frame: EvaluatedUltimoTrenScene) => void;
  onAdvanceTime?: (nextTimeSec: number) => void;
  className?: string;
}

export const UltimoTrenViewport = forwardRef<
  UltimoTrenViewportHandle,
  UltimoTrenViewportProps
>(function UltimoTrenViewport(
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
  const setRef = useRef<UltimoTrenSetHandle | null>(null);
  const elenaRigRef = useRef<StylizedHumanRig | null>(null);
  const danielRigRef = useRef<StylizedHumanRig | null>(null);
  const briefcaseRef = useRef<{ group: THREE.Group; dispose: () => void } | null>(null);
  const briefcaseOwnerRef = useRef<'daniel_hand_r' | 'elena_hand_r' | null>(null);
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

  const renderAtTime = useRef<(tSec: number) => EvaluatedUltimoTrenScene | null>(() => null);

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
    renderer.toneMappingExposure = 1.14;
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
    scene.background = new THREE.Color('#09111f');
    scene.fog = new THREE.FogExp2('#0a1222', 0.026);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.36;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 120);
    camera.position.set(-3.4, 2.2, 4.3);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minDistance = 0.7;
    controls.maxDistance = 16;
    controls.target.set(0, 1.35, -0.2);
    controls.enabled = false;
    controlsRef.current = controls;

    // Night Station Set (Andén 04) + Express Train
    const stationSet = buildUltimoTrenStationSet(enableShadows);
    scene.add(stationSet.root);
    setRef.current = stationSet;

    // Upgraded Realistic Low-Poly Humans (Elena & Daniel) — full detail even on software WebGL
    const lod: HumanLodLevel = 1;
    const elenaProfile = createElenaProfile();
    const danielProfile = createDanielProfile();

    const elenaRig = buildStylizedHumanRig(elenaProfile, {
      lod,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(elenaRig.root);
    elenaRigRef.current = elenaRig;

    const danielRig = buildStylizedHumanRig(danielProfile, {
      lod,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(danielRig.root);
    danielRigRef.current = danielRig;

    // Courier briefcase attached initially to Daniel's right hand socket
    const briefcase = buildCourierBriefcase();
    danielRig.sockets.hand_r.add(briefcase.group);
    briefcaseRef.current = briefcase;
    briefcaseOwnerRef.current = 'daniel_hand_r';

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
      briefcase.group.parent?.remove(briefcase.group);
      briefcase.dispose();
      elenaRig.dispose();
      danielRig.dispose();
      stationSet.dispose();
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
      briefcaseRef.current = null;
      briefcaseOwnerRef.current = null;
    };
  }, []);

  renderAtTime.current = (tSec: number) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const stationSet = setRef.current;
    const elenaRig = elenaRigRef.current;
    const danielRig = danielRigRef.current;
    const briefcase = briefcaseRef.current;
    if (!renderer || !scene || !camera || !stationSet || !elenaRig || !danielRig) return null;

    const {
      project: proj,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    } = propsRef.current;

    const evaluated = evaluateUltimoTrenScene({
      timeSec: tSec,
      project: proj,
      elenaProps: elenaRig.proportions,
      danielProps: danielRig.proportions,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    });

    // Dynamic briefcase socket transfer (Daniel Socket_HandR -> Elena Socket_HandR at t=32.0s)
    if (briefcase && briefcaseOwnerRef.current !== evaluated.briefcaseAttachment) {
      briefcase.group.parent?.remove(briefcase.group);
      if (evaluated.briefcaseAttachment === 'daniel_hand_r') {
        danielRig.sockets.hand_r.add(briefcase.group);
      } else {
        elenaRig.sockets.hand_r.add(briefcase.group);
      }
      briefcaseOwnerRef.current = evaluated.briefcaseAttachment;
    }

    // Apply upgraded realistic low-poly human actors
    const windStrength = proj.rainEnabled ? 0.34 + evaluated.train.speedNorm * 0.45 : 0.16;
    elenaRig.root.position.set(...evaluated.elena.worldPos);
    elenaRig.root.rotation.y = evaluated.elena.worldYaw;
    elenaRig.applyPhysicalActorFrame(evaluated.elena.frame, tSec, windStrength);

    danielRig.root.position.set(...evaluated.daniel.worldPos);
    danielRig.root.rotation.y = evaluated.daniel.worldYaw;
    danielRig.applyPhysicalActorFrame(evaluated.daniel.frame, tSec, windStrength);

    // Update station environment, Express Train, golden headlight sweep, signal & rain
    stationSet.updateDynamicState({
      timeSec: evaluated.timeSec,
      trainX: evaluated.train.xPos,
      headlightIntensity: evaluated.train.headlightIntensity,
      doorsOpenWeight: evaluated.train.doorsOpenWeight,
      signalGreen: evaluated.signalGreen,
      rainEnabled: proj.rainEnabled,
      elenaPos: evaluated.elena.worldPos,
      danielPos: evaluated.daniel.worldPos,
    });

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
        }, 42);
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
          productionKind: 'ultimo_tren',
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
            ctx2d.fillStyle = '#09111f';
            ctx2d.fillRect(0, 0, outW, outH);
            ctx2d.drawImage(renderer.domElement, 0, 0, outW, outH);

            if (propsRef.current.project.letterboxEnabled) {
              const barH = Math.round(outH * 0.08);
              ctx2d.fillStyle = '#000000';
              ctx2d.fillRect(0, 0, outW, barH);
              ctx2d.fillRect(0, outH - barH, outW, barH);
            }

            if (ev && ev.titleCardAlpha > 0.02) {
              ctx2d.save();
              ctx2d.fillStyle = `rgba(5, 9, 18, ${ev.titleCardAlpha * 0.88})`;
              ctx2d.fillRect(0, 0, outW, outH);
              ctx2d.globalAlpha = ev.titleCardAlpha;
              ctx2d.fillStyle = '#f8fafc';
              ctx2d.textAlign = 'center';
              ctx2d.font = `600 ${Math.round(outH * 0.048)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText('ÚLTIMO TREN A LAS 00:04', outW / 2, outH * 0.48);
              ctx2d.fillStyle = '#fbbf24';
              ctx2d.font = `500 ${Math.round(outH * 0.021)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText('PEDRO UNIFIED STUDIO · HUMANOS LOW-POLY REALISTAS', outW / 2, outH * 0.55);
              ctx2d.restore();
            }

            if (ev?.activeSubtitle) {
              const subText = `${ev.activeSubtitle.speaker}: ${ev.activeSubtitle.text}`;
              ctx2d.font = `600 ${Math.round(outH * 0.028)}px system-ui, -apple-system, sans-serif`;
              ctx2d.textAlign = 'center';
              const textW = Math.min(outW * 0.86, ctx2d.measureText(subText).width + 36);
              const boxH = Math.round(outH * 0.068);
              const boxY = outH - Math.round(outH * 0.16);
              ctx2d.fillStyle = 'rgba(5, 10, 18, 0.84)';
              ctx2d.fillRect((outW - textW) / 2, boxY, textW, boxH);
              ctx2d.fillStyle =
                ev.activeSubtitle.characterId === 'elena-adult-f' ? '#fde68a' : '#bae6fd';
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
      data-testid="ultimo-tren-3d-viewport"
      className={`relative h-full w-full overflow-hidden bg-[#09111f] ${className ?? ''}`}
    />
  );
});

export default UltimoTrenViewport;
