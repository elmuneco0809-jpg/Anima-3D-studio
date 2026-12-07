import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MicroWorldStageController,
  buildMicroAnimaExchangePackage,
  buildScaleComparisonPreset,
  computeScalePhysicsReport,
  exportMicroSceneToGlb,
  formatPhysicalDimension,
  getMacroLightingPreset,
  type MicroStageConfig,
  type MicroWorldStateSnapshot,
} from '../../../assets/micro';
import {
  createLiveCanvasRecorderSession,
  type LiveCanvasRecorderSession,
} from '../../export/universalExportEngine';

export interface MicroRecordingOptions {
  aspect: '9:16' | '16:9';
  resolution: '720p' | '1080p';
  fps: 24 | 30;
  segmented: boolean;
  segmentDurationSec: number;
}

export interface MicroRecordingResult {
  mimeType: string;
  extension: 'mp4' | 'webm';
  blobUrl: string;
  filename: string;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  isHonestNativeMp4: boolean;
  ffmpegHint: string;
  partIndex: number;
}

export interface MicroWorldViewportHandle {
  exportGlb: () => Promise<void>;
  exportAnimaJson: (snapshot: MicroWorldStateSnapshot) => void;
  startRecording: (opts: MicroRecordingOptions) => void;
  stopRecording: () => void;
  resetCameraToPreset: () => void;
}

interface MicroWorldViewportProps {
  config: Omit<MicroStageConfig, 'isSoftwareGl'>;
  isPlaying: boolean;
  durationSec: number;
  externalSeekSec: number | null;
  autoCamera: boolean;
  productionMode?: boolean;
  renderMode?: boolean;
  onTimeTick: (timeSec: number) => void;
  onRecordingStateChange: (recording: boolean, statusText: string, results: MicroRecordingResult[]) => void;
  onSelectDemoFromHook?: (demoId: MicroStageConfig['activeDemoId']) => void;
}



export const MicroWorldViewport = React.forwardRef<MicroWorldViewportHandle, MicroWorldViewportProps>(
  function MicroWorldViewport(
    {
      config,
      isPlaying,
      durationSec,
      externalSeekSec,
      autoCamera,
      productionMode = false,
      renderMode = false,
      onTimeTick,
      onRecordingStateChange,
      onSelectDemoFromHook,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const blackoutRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<MicroWorldStageController | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const isSoftwareGlRef = useRef(false);
    const requestRenderRef = useRef<(() => void) | null>(null);
    const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);

    // Live mutable refs so the RAF/afterDraw loop NEVER recreates the WebGLRenderer
    const configRef = useRef(config);
    const isPlayingRef = useRef(isPlaying);
    const durationRef = useRef(durationSec);
    const autoCameraRef = useRef(autoCamera);
    const productionModeRef = useRef(productionMode);
    const userOrbitOverrideRef = useRef(false);
    const currentTimeRef = useRef(0);
    const lastUiTickMsRef = useRef(0);
    const onTimeTickRef = useRef(onTimeTick);
    const onRecordingStateRef = useRef(onRecordingStateChange);
    const onSelectDemoRef = useRef(onSelectDemoFromHook);

    // Recording refs (unified over Universal Export Engine live session)
    const recorderSessionRef = useRef<LiveCanvasRecorderSession | null>(null);
    const recordFinalizingRef = useRef(false);
    const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const recordCtxRef = useRef<CanvasRenderingContext2D | null>(null);
    const isRecordingRef = useRef(false);
    const recordOptsRef = useRef<MicroRecordingOptions | null>(null);
    const recordedResultsRef = useRef<MicroRecordingResult[]>([]);
    const recordPartRef = useRef(1);
    const recordPartStartMsRef = useRef(0);

    const [hudPhysicsExpanded, setHudPhysicsExpanded] = useState(() =>
      typeof window !== 'undefined' ? window.innerWidth >= 768 : true
    );

    configRef.current = config;
    isPlayingRef.current = isPlaying;
    durationRef.current = durationSec;
    autoCameraRef.current = autoCamera;
    productionModeRef.current = productionMode;
    onTimeTickRef.current = onTimeTick;
    onRecordingStateRef.current = onRecordingStateChange;
    onSelectDemoRef.current = onSelectDemoFromHook;

    // Sync config into stage controller whenever React config changes (without recreating WebGL!)
    useEffect(() => {
      const ctrl = controllerRef.current;
      const renderer = rendererRef.current;
      if (!ctrl || !renderer) return;
      if (!productionModeRef.current) {
        ctrl.syncConfig({ ...config, isSoftwareGl: isSoftwareGlRef.current });
        const light = getMacroLightingPreset(config.lighting);
        renderer.toneMappingExposure = light.exposure;
      }
      userOrbitOverrideRef.current = false;
      requestRenderRef.current?.();
    }, [config, productionMode]);

    // Wake loop when play resumes
    useEffect(() => {
      if (isPlaying) {
        requestRenderRef.current?.();
      }
    }, [isPlaying]);

    // Handle external timeline scrub seek
    useEffect(() => {
      if (externalSeekSec !== null && Number.isFinite(externalSeekSec)) {
        currentTimeRef.current = Math.max(0, Math.min(durationSec, externalSeekSec));
        requestRenderRef.current?.();
      }
    }, [externalSeekSec, durationSec]);

    const finalizeCurrentSession = async (continueNextPart: boolean) => {
      const session = recorderSessionRef.current;
      const opts = recordOptsRef.current;
      if (!session || recordFinalizingRef.current) return;
      recordFinalizingRef.current = true;
      recorderSessionRef.current = null;

      const partIndex = recordPartRef.current;
      const partDurSec = Math.max(0.5, (performance.now() - recordPartStartMsRef.current) / 1000);

      try {
        const res = await session.stopAndFinalize(partDurSec);
        const entry: MicroRecordingResult = {
          mimeType: res.mimeType,
          extension: res.extension,
          blobUrl: res.objectUrl,
          filename: res.fileName,
          sizeBytes: res.sizeBytes,
          width: res.width,
          height: res.height,
          fps: res.fps,
          isHonestNativeMp4: res.extension === 'mp4',
          ffmpegHint:
            res.ffmpegConvertHint ?? 'Contenedor MP4 nativo del navegador listo.',
          partIndex,
        };
        recordedResultsRef.current = [...recordedResultsRef.current, entry];

        if (continueNextPart && isRecordingRef.current && opts?.segmented) {
          recordPartRef.current = partIndex + 1;
          recordPartStartMsRef.current = performance.now();
          recordFinalizingRef.current = false;
          startRecorderPart(opts, recordPartRef.current);
          return;
        }

        isRecordingRef.current = false;
        onRecordingStateRef.current(
          false,
          `Exportado ${entry.filename} (${(entry.sizeBytes / 1024 / 1024).toFixed(2)} MB · ${entry.extension.toUpperCase()} honesto)${res.storageWarning ? ' · Solo en memoria de sesión' : ''}`,
          recordedResultsRef.current
        );
      } catch (err) {
        isRecordingRef.current = false;
        onRecordingStateRef.current(
          false,
          err instanceof Error
            ? err.message
            : 'Error al finalizar la grabación de Micro Mundo. Intenta con 720p.',
          recordedResultsRef.current
        );
      } finally {
        recordFinalizingRef.current = false;
      }
    };

    const startRecorderPart = (opts: MicroRecordingOptions, partIndex: number) => {
      const renderer = rendererRef.current;
      if (!renderer) return;

      const width =
        opts.aspect === '9:16'
          ? opts.resolution === '1080p'
            ? 1080
            : 720
          : opts.resolution === '1080p'
            ? 1920
            : 1280;
      const height =
        opts.aspect === '9:16'
          ? opts.resolution === '1080p'
            ? 1920
            : 1280
          : opts.resolution === '1080p'
            ? 1080
            : 720;

      if (!recordCanvasRef.current) {
        recordCanvasRef.current = document.createElement('canvas');
      }
      const offscreen = recordCanvasRef.current;
      offscreen.width = width;
      offscreen.height = height;
      recordCtxRef.current = offscreen.getContext('2d');

      const fileNameBase = `micro_world_${configRef.current.activeDemoId}_${opts.aspect.replace(':', 'x')}_${opts.resolution}_p${partIndex}`;
      try {
        const session = createLiveCanvasRecorderSession({
          canvas: offscreen,
          fps: opts.fps,
          width,
          height,
          videoBitsPerSecond: opts.resolution === '1080p' ? 7_500_000 : 4_200_000,
          preferMp4: false,
          projectId: `micro_world_${configRef.current.activeDemoId}`,
          projectTitle: `Micro Mundo (${configRef.current.activeDemoId})`,
          productionKind: 'micro_mundo',
          fileNameBase,
          aspectRatio: opts.aspect,
          resolution: opts.resolution,
          onError: (msg) => {
            isRecordingRef.current = false;
            onRecordingStateRef.current(false, msg, recordedResultsRef.current);
          },
        });

        recorderSessionRef.current = session;
        recordPartStartMsRef.current = performance.now();
        onRecordingStateRef.current(
          true,
          `Grabando limpio sin HUD (${width}×${height} @ ${opts.fps} FPS · ${session.extension.toUpperCase()})${opts.segmented ? ` · Parte ${partIndex}` : ''}`,
          recordedResultsRef.current
        );
        requestRenderRef.current?.();
      } catch (err) {
        isRecordingRef.current = false;
        onRecordingStateRef.current(
          false,
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la grabación de Micro Mundo en este navegador.',
          recordedResultsRef.current
        );
      }
    };

    useImperativeHandle(ref, () => ({
      async exportGlb() {
        const ctrl = controllerRef.current;
        if (!ctrl) return;
        await exportMicroSceneToGlb(
          ctrl.rootGroup,
          `pedro_micro_world_${configRef.current.scenario}.glb`
        );
      },
      exportAnimaJson(snapshot: MicroWorldStateSnapshot) {
        const pkg = buildMicroAnimaExchangePackage(snapshot);
        const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `anima_micro_world_${snapshot.scenario}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      },
      startRecording(opts: MicroRecordingOptions) {
        if (isRecordingRef.current) return;
        isRecordingRef.current = true;
        recordOptsRef.current = opts;
        recordPartRef.current = 1;
        startRecorderPart(opts, 1);
      },
      stopRecording() {
        isRecordingRef.current = false;
        void finalizeCurrentSession(false);
      },
      resetCameraToPreset() {
        userOrbitOverrideRef.current = false;
        requestRenderRef.current?.();
      },
    }));

    // Single WebGL mount lifecycle
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        40,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.04,
        220
      );
      camera.position.set(2.8, 1.4, 4.6);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !renderMode,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;

      // Detect software WebGL (SwiftShader / llvmpipe / headless Chromium) cleanly
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      const isSoft = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererName);
      isSoftwareGlRef.current = isSoft;

      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = isSoft ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 1.75));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.setAttribute('data-testid', 'micro-world-webgl-canvas');
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      if (!(isSoft && renderMode)) {
        scene.environment = envTex;
        scene.environmentIntensity = 0.55;
      }

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.maxDistance = 42;
      controls.minDistance = 0.7;
      controls.target.set(0, 1.0, 0);
      controls.addEventListener('start', () => {
        userOrbitOverrideRef.current = true;
      });
      controlsRef.current = controls;

      const controller = new MicroWorldStageController(scene);
      controller.syncConfig({ ...configRef.current, isSoftwareGl: isSoft });
      controllerRef.current = controller;

      let disposed = false;
      let timerId = 0;
      let rafId = 0;
      let scheduled = false;
      let prevMs = performance.now();

      const scheduleNext = (delaySoftMs: number) => {
        if (disposed || scheduled) return;
        scheduled = true;
        if (isSoft) {
          timerId = window.setTimeout(() => {
            scheduled = false;
            renderLoop();
          }, delaySoftMs);
        } else {
          rafId = window.requestAnimationFrame(() => {
            scheduled = false;
            renderLoop();
          });
        }
      };

      let softRenderCounter = 0;
      let lastShotNumber = -1;
      const renderFrameNow = (snapCamera = false): number => {
        if (productionModeRef.current) {
          const { camera: dir, frame } = controller.evaluateProductionAtTime(
            currentTimeRef.current,
            isSoft
          );
          const light = getMacroLightingPreset(frame.shot.lighting);
          renderer.toneMappingExposure =
            light.exposure * (frame.shot.lightingExposureScale ?? 1.0);
          camera.position.copy(dir.position);
          camera.fov = dir.fov;
          camera.near = dir.near;
          camera.far = dir.far;
          camera.updateProjectionMatrix();
          camera.lookAt(dir.target);
          if (isSoft && renderMode) {
            renderer.shadowMap.autoUpdate = false;
            if (frame.shot.shotNumber !== lastShotNumber || softRenderCounter % 3 === 0) {
              renderer.shadowMap.needsUpdate = true;
              lastShotNumber = frame.shot.shotNumber;
            }
            softRenderCounter++;
          }
          renderer.render(scene, camera);
          if (blackoutRef.current) {
            blackoutRef.current.style.opacity = String(frame.blackoutOpacity);
          }
          return frame.blackoutOpacity;
        }

        if (blackoutRef.current) {
          blackoutRef.current.style.opacity = '0';
        }
        const dir = controller.evaluateAtTime(currentTimeRef.current);
        if (autoCameraRef.current && !userOrbitOverrideRef.current) {
          if (snapCamera) {
            camera.position.copy(dir.position);
            controls.target.copy(dir.target);
            camera.fov = dir.fov;
            camera.near = dir.near;
            camera.far = dir.far;
            camera.updateProjectionMatrix();
          } else {
            camera.position.lerp(dir.position, isSoft ? 0.65 : 0.14);
            controls.target.lerp(dir.target, isSoft ? 0.65 : 0.14);
            if (Math.abs(camera.fov - dir.fov) > 0.1) {
              camera.fov = THREE.MathUtils.lerp(camera.fov, dir.fov, isSoft ? 0.7 : 0.14);
              camera.near = dir.near;
              camera.far = dir.far;
              camera.updateProjectionMatrix();
            }
          }
        }
        controls.update();
        renderer.render(scene, camera);
        return 0;
      };

      const renderLoop = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0, (now - prevMs) / 1000));
        prevMs = now;

        const activeMotion = isPlayingRef.current || isRecordingRef.current;
        if (isPlayingRef.current) {
          const dur = Math.max(1, durationRef.current);
          currentTimeRef.current = (currentTimeRef.current + dt) % dur;
          if (now - lastUiTickMsRef.current > 140) {
            lastUiTickMsRef.current = now;
            onTimeTickRef.current(currentTimeRef.current);
          }
        }

        renderFrameNow(!activeMotion);

        if (isRecordingRef.current && recordCanvasRef.current && recordCtxRef.current) {
          const dst = recordCanvasRef.current;
          const ctx = recordCtxRef.current;
          const src = renderer.domElement;
          const srcAspect = src.width / Math.max(1, src.height);
          const dstAspect = dst.width / Math.max(1, dst.height);
          let sx = 0;
          let sy = 0;
          let sw = src.width;
          let sh = src.height;
          if (srcAspect > dstAspect) {
            sw = src.height * dstAspect;
            sx = (src.width - sw) * 0.5;
          } else {
            sh = src.width / dstAspect;
            sy = (src.height - sh) * 0.5;
          }
          ctx.drawImage(src, sx, sy, sw, sh, 0, 0, dst.width, dst.height);

          const rOpts = recordOptsRef.current;
          if (
            rOpts?.segmented &&
            recorderSessionRef.current?.isActive() &&
            !recordFinalizingRef.current &&
            now - recordPartStartMsRef.current >= rOpts.segmentDurationSec * 1000
          ) {
            void finalizeCurrentSession(true);
          }
        }

        if (activeMotion) {
          scheduleNext(160);
        }
      };

      requestRenderRef.current = () => {
        prevMs = performance.now();
        if (isPlayingRef.current || isRecordingRef.current) {
          scheduleNext(160);
        } else {
          renderFrameNow(true);
        }
      };

      controls.addEventListener('change', () => {
        if (
          !renderMode &&
          !productionModeRef.current &&
          !isPlayingRef.current &&
          !isRecordingRef.current &&
          !disposed
        ) {
          renderer.render(scene, camera);
        }
      });

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRenderRef.current?.();
      };
      window.addEventListener('resize', handleResize);

      const win = window as unknown as Record<string, unknown>;
      win.__PEDRO_MICRO_RENDER__ = {
        setTime: (sec: number) => {
          currentTimeRef.current = Math.max(0, sec);
          renderFrameNow(true);
        },
        setProductionMode: (enabled: boolean) => {
          productionModeRef.current = enabled;
          renderFrameNow(true);
        },
        renderProductionFrameDataUrl: (sec: number, jpegQuality = 0.9) => {
          productionModeRef.current = true;
          currentTimeRef.current = Math.max(0, sec);
          const blackout = renderFrameNow(true);
          const src = renderer.domElement;
          if (blackout <= 0.001) {
            return src.toDataURL('image/jpeg', jpegQuality);
          }
          if (!exportCanvasRef.current) {
            exportCanvasRef.current = document.createElement('canvas');
          }
          const c = exportCanvasRef.current;
          if (c.width !== src.width || c.height !== src.height) {
            c.width = src.width;
            c.height = src.height;
          }
          const ctx = c.getContext('2d');
          if (!ctx) return src.toDataURL('image/jpeg', jpegQuality);
          if (blackout >= 0.995) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, c.width, c.height);
          } else {
            ctx.drawImage(src, 0, 0);
            ctx.fillStyle = `rgba(0,0,0,${Math.min(1, blackout)})`;
            ctx.fillRect(0, 0, c.width, c.height);
          }
          return c.toDataURL('image/jpeg', jpegQuality);
        },
        renderProductionFrameBlob: (sec: number, jpegQuality = 0.88): Promise<Blob> => {
          productionModeRef.current = true;
          currentTimeRef.current = Math.max(0, sec);
          const blackout = renderFrameNow(true);
          const src = renderer.domElement;
          let targetCanvas: HTMLCanvasElement = src;
          if (blackout > 0.001) {
            if (!exportCanvasRef.current) {
              exportCanvasRef.current = document.createElement('canvas');
            }
            const c = exportCanvasRef.current;
            if (c.width !== src.width || c.height !== src.height) {
              c.width = src.width;
              c.height = src.height;
            }
            const ctx = c.getContext('2d');
            if (ctx) {
              if (blackout >= 0.995) {
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, c.width, c.height);
              } else {
                ctx.drawImage(src, 0, 0);
                ctx.fillStyle = `rgba(0,0,0,${Math.min(1, blackout)})`;
                ctx.fillRect(0, 0, c.width, c.height);
              }
              targetCanvas = c;
            }
          }
          return new Promise<Blob>((resolve, reject) => {
            targetCanvas.toBlob(
              (blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))),
              'image/jpeg',
              jpegQuality
            );
          });
        },
        loadDemo: (demoId: MicroStageConfig['activeDemoId']) => {
          onSelectDemoRef.current?.(demoId);
        },
        getState: () => ({
          scenario: configRef.current.scenario,
          activeDemoId: configRef.current.activeDemoId,
          characterHeightMeters: configRef.current.characterHeightMeters,
          timeSec: currentTimeRef.current,
          isSoftwareGl: isSoft,
          productionMode: productionModeRef.current,
          cameraPos: camera.position.toArray(),
        }),
      };

      // Initial deterministic paint immediately
      renderFrameNow(true);
      if (isPlayingRef.current) {
        scheduleNext(160);
      }

      return () => {
        disposed = true;
        requestRenderRef.current = null;
        window.clearTimeout(timerId);
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        if (recorderSessionRef.current?.isActive()) {
          isRecordingRef.current = false;
          void recorderSessionRef.current.abort();
          recorderSessionRef.current = null;
        }
        delete win.__PEDRO_MICRO_RENDER__;
        controls.dispose();
        controller.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    }, []);

    // Derived real-time physics & comparison readouts (pure math, hidden in Cinema Mode!)
    const physics = computeScalePhysicsReport(config.characterHeightMeters, 2.0);
    const comparison = buildScaleComparisonPreset(config.comparisonPreset, config.characterHeightMeters);
    const showAnyOverlay =
      !renderMode &&
      !productionMode &&
      !config.cinemaMode &&
      (config.showPhysicsOverlay || config.showScaleComparison);

    return (
      <div
        className="fixed inset-0 w-full h-full overflow-hidden bg-[#10141c]"
        data-testid="micro-world-root"
        data-scenario={config.scenario}
        data-demo={config.activeDemoId}
        data-production={productionMode ? 'hormiga' : 'demo'}
      >
        {/* Dedicated isolated WebGL canvas container */}
        <div
          ref={mountRef}
          className="w-full h-full"
          data-testid="micro-world-canvas-container"
        />

        {/* Abrupt cinema cut-to-black curtain driven directly from the render loop */}
        <div
          ref={blackoutRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-black opacity-0 z-20"
        />

        {/* Scientific Scale Physics & Comparison Overlay — automatically hidden in Cinema / Recording Mode */}
        {showAnyOverlay && (
          <aside
            aria-label="Panel de física y comparación de escala"
            className="fixed left-3 top-[66px] sm:top-[74px] z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-slate-700/80 bg-[#0d111a]/92 text-slate-100 shadow-2xl pointer-events-auto"
          >
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 truncate">
                  Escala {formatPhysicalDimension(config.characterHeightMeters)} · 1:{Math.round(physics.reductionFactor)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHudPhysicsExpanded((v) => !v)}
                className="text-[11px] font-semibold text-slate-300 hover:text-white px-2 py-0.5 rounded bg-slate-800"
              >
                {hudPhysicsExpanded ? 'Ocultar' : 'Ver datos'}
              </button>
            </div>

            {hudPhysicsExpanded && (
              <div className="p-3 space-y-2.5 text-[11px] leading-relaxed max-h-[34vh] sm:max-h-[calc(100vh-370px)] overflow-y-auto">
                {config.showScaleComparison && (
                  <div className="rounded-xl bg-slate-900/95 border border-sky-500/35 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      Comparador · {comparison.title}
                    </div>
                    <p className="text-slate-200 mt-0.5">{comparison.subtitle}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{comparison.right.note}</p>
                  </div>
                )}

                {config.showPhysicsOverlay && (
                  <>
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">Ley Cuadrado-Cubo</span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/50">
                          Fórmula calculada
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 mt-1.5 text-[10px] text-slate-300">
                        <div>Sup./Vol.: <strong className="text-amber-300">{physics.squareCube.surfaceToVolumeMultiplier.toFixed(0)}×</strong></div>
                        <div>Masa est.: <strong className="text-sky-300">{physics.squareCube.estimatedMassMg < 1000 ? `${physics.squareCube.estimatedMassMg.toFixed(2)} mg` : `${(physics.squareCube.estimatedMassKg * 1000).toFixed(1)} g`}</strong></div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">Caída y resistencia del aire</span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700/50">
                          Simulación simplificada
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] text-slate-300">
                        Vel. terminal: <strong className="text-amber-300">{physics.airResistance.scaledTerminalVelocityMs.toFixed(2)} m/s</strong> vs {physics.airResistance.normalTerminalVelocityMs.toFixed(1)} m/s (1.75 m)
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">{physics.airResistance.honestDisclaimer}</p>
                    </div>

                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">Tensión superficial (Bond)</span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/50">
                          Fórmula calculada
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300 mt-1">
                        {physics.adhesionAndSurfaceTension.summary}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">Fuerza relativa</span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700/50">
                          Ilustración conceptual
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">{physics.relativeStrength.honestDisclaimer}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    );
  }
);
