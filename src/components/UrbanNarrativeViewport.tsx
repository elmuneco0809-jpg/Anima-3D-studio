import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  UrbanNarrativeStageController,
  exportObject3DToGlb,
  getUrbanPerformanceProfile,
  type BrainVisualModeId,
} from '../../assets/urban';
import {
  evaluateNarrativeTimelineAtTime,
  type EvaluatedNarrativeFrame,
  type ExpressionMixEntry,
  type UrbanNarrativeProject,
} from '../narrative';
import {
  exportNarrativeProjectSegments,
  type NarrativeExportProgress,
  type NarrativeSegmentExportResult,
} from '../video/narrativeExporter';

export interface UrbanNarrativeViewportHandle {
  exportGlbScene: () => Promise<ArrayBuffer>;
  exportVideoSegments: (options: {
    sceneIndices?: number[];
    signal?: AbortSignal;
    onProgress?: (p: NarrativeExportProgress) => void;
    onSegmentComplete?: (seg: NarrativeSegmentExportResult) => void;
  }) => Promise<NarrativeSegmentExportResult[]>;
  resetCameraToActiveScene: () => void;
}

export interface UrbanNarrativeViewportProps {
  project: UrbanNarrativeProject;
  currentTimeSec: number;
  isPlaying: boolean;
  cameraFollowTimeline: boolean;
  brainMode: BrainVisualModeId;
  brainSymbolicVisible: boolean;
  brainHeadTransition: number;
  secondaryExpressionMix: ExpressionMixEntry | null;
  renderMode?: boolean;
  onTimeAdvance: (nextTimeSec: number) => void;
  onPlaybackEnded: () => void;
}

declare global {
  interface Window {
    __PEDRO_NARRATIVE_RENDER__?: {
      setSize: (w: number, h: number) => void;
      seekTo: (timeSec: number) => { sceneId: string; sceneTitle: string; hasTitleCard: boolean };
      renderAt: (timeSec: number, jpegQuality?: number) => string;
      getDuration: () => number;
    };
  }
}

function drawTitleCardOn2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  card: { line1: string; line2: string; line3: string },
  localProgress: number
): void {
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, w, h);

  // Subtle cold atmospheric vignette
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.08, w * 0.5, h * 0.48, h * 0.55);
  grad.addColorStop(0, 'rgba(26, 42, 74, 0.24)');
  grad.addColorStop(1, 'rgba(3, 5, 10, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const fadeIn = Math.min(1, localProgress / 0.14);
  const fadeOut = localProgress > 0.88 ? Math.max(0, 1 - (localProgress - 0.88) / 0.12) : 1;
  const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top label
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `600 ${Math.round(w * 0.025)}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText('A R C H I V O   I N S Ó L I T O', w * 0.5, h * 0.415);

  // Main title (wrapped cleanly for vertical 9:16)
  ctx.fillStyle = '#f8fafc';
  const titlePx = Math.round(w * 0.062);
  ctx.font = `800 ${titlePx}px "Inter", "Segoe UI", system-ui, sans-serif`;
  const words = card.line1.split(' ');
  const mid = Math.ceil(words.length / 2);
  const rowA = words.slice(0, mid).join(' ');
  const rowB = words.slice(mid).join(' ');
  ctx.fillText(rowA, w * 0.5, h * 0.472);
  if (rowB) {
    ctx.fillText(rowB, w * 0.5, h * 0.472 + titlePx * 1.18);
  }

  // Thin divider line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = Math.max(1.5, w * 0.0022);
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.562);
  ctx.lineTo(w * 0.64, h * 0.562);
  ctx.stroke();

  // Part subtitle
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.round(w * 0.032)}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(card.line2, w * 0.5, h * 0.595);

  // Continuara
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 ${Math.round(w * 0.028)}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(card.line3, w * 0.5, h * 0.645);

  ctx.restore();
}

const UrbanNarrativeViewport = forwardRef<
  UrbanNarrativeViewportHandle,
  UrbanNarrativeViewportProps
>(function UrbanNarrativeViewport(props, ref) {
  const {
    project,
    currentTimeSec,
    isPlaying,
    cameraFollowTimeline,
    brainMode,
    brainSymbolicVisible,
    brainHeadTransition,
    secondaryExpressionMix,
    renderMode = false,
    onTimeAdvance,
    onPlaybackEnded,
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const projectRef = useRef(project);
  const timeRef = useRef(currentTimeSec);
  const playingRef = useRef(isPlaying);
  const followCamRef = useRef(cameraFollowTimeline);
  const renderModeRef = useRef(renderMode);
  const onTimeAdvanceRef = useRef(onTimeAdvance);
  const onPlaybackEndedRef = useRef(onPlaybackEnded);

  projectRef.current = project;
  timeRef.current = currentTimeSec;
  playingRef.current = isPlaying;
  followCamRef.current = cameraFollowTimeline;
  renderModeRef.current = renderMode;
  onTimeAdvanceRef.current = onTimeAdvance;
  onPlaybackEndedRef.current = onPlaybackEnded;

  const [hudState, setHudState] = useState<{
    subtitle: string;
    sceneTitle: string;
    isPov: boolean;
    perceptionActive: boolean;
    blurPx: number;
    doubleVisionPx: number;
    saturateRatio: number;
    vignetteOpacity: number;
    attentionDimOpacity: number;
    titleCard: { line1: string; line2: string; line3: string } | null;
    titleCardProgress: number;
  }>({
    subtitle: '',
    sceneTitle: '',
    isPov: false,
    perceptionActive: false,
    blurPx: 0,
    doubleVisionPx: 0,
    saturateRatio: 1,
    vignetteOpacity: 0,
    attentionDimOpacity: 0,
    titleCard: null,
    titleCardProgress: 0,
  });

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    stage: UrbanNarrativeStageController;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    applyFrameNow: (frame: EvaluatedNarrativeFrame, animSec: number, forceCam: boolean) => void;
    exporting: boolean;
  } | null>(null);

  useEffect(() => {
    const stage = engineRef.current?.stage;
    if (!stage) return;
    stage.setBrainConfig({
      mode: brainMode,
      symbolicVisible: brainSymbolicVisible,
      headTransition: brainHeadTransition,
    });
  }, [brainMode, brainSymbolicVisible, brainHeadTransition]);

  useEffect(() => {
    engineRef.current?.stage.setSecondaryExpressionMix(secondaryExpressionMix);
  }, [secondaryExpressionMix]);

  useImperativeHandle(ref, () => ({
    exportGlbScene: async () => {
      if (!engineRef.current) throw new Error('El visor narrativo 3D aún no está inicializado.');
      return exportObject3DToGlb(engineRef.current.stage.root);
    },
    exportVideoSegments: async ({ sceneIndices, signal, onProgress, onSegmentComplete }) => {
      const eng = engineRef.current;
      if (!eng) throw new Error('El visor narrativo 3D aún no está inicializado.');
      const prevW = eng.renderer.domElement.clientWidth || 1280;
      const prevH = eng.renderer.domElement.clientHeight || 720;
      const prevPR = eng.renderer.getPixelRatio();

      const res = await exportNarrativeProjectSegments({
        project: projectRef.current,
        sceneIndices,
        signal,
        beginViewportExport: (w, h) => {
          eng.exporting = true;
          eng.renderer.setPixelRatio(1);
          eng.renderer.setSize(w, h, false);
          eng.camera.aspect = w / h;
          eng.camera.updateProjectionMatrix();
        },
        renderNarrativeFrame: (frame, targetCtx, w, h) => {
          if (frame.scene.titleCard) {
            drawTitleCardOn2D(targetCtx, w, h, frame.scene.titleCard, frame.sceneProgress);
            return;
          }
          eng.applyFrameNow(frame, frame.timeSec, true);
          eng.renderer.render(eng.scene, eng.camera);
          targetCtx.clearRect(0, 0, w, h);
          targetCtx.drawImage(eng.renderer.domElement, 0, 0, w, h);
        },
        endViewportExport: () => {
          eng.exporting = false;
          eng.renderer.setPixelRatio(prevPR);
          eng.renderer.setSize(prevW, prevH, false);
          eng.camera.aspect = prevW / Math.max(1, prevH);
          eng.camera.updateProjectionMatrix();
        },
        onProgress,
        onSegmentComplete,
      });
      return res.segments;
    },
    resetCameraToActiveScene: () => {
      const eng = engineRef.current;
      if (!eng) return;
      const frame = evaluateNarrativeTimelineAtTime(projectRef.current, timeRef.current);
      eng.applyFrameNow(frame, timeRef.current, true);
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#182236');
    scene.fog = new THREE.FogExp2('#182236', 0.01);

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.12, 220);
    camera.position.set(-2.2, 1.9, 1.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 0.5;
    controls.maxDistance = 85;

    const hemiLight = new THREE.HemisphereLight('#9ec2e8', '#252a36', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2de', 1.65);
    sunLight.position.set(18, 28, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 90;
    const d = 28;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const stage = new UrbanNarrativeStageController();
    stage.setBrainConfig({
      mode: brainMode,
      symbolicVisible: brainSymbolicVisible,
      headTransition: brainHeadTransition,
    });
    scene.add(stage.root);

    let lastSceneKey = '';
    let lastHudUpdateMs = 0;

    const applyFrameNow = (
      frame: EvaluatedNarrativeFrame,
      animSec: number,
      forceCam: boolean,
      skipHud = false
    ) => {
      const proj = projectRef.current;
      const profile = getUrbanPerformanceProfile(proj.performanceProfile);
      if (!renderModeRef.current && !engineRef.current?.exporting) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio));
      }
      renderer.shadowMap.enabled = profile.shadowsEnabled;
      const nextFar =
        typeof profile.drawDistanceMeters === 'number' && Number.isFinite(profile.drawDistanceMeters)
          ? Math.max(60, profile.drawDistanceMeters)
          : 190;
      if (Math.abs(camera.far - nextFar) > 0.5) {
        camera.far = nextFar;
        camera.updateProjectionMatrix();
      }

      const meta = stage.applyFrame(proj, frame, animSec);

      (scene.background as THREE.Color).set(meta.skyHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(meta.fogHex);
        scene.fog.density = meta.fogDensity;
      }
      sunLight.color.set(meta.sunHex);
      sunLight.intensity = meta.sunIntensity;
      sunLight.position.set(meta.sunPosition[0], meta.sunPosition[1], meta.sunPosition[2]);
      sunLight.castShadow = profile.shadowsEnabled;
      hemiLight.color.set(meta.hemiSkyHex);
      hemiLight.groundColor.set(meta.hemiGroundHex);
      hemiLight.intensity = meta.hemiIntensity;

      const sceneKey = `${proj.id}:${frame.scene.id}:${frame.scene.stageMode}:${frame.scene.interiorId}:${frame.isSubjectivePov}`;
      const sceneChanged = sceneKey !== lastSceneKey;
      if (sceneChanged) lastSceneKey = sceneKey;

      if (forceCam || followCamRef.current || sceneChanged) {
        let cx = frame.cameraPos[0];
        let cy = frame.cameraPos[1];
        let cz = frame.cameraPos[2];
        let tx = frame.cameraTarget[0];
        let ty = frame.cameraTarget[1];
        let tz = frame.cameraTarget[2];

        // Preserve default fixed brain showcase camera only for legacy non-directed scenes
        if (frame.scene.stageMode === 'ciencia_cerebro' && frame.scene.brainMode === undefined) {
          cx = 0.25;
          cy = 1.45;
          cz = 5.15;
          tx = 0.1;
          ty = 0.92;
          tz = 0;
        }

        if (meta.perception.active) {
          cx += meta.perception.cameraSwayX;
          cy += meta.perception.cameraSwayY;
        }

        camera.position.set(cx, cy, cz);
        controls.target.set(tx, ty, tz);
        const targetFov = frame.cameraFov + (meta.perception.active ? meta.perception.fovDeltaDeg : 0);
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(tx, ty, tz);
        if (meta.perception.active) {
          camera.rotation.z += meta.perception.cameraRollRad;
        }
      }

      if (!skipHud) {
        const nowMs = performance.now();
        if (nowMs - lastHudUpdateMs > 90 || sceneChanged || forceCam) {
          lastHudUpdateMs = nowMs;
          setHudState({
            subtitle: frame.activeSubtitle,
            sceneTitle: frame.scene.title,
            isPov: frame.isSubjectivePov,
            perceptionActive: meta.perception.active,
            blurPx: meta.perception.blurPx,
            doubleVisionPx: meta.perception.doubleVisionPx,
            saturateRatio: meta.perception.saturateRatio,
            vignetteOpacity: meta.perception.vignetteOpacity,
            attentionDimOpacity: meta.perception.attentionDimOpacity,
            titleCard: frame.scene.titleCard ?? null,
            titleCardProgress: frame.sceneProgress,
          });
        }
      }
    };

    engineRef.current = {
      scene,
      camera,
      renderer,
      controls,
      stage,
      sunLight,
      hemiLight,
      applyFrameNow: (f, t, fc) => applyFrameNow(f, t, fc, false),
      exporting: false,
    };

    // Deterministic offscreen compositor & frame-stepper bridge for 30 FPS real Three.js rendering
    let captureCanvas: HTMLCanvasElement | null = null;
    let captureCtx: CanvasRenderingContext2D | null = null;
    let captureW = width;
    let captureH = height;

    const ensureCaptureSurface = (w: number, h: number) => {
      if (!captureCanvas) {
        captureCanvas = document.createElement('canvas');
      }
      if (captureCanvas.width !== w || captureCanvas.height !== h) {
        captureCanvas.width = w;
        captureCanvas.height = h;
        captureCtx = captureCanvas.getContext('2d');
      }
      captureW = w;
      captureH = h;
    };

    window.__PEDRO_NARRATIVE_RENDER__ = {
      setSize: (w: number, h: number) => {
        if (engineRef.current) engineRef.current.exporting = true;
        renderer.setPixelRatio(1);
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = `${w}px`;
        renderer.domElement.style.height = `${h}px`;
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
        ensureCaptureSurface(w, h);
      },
      seekTo: (timeSec: number) => {
        timeRef.current = timeSec;
        const frame = evaluateNarrativeTimelineAtTime(projectRef.current, timeSec);
        applyFrameNow(frame, timeSec, true, false);
        renderer.render(scene, camera);
        return {
          sceneId: frame.scene.id,
          sceneTitle: frame.scene.title,
          hasTitleCard: Boolean(frame.scene.titleCard),
        };
      },
      renderAt: (timeSec: number, jpegQuality = 0.92) => {
        ensureCaptureSurface(captureW, captureH);
        const frame = evaluateNarrativeTimelineAtTime(projectRef.current, timeSec);
        if (frame.scene.titleCard && captureCtx && captureCanvas) {
          drawTitleCardOn2D(
            captureCtx,
            captureW,
            captureH,
            frame.scene.titleCard,
            frame.sceneProgress
          );
          return captureCanvas.toDataURL('image/jpeg', jpegQuality);
        }
        applyFrameNow(frame, timeSec, true, true);
        renderer.render(scene, camera);
        if (captureCtx && captureCanvas) {
          captureCtx.drawImage(renderer.domElement, 0, 0, captureW, captureH);
          return captureCanvas.toDataURL('image/jpeg', jpegQuality);
        }
        return renderer.domElement.toDataURL('image/jpeg', jpegQuality);
      },
      getDuration: () => {
        return evaluateNarrativeTimelineAtTime(projectRef.current, 0).totalDurationSec;
      },
    };

    // Initial deterministic render
    const initialFrame = evaluateNarrativeTimelineAtTime(projectRef.current, timeRef.current);
    applyFrameNow(initialFrame, timeRef.current, true);
    renderer.render(scene, camera);

    let rafId = 0;
    let lastFrameMs = performance.now();
    let idleClock = 0;

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (engineRef.current?.exporting || renderModeRef.current) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;
      idleClock += dt;

      let evalTime = timeRef.current;
      if (playingRef.current) {
        const next = evalTime + dt;
        const frameProbe = evaluateNarrativeTimelineAtTime(projectRef.current, next);
        if (next >= frameProbe.totalDurationSec) {
          evalTime = frameProbe.totalDurationSec;
          timeRef.current = evalTime;
          onTimeAdvanceRef.current(evalTime);
          onPlaybackEndedRef.current();
        } else {
          evalTime = next;
          timeRef.current = evalTime;
          onTimeAdvanceRef.current(evalTime);
        }
      }

      const frame = evaluateNarrativeTimelineAtTime(projectRef.current, evalTime);
      const animClock = playingRef.current ? evalTime : evalTime + idleClock * 0.4;
      applyFrameNow(frame, animClock, false);
      if (!followCamRef.current) {
        controls.update();
      }
      renderer.render(scene, camera);
    };
    if (!renderModeRef.current) {
      rafId = window.requestAnimationFrame(animate);
    }

    const handleResize = () => {
      if (!container || engineRef.current?.exporting) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (renderModeRef.current) {
        const frame = evaluateNarrativeTimelineAtTime(projectRef.current, timeRef.current);
        applyFrameNow(frame, timeRef.current, true);
        renderer.render(scene, camera);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      delete window.__PEDRO_NARRATIVE_RENDER__;
      controls.dispose();
      stage.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  const canvasFilter = hudState.perceptionActive
    ? `blur(${hudState.blurPx}px) saturate(${hudState.saturateRatio})`
    : 'none';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1524]">
      <div
        ref={containerRef}
        className="h-full w-full transition-[filter] duration-200"
        style={{ filter: canvasFilter }}
      />

      {/* Safe, non-strobing subjective POV Altered Perception optical layers (NEVER shown on external cameras!) */}
      {hudState.perceptionActive && !hudState.titleCard && (
        <>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 48%, transparent 34%, rgba(6, 10, 18, ${hudState.vignetteOpacity}) 100%)`,
            }}
          />
          {hudState.doubleVisionPx > 0.5 && (
            <div
              className="pointer-events-none absolute inset-0 mix-blend-screen opacity-20"
              style={{
                boxShadow: `inset ${hudState.doubleVisionPx}px 0 28px rgba(140, 185, 255, 0.35), inset -${hudState.doubleVisionPx}px 0 28px rgba(210, 175, 255, 0.25)`,
              }}
            />
          )}
          {hudState.attentionDimOpacity > 0.02 && (
            <div
              className="pointer-events-none absolute inset-0 bg-[#050810] transition-opacity duration-300"
              style={{ opacity: hudState.attentionDimOpacity }}
            />
          )}
        </>
      )}

      {/* Closing cinematic black title card (76.0–78.0s) */}
      {hudState.titleCard && (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#03050a] px-8 text-center"
          style={{
            backgroundColor: '#03050a',
            backgroundImage:
              'radial-gradient(circle at 50% 48%, rgba(20, 34, 60, 0.35) 0%, #03050a 72%)',
          }}
        >
          <p className="text-[11px] font-semibold tracking-[0.35em] text-sky-300 uppercase sm:text-xs">
            ARCHIVO INSÓLITO
          </p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-wide text-slate-50 sm:text-4xl">
            {hudState.titleCard.line1}
          </h2>
          <div className="my-4 h-px w-24 bg-slate-400/40" />
          <p className="text-sm font-semibold tracking-[0.22em] text-slate-300 uppercase sm:text-base">
            {hudState.titleCard.line2}
          </p>
          <p className="mt-2 text-xs font-medium tracking-[0.18em] text-slate-400 uppercase sm:text-sm">
            {hudState.titleCard.line3}
          </p>
        </div>
      )}

      {/* Subtle cinema slate badge (hidden in clean renderMode) */}
      {!renderMode && (
        <div className="pointer-events-none absolute left-3 top-[58px] z-10 flex flex-wrap items-center justify-start gap-1.5 sm:left-auto sm:right-4 sm:top-4 sm:justify-end">
          <span className="rounded-lg border border-white/15 bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-md">
            {hudState.sceneTitle || project.title}
          </span>
          {hudState.isPov && (
            <span className="rounded-lg border border-violet-400/40 bg-violet-950/80 px-2 py-1 text-[10px] font-bold tracking-wide text-violet-200 backdrop-blur-md">
              POV SUBJETIVO {hudState.perceptionActive ? '· PERCEPCIÓN ALTERADA' : ''}
            </span>
          )}
        </div>
      )}

      {/* Subtle cinema subtitle caption (NEVER rendered in renderMode or on Ep01 clean export) */}
      {!renderMode && hudState.subtitle && !hudState.titleCard && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 z-10 w-[92%] max-w-2xl -translate-x-1/2 text-center sm:bottom-24">
          <p className="inline-block rounded-lg bg-slate-950/78 px-3.5 py-1.5 text-xs font-medium text-slate-100 shadow-lg backdrop-blur-sm sm:text-sm">
            {hudState.subtitle}
          </p>
        </div>
      )}
    </div>
  );
});

export default UrbanNarrativeViewport;
