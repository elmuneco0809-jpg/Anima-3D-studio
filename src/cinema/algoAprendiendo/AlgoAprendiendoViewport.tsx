/**
 * ALGO ESTÁ APRENDIENDO A SER HUMANO — 3D Psychological Horror Viewport & Video Exporter
 * Pedro Unified Studio · Voice Studio — Human & Creature Performance V1.0
 *
 * Escena 3D nocturna reutilizable:
 * - Dormitorio con cama, mesa de noche, lámpara conmutable y puerta articulada hacia el pasillo.
 * - Pasillo oscuro hacia la cocina (sin revelar a la entidad) con foco de techo con parpadeo eléctrico.
 * - Espejo anómalo 3D con cámara reflectora y segundo rig independiente de Elena (Human Evolution 2.0):
 *   cuando Elena retrocede asustada, su reflejo permanece inmóvil en el cristal y sonríe lentamente.
 * - Exportador real de video (480p / 720p / 1080p) con mezcla estéreo Master WAV, subtítulos limpios y corte a negro.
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
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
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
import { getHorrorLightingPreset } from '../horror/horrorLibrary';
import {
  ALGO_APRENDIENDO_MIRROR_X,
  ALGO_APRENDIENDO_MIRROR_Z,
  evaluateAlgoAprendiendoScene,
  type AlgoAprendiendoProject,
  type EvaluatedAlgoAprendiendoScene,
} from './algoAprendiendoTimeline';

export interface AlgoAprendiendoViewportHandle {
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

export interface AlgoAprendiendoViewportProps {
  project: AlgoAprendiendoProject;
  timeSec: number;
  isPlaying: boolean;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
  onFrameEvaluated?: (frame: EvaluatedAlgoAprendiendoScene) => void;
  onAdvanceTime?: (nextTimeSec: number) => void;
  className?: string;
}

interface NocturnalApartmentHandle {
  root: THREE.Group;
  doorPivot: THREE.Group;
  ambientLight: THREE.AmbientLight;
  moonLight: THREE.DirectionalLight;
  lampLight: THREE.PointLight;
  lampShadeMat: THREE.MeshStandardMaterial;
  hallBulbLight: THREE.PointLight;
  hallBulbMat: THREE.MeshStandardMaterial;
  mirrorFaceLight: THREE.PointLight;
  mirrorRimLight: THREE.PointLight;
  mirrorGlassMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

function buildNocturnalApartmentSet(castShadow: boolean): NocturnalApartmentHandle {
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

  // Materials — rich nocturnal palette with readable depth (not flat black)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b2019', roughness: 0.78, metalness: 0.06 })
  );
  const plankAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#221914', roughness: 0.85, metalness: 0.04 })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b2435', roughness: 0.84, metalness: 0.08 })
  );
  const darkAbyssWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0c111b', roughness: 0.92, metalness: 0.05 })
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141b28', roughness: 0.9, metalness: 0.04 })
  );
  const trimWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b291e', roughness: 0.65, metalness: 0.12 })
  );
  const duvetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#22304b', roughness: 0.88, metalness: 0.02 })
  );
  const pillowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#9aa8bd', roughness: 0.82, metalness: 0.02 })
  );

  // 1. Main wooden floor (bedroom + hallway + mirror chamber)
  const mainFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.14, 9.2)), floorMat);
  mainFloor.position.set(-0.2, -0.07, -0.9);
  mainFloor.receiveShadow = true;
  root.add(mainFloor);

  // Floorboard strips for spatial perspective & depth cues
  for (let x = -3.0; x <= 2.4; x += 0.45) {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.008, 8.6)), plankAccentMat);
    strip.position.set(x, 0.004, -0.9);
    root.add(strip);
  }

  // Ceiling
  const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.14, 9.2)), ceilingMat);
  ceiling.position.set(-0.2, 2.92, -0.9);
  root.add(ceiling);

  // 2. Bedroom walls (left wall x=-2.5, back bedroom wall z=2.75)
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.0, 9.0)), wallMat);
  leftWall.position.set(-2.55, 1.45, -0.9);
  root.add(leftWall);

  const backBedroomWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 3.0, 0.18)), wallMat);
  backBedroomWall.position.set(-0.2, 1.45, 2.75);
  root.add(backBedroomWall);

  const rightHallWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.0, 8.8)), wallMat);
  rightHallWall.position.set(1.75, 1.45, -1.0);
  root.add(rightHallWall);

  // Moonlight window frame on bedroom left wall
  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#34537c',
      emissive: '#3b6496',
      emissiveIntensity: 0.72,
      roughness: 0.25,
    })
  );
  const windowPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 1.25)), windowGlowMat);
  windowPane.position.set(-2.45, 1.65, 1.45);
  windowPane.rotation.y = Math.PI / 2;
  root.add(windowPane);

  // 3. Bedroom Furniture: Bed + Nightstand + Switchable Warm Bedside Lamp
  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.42, 1.9)), trimWoodMat);
  bedFrame.position.set(-1.72, 0.21, 1.62);
  bedFrame.castShadow = castShadow;
  bedFrame.receiveShadow = true;
  root.add(bedFrame);

  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.24, 1.82)), duvetMat);
  mattress.position.set(-1.72, 0.5, 1.62);
  root.add(mattress);

  const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.98, 0.12)), trimWoodMat);
  headboard.position.set(-1.72, 0.62, 2.55);
  root.add(headboard);

  const pillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.16, 0.38)), pillowMat);
  pillow.position.set(-1.72, 0.68, 2.26);
  root.add(pillow);

  const nightstand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.56, 0.44)), trimWoodMat);
  nightstand.position.set(-0.78, 0.28, 2.28);
  nightstand.castShadow = castShadow;
  root.add(nightstand);

  const lampBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 14)),
    trimWoodMat
  );
  lampBase.position.set(-0.78, 0.67, 2.28);
  root.add(lampBase);

  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e5c99d',
      emissive: '#ffaa4f',
      emissiveIntensity: 0.05,
      roughness: 0.55,
    })
  );
  const lampShade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.09, 0.16, 0.2, 16)),
    lampShadeMat
  );
  lampShade.position.set(-0.78, 0.85, 2.28);
  root.add(lampShade);

  // 4. Bedroom-to-Hallway Partition Wall + Articulated Door (z = 0.52)
  const partLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 2.9, 0.14)), wallMat);
  partLeft.position.set(-1.82, 1.45, 0.52);
  root.add(partLeft);

  const partTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.68, 0.14)), wallMat);
  partTop.position.set(-0.56, 2.56, 0.52);
  root.add(partTop);

  const partRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.9, 0.14)), wallMat);
  partRight.position.set(0.86, 1.45, 0.52);
  root.add(partRight);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.1, 0, 0.52);
  const doorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 2.18, 0.06)), trimWoodMat);
  doorMesh.position.set(0.48, 1.09, 0);
  doorMesh.castShadow = castShadow;
  doorPivot.add(doorMesh);
  const doorKnob = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.032, 10, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#c4a46a', metalness: 0.78, roughness: 0.25 }))
  );
  doorKnob.position.set(0.86, 1.04, 0.05);
  doorPivot.add(doorKnob);
  root.add(doorPivot);

  // 5. Overhead Hallway Flickering Light Bulb (x=0.1, y=2.66, z=-0.95)
  const cord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8)),
    darkAbyssWallMat
  );
  cord.position.set(0.1, 2.74, -0.95);
  root.add(cord);

  const hallBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dce9ff',
      emissive: '#cfe2ff',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    })
  );
  const hallBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 14, 14)), hallBulbMat);
  hallBulb.position.set(0.1, 2.58, -0.95);
  root.add(hallBulb);

  // 6. Wall Containing the Anomalous 3D Mirror Portal (z = ALGO_APRENDIENDO_MIRROR_Z = -2.18)
  // Opening centered at x = ALGO_APRENDIENDO_MIRROR_X (-0.35), width = 1.24, height = 1.90 (y: 0.36..2.26)
  const mx = ALGO_APRENDIENDO_MIRROR_X;
  const mz = ALGO_APRENDIENDO_MIRROR_Z;

  // Left wall segment next to mirror
  const mirrorWallL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 2.9, 0.16)), wallMat);
  mirrorWallL.position.set(mx - 1.4, 1.45, mz);
  root.add(mirrorWallL);

  // Bottom wall segment under mirror
  const mirrorWallBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.38, 0.16)), wallMat);
  mirrorWallBot.position.set(mx, 0.19, mz);
  root.add(mirrorWallBot);

  // Top wall segment above mirror
  const mirrorWallTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.66, 0.16)), wallMat);
  mirrorWallTop.position.set(mx, 2.59, mz);
  root.add(mirrorWallTop);

  // Right divider between mirror and dark kitchen corridor opening (kitchen abyss sits at x: +0.55..+1.7)
  const kitchenArchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.62, 0.18)), darkAbyssWallMat);
  kitchenArchTop.position.set(1.02, 2.58, mz);
  root.add(kitchenArchTop);

  // Dark kitchen abyss corridor behind right archway (NEVER reveals entity — pure darkness & counter silhouette)
  const kitchenBackWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 2.9, 0.18)), darkAbyssWallMat);
  kitchenBackWall.position.set(1.1, 1.45, -4.6);
  root.add(kitchenBackWall);

  const kitchenCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.88, 0.56)), darkAbyssWallMat);
  kitchenCounter.position.set(1.12, 0.44, -4.18);
  root.add(kitchenCounter);

  // Ornate beveled wooden frame around the mirror opening
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4c3525', roughness: 0.45, metalness: 0.24 })
  );
  const frameLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.98, 0.12)), frameMat);
  frameLeft.position.set(mx - 0.64, 1.31, mz + 0.04);
  root.add(frameLeft);

  const frameRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.98, 0.12)), frameMat);
  frameRight.position.set(mx + 0.64, 1.31, mz + 0.04);
  root.add(frameRight);

  const frameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.09, 0.13)), frameMat);
  frameTop.position.set(mx, 2.28, mz + 0.04);
  root.add(frameTop);

  const frameBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.09, 0.13)), frameMat);
  frameBot.position.set(mx, 0.35, mz + 0.04);
  root.add(frameBot);

  // Recessed mirror chamber behind the mirror plane (encloses the independent mirror-Elena rig)
  const chamberWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141d2c', roughness: 0.82, metalness: 0.12 })
  );
  const chamberBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 2.8, 0.14)), chamberWallMat);
  chamberBack.position.set(mx, 1.4, mz - 2.25);
  root.add(chamberBack);

  const chamberSideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.8, 2.3)), chamberWallMat);
  chamberSideL.position.set(mx - 0.92, 1.4, mz - 1.15);
  root.add(chamberSideL);

  const chamberSideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.8, 2.3)), chamberWallMat);
  chamberSideR.position.set(mx + 0.92, 1.4, mz - 1.15);
  root.add(chamberSideR);

  // Semi-transparent cool-silver reflective glass pane right at the mirror plane!
  const mirrorGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#b8d7ef',
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  const mirrorGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.22, 1.88)), mirrorGlassMat);
  mirrorGlass.position.set(mx, 1.31, mz + 0.015);
  root.add(mirrorGlass);

  // Subtle diagonal glass specular reflection streak so the glass surface unmistakably reads as a mirror
  const streakMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#d9eeff',
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    })
  );
  const streak = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.16, 1.9)), streakMat);
  streak.position.set(mx - 0.3, 1.34, mz + 0.022);
  streak.rotation.z = -0.22;
  root.add(streak);

  // 7. Lights
  const ambientLight = new THREE.AmbientLight('#253554', 0.34);
  root.add(ambientLight);

  const moonLight = new THREE.DirectionalLight('#86b0de', 0.82);
  moonLight.position.set(-3.2, 2.8, 2.2);
  moonLight.castShadow = castShadow;
  root.add(moonLight);

  const lampLight = new THREE.PointLight('#ffb96b', 0, 5.8, 1.6);
  lampLight.position.set(-0.78, 1.08, 2.15);
  root.add(lampLight);

  const hallBulbLight = new THREE.PointLight('#dbe9ff', 1.5, 6.6, 1.5);
  hallBulbLight.position.set(0.1, 2.42, -0.95);
  root.add(hallBulbLight);

  // Dedicated cold grazing lights inside the mirror chamber so the reflection's expression & smile read crisply!
  const mirrorFaceLight = new THREE.PointLight('#b4d9f5', 1.45, 3.6, 1.4);
  mirrorFaceLight.position.set(mx + 0.2, 1.72, mz - 0.18);
  root.add(mirrorFaceLight);

  const mirrorRimLight = new THREE.PointLight('#749ec4', 0.85, 3.4, 1.6);
  mirrorRimLight.position.set(mx - 0.45, 1.85, mz - 1.25);
  root.add(mirrorRimLight);

  return {
    root,
    doorPivot,
    ambientLight,
    moonLight,
    lampLight,
    lampShadeMat,
    hallBulbLight,
    hallBulbMat,
    mirrorFaceLight,
    mirrorRimLight,
    mirrorGlassMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export const AlgoAprendiendoViewport = forwardRef<
  AlgoAprendiendoViewportHandle,
  AlgoAprendiendoViewportProps
>(function AlgoAprendiendoViewport(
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
  const setRef = useRef<NocturnalApartmentHandle | null>(null);
  const elenaRigRef = useRef<StylizedHumanRig | null>(null);
  const mirrorElenaRigRef = useRef<StylizedHumanRig | null>(null);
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

  const renderAtTime = useRef<(tSec: number) => EvaluatedAlgoAprendiendoScene | null>(() => null);

  // Mount Three.js scene, apartment set, real Elena rig, and independent mirror-Elena rig ONCE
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
    scene.background = new THREE.Color('#070a12');
    scene.fog = new THREE.FogExp2('#080c16', 0.068);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.28;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 45);
    camera.position.set(-1.9, 1.55, 2.35);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minDistance = 0.7;
    controls.maxDistance = 8.5;
    controls.target.set(-0.35, 1.4, -1.6);
    controls.enabled = false;
    controlsRef.current = controls;

    const aptSet = buildNocturnalApartmentSet(enableShadows);
    scene.add(aptSet.root);
    setRef.current = aptSet;

    const lod: HumanLodLevel = isSoftwareGl ? 2 : 1;
    const elenaProfile = resolveCastCharacterProfile('elena-adult-f');

    const elenaRig = buildStylizedHumanRig(elenaProfile, {
      lod,
      castShadow: enableShadows,
      outline: false,
    });
    scene.add(elenaRig.root);
    elenaRigRef.current = elenaRig;

    // Second independent Elena rig positioned inside the recessed mirror chamber!
    const mirrorElenaRig = buildStylizedHumanRig(elenaProfile, {
      lod,
      castShadow: false,
      outline: false,
    });
    scene.add(mirrorElenaRig.root);
    mirrorElenaRigRef.current = mirrorElenaRig;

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
      elenaRig.dispose();
      mirrorElenaRig.dispose();
      aptSet.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      setRef.current = null;
      elenaRigRef.current = null;
      mirrorElenaRigRef.current = null;
    };
  }, []);

  renderAtTime.current = (tSec: number) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const aptSet = setRef.current;
    const elenaRig = elenaRigRef.current;
    const mirrorRig = mirrorElenaRigRef.current;
    if (!renderer || !scene || !camera || !aptSet || !elenaRig || !mirrorRig) return null;

    const {
      project: proj,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    } = propsRef.current;
    const evaluated = evaluateAlgoAprendiendoScene({
      timeSec: tSec,
      project: proj,
      elenaProps: elenaRig.proportions,
      visemeMap: vMap,
      scheduledDialogues: sDlg,
      effectiveDurationSec: effDur,
    });

    const preset = getHorrorLightingPreset(evaluated.lighting.presetId);
    const blackout = evaluated.lighting.isBlackout;

    scene.background = new THREE.Color(blackout ? '#000000' : preset.backgroundHex);
    scene.fog = new THREE.FogExp2(blackout ? '#000000' : preset.fogHex, preset.fogDensity);
    scene.environmentIntensity = blackout ? 0 : 0.28;
    renderer.toneMappingExposure = blackout ? 0.01 : preset.exposure;

    aptSet.root.visible = !blackout;
    elenaRig.root.visible = !blackout;
    mirrorRig.root.visible = !blackout;

    if (!blackout) {
      aptSet.ambientLight.color.set(preset.ambientHex);
      aptSet.ambientLight.intensity = preset.ambientIntensity;
      aptSet.moonLight.color.set(preset.moonlightHex);
      aptSet.moonLight.intensity = preset.moonlightIntensity;

      aptSet.lampLight.color.set(preset.lampHex);
      aptSet.lampLight.intensity = evaluated.lighting.lampOn ? preset.lampBaseIntensity : 0;
      aptSet.lampShadeMat.emissiveIntensity = evaluated.lighting.lampOn ? 1.15 : 0.04;

      aptSet.hallBulbLight.color.set(preset.hallBulbHex);
      aptSet.hallBulbLight.intensity = evaluated.lighting.hallBulbIntensity;
      aptSet.hallBulbMat.emissiveIntensity = Math.max(0.05, evaluated.lighting.hallBulbIntensity * 0.9);

      aptSet.mirrorFaceLight.color.set(preset.mirrorGlowHex);
      aptSet.mirrorFaceLight.intensity =
        preset.mirrorGlowIntensity * (0.75 + evaluated.reflection.anomalousSmileWeight * 0.55);
      aptSet.mirrorRimLight.intensity = 0.75 + evaluated.reflection.decoupleWeight * 0.55;

      aptSet.doorPivot.rotation.y = evaluated.doorOpenAngleRad;

      // Apply real Elena rig
      elenaRig.root.position.set(...evaluated.elena.worldPos);
      elenaRig.root.rotation.y = evaluated.elena.worldYaw;
      elenaRig.applyPhysicalActorFrame(evaluated.elena.frame, tSec, 0.22);

      // Apply independent anomalous mirror-Elena rig!
      mirrorRig.root.position.set(...evaluated.reflection.worldPos);
      mirrorRig.root.rotation.y = evaluated.reflection.worldYaw;
      mirrorRig.applyPhysicalActorFrame(evaluated.reflection.frame, tSec, 0.22);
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

  // Software-WebGL-safe playback loop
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
            ? buildAutoExportSegments(rangeDur, 22).map((seg) => ({
                ...seg,
                startSec: Number((startSec + seg.startSec).toFixed(3)),
                endSec: Number((startSec + seg.endSec).toFixed(3)),
              }))
            : undefined;

        return exportUniversalVideo({
          projectId: propsRef.current.project.id,
          projectTitle: propsRef.current.project.title,
          productionKind: 'algo_aprendiendo',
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
            ctx2d.fillStyle = '#000000';
            ctx2d.fillRect(0, 0, outW, outH);
            if (!ev?.lighting.isBlackout) {
              ctx2d.drawImage(renderer.domElement, 0, 0, outW, outH);
            }

            if (propsRef.current.project.letterboxEnabled) {
              const barH = Math.round(outH * 0.085);
              ctx2d.fillStyle = '#000000';
              ctx2d.fillRect(0, 0, outW, barH);
              ctx2d.fillRect(0, outH - barH, outW, barH);
            }

            // Title card on black at ending
            if (ev && ev.lighting.titleCardAlpha > 0.02) {
              ctx2d.save();
              ctx2d.globalAlpha = ev.lighting.titleCardAlpha;
              ctx2d.fillStyle = '#f8fafc';
              ctx2d.textAlign = 'center';
              ctx2d.font = `600 ${Math.round(outH * 0.044)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText('Algo está aprendiendo a ser humano', outW / 2, outH * 0.48);
              ctx2d.fillStyle = '#94a3b8';
              ctx2d.font = `400 ${Math.round(outH * 0.02)}px system-ui, -apple-system, sans-serif`;
              ctx2d.fillText('PEDRO UNIFIED STUDIO · VOICE STUDIO V1.0', outW / 2, outH * 0.55);
              ctx2d.restore();
            }

            if (ev?.activeSubtitle) {
              const subText = `${ev.activeSubtitle.speaker}: ${ev.activeSubtitle.text}`;
              ctx2d.font = `600 ${Math.round(outH * 0.028)}px system-ui, -apple-system, sans-serif`;
              ctx2d.textAlign = 'center';
              const textW = Math.min(outW * 0.86, ctx2d.measureText(subText).width + 36);
              const boxH = Math.round(outH * 0.068);
              const boxY = outH - Math.round(outH * 0.165);
              ctx2d.fillStyle = 'rgba(5, 8, 15, 0.82)';
              ctx2d.fillRect((outW - textW) / 2, boxY, textW, boxH);
              ctx2d.fillStyle =
                ev.activeSubtitle.characterId === 'entidad-01' ? '#fda4af' : '#f8fafc';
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
      data-testid="algo-aprendiendo-3d-viewport"
      className={`relative h-full w-full overflow-hidden bg-black ${className ?? ''}`}
    />
  );
});

export default AlgoAprendiendoViewport;
