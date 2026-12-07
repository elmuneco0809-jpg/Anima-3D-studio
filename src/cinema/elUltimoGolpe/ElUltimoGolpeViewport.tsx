/**
 * EL ÚLTIMO GOLPE — 3D CINEMATIC VIEWPORT & REAL VIDEO/GLB EXPORTER
 * Pedro Unified Studio
 *
 * Renderizador WebGL optimizado para escritorio y Safari móvil (iPhone 11):
 * - Iluminación cinematográfica cálida/fría + RoomEnvironment + FogExp2 industrial.
 * - Doble actor Human Evolution 2.0 (Mateo y Bruno, o intercambio por Elena/Daniel/Pedro)
 *   con cambio automático de chamarra al quitarla y recogerla, lip-sync silábico, manos y combate.
 * - Utilería dinámica 1:1 sincronizada con World Physics 1.0 y VFX desactivables con pool fijo.
 * - Exportación real de video (MediaRecorder muxing Canvas 3D + Subtítulos + Master Audio WAV)
 *   y exportación GLB real de personajes mediante GLTFExporter.
 */

import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import {
  buildStylizedHumanRig,
  type StylizedHumanRig,
} from '../../humanStudio/StylizedHumanBuilder';
import type { BakedWorldPhysicsTimeline } from '../../physics/worldPhysics';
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
import { WarehouseVfxRenderer } from '../effectsEngine';
import { buildIndustrialWarehouseSet, type WarehouseSetHandle } from './warehouseSetBuilder';
import {
  createWarehousePhysicsBodies,
  EL_ULTIMO_GOLPE_VFX_EVENTS,
  evaluateElUltimoGolpeFrame,
  resolveCastCharacterProfile,
  type ElUltimoGolpeProject,
  type EvaluatedProductionFrame,
} from './elUltimoGolpeProduction';

export type VideoExportResolutionId = ExportResolutionId;

export interface VideoExportResultMetadata {
  blob: Blob;
  mimeType: string;
  extension: string;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  framesRendered: number;
}

export interface ElUltimoGolpeViewportHandle {
  capturePngDataUrl: () => string | null;
  exportActorGlb: (role: 'A' | 'B') => Promise<Blob>;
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

export interface ElUltimoGolpeViewportProps {
  project: ElUltimoGolpeProject;
  timeSec: number;
  isPlaying: boolean;
  bakedPhysics: BakedWorldPhysicsTimeline;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
  onFrameEvaluated?: (frame: EvaluatedProductionFrame) => void;
  onAdvanceTime?: (nextTimeSec: number, activeTimeScale: number) => void;
  className?: string;
}

export const ElUltimoGolpeViewport = forwardRef<
  ElUltimoGolpeViewportHandle,
  ElUltimoGolpeViewportProps
>(function ElUltimoGolpeViewport(
  {
    project,
    timeSec,
    isPlaying,
    bakedPhysics,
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
  const warehouseRef = useRef<WarehouseSetHandle | null>(null);
  const vfxRef = useRef<WarehouseVfxRenderer | null>(null);
  const rigAWithJacketRef = useRef<StylizedHumanRig | null>(null);
  const rigANoJacketRef = useRef<StylizedHumanRig | null>(null);
  const rigBRef = useRef<StylizedHumanRig | null>(null);
  const latestFrameRef = useRef<EvaluatedProductionFrame | null>(null);
  const isSoftwareGlRef = useRef(false);
  const exportingRef = useRef(false);

  const propsRef = useRef({
    project,
    timeSec,
    isPlaying,
    bakedPhysics,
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
    bakedPhysics,
    visemeMap,
    scheduledDialogues,
    effectiveDurationSec,
    onFrameEvaluated,
    onAdvanceTime,
  };

  const renderAtTime = useRef<(tSec: number) => EvaluatedProductionFrame | null>(() => null);

  // Build Three.js scene, lighting, warehouse set & VFX once (or when quality profile changes)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 540);

    const renderer = new THREE.WebGLRenderer({
      antialias: project.qualityProfile !== 'mobile_iphone11',
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: project.qualityProfile === 'mobile_iphone11' ? 'low-power' : 'high-performance',
    });

    // Detect software WebGL (SwiftShader / llvmpipe) to keep rendering crisp & responsive
    const gl = renderer.getContext();
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
    isSoftwareGlRef.current = isSoftwareGl;

    const maxDpr = isSoftwareGl
      ? 1
      : project.qualityProfile === 'mobile_iphone11'
        ? 1.5
        : Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const enableShadows = !isSoftwareGl && project.qualityProfile !== 'mobile_iphone11';
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#23272e');
    scene.fog = new THREE.FogExp2('#292d34', 0.036);
    sceneRef.current = scene;

    // Subtle procedural industrial IBL so metals, skin & fabric have realistic wrap
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    camera.position.set(-0.8, 2.2, 5.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 1.1;
    controls.maxDistance = 12.5;
    controls.target.set(0, 1.2, 0);
    controls.enabled = project.cameraMode === 'libre_manual';
    controlsRef.current = controls;

    // Cinematic warm/cool warehouse 3-point + window shaft lighting
    const hemi = new THREE.HemisphereLight('#b5c9e0', '#4f433a', 0.72);
    scene.add(hemi);

    // Warm golden late-afternoon sun raking through clerestory windows on the left
    const keySun = new THREE.DirectionalLight('#ffd7a1', 2.05);
    keySun.position.set(-7.2, 6.4, 2.8);
    keySun.castShadow = enableShadows;
    if (enableShadows) {
      keySun.shadow.mapSize.set(1024, 1024);
      keySun.shadow.camera.left = -7;
      keySun.shadow.camera.right = 7;
      keySun.shadow.camera.top = 7;
      keySun.shadow.camera.bottom = -7;
      keySun.shadow.camera.near = 1;
      keySun.shadow.camera.far = 22;
      keySun.shadow.bias = -0.0005;
    }
    scene.add(keySun);

    // Cool steel-blue industrial bounce fill from right/front
    const coolFill = new THREE.DirectionalLight('#9abae0', 0.85);
    coolFill.position.set(5.5, 3.6, 5.2);
    scene.add(coolFill);

    // Warm amber rim light from the open exit shutter behind actors
    const exitRim = new THREE.PointLight('#ffcb82', 8.5, 13, 1.6);
    exitRim.position.set(3.4, 2.6, -5.2);
    scene.add(exitRim);

    // Overhead industrial pendant warm pool over center arena
    const centerLamp = new THREE.PointLight('#ffe2b5', 5.2, 11, 1.8);
    centerLamp.position.set(0, 4.3, -0.4);
    scene.add(centerLamp);

    // Build warehouse architectural set + dynamic physics props
    const warehouse = buildIndustrialWarehouseSet({
      dynamicBodyDefs: createWarehousePhysicsBodies(),
      castShadow: enableShadows,
    });
    scene.add(warehouse.root);
    warehouseRef.current = warehouse;

    // Pooled VFX renderer
    const vfx = new WarehouseVfxRenderer(
      project.qualityProfile === 'mobile_iphone11' || isSoftwareGl ? 'mobile' : 'desktop'
    );
    scene.add(vfx.group);
    vfxRef.current = vfx;

    const ro = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      // Durante la exportación el lienzo tiene el tamaño de SALIDA (beginExport); no se toca hasta endExport.
      if (exportingRef.current) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
      renderAtTime.current(propsRef.current.timeSec);
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      controls.dispose();
      warehouse.dispose();
      vfx.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      warehouseRef.current = null;
      vfxRef.current = null;
    };
    // Rebuild renderer/set only when quality profile changes
  }, [project.qualityProfile]);

  // Build / swap Human Evolution 2.0 actors whenever castA, castB, or quality changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const lod = project.qualityProfile === 'mobile_iphone11' ? 1 : 0;
    const castShadow = !isSoftwareGlRef.current && project.qualityProfile !== 'mobile_iphone11';

    // Clean previous rigs
    if (rigAWithJacketRef.current) {
      scene.remove(rigAWithJacketRef.current.root);
      rigAWithJacketRef.current.dispose();
    }
    if (rigANoJacketRef.current) {
      scene.remove(rigANoJacketRef.current.root);
      rigANoJacketRef.current.dispose();
    }
    if (rigBRef.current) {
      scene.remove(rigBRef.current.root);
      rigBRef.current.dispose();
    }

    const profA = resolveCastCharacterProfile(project.castA, { jacketRemoved: false });
    const rigA = buildStylizedHumanRig(profA, { lod, castShadow, outline: false });
    scene.add(rigA.root);
    rigAWithJacketRef.current = rigA;

    // Dedicated jacket-off rig variant when castA is Mateo (instant seamless visual toggle at t=13.4s!)
    let rigANoJacket: StylizedHumanRig | null = null;
    if (project.castA === 'mateo') {
      const profANoJ = resolveCastCharacterProfile('mateo', { jacketRemoved: true });
      rigANoJacket = buildStylizedHumanRig(profANoJ, { lod, castShadow, outline: false });
      rigANoJacket.root.visible = false;
      scene.add(rigANoJacket.root);
    }
    rigANoJacketRef.current = rigANoJacket;

    const profB = resolveCastCharacterProfile(project.castB);
    const rigB = buildStylizedHumanRig(profB, { lod, castShadow, outline: false });
    scene.add(rigB.root);
    rigBRef.current = rigB;

    // Immediately render current frame after cast swap
    renderAtTime.current(propsRef.current.timeSec);

    return () => {
      if (rigAWithJacketRef.current) {
        scene.remove(rigAWithJacketRef.current.root);
        rigAWithJacketRef.current.dispose();
        rigAWithJacketRef.current = null;
      }
      if (rigANoJacketRef.current) {
        scene.remove(rigANoJacketRef.current.root);
        rigANoJacketRef.current.dispose();
        rigANoJacketRef.current = null;
      }
      if (rigBRef.current) {
        scene.remove(rigBRef.current.root);
        rigBRef.current.dispose();
        rigBRef.current = null;
      }
    };
  }, [project.castA, project.castB, project.qualityProfile]);

  // Core deterministic frame evaluator + Three.js render function
  renderAtTime.current = (tSec: number) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const warehouse = warehouseRef.current;
    const vfx = vfxRef.current;
    const rigAWith = rigAWithJacketRef.current;
    const rigANo = rigANoJacketRef.current;
    const rigB = rigBRef.current;
    if (!renderer || !scene || !camera || !warehouse || !vfx || !rigAWith || !rigB) return null;

    const {
      project: proj,
      bakedPhysics: phys,
      visemeMap: vMap,
      scheduledDialogues: sched,
      effectiveDurationSec: effDur,
    } = propsRef.current;
    const evaluated = evaluateElUltimoGolpeFrame({
      timeSec: tSec,
      project: proj,
      propsA: rigAWith.proportions,
      propsB: rigB.proportions,
      bakedPhysics: phys,
      visemeMap: vMap,
      scheduledDialogues: sched,
      effectiveDurationSec: effDur,
    });
    latestFrameRef.current = evaluated;

    // Select jacket-on vs jacket-off rig for Actor A (Mateo)
    const activeRigA = !evaluated.actorA.wearingJacket && rigANo ? rigANo : rigAWith;
    rigAWith.root.visible = activeRigA === rigAWith;
    if (rigANo) rigANo.root.visible = activeRigA === rigANo;

    // Apply Actor A transform, full-body combat frame, facial expression, viseme & progressive hands
    activeRigA.root.position.set(...evaluated.actorA.worldPos);
    activeRigA.root.rotation.y = evaluated.actorA.worldYaw;
    activeRigA.applyPhysicalActorFrame(evaluated.actorA.frame, tSec, 0.25);
    if (evaluated.actorA.frame.leftFingerOverride) {
      activeRigA.hands.left.applyPose(
        evaluated.actorA.frame.leftHandPose,
        evaluated.actorA.frame.leftFingerOverride
      );
    }
    if (evaluated.actorA.frame.rightFingerOverride) {
      activeRigA.hands.right.applyPose(
        evaluated.actorA.frame.rightHandPose,
        evaluated.actorA.frame.rightFingerOverride
      );
    }

    // Apply Actor B
    rigB.root.position.set(...evaluated.actorB.worldPos);
    rigB.root.rotation.y = evaluated.actorB.worldYaw;
    rigB.applyPhysicalActorFrame(evaluated.actorB.frame, tSec, 0.25);
    if (evaluated.actorB.frame.leftFingerOverride) {
      rigB.hands.left.applyPose(
        evaluated.actorB.frame.leftHandPose,
        evaluated.actorB.frame.leftFingerOverride
      );
    }
    if (evaluated.actorB.frame.rightFingerOverride) {
      rigB.hands.right.applyPose(
        evaluated.actorB.frame.rightHandPose,
        evaluated.actorB.frame.rightFingerOverride
      );
    }

    // Update warehouse set, folded jacket on crate & World Physics props
    warehouse.foldedJacketOnCrate.visible = evaluated.foldedJacketOnCrateVisible;
    warehouse.applyPhysicsSnapshot(evaluated.physicsBodies);
    warehouse.updateAtmosphere(tSec);

    // Update camera (director/preset vs manual orbit)
    if (controls) {
      controls.enabled = evaluated.camera.isManual;
    }
    if (!evaluated.camera.isManual) {
      camera.position.set(...evaluated.camera.position);
      if (Math.abs(camera.fov - evaluated.camera.fov) > 0.1) {
        camera.fov = evaluated.camera.fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(
        evaluated.camera.target[0],
        evaluated.camera.target[1],
        evaluated.camera.target[2]
      );
      if (Math.abs(evaluated.vfxState.cameraShakeRollRad) > 0.0001) {
        camera.rotateZ(evaluated.vfxState.cameraShakeRollRad);
      }
    } else if (controls) {
      controls.update();
    }

    // Update VFX pools & subtle exposure pulse
    vfx.update(tSec, proj.effectsConfig, EL_ULTIMO_GOLPE_VFX_EVENTS, camera.position);
    renderer.toneMappingExposure = 1.08 + evaluated.vfxState.exposureDelta;

    // Fog intensity toggleable with atmosphere VFX
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density =
        proj.effectsConfig.enabled && proj.effectsConfig.atmosphereEnabled ? 0.036 : 0.008;
    }

    renderer.render(scene, camera);
    return evaluated;
  };

  // Render immediately whenever paused time, project settings, or physics update
  useEffect(() => {
    const ev = renderAtTime.current(timeSec);
    if (ev && onFrameEvaluated) onFrameEvaluated(ev);
  }, [
    timeSec,
    project.cameraMode,
    project.combatIntensity,
    project.combatExaggeration,
    project.physicsEnabled,
    project.effectsConfig,
    bakedPhysics,
    visemeMap,
  ]);

  // Playback loop (with manual orbit rendering when paused + manual camera, and software-GL pacing!)
  useEffect(() => {
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastClockMs = performance.now();
    let lastHudNotifyMs = 0;

    const scheduleNext = (fn: () => void) => {
      if (disposed) return;
      if (isSoftwareGlRef.current) {
        // Yield generously to browser UI thread on SwiftShader/software WebGL
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(fn);
        }, 28);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;
      if (exportingRef.current) {
        scheduleNext(tick);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - lastClockMs) / 1000));
      lastClockMs = now;

      const cur = propsRef.current;
      const totalDur = Math.max(cur.project.durationSec, cur.effectiveDurationSec ?? cur.project.durationSec);
      if (cur.isPlaying) {
        const prevEval = latestFrameRef.current;
        const tScale = prevEval?.vfxState.activeTimeScale ?? 1.0;
        const nextT = Math.min(totalDur, cur.timeSec + dt * tScale);
        const ev = renderAtTime.current(nextT);
        cur.onAdvanceTime?.(nextT, tScale);
        if (ev && cur.onFrameEvaluated && now - lastHudNotifyMs > 95) {
          lastHudNotifyMs = now;
          cur.onFrameEvaluated(ev);
        }
        scheduleNext(tick);
      } else if (cur.project.cameraMode === 'libre_manual') {
        renderAtTime.current(cur.timeSec);
        scheduleNext(tick);
      }
    };

    if (isPlaying || project.cameraMode === 'libre_manual') {
      scheduleNext(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [isPlaying, project.cameraMode]);

  // Imperative handle: PNG snapshot, GLB character export, and real Audio+Video MediaRecorder export
  useImperativeHandle(ref, () => ({
    capturePngDataUrl: () => {
      renderAtTime.current(propsRef.current.timeSec);
      return rendererRef.current?.domElement.toDataURL('image/png') ?? null;
    },

    exportActorGlb: async (role: 'A' | 'B') => {
      const targetRig =
        role === 'A'
          ? rigAWithJacketRef.current
          : rigBRef.current;
      if (!targetRig) throw new Error('Personaje no cargado en el viewport.');
      const exporter = new GLTFExporter();
      return new Promise<Blob>((resolve, reject) => {
        exporter.parse(
          targetRig.root,
          (result) => {
            if (result instanceof ArrayBuffer) {
              resolve(new Blob([result], { type: 'model/gltf-binary' }));
            } else {
              resolve(new Blob([JSON.stringify(result)], { type: 'application/json' }));
            }
          },
          (err) => reject(err instanceof Error ? err : new Error(String(err))),
          { binary: true }
        );
      });
    },

    exportRealVideo: async ({
      startSec,
      endSec,
      fps,
      mode = 'equilibrado',
      resolution,
      aspectRatio = '16:9',
      segmented,
      masterMix,
      onProgress,
      signal,
    }) => {
      const renderer = rendererRef.current;
      if (!renderer) throw new Error('Viewport 3D no inicializado.');

      const srcCanvas = renderer.domElement;
      const prevPixelRatio = renderer.getPixelRatio();
      const durationSec = Math.max(0.5, endSec - startSec);
      const useSegments = segmented ?? durationSec > 35;
      const segments = useSegments
        ? buildAutoExportSegments(durationSec, 28).map((s) => ({
            ...s,
            startSec: Number((startSec + s.startSec).toFixed(3)),
            endSec: Number(Math.min(endSec, startSec + s.endSec).toFixed(3)),
          }))
        : undefined;

      exportingRef.current = true;
      try {
        return await exportUniversalVideo({
          projectId: propsRef.current.project.id || 'el_ultimo_golpe',
          projectTitle: 'El último golpe',
          productionKind: 'el_ultimo_golpe',
          durationSec,
          range: { startSec, endSec },
          mode,
          resolution,
          aspectRatio,
          fps,
          segments,
          webglCanvas: srcCanvas,
          masterMix,
          // INF3.0: antes una mezcla vacía se convertía en video mudo sin aviso; ahora detiene con AUDIO_REQUIRED
          requireAudio: true,
          // INF3.0 (4K): la escena se dibuja al tamaño de SALIDA (como el resto de producciones). Antes se ampliaba el
          // lienzo de pantalla: un «1080p/4K» con el detalle de la ventana.
          beginExport: (outW, outH) => {
            const cam = cameraRef.current;
            renderer.setPixelRatio(1);
            if (cam) {
              cam.aspect = outW / outH;
              cam.updateProjectionMatrix();
            }
            renderer.setSize(outW, outH, false);
          },
          endExport: () => {
            const cam = cameraRef.current;
            const container = containerRef.current;
            renderer.setPixelRatio(prevPixelRatio);
            const w = Math.max(320, container?.clientWidth ?? 640);
            const h = Math.max(200, container?.clientHeight ?? 360);
            if (cam) {
              cam.aspect = w / h;
              cam.updateProjectionMatrix();
            }
            renderer.setSize(w, h, false);
            renderAtTime.current(propsRef.current.timeSec);
          },
          renderFrame: async ({ timeSec: tSec, ctx, width: outW, height: outH }) => {
            const ev = renderAtTime.current(tSec);

            ctx.fillStyle = '#0f1216';
            ctx.fillRect(0, 0, outW, outH);

            // Cover-fit draw of 3D WebGL frame so 16:9 / 9:16 / 1:1 never distort characters
            const srcW = Math.max(1, srcCanvas.width);
            const srcH = Math.max(1, srcCanvas.height);
            const scale = Math.max(outW / srcW, outH / srcH);
            const drawW = srcW * scale;
            const drawH = srcH * scale;
            const dx = (outW - drawW) * 0.5;
            const dy = (outH - drawH) * 0.5;
            ctx.drawImage(srcCanvas, dx, dy, drawW, drawH);

            if (propsRef.current.project.letterboxEnabled && aspectRatio === '16:9') {
              const barH = Math.round(outH * 0.08);
              ctx.fillStyle = '#07090c';
              ctx.fillRect(0, 0, outW, barH);
              ctx.fillRect(0, outH - barH, outW, barH);
            }

            if (propsRef.current.project.subtitlesEnabled && ev?.activeDialogue) {
              const line = `${ev.activeDialogue.speakerLabel}: «${ev.activeDialogue.text}»`;
              const fontSize = Math.max(14, Math.round(outH * 0.036));
              ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
              ctx.textAlign = 'center';
              const padX = Math.round(outW * 0.024);
              const metrics = ctx.measureText(line);
              const boxW = Math.min(outW - 36, metrics.width + padX * 2);
              const boxH = Math.round(fontSize * 1.95);
              const boxY = outH - Math.round(outH * 0.175);
              ctx.fillStyle = 'rgba(8, 10, 14, 0.84)';
              ctx.fillRect((outW - boxW) * 0.5, boxY, boxW, boxH);
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(line, outW * 0.5, boxY + boxH * 0.68, outW - 52);
            }

            if (ev && ev.fadeToBlackAlpha > 0.01) {
              ctx.fillStyle = `rgba(0, 0, 0, ${ev.fadeToBlackAlpha.toFixed(3)})`;
              ctx.fillRect(0, 0, outW, outH);
            }
          },
          onProgress,
          signal,
        });
      } finally {
        exportingRef.current = false;
        renderAtTime.current(propsRef.current.timeSec);
      }
    },
  }));

  return (
    <div
      ref={containerRef}
      className={className ?? 'relative w-full h-full bg-[#1a1d22] overflow-hidden'}
      data-testid="el-ultimo-golpe-viewport"
    />
  );
});
