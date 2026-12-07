import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  computePlanetarySunDirection,
  evaluateKeplerOrbit,
  mapBodyRadiusToSceneUnits,
  mapSolarOrbitToSceneRadius,
  sampleKeplerOrbitCurve,
  SOLAR_MASS_KG,
  type AstronomicalScaleMode,
} from '../physics';
import { buildPlanetRig, type BuiltPlanetRig } from './planetMeshBuilder';
import { buildOrbitLineOverlay, buildSpaceEnvironment, type SpaceEnvironmentRig } from './spaceEnvironmentBuilder';
import {
  getSolarSystemBodyById,
  getWhatIfScenarioById,
  SOLAR_SYSTEM_CATALOG,
} from './solarSystemCatalog';
import type {
  CelestialBodyProfile,
  OverlayVisibilityConfig,
  PlanetaryCameraPresetId,
  PlanetQualityProfileId,
  PlanetSceneStageMode,
  SolarLightingConfig,
  SpaceEnvironmentPresetId,
  WhatIfExperimentId,
} from './planetTypes';

export interface PlanetStudioViewportHandle {
  capturePng: () => string | null;
  exportGlb: (fileName: string) => Promise<boolean>;
  applyCameraPreset: (preset: PlanetaryCameraPresetId) => void;
  resetCamera: () => void;
}

export interface PlanetStudioViewportProps {
  activeBody: CelestialBodyProfile;
  comparisonBodyId: string;
  stageMode: PlanetSceneStageMode;
  scaleMode: AstronomicalScaleMode;
  spaceEnvironment: SpaceEnvironmentPresetId;
  cameraPreset: PlanetaryCameraPresetId;
  cameraRequestNonce: number;
  lighting: SolarLightingConfig;
  overlays: OverlayVisibilityConfig;
  whatIfId: WhatIfExperimentId;
  qualityProfile: PlanetQualityProfileId;
  isPlaying: boolean;
  timeWarp: number;
  simTimeSec: number;
  onSimTimeTick: (nextTimeSec: number) => void;
  onTelemetryUpdate?: (telemetry: {
    whatIfProgress: number;
    effectiveRotationMultiplier: number;
    effectiveGravityMs2: number;
    fps: number;
  }) => void;
}

interface OrbitingMoonHandle {
  configIndex: number;
  mesh: THREE.Mesh;
  orbitLine: THREE.Group;
  baseOrbitMultiple: number;
  phaseRad: number;
  periodHours: number;
  inclinationRad: number;
  eccentricity: number;
  tidallyLocked: boolean;
  retrograde: boolean;
}

interface SolarSystemBodyNode {
  profile: CelestialBodyProfile;
  rig: BuiltPlanetRig;
  visualOrbitRadius: number;
  orbitLine: THREE.Group | null;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function computeCameraTargetAndPosition(
  preset: PlanetaryCameraPresetId,
  sceneRadius: number,
  stageMode: PlanetSceneStageMode,
  sunDir: THREE.Vector3,
  ringFactor = 1,
  aspect = 1.6
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const r = Math.max(1.2, sceneRadius);
  const portraitBoost = aspect < 1 ? 1 / Math.max(0.55, aspect * 1.1) : 1;
  const distScale = Math.max(1, ringFactor) * portraitBoost;
  const target = new THREE.Vector3(0, 0, 0);

  if (stageMode === 'sistema_solar') {
    if (preset === 'vista_polar') {
      return { position: new THREE.Vector3(0, 56 * portraitBoost, 8), target };
    }
    return { position: new THREE.Vector3(24 * portraitBoost, 28 * portraitBoost, 42 * portraitBoost), target };
  }

  if (stageMode === 'comparacion') {
    return { position: new THREE.Vector3(0, r * 1.1, r * 4.8 * portraitBoost), target };
  }

  if (stageMode === 'eclipse_solar' || stageMode === 'eclipse_lunar') {
    const eclipseTarget = new THREE.Vector3(stageMode === 'eclipse_solar' ? 2.4 : -1.8, 0, 0);
    if (preset === 'vista_polar') {
      return { position: new THREE.Vector3(eclipseTarget.x, 15 * portraitBoost, 3), target: eclipseTarget };
    }
    return {
      position: new THREE.Vector3(eclipseTarget.x + 2.6, 3.2 * portraitBoost, 10.6 * portraitBoost),
      target: eclipseTarget,
    };
  }

  let basePos: THREE.Vector3;
  switch (preset) {
    case 'vista_polar':
      basePos = new THREE.Vector3(0.4, r * 3.8, 0.9);
      break;
    case 'vista_ecuatorial':
      basePos = new THREE.Vector3(0, 0.25, r * 4.15);
      break;
    case 'amanecer_espacial': {
      const perp = new THREE.Vector3(-sunDir.z, 0.2, sunDir.x).normalize();
      basePos = perp.multiplyScalar(r * 3.65).add(sunDir.clone().multiplyScalar(-r * 0.45));
      break;
    }
    case 'atardecer_orbital': {
      const perp = new THREE.Vector3(sunDir.z, 0.25, -sunDir.x).normalize();
      basePos = perp.multiplyScalar(r * 3.55).add(sunDir.clone().multiplyScalar(-r * 0.65));
      break;
    }
    case 'primer_plano_atmosferico':
      return {
        position: new THREE.Vector3(r * 1.75 * portraitBoost, r * 0.62 * portraitBoost, r * 1.85 * portraitBoost),
        target: new THREE.Vector3(r * 0.22, r * 0.12, 0),
      };
    case 'vista_lunar':
      basePos = new THREE.Vector3(r * 4.2, r * 1.6, r * 4.8);
      break;
    case 'comparacion_planetaria':
      basePos = new THREE.Vector3(0, r * 1.1, r * 4.8);
      break;
    case 'seguimiento_satelite':
      basePos = new THREE.Vector3(r * 3.2, r * 1.4, r * 3.9);
      break;
    case 'vista_sistema_solar':
      basePos = new THREE.Vector3(16, 18, 28);
      break;
    case 'corte_transversal':
      basePos = new THREE.Vector3(r * 2.85, r * 1.25, r * 2.85);
      break;
    case 'descenso_superficie':
      return {
        position: new THREE.Vector3(r * 1.38 * portraitBoost, r * 0.48, r * 1.44 * portraitBoost),
        target: new THREE.Vector3(0, 0.1, 0),
      };
    case 'orbita_cinematografica':
      basePos = new THREE.Vector3(r * 2.55, r * 1.12, r * 3.25);
      break;
    case 'vista_orbital':
    default:
      basePos = new THREE.Vector3(r * 2.25, r * 0.95, r * 3.45);
      break;
  }

  return { position: basePos.multiplyScalar(distScale), target };
}

const PlanetStudioViewport = forwardRef<PlanetStudioViewportHandle, PlanetStudioViewportProps>(
  function PlanetStudioViewport(props, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Live mutable refs so animation loop never restarts when sliders/playhead change
    const propsRef = useRef(props);
    propsRef.current = props;

    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
    const sunPointLightRef = useRef<THREE.PointLight | null>(null);
    const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
    const sunMarkerRef = useRef<THREE.Mesh | null>(null);

    const stageGroupRef = useRef<THREE.Group | null>(null);
    const primaryRigRef = useRef<BuiltPlanetRig | null>(null);
    const secondaryRigRef = useRef<BuiltPlanetRig | null>(null);
    const eclipseConeRef = useRef<THREE.Mesh | null>(null);
    const eclipseMoonMeshRef = useRef<THREE.Mesh | null>(null);
    const moonsRef = useRef<OrbitingMoonHandle[]>([]);
    const solarSystemNodesRef = useRef<SolarSystemBodyNode[]>([]);
    const spaceEnvRef = useRef<SpaceEnvironmentRig | null>(null);
    const simTimeRef = useRef<number>(props.simTimeSec);

    // Sync external simTime changes (scrubbing / stepping / reset)
    useEffect(() => {
      simTimeRef.current = props.simTimeSec;
    }, [props.simTimeSec]);

    const applyCameraNow = (preset: PlanetaryCameraPresetId) => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const p = propsRef.current;
      const sunVec = computePlanetarySunDirection(
        p.lighting.sunAzimuthDeg,
        p.lighting.sunDeclinationDeg
      );
      const sunDir = new THREE.Vector3(sunVec.x, sunVec.y, sunVec.z).normalize();
      const baseR = primaryRigRef.current?.sceneRadius ?? 2.2;
      const hasRings = p.activeBody.rings.enabled && p.activeBody.rings.preset !== 'ninguno';
      const ringFactor =
        p.stageMode === 'cuerpo_unico' && hasRings
          ? Math.max(1.0, p.activeBody.rings.outerRadiusMultiple * 0.64)
          : 1.0;
      const { position, target } = computeCameraTargetAndPosition(
        preset,
        baseR,
        p.stageMode,
        sunDir,
        ringFactor,
        cam.aspect || 1.6
      );
      cam.position.copy(position);
      ctrl.target.copy(target);
      ctrl.minDistance = p.stageMode === 'sistema_solar' ? 4.0 : baseR * 1.18;
      ctrl.maxDistance = p.stageMode === 'sistema_solar' ? 140 : Math.max(45, baseR * 18);
      ctrl.update();
    };

    useImperativeHandle(ref, () => ({
      capturePng: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        try {
          return renderer.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      },
      exportGlb: async (fileName: string) => {
        const stage = stageGroupRef.current;
        if (!stage) return false;
        const exporter = new GLTFExporter();
        return new Promise<boolean>((resolve) => {
          exporter.parse(
            stage,
            (result) => {
              if (result instanceof ArrayBuffer) {
                const blob = new Blob([result], { type: 'model/gltf-binary' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName.endsWith('.glb') ? fileName : `${fileName}.glb`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                resolve(true);
              } else {
                resolve(false);
              }
            },
            () => resolve(false),
            { binary: true }
          );
        });
      },
      applyCameraPreset: (preset: PlanetaryCameraPresetId) => {
        applyCameraNow(preset);
      },
      resetCamera: () => {
        applyCameraNow(propsRef.current.cameraPreset);
      },
    }));

    // 1. Initialize Single WebGLRenderer, Scene, Lights, OrbitControls & Render Loop
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#040710');
      sceneRef.current = scene;

      const width = Math.max(320, container.clientWidth);
      const height = Math.max(240, container.clientHeight);
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 420);
      camera.position.set(4.8, 2.0, 5.6);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      const gl = renderer.getContext();
      const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
      const glRendererStr = String(
        dbgExt ? gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      );
      const isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/i.test(
        glRendererStr
      );

      const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(maxDpr);
      renderer.setSize(width, height, false);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.className = 'block w-full h-full outline-none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // Subtle PMREM environment for ocean glint without washing out the night hemisphere
      let envTarget: THREE.WebGLRenderTarget | null = null;
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envTarget.texture;
        (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.14;
        pmrem.dispose();
      } catch {
        // Fallback safely if PMREM unavailable
      }

      // True directional solar key light
      const sunLight = new THREE.DirectionalLight('#fff6e6', 2.35);
      sunLight.position.set(22, 7, 15);
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 70;
      sunLight.shadow.camera.left = -12;
      sunLight.shadow.camera.right = 12;
      sunLight.shadow.camera.top = 12;
      sunLight.shadow.camera.bottom = -12;
      scene.add(sunLight);
      sunLightRef.current = sunLight;

      // Central solar point light (enabled in Solar System multi-body stage)
      const sunPoint = new THREE.PointLight('#fff6e0', 0, 260, 0.15);
      sunPoint.position.set(0, 0, 0);
      scene.add(sunPoint);
      sunPointLightRef.current = sunPoint;

      // Low space fill light so dark side remains genuinely dark
      const ambient = new THREE.AmbientLight('#88a8d8', 0.08);
      scene.add(ambient);
      ambientLightRef.current = ambient;

      // Distant subtle solar disc visual marker along sun vector
      const sunMarkerGeo = new THREE.SphereGeometry(0.95, 20, 14);
      const sunMarkerMat = new THREE.MeshBasicMaterial({ color: '#fff3cc' });
      const sunMarker = new THREE.Mesh(sunMarkerGeo, sunMarkerMat);
      sunMarker.name = 'distant-sun-disc';
      scene.add(sunMarker);
      sunMarkerRef.current = sunMarker;

      const stageGroup = new THREE.Group();
      stageGroup.name = 'planet-studio-stage';
      scene.add(stageGroup);
      stageGroupRef.current = stageGroup;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.rotateSpeed = 0.72;
      controls.zoomSpeed = 0.9;
      controls.minDistance = 2.6;
      controls.maxDistance = 120;
      controlsRef.current = controls;

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Resize observer
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(200, Math.round(entry.contentRect.width));
        const h = Math.max(180, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      ro.observe(container);

      // Software-WebGL fence pacing helper (prevents stalling headless Chromium)
      const isWebGL2 =
        typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
      let timerId = 0;
      let rafId = 0;
      let disposed = false;

      const scheduleNextFrame = (fn: () => void) => {
        if (disposed) return;
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(fn);
          return;
        }
        if (isWebGL2) {
          const gl2 = gl as WebGL2RenderingContext;
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl2.deleteSync(sync);
              return;
            }
            if (!sync || gl2.clientWaitSync(sync, 0, 0) !== gl2.TIMEOUT_EXPIRED) {
              if (sync) gl2.deleteSync(sync);
              timerId = window.setTimeout(fn, 80);
            } else {
              timerId = window.setTimeout(poll, 16);
            }
          };
          timerId = window.setTimeout(poll, 16);
        } else {
          timerId = window.setTimeout(fn, 90);
        }
      };

      let lastTs = performance.now();
      let fpsFrames = 0;
      let fpsWindowStart = lastTs;
      let lastFps = 60;
      let lastTelemetryPush = 0;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const maxStep = isSoftwareGl ? 0.35 : 0.1;
        const dtSec = Math.min(maxStep, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        fpsFrames += 1;
        if (now - fpsWindowStart >= 800) {
          lastFps = Math.round((fpsFrames * 1000) / (now - fpsWindowStart));
          fpsFrames = 0;
          fpsWindowStart = now;
        }

        const p = propsRef.current;
        const whatIf = getWhatIfScenarioById(p.whatIfId);

        if (p.isPlaying) {
          simTimeRef.current += dtSec * Math.max(0.05, p.timeWarp);
          if (whatIf && simTimeRef.current > whatIf.totalDurationSec) {
            simTimeRef.current = 0;
          }
          p.onSimTimeTick(simTimeRef.current);
        }

        const tSim = simTimeRef.current;

        // Evaluate active What If timeline progress
        let whatIfProgress = 0;
        if (whatIf) {
          whatIfProgress = smoothstep01(
            (tSim - whatIf.transitionStartSec) / Math.max(0.1, whatIf.transitionDurationSec)
          );
        }

        // Compute Sun direction
        const sunVec = computePlanetarySunDirection(
          p.lighting.sunAzimuthDeg,
          p.lighting.sunDeclinationDeg
        );
        const sunDir = new THREE.Vector3(sunVec.x, sunVec.y, sunVec.z).normalize();

        // What If solar dimming
        const sunMult =
          whatIf?.targetSunIntensityMultiplier !== undefined
            ? 1 + (whatIf.targetSunIntensityMultiplier - 1) * whatIfProgress
            : 1;

        if (p.stageMode === 'sistema_solar') {
          sunLight.intensity = 0.28;
          sunPoint.intensity = 3.2 * sunMult;
          sunMarker.visible = false;
          ambient.intensity = Math.max(0.14, p.lighting.ambientSpaceFill * 1.8);
        } else {
          sunLight.position.copy(sunDir).multiplyScalar(32);
          sunLight.color.set(p.lighting.sunColorHex);
          sunLight.intensity = p.lighting.sunIntensity * sunMult;
          sunPoint.intensity = 0;
          sunMarker.visible = p.stageMode !== 'comparacion';
          sunMarker.position.copy(sunDir).multiplyScalar(78);
          ambient.intensity =
            p.stageMode === 'comparacion'
              ? 0.22
              : Math.max(0.04, p.lighting.ambientSpaceFill);
        }

        // Effective rotation & gravity under What If
        const baseRotMult = p.activeBody.rotationStopped ? 0 : p.activeBody.rotationSpeedMultiplier;
        const effRotMult =
          whatIf
            ? baseRotMult + (whatIf.targetRotationMultiplier - baseRotMult) * whatIfProgress
            : baseRotMult;

        const baseMass = p.activeBody.massKg;
        const effMass =
          whatIf?.targetMassMultiplier !== undefined
            ? baseMass * (1 + (whatIf.targetMassMultiplier - 1) * whatIfProgress)
            : baseMass;
        const baseR = p.activeBody.radiusMeters;
        const effRadius =
          whatIf?.targetRadiusMultiplier !== undefined
            ? baseR * (1 + (whatIf.targetRadiusMultiplier - 1) * whatIfProgress)
            : baseR;
        const effGravityMs2 =
          p.activeBody.cinematicGravityOverrideMs2 ??
          (6.6743e-11 * effMass) / Math.max(1, effRadius * effRadius);

        // Animate primary planet rig
        const primary = primaryRigRef.current;
        if (primary && p.stageMode !== 'sistema_solar') {
          primary.updateSunDirection(sunDir);

          // Axial tilt animation for What If axial tilt experiment
          const tiltDeg =
            whatIf?.targetAxialTiltDeg !== undefined
              ? p.activeBody.axialTiltDeg +
                (whatIf.targetAxialTiltDeg - p.activeBody.axialTiltDeg) * whatIfProgress
              : p.activeBody.axialTiltDeg;
          primary.tiltGroup.rotation.z = -(tiltDeg * Math.PI) / 180;

          // What If scale change
          if (whatIf?.targetRadiusMultiplier !== undefined) {
            const s = 1 + (whatIf.targetRadiusMultiplier - 1) * whatIfProgress * 0.45;
            primary.root.scale.setScalar(s);
          } else {
            primary.root.scale.setScalar(1);
          }

          // Atmosphere loss experiment
          if (whatIf?.targetAtmosphereDensityMultiplier !== undefined) {
            const atmMult =
              1 + (whatIf.targetAtmosphereDensityMultiplier - 1) * whatIfProgress;
            primary.updateAtmosphereScale(atmMult);
          } else {
            primary.updateAtmosphereScale(1);
          }

          // Deterministic rotation: base visual angular rate normalized so Earth rotates smoothly (~1 rev / 38s at 1x)
          const periodHours = Math.max(0.5, Math.abs(p.activeBody.rotationPeriodHours));
          const visualRateRadPerSec = (23.9345 / periodHours) * 0.165;
          const rotSign = p.activeBody.retrogradeRotation ? -1 : 1;

          if (p.isPlaying && p.activeBody.interior.mode === 'cerrado') {
            primary.spinGroup.rotation.y += rotSign * visualRateRadPerSec * effRotMult * dtSec * Math.max(0.1, p.timeWarp);
          } else if (p.activeBody.interior.mode !== 'cerrado') {
            // Keep interior cutaway cleanly oriented toward viewer while still allowing subtle manual orbit
            primary.spinGroup.rotation.y = (p.activeBody.initialRotationDeg * Math.PI) / 180;
          }

          // Clouds rotate independently! In Demo 08 ("La Tierra deja de girar"), clouds KEEP moving even when crust stops!
          if (primary.cloudMesh && p.isPlaying) {
            const cloudSign = p.activeBody.clouds.retrograde ? -1 : 1;
            const crustStoppedInDemo08 = whatIf?.id === 'tierra_deja_de_girar' && whatIfProgress > 0.15;
            const cloudSpeedFactor = crustStoppedInDemo08
              ? Math.max(1.35, p.activeBody.clouds.relativeSpeedMultiplier * 1.8)
              : p.activeBody.clouds.relativeSpeedMultiplier * Math.max(0.15, effRotMult);
            primary.cloudMesh.rotation.y +=
              cloudSign * visualRateRadPerSec * cloudSpeedFactor * dtSec * Math.max(0.1, p.timeWarp);
          }

          // Inertia vector & momentum particle animation (Demo 08)
          const crustStoppedRatio =
            whatIf?.id === 'tierra_deja_de_girar'
              ? whatIfProgress
              : p.activeBody.rotationStopped
                ? 1
                : 0;
          primary.updateInertiaAnimation(dtSec * Math.max(0.25, p.timeWarp), 1, crustStoppedRatio);
        }

        // Animate orbiting moons around primary planet
        if (p.stageMode === 'cuerpo_unico' && moonsRef.current.length > 0 && primary) {
          const distMult =
            whatIf?.targetMoonDistanceMultiplier !== undefined
              ? 1 + (whatIf.targetMoonDistanceMultiplier - 1) * whatIfProgress
              : 1;

          for (const moon of moonsRef.current) {
            const orbitR = primary.sceneRadius * moon.baseOrbitMultiple * distMult;
            const angularRate = (24 / Math.max(2, moon.periodHours)) * 0.42;
            const dir = moon.retrograde ? -1 : 1;
            const angle = moon.phaseRad + dir * angularRate * tSim;
            const x = Math.cos(angle) * orbitR;
            const z = -Math.sin(angle) * orbitR * (1 - moon.eccentricity * 0.5);
            const y = Math.sin(angle) * orbitR * Math.sin(moon.inclinationRad);
            moon.mesh.position.set(x, y, z);
            if (moon.tidallyLocked) {
              moon.mesh.lookAt(0, 0, 0);
            } else {
              moon.mesh.rotation.y += dtSec * 0.4;
            }
            moon.orbitLine.scale.setScalar(distMult);
            moon.orbitLine.visible = p.overlays.showOrbits;
          }

          // Optional satellite tracking camera
          if (p.cameraPreset === 'seguimiento_satelite' && moonsRef.current[0]) {
            controls.target.lerp(moonsRef.current[0].mesh.position, 0.08);
          }
        }

        // Animate Eclipse stage (Sun -> Moon -> Earth for Solar Eclipse; Sun -> Earth -> Moon for Lunar Eclipse)
        if ((p.stageMode === 'eclipse_solar' || p.stageMode === 'eclipse_lunar') && eclipseMoonMeshRef.current) {
          const eclipseDir = new THREE.Vector3(1, 0, 0); // Sun aligned along +X for crystal-clear reading
          sunLight.position.set(34, 0, 0);
          sunMarker.position.set(62, 0, 0);
          sunMarker.visible = true;
          primary?.updateSunDirection(eclipseDir);

          // Subtle orbital oscillation around exact syzygy alignment
          const wobble = Math.sin(tSim * 0.25) * 0.28;
          if (p.stageMode === 'eclipse_solar') {
            eclipseMoonMeshRef.current.position.set(4.6, wobble * 0.35, wobble);
            if (eclipseConeRef.current) {
              eclipseConeRef.current.position.set(2.3, wobble * 0.18, wobble * 0.5);
              eclipseConeRef.current.rotation.z = Math.PI / 2;
            }
          } else {
            eclipseMoonMeshRef.current.position.set(-5.2, wobble * 0.28, wobble);
            if (eclipseConeRef.current) {
              eclipseConeRef.current.position.set(-2.9, 0, 0);
              eclipseConeRef.current.rotation.z = -Math.PI / 2;
            }
          }
          eclipseMoonMeshRef.current.lookAt(0, 0, 0);
        }

        // Animate Solar System multi-body Keplerian stage
        if (p.stageMode === 'sistema_solar' && solarSystemNodesRef.current.length > 0) {
          // 1 sim second = ~2.2 Earth days in Solar System view so inner & outer planets visibly orbit
          const keplerSeconds = tSim * 86_400 * 2.2;
          for (const node of solarSystemNodesRef.current) {
            if (node.profile.id === 'sol') {
              node.rig.spinGroup.rotation.y += dtSec * 0.12;
              continue;
            }
            const sample = evaluateKeplerOrbit(
              {
                semiMajorAxisMeters: node.profile.orbit.semiMajorAxisMeters,
                eccentricity: node.profile.orbit.eccentricity,
                inclinationDeg: node.profile.orbit.inclinationDeg,
                longitudeOfAscendingNodeDeg: node.profile.orbit.longitudeOfAscendingNodeDeg,
                argumentOfPeriapsisDeg: node.profile.orbit.argumentOfPeriapsisDeg,
                orbitalPeriodSeconds: node.profile.orbit.orbitalPeriodSeconds,
                initialMeanAnomalyDeg: node.profile.orbit.initialMeanAnomalyDeg,
                retrograde: node.profile.orbit.retrograde,
                centralMassKg: SOLAR_MASS_KG,
              },
              keplerSeconds
            );
            const px = sample.normalizedPosition.x * node.visualOrbitRadius;
            const py = sample.normalizedPosition.y * node.visualOrbitRadius;
            const pz = sample.normalizedPosition.z * node.visualOrbitRadius;
            node.rig.root.position.set(px, py, pz);
            // Update local sun direction from planet toward Sun at origin
            const toSun = new THREE.Vector3(-px, -py, -pz).normalize();
            node.rig.updateSunDirection(toSun);
            node.rig.spinGroup.rotation.y += dtSec * 0.35;
            if (node.orbitLine) {
              node.orbitLine.visible = p.overlays.showOrbits;
            }
          }
        }

        // Animate Comparison stage subtle rotation
        if (p.stageMode === 'comparacion' && secondaryRigRef.current) {
          secondaryRigRef.current.updateSunDirection(sunDir);
          if (p.isPlaying) {
            secondaryRigRef.current.spinGroup.rotation.y += dtSec * 0.16 * Math.max(0.1, p.timeWarp);
          }
        }

        controls.update();
        renderer.render(scene, camera);

        // Expose lightweight debug telemetry for browser verification
        if (now - lastTelemetryPush >= 160) {
          lastTelemetryPush = now;
          p.onTelemetryUpdate?.({
            whatIfProgress,
            effectiveRotationMultiplier: effRotMult,
            effectiveGravityMs2: effGravityMs2,
            fps: lastFps,
          });
          (window as Window & { __PLANET_STUDIO_DEBUG__?: unknown }).__PLANET_STUDIO_DEBUG__ = {
            bodyId: p.activeBody.id,
            bodyName: p.activeBody.name,
            stageMode: p.stageMode,
            scaleMode: p.scaleMode,
            whatIfId: p.whatIfId,
            whatIfProgress: Number(whatIfProgress.toFixed(3)),
            effectiveRotationMultiplier: Number(effRotMult.toFixed(3)),
            effectiveGravityMs2: Number(effGravityMs2.toFixed(3)),
            interiorMode: p.activeBody.interior.mode,
            isSoftwareGl,
            fps: lastFps,
            canvasWidth: renderer.domElement.width,
            canvasHeight: renderer.domElement.height,
          };
        }

        scheduleNextFrame(tick);
      };

      scheduleNextFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        ro.disconnect();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        primaryRigRef.current?.dispose();
        secondaryRigRef.current?.dispose();
        solarSystemNodesRef.current.forEach((n) => n.rig.dispose());
        spaceEnvRef.current?.dispose();
        envTarget?.dispose();
        renderer.dispose();
      };
    }, []);

    // 2. Rebuild Deep Space Environment when preset or quality changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (spaceEnvRef.current) {
        scene.remove(spaceEnvRef.current.group);
        spaceEnvRef.current.dispose();
        spaceEnvRef.current = null;
      }
      const env = buildSpaceEnvironment(props.spaceEnvironment, props.qualityProfile);
      scene.add(env.group);
      spaceEnvRef.current = env;
    }, [props.spaceEnvironment, props.qualityProfile]);

    // 3. Rebuild Stage Meshes whenever body, stageMode, scaleMode, comparisonBodyId or quality changes
    const bodyVisualKey = JSON.stringify({
      id: props.activeBody.id,
      isEarthModel: props.activeBody.isEarthModel,
      primaryColorHex: props.activeBody.primaryColorHex,
      secondaryColorHex: props.activeBody.secondaryColorHex,
      tertiaryColorHex: props.activeBody.tertiaryColorHex,
      polarIceColorHex: props.activeBody.polarIceColorHex,
      surfaceRoughness: props.activeBody.surfaceRoughness,
      emissiveIntensity: props.activeBody.emissiveIntensity,
      axialTiltDeg: props.activeBody.axialTiltDeg,
      radiusMeters: props.activeBody.radiusMeters,
      massKg: props.activeBody.massKg,
      earthLayers: props.activeBody.earthLayers,
      procedural: props.activeBody.procedural,
      atmosphere: props.activeBody.atmosphere,
      clouds: props.activeBody.clouds,
      ocean: props.activeBody.ocean,
      rings: props.activeBody.rings,
      interior: props.activeBody.interior,
      moons: props.activeBody.moons,
      stageMode: props.stageMode,
      scaleMode: props.scaleMode,
      comparisonBodyId: props.comparisonBodyId,
      qualityProfile: props.qualityProfile,
      showApsides: props.overlays.showPeriapsisApoapsis,
    });

    useEffect(() => {
      const stage = stageGroupRef.current;
      if (!stage) return;

      // Dispose previous stage assemblies cleanly
      primaryRigRef.current?.dispose();
      primaryRigRef.current = null;
      secondaryRigRef.current?.dispose();
      secondaryRigRef.current = null;
      solarSystemNodesRef.current.forEach((n) => n.rig.dispose());
      solarSystemNodesRef.current = [];
      moonsRef.current = [];
      eclipseConeRef.current = null;
      eclipseMoonMeshRef.current = null;

      while (stage.children.length > 0) {
        const child = stage.children[0];
        stage.remove(child);
      }

      const sunVec = computePlanetarySunDirection(
        props.lighting.sunAzimuthDeg,
        props.lighting.sunDeclinationDeg
      );
      const sunDir = new THREE.Vector3(sunVec.x, sunVec.y, sunVec.z).normalize();

      if (props.stageMode === 'sistema_solar') {
        const sunProfile = getSolarSystemBodyById('sol');
        const sunRadius = props.scaleMode === 'cientifica' ? 2.6 : 3.2;
        const sunRig = buildPlanetRig(sunProfile, sunRadius, props.qualityProfile, sunDir);
        stage.add(sunRig.root);
        solarSystemNodesRef.current.push({
          profile: sunProfile,
          rig: sunRig,
          visualOrbitRadius: 0,
          orbitLine: null,
        });

        // All planets + dwarf planets orbiting Sun
        const solarBodies = SOLAR_SYSTEM_CATALOG.filter(
          (b) => b.category === 'planeta' || b.category === 'planeta_enano'
        );
        const orbitQuality: PlanetQualityProfileId =
          props.qualityProfile === 'cinematic' ? 'balanced' : 'mobile';

        for (const body of solarBodies) {
          const rScene = mapBodyRadiusToSceneUnits(
            body.radiusMeters,
            props.scaleMode,
            'solar_system'
          );
          const orbitR = mapSolarOrbitToSceneRadius(
            body.orbit.semiMajorAxisMeters,
            props.scaleMode
          );
          const rig = buildPlanetRig(body, rScene, orbitQuality, sunDir);
          stage.add(rig.root);

          const curve = sampleKeplerOrbitCurve(
            {
              semiMajorAxisMeters: body.orbit.semiMajorAxisMeters,
              eccentricity: body.orbit.eccentricity,
              inclinationDeg: body.orbit.inclinationDeg,
              longitudeOfAscendingNodeDeg: body.orbit.longitudeOfAscendingNodeDeg,
              argumentOfPeriapsisDeg: body.orbit.argumentOfPeriapsisDeg,
              orbitalPeriodSeconds: body.orbit.orbitalPeriodSeconds,
              initialMeanAnomalyDeg: body.orbit.initialMeanAnomalyDeg,
              retrograde: body.orbit.retrograde,
              centralMassKg: SOLAR_MASS_KG,
            },
            72
          );
          const orbitLine = buildOrbitLineOverlay(
            curve.normalizedPoints,
            orbitR,
            body.id === 'tierra' ? '#38bdf8' : '#64748b',
            curve.periapsisNormalized,
            curve.apoapsisNormalized,
            props.overlays.showPeriapsisApoapsis
          );
          orbitLine.visible = props.overlays.showOrbits;
          stage.add(orbitLine);

          solarSystemNodesRef.current.push({
            profile: body,
            rig,
            visualOrbitRadius: orbitR,
            orbitLine,
          });
        }
        primaryRigRef.current = sunRig;
      } else if (props.stageMode === 'comparacion') {
        const secondary = getSolarSystemBodyById(props.comparisonBodyId);
        const rA = mapBodyRadiusToSceneUnits(
          props.activeBody.radiusMeters,
          props.scaleMode,
          'comparison'
        );
        const rB = mapBodyRadiusToSceneUnits(
          secondary.radiusMeters,
          props.scaleMode,
          'comparison'
        );
        const gap = Math.max(1.2, (rA + rB) * 0.42);
        const rigA = buildPlanetRig(props.activeBody, rA, props.qualityProfile, sunDir);
        const rigB = buildPlanetRig(secondary, rB, props.qualityProfile, sunDir);
        rigA.root.position.x = -(rB * 0.55 + gap * 0.5);
        rigB.root.position.x = rA * 0.55 + gap * 0.5;
        rigA.setOverlays(props.overlays);
        stage.add(rigA.root);
        stage.add(rigB.root);
        primaryRigRef.current = rigA;
        secondaryRigRef.current = rigB;
      } else if (props.stageMode === 'eclipse_solar' || props.stageMode === 'eclipse_lunar') {
        const earthR = 1.85;
        const rig = buildPlanetRig(props.activeBody, earthR, props.qualityProfile, new THREE.Vector3(1, 0, 0));
        rig.setOverlays(props.overlays);
        stage.add(rig.root);
        primaryRigRef.current = rig;

        // Visible educational glowing Sun disc along +X so syzygy alignment is crystal clear
        const eclipseSunGeo = new THREE.SphereGeometry(1.35, 28, 20);
        const eclipseSunMat = new THREE.MeshBasicMaterial({ color: '#ffdf78' });
        const eclipseSun = new THREE.Mesh(eclipseSunGeo, eclipseSunMat);
        eclipseSun.position.set(10.5, 0, 0);
        stage.add(eclipseSun);

        const coronaGeo = new THREE.SphereGeometry(1.85, 24, 16);
        const coronaMat = new THREE.MeshBasicMaterial({
          color: '#fbbf24',
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const corona = new THREE.Mesh(coronaGeo, coronaMat);
        corona.position.set(10.5, 0, 0);
        stage.add(corona);

        // Moon sphere
        const moonGeo = new THREE.SphereGeometry(0.58, 32, 24);
        const moonMat = new THREE.MeshStandardMaterial({
          color: props.stageMode === 'eclipse_lunar' ? '#b86852' : '#c7c3bc',
          roughness: 0.9,
          metalness: 0.02,
        });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.castShadow = true;
        moonMesh.receiveShadow = true;
        moonMesh.position.set(props.stageMode === 'eclipse_solar' ? 4.4 : -4.8, 0, 0);
        stage.add(moonMesh);
        eclipseMoonMeshRef.current = moonMesh;

        // Educational semi-transparent umbral shadow cone
        const coneGeo =
          props.stageMode === 'eclipse_solar'
            ? new THREE.ConeGeometry(0.58, 4.4, 28, 1, true)
            : new THREE.ConeGeometry(1.84, 5.8, 28, 1, true);
        const coneMat = new THREE.MeshBasicMaterial({
          color: props.stageMode === 'eclipse_lunar' ? '#5c2116' : '#1e293b',
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.rotation.z = props.stageMode === 'eclipse_solar' ? Math.PI / 2 : -Math.PI / 2;
        cone.position.set(props.stageMode === 'eclipse_solar' ? 2.2 : -2.8, 0, 0);
        stage.add(cone);
        eclipseConeRef.current = cone;

        // Lunar orbit guide circle
        const pts: THREE.Vector3[] = [];
        const orbitR = props.stageMode === 'eclipse_solar' ? 4.4 : 4.8;
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR));
        }
        const orbitLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.48 })
        );
        stage.add(orbitLine);
      } else {
        // Single Planet / Satellite / Custom Planet mode
        const sceneR = mapBodyRadiusToSceneUnits(
          props.activeBody.radiusMeters,
          props.scaleMode,
          'single'
        );
        const rig = buildPlanetRig(props.activeBody, sceneR, props.qualityProfile, sunDir);
        rig.setOverlays(props.overlays);
        stage.add(rig.root);
        primaryRigRef.current = rig;

        // Build orbiting moons if any
        props.activeBody.moons.forEach((moon, idx) => {
          const moonSceneR = Math.max(
            sceneR * 0.08,
            Math.min(
              sceneR * 0.28,
              sceneR * Math.pow(moon.radiusMeters / Math.max(1, props.activeBody.radiusMeters), 0.45) * 0.48
            )
          );
          const moonGeo = new THREE.SphereGeometry(moonSceneR, 24, 18);
          const moonMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(moon.primaryColorHex),
            roughness: moon.icy ? 0.55 : 0.92,
            metalness: 0.04,
          });
          const moonMesh = new THREE.Mesh(moonGeo, moonMat);
          moonMesh.name = `orbiting-moon-${moon.id}`;
          moonMesh.castShadow = true;
          moonMesh.receiveShadow = true;
          stage.add(moonMesh);

          const orbitPts: Vec3Point[] = [];
          const orbR = sceneR * moon.visualOrbitRadiusMultiple;
          const incRad = (moon.inclinationDeg * Math.PI) / 180;
          for (let s = 0; s <= 64; s++) {
            const a = (s / 64) * Math.PI * 2;
            orbitPts.push({
              x: Math.cos(a),
              y: Math.sin(a) * Math.sin(incRad),
              z: -Math.sin(a) * (1 - moon.eccentricity * 0.5),
            });
          }
          const orbitLine = buildOrbitLineOverlay(orbitPts, orbR, '#64748b');
          orbitLine.visible = props.overlays.showOrbits;
          stage.add(orbitLine);

          moonsRef.current.push({
            configIndex: idx,
            mesh: moonMesh,
            orbitLine,
            baseOrbitMultiple: moon.visualOrbitRadiusMultiple,
            phaseRad: (moon.initialPhaseDeg * Math.PI) / 180,
            periodHours: moon.orbitalPeriodHours,
            inclinationRad: incRad,
            eccentricity: moon.eccentricity,
            tidallyLocked: moon.tidallyLocked,
            retrograde: moon.retrograde,
          });
        });
      }
      // Guarantee immediate first-frame paint and accurate camera framing right after stage rebuild
      applyCameraNow(propsRef.current.cameraPreset);
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    }, [bodyVisualKey]);

    // 4. Sync Overlay visibility immediately without rebuilding meshes
    useEffect(() => {
      primaryRigRef.current?.setOverlays(props.overlays);
    }, [props.overlays]);

    // 5. Apply Camera Preset on explicit user or demo request
    useEffect(() => {
      applyCameraNow(props.cameraPreset);
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    }, [props.cameraPreset, props.cameraRequestNonce, props.stageMode]);

    return (
      <div className="relative w-full h-full bg-[#040710] overflow-hidden select-none">
        <div
          ref={containerRef}
          data-testid="planet-studio-canvas-host"
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />
        {contextLost && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#040710] text-slate-200 p-6 text-center">
            <div className="max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-2">
              <p className="text-sm font-bold">Contexto WebGL pausado por el navegador</p>
              <p className="text-xs text-slate-400">
                Planet Studio restaurará la escena planetaria automáticamente en cuanto el navegador libere memoria gráfica.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);

interface Vec3Point {
  x: number;
  y: number;
  z: number;
}

export default PlanetStudioViewport;
