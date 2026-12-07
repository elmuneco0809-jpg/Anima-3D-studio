/**
 * FRECUENCIA 404: EL INVENTARIO NOCTURNO — 3D Observatory Viewport & Video Exporter
 * Pedro Unified Studio · Audio Studio 2.0
 *
 * Escena 3D interactiva del Observatorio Nocturno:
 * - Cúpula arquitectónica con costillas radiales, ventanal estrellado y piso técnico.
 * - Consola de telemetría multipieza con núcleo holográfico ENTIDAD-01 y 9 barras reactivas a la voz.
 * - Actores Human Evolution 2.0 (Elena y Daniel) con lip-sync, expresiones, mirada y taza de café en mano.
 * - Exportador real de video (480p / 720p / 1080p) con mezcla estéreo de Audio Studio 2.0 + subtítulos.
 */

import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { PLATICA_PHONE_BOX } from '../platicaEntrada/platicaEntradaProduction';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildStylizedHumanRig,
  type StylizedHumanRig,
} from '../../humanStudio/StylizedHumanBuilder';
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
import { UNIVERSAL_OUTFIT_PRESETS, applyOutfitPresetPreservingIdentity } from '../../humanStudio/humanPresets';
import type { HumanCharacterProfile } from '../../humanStudio/humanTypes';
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
  evaluateFrecuencia404Scene,
  type EvaluatedFrecuencia404Scene,
  type Frecuencia404Project,
} from './frecuencia404Timeline';
import { buildEntradaCalidaSet, type EntradaCalidaSetHandle } from '../platicaEntrada/entradaCalidaSet';

export interface Frecuencia404ViewportHandle {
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

export interface Frecuencia404ViewportProps {
  project: Frecuencia404Project;
  timeSec: number;
  isPlaying: boolean;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
  onFrameEvaluated?: (frame: EvaluatedFrecuencia404Scene) => void;
  onAdvanceTime?: (nextTimeSec: number) => void;
  className?: string;
  /** Opcional: evaluador de escena alternativo (p. ej. demo «Voz Viva»). Por defecto Frecuencia 404. */
  evaluateScene?: typeof evaluateFrecuencia404Scene;
  /** Opcional: tipo de producción para el exportador universal. Por defecto 'frecuencia_404'. */
  productionKind?: 'frecuencia_404' | 'custom';
  /**
   * Escenario (se fija al montar). 'observatorio' (por defecto, Frecuencia 404 / Voz Viva) o 'entrada_calida'
   * («Plática antes de entrar»: exterior cálido con su propia iluminación, puerta animada y sombras siempre activas).
   */
  environment?: 'observatorio' | 'entrada_calida';
  /** LOD de los personajes (se fija al montar). Por defecto 0, o 1 con GL por software. */
  characterLod?: 0 | 1 | 2;
  /**
   * HP2.3: atuendo por producción (id de `UNIVERSAL_OUTFIT_PRESETS`, se fija al montar). Se aplica con
   * `applyOutfitPresetPreservingIdentity`: cambia la ropa sin tocar rostro, pelo ni voz del personaje.
   */
  castOutfits?: Partial<Record<'elena' | 'daniel', string>>;
}

interface ObservatorySetHandle {
  root: THREE.Group;
  entityOuterRing: THREE.Mesh;
  entityInnerRing: THREE.Mesh;
  entityCoreSphere: THREE.Mesh;
  entityCoreMat: THREE.MeshStandardMaterial;
  entityLight: THREE.PointLight;
  eqBars: THREE.Mesh[];
  eqBarMats: THREE.MeshStandardMaterial[];
  starField: THREE.Points;
  dispose: () => void;
}

function buildObservatorySet(castShadow: boolean): ObservatorySetHandle {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Technical observatory circular floor + radial inlay rings
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b2434',
      roughness: 0.72,
      metalness: 0.18,
    })
  );
  const floor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.8, 6.8, 0.16, 48)), floorMat);
  floor.position.set(0, -0.08, -0.3);
  floor.receiveShadow = true;
  root.add(floor);

  const ringInlayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2e3f58',
      roughness: 0.5,
      metalness: 0.45,
    })
  );
  for (const r of [1.85, 3.4, 5.2]) {
    const inlay = new THREE.Mesh(trackGeo(new THREE.RingGeometry(r - 0.04, r + 0.04, 48)), ringInlayMat);
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.set(0, 0.004, -0.3);
    root.add(inlay);
  }

  // 2. Curved observatory dome wall (back semi-cylinder) + architectural ribs
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#131b2b',
      roughness: 0.8,
      metalness: 0.2,
      side: THREE.BackSide,
    })
  );
  const domeWall = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(7.2, 32, 20, Math.PI * 0.1, Math.PI * 0.8, 0.15, Math.PI * 0.44)),
    wallMat
  );
  domeWall.position.set(0, 0.1, -0.4);
  root.add(domeWall);

  const ribMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2b394e',
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.34;
    const rib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.6, 0.08, 8, 28, Math.PI * 0.46)), ribMat);
    rib.position.set(0, 0.0, -0.4);
    rib.rotation.y = Math.PI / 2 + angle;
    root.add(rib);
  }

  // 3. Starfield skylight backdrop visible behind console
  const starCount = 240;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = ((i * 73) % 100) / 100;
    const v = ((i * 137) % 100) / 100;
    const theta = (u - 0.5) * Math.PI * 1.15;
    const phi = 0.2 + v * 0.85;
    const radius = 6.2;
    starPositions[i * 3] = Math.sin(theta) * Math.cos(phi) * radius;
    starPositions[i * 3 + 1] = 1.1 + Math.sin(phi) * radius * 0.72;
    starPositions[i * 3 + 2] = -0.4 - Math.cos(theta) * Math.cos(phi) * radius;
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: '#dbeafe',
      size: 0.085,
      transparent: true,
      opacity: 0.88,
    })
  );
  const starField = new THREE.Points(starGeo, starMat);
  root.add(starField);

  // 4. Multi-part Central Telemetry Console (Channel 404)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 0, -0.78);
  root.add(consoleGroup);

  const consoleBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#222e42',
      roughness: 0.48,
      metalness: 0.48,
    })
  );
  const consoleTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3b4e6b',
      roughness: 0.36,
      metalness: 0.65,
    })
  );
  const baseDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 0.88, 0.82)), consoleBodyMat);
  baseDesk.position.set(0, 0.44, 0);
  baseDesk.castShadow = castShadow;
  baseDesk.receiveShadow = true;
  consoleGroup.add(baseDesk);

  const slantedPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 0.14, 0.56)), consoleTrimMat);
  slantedPanel.position.set(0, 0.94, 0.12);
  slantedPanel.rotation.x = 0.24;
  consoleGroup.add(slantedPanel);

  // Left & Right side wing monitors
  const wingScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0b1829',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    })
  );
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.42, 0.06)), consoleTrimMat);
    frame.position.set(side * 0.96, 1.24, -0.14);
    frame.rotation.y = -side * 0.26;
    consoleGroup.add(frame);

    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.6, 0.34)), wingScreenMat);
    screen.position.set(side * 0.96, 1.24, -0.105);
    screen.rotation.y = -side * 0.26;
    consoleGroup.add(screen);
  }

  // Console button strips (warm amber & cyan tactile keys)
  const keyAmberMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.55 })
  );
  const keyCyanMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.55 })
  );
  for (let k = -4; k <= 4; k++) {
    const keyMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.03, 0.07)),
      k % 2 === 0 ? keyCyanMat : keyAmberMat
    );
    keyMesh.position.set(k * 0.2, 1.0, 0.22);
    keyMesh.rotation.x = 0.24;
    consoleGroup.add(keyMesh);
  }

  // 5. ENTIDAD-01 Holographic Signal Core & 9 Voice-Reactive Equalizer Bars
  const emitterPedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 24)),
    consoleTrimMat
  );
  emitterPedestal.position.set(0, 0.96, -0.12);
  consoleGroup.add(emitterPedestal);

  const entityCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: '#a855f7',
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.25,
    })
  );
  const entityCoreSphere = new THREE.Mesh(
    trackGeo(new THREE.IcosahedronGeometry(0.16, 1)),
    entityCoreMat
  );
  entityCoreSphere.position.set(0, 1.48, -0.12);
  consoleGroup.add(entityCoreSphere);

  const entityOuterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.34, 0.018, 10, 40)),
    entityCoreMat
  );
  entityOuterRing.position.set(0, 1.48, -0.12);
  consoleGroup.add(entityOuterRing);

  const entityInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.24, 0.014, 10, 32)),
    entityCoreMat
  );
  entityInnerRing.position.set(0, 1.48, -0.12);
  entityInnerRing.rotation.x = Math.PI / 3;
  consoleGroup.add(entityInnerRing);

  const eqBars: THREE.Mesh[] = [];
  const eqBarMats: THREE.MeshStandardMaterial[] = [];
  const barGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.42, 0.036));
  for (let b = 0; b < 9; b++) {
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#a855f7',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    const bar = new THREE.Mesh(barGeo, bMat);
    bar.position.set((b - 4) * 0.085, 1.24, -0.34);
    consoleGroup.add(bar);
    eqBars.push(bar);
    eqBarMats.push(bMat);
  }

  const entityLight = new THREE.PointLight('#a855f7', 3.5, 6.5, 1.6);
  entityLight.position.set(0, 1.56, -0.6);
  root.add(entityLight);

  // 6. Side Observatory Telescope Silhouette (right-back architectural focal landmark)
  const scopeBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 1.15, 16)), ribMat);
  scopeBase.position.set(2.8, 0.57, -2.55);
  root.add(scopeBase);

  const scopeTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 2.3, 18)), consoleTrimMat);
  scopeTube.position.set(2.6, 1.82, -2.45);
  scopeTube.rotation.z = 0.56;
  scopeTube.rotation.x = -0.22;
  root.add(scopeTube);

  // 7. Warm desk lamp on left side rack
  const lampStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.14, 0.55, 12)), ribMat);
  lampStand.position.set(-2.35, 0.28, -1.35);
  root.add(lampStand);
  const lampHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.2,
    })
  );
  const lampShade = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 14, 10)), lampHeadMat);
  lampShade.position.set(-2.35, 0.62, -1.35);
  root.add(lampShade);

  return {
    root,
    entityOuterRing,
    entityInnerRing,
    entityCoreSphere,
    entityCoreMat,
    entityLight,
    eqBars,
    eqBarMats,
    starField,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function buildCoffeeMugProp(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.044, 0.038, 0.105, 14);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.08 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  const coffeeGeo = new THREE.CylinderGeometry(0.039, 0.039, 0.01, 14);
  const coffeeMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.2 });
  const coffee = new THREE.Mesh(coffeeGeo, coffeeMat);
  coffee.position.y = 0.046;
  group.add(coffee);

  const handleGeo = new THREE.TorusGeometry(0.03, 0.008, 8, 14, Math.PI);
  const handle = new THREE.Mesh(handleGeo, bodyMat);
  handle.position.set(0.042, 0.002, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);

  group.position.set(0.02, -0.05, 0.05);
  return {
    group,
    dispose: () => {
      bodyGeo.dispose();
      bodyMat.dispose();
      coffeeGeo.dispose();
      coffeeMat.dispose();
      handleGeo.dispose();
    },
  };
}

/** Teléfono low poly para el socket de la mano (pantalla en +Z de la palma, eje largo hacia los dedos). */
function buildPhoneProp(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  // HP2.2: mismas dimensiones que el agarre por dedo (PLATICA_PHONE_BOX).
  const ph = PLATICA_PHONE_BOX.halfExtents;
  const bodyGeo = new THREE.BoxGeometry(ph.x * 2, ph.y * 2, ph.z * 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.38, metalness: 0.35 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.name = 'TelefonoCuerpo';
  group.add(body);
  const screenGeo = new THREE.PlaneGeometry(0.06, 0.124);
  const screenMat = new THREE.MeshStandardMaterial({
    color: '#9cc7ff',
    emissive: '#7fb2ff',
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 0.0048;
  screen.name = 'TelefonoPantalla';
  group.add(screen);
  // Dorso contra la palma, pantalla hacia fuera; los dedos rodean el borde (agarre por dedo)
  group.position.set(PLATICA_PHONE_BOX.center.x, PLATICA_PHONE_BOX.center.y, PLATICA_PHONE_BOX.center.z);
  group.quaternion.set(...PLATICA_PHONE_BOX.quaternion);
  group.visible = false;
  return {
    group,
    dispose: () => {
      bodyGeo.dispose();
      bodyMat.dispose();
      screenGeo.dispose();
      screenMat.dispose();
    },
  };
}

export const Frecuencia404Viewport = forwardRef<
  Frecuencia404ViewportHandle,
  Frecuencia404ViewportProps
>(function Frecuencia404Viewport(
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
    evaluateScene,
    productionKind,
    environment,
    characterLod,
    castOutfits,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const setRef = useRef<ObservatorySetHandle | null>(null);
  const elenaRigRef = useRef<StylizedHumanRig | null>(null);
  const danielRigRef = useRef<StylizedHumanRig | null>(null);
  const mugRef = useRef<{ group: THREE.Group; dispose: () => void } | null>(null);
  const phonesRef = useRef<{ elena: THREE.Group; daniel: THREE.Group } | null>(null);
  const entradaRef = useRef<EntradaCalidaSetHandle | null>(null);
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
    evaluateScene,
    productionKind,
    environment,
    characterLod,
    castOutfits,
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
    evaluateScene,
    productionKind,
    environment,
    characterLod,
    castOutfits,
  };

  const renderAtTime = useRef<(tSec: number) => EvaluatedFrecuencia404Scene | null>(() => null);

  // Mount Three.js scene, observatory set, and Elena/Daniel Human Evolution 2.0 rigs ONCE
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
    const envKind = propsRef.current.environment ?? 'observatorio';
    const isEntrada = envKind === 'entrada_calida';

    const maxDpr = isSoftwareGl ? 1 : Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // La entrada cálida es un set pequeño: sombras siempre (sin ellas los pies «flotan» sobre la banqueta)
    const enableShadows = !isSoftwareGl || isEntrada;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    if (isEntrada) {
      scene.background = new THREE.Color('#f2b98f');
      scene.fog = new THREE.Fog('#f0b892', 10, 30);
    } else {
      scene.background = new THREE.Color('#0c1220');
      scene.fog = new THREE.FogExp2('#0e1628', 0.032);
    }
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = isEntrada ? 0.32 : 0.45;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    camera.position.set(0.3, 2.3, 5.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 1.1;
    controls.maxDistance = 10.5;
    controls.target.set(0, isEntrada ? 1.2 : 1.32, isEntrada ? -1.1 : -0.35);
    controls.enabled = false;
    controlsRef.current = controls;

    let obsSet: ObservatorySetHandle | null = null;
    let entradaSet: EntradaCalidaSetHandle | null = null;
    if (isEntrada) {
      // Exterior cálido: el set trae su propia luz (sol bajo, relleno frío, faroles, interior encendido)
      entradaSet = buildEntradaCalidaSet(enableShadows);
      scene.add(entradaSet.root);
      entradaRef.current = entradaSet;
    } else {
      // Three-point Observatory Lighting (warm desk key + cool moonlight rim + soft hemisphere)
      const hemi = new THREE.HemisphereLight('#93c5fd', '#27201c', 0.85);
      scene.add(hemi);

      const warmKey = new THREE.DirectionalLight('#ffd7a8', 1.85);
      warmKey.position.set(-4.8, 5.2, 3.6);
      warmKey.castShadow = enableShadows;
      if (enableShadows) {
        warmKey.shadow.mapSize.set(1024, 1024);
        warmKey.shadow.bias = -0.0005;
      }
      scene.add(warmKey);

      const moonRim = new THREE.DirectionalLight('#7dd3fc', 1.1);
      moonRim.position.set(4.5, 4.4, -3.8);
      scene.add(moonRim);

      const deskGlow = new THREE.PointLight('#fbbf24', 3.4, 7.5, 1.7);
      deskGlow.position.set(-2.2, 1.1, -1.1);
      scene.add(deskGlow);

      obsSet = buildObservatorySet(enableShadows);
      scene.add(obsSet.root);
      setRef.current = obsSet;
    }

    // Human Evolution 2.0 Rigs: Elena & Daniel
    const lod = propsRef.current.characterLod ?? (isSoftwareGl ? 1 : 0);
    const dress = (profile: HumanCharacterProfile, presetId?: string): HumanCharacterProfile => {
      const preset = presetId ? UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === presetId) : undefined;
      return preset ? applyOutfitPresetPreservingIdentity(profile, preset) : profile;
    };
    const outfits = propsRef.current.castOutfits ?? {};
    const elenaRig = buildStylizedHumanRig(dress(resolveCastCharacterProfile('elena-adult-f'), outfits.elena), {
      lod,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(elenaRig.root);
    elenaRigRef.current = elenaRig;

    const danielRig = buildStylizedHumanRig(dress(resolveCastCharacterProfile('daniel'), outfits.daniel), {
      lod,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(danielRig.root);
    danielRigRef.current = danielRig;

    const mug = buildCoffeeMugProp();
    danielRig.sockets.hand_r.add(mug.group);
    mugRef.current = mug;
    const phoneE = buildPhoneProp();
    const phoneD = buildPhoneProp();
    elenaRig.sockets.hand_r.add(phoneE.group);
    danielRig.sockets.hand_r.add(phoneD.group);
    phonesRef.current = { elena: phoneE.group, daniel: phoneD.group };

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

    // Initial deterministic paint
    renderAtTime.current(propsRef.current.timeSec);

    return () => {
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      mug.dispose();
      phoneE.dispose();
      phoneD.dispose();
      elenaRig.dispose();
      danielRig.dispose();
      obsSet?.dispose();
      entradaSet?.dispose();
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
      mugRef.current = null;
      phonesRef.current = null;
      entradaRef.current = null;
    };
  }, []);

  renderAtTime.current = (tSec: number) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const obsSet = setRef.current;
    const elenaRig = elenaRigRef.current;
    const danielRig = danielRigRef.current;
    if (!renderer || !scene || !camera || (!obsSet && !entradaRef.current) || !elenaRig || !danielRig) return null;

    const {
      project: proj,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
      evaluateScene: evalFn = evaluateFrecuencia404Scene,
    } = propsRef.current;
    const evaluated = evalFn({
      timeSec: tSec,
      project: proj,
      elenaProps: elenaRig.proportions,
      danielProps: danielRig.proportions,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    });

    // Apply Elena rig
    elenaRig.root.position.set(...evaluated.elena.worldPos);
    elenaRig.root.rotation.y = evaluated.elena.worldYaw;
    elenaRig.applyPhysicalActorFrame(evaluated.elena.frame, tSec, 0.25);

    // Apply Daniel rig + coffee mug visibility
    danielRig.root.position.set(...evaluated.daniel.worldPos);
    danielRig.root.rotation.y = evaluated.daniel.worldYaw;
    danielRig.applyPhysicalActorFrame(evaluated.daniel.frame, tSec, 0.25);
    if (mugRef.current) {
      mugRef.current.group.visible = evaluated.daniel.holdingMug;
    }
    if (phonesRef.current) {
      phonesRef.current.elena.visible = Boolean(evaluated.elena.holdingPhone);
      phonesRef.current.daniel.visible = Boolean(evaluated.daniel.holdingPhone);
    }
    const entrada = entradaRef.current;
    if (entrada) {
      entrada.setDoorOpen(evaluated.setState?.doorOpen ?? 0);
      entrada.update(tSec);
    }

    // Animate ENTIDAD-01 holographic rings, core & voice-reactive equalizer bars
    if (obsSet) {
      const coreColor = new THREE.Color(evaluated.entityCore.colorHex);
      obsSet.entityCoreMat.color.copy(coreColor);
      obsSet.entityCoreMat.emissive.copy(coreColor);
      obsSet.entityCoreMat.emissiveIntensity = 0.45 + evaluated.entityCore.energy * 1.4;
      const coreScale = 0.85 + evaluated.entityCore.energy * 0.42;
      obsSet.entityCoreSphere.scale.setScalar(coreScale);
      obsSet.entityCoreSphere.rotation.y = evaluated.entityCore.ringRotationRad;
      obsSet.entityOuterRing.rotation.z = evaluated.entityCore.ringRotationRad * 0.8;
      obsSet.entityOuterRing.rotation.x = Math.sin(tSec * 0.9) * 0.35;
      obsSet.entityInnerRing.rotation.y = -evaluated.entityCore.ringRotationRad * 1.3;
      obsSet.entityLight.color.copy(coreColor);
      obsSet.entityLight.intensity = 1.6 + evaluated.entityCore.energy * 5.2;

      for (let i = 0; i < obsSet.eqBars.length; i++) {
        const level = evaluated.entityCore.bars[i] ?? 0.2;
        obsSet.eqBars[i].scale.y = Math.max(0.15, level * 1.35);
        obsSet.eqBarMats[i].emissive.copy(coreColor);
        obsSet.eqBarMats[i].emissiveIntensity = 0.4 + level * 1.2;
      }

      obsSet.starField.rotation.y = tSec * 0.008;
    }

    // Camera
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
    return evaluated;
  };

  useEffect(() => {
    const ev = renderAtTime.current(timeSec);
    if (ev && onFrameEvaluated) onFrameEvaluated(ev);
  }, [timeSec, project.cameraMode, project.subtitlesEnabled, project.dialogueScript, visemeMap]);

  // Playback / orbit loop
  useEffect(() => {
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastClockMs = performance.now();
    let lastHudNotifyMs = 0;

    const scheduleNext = (fn: () => void) => {
      if (disposed) return;
      if (isSoftwareGlRef.current) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(fn);
        }, 32);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - lastClockMs) / 1000));
      lastClockMs = now;

      const cur = propsRef.current;
      if (isExportingRef.current) {
        scheduleNext(tick);
        return;
      }
      const totalDur = cur.effectiveDurationSec ?? cur.project.durationSec;
      if (cur.isPlaying) {
        const nextT = cur.timeSec + dt;
        const clamped = nextT >= totalDur ? 0 : nextT;
        const ev = renderAtTime.current(clamped);
        if (cur.onAdvanceTime) cur.onAdvanceTime(clamped);
        if (ev && cur.onFrameEvaluated && now - lastHudNotifyMs > 85) {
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

  useImperativeHandle(ref, () => ({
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
      const camera = cameraRef.current;
      if (!renderer || !camera) throw new Error('Renderizador 3D no inicializado.');

      const origW = renderer.domElement.width;
      const origH = renderer.domElement.height;
      const origAspect = camera.aspect;
      const origPixelRatio = renderer.getPixelRatio();
      const totalDur = propsRef.current.effectiveDurationSec ?? propsRef.current.project.durationSec;
      const rangeDur = Math.max(0.5, endSec - startSec);
      const segments =
        segmented && rangeDur > 26
          ? buildAutoExportSegments(rangeDur, 22).map((seg) => ({
              ...seg,
              startSec: Number((startSec + seg.startSec).toFixed(3)),
              endSec: Number((startSec + seg.endSec).toFixed(3)),
            }))
          : undefined;

      return exportUniversalVideo({
        projectId: propsRef.current.project.id,
        projectTitle: propsRef.current.project.title,
        productionKind: propsRef.current.productionKind ?? 'frecuencia_404',
        durationSec: totalDur,
        range: { startSec, endSec },
        mode,
        resolution,
        aspectRatio,
        fps,
        graphicsProfile: propsRef.current.project.qualityProfile,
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
          camera.aspect = outW / outH;
          camera.updateProjectionMatrix();
          renderer.setSize(outW, outH, false);
        },
        renderFrame: ({ timeSec: tFrame, ctx, width: outW, height: outH }) => {
          const ev = renderAtTime.current(tFrame);
          ctx.fillStyle = '#0c1220';
          ctx.fillRect(0, 0, outW, outH);
          ctx.drawImage(renderer.domElement, 0, 0, outW, outH);

          if (propsRef.current.project.letterboxEnabled) {
            const barH = Math.round(outH * 0.08);
            ctx.fillStyle = '#05080f';
            ctx.fillRect(0, 0, outW, barH);
            ctx.fillRect(0, outH - barH, outW, barH);
          }

          if (propsRef.current.project.subtitlesEnabled && ev?.activeSubtitle) {
            const line = `${ev.activeSubtitle.speaker}: ${ev.activeSubtitle.text}`;
            ctx.font = `600 ${Math.round(outH * 0.034)}px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            const padX = Math.round(outW * 0.02);
            const metrics = ctx.measureText(line);
            const boxW = Math.min(outW - 48, metrics.width + padX * 2);
            const boxH = Math.round(outH * 0.074);
            const boxY = outH - Math.round(outH * 0.17);
            ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
            ctx.fillRect((outW - boxW) * 0.5, boxY, boxW, boxH);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(line, outW * 0.5, boxY + boxH * 0.68, outW - 64);
          }

          if (ev && ev.fadeToBlackAlpha > 0.01) {
            ctx.fillStyle = `rgba(0, 0, 0, ${ev.fadeToBlackAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, outW, outH);
          }
        },
        endExport: () => {
          isExportingRef.current = false;
          renderer.setPixelRatio(origPixelRatio);
          camera.aspect = origAspect;
          camera.updateProjectionMatrix();
          renderer.setSize(
            Math.max(320, Math.round(origW / Math.max(1, origPixelRatio))),
            Math.max(200, Math.round(origH / Math.max(1, origPixelRatio))),
            false
          );
          renderAtTime.current(propsRef.current.timeSec);
        },
      });
    },
  }));

  return (
    <div
      ref={containerRef}
      data-testid="frecuencia-404-viewport"
      className={className ?? 'relative w-full h-full bg-[#0c1220] overflow-hidden'}
    />
  );
});

export default Frecuencia404Viewport;
