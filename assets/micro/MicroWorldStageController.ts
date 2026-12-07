import * as THREE from 'three';
import {
  createAnimaCharacter,
  type AnimaCharacterHandle,
} from '../characters/AnimaCharacterBuilder';
import {
  createArthropodRig,
  createDefaultArthropodConfig,
  findArthropodSpecies,
  resolveCompatibleArthropodAnimation,
  type ArthropodRigHandle,
  type ArthropodSpeciesId,
} from '../arthropods';
import { FATIGUE_PRESETS } from '../../src/narrative/humanPerformance';
import {
  buildScaleComparisonPreset,
  computeRenderScaleContext,
  computeScalePhysicsReport,
  evaluateComparativeFallPosition,
  interpolateScaleLog,
  metersToRenderUnits,
  type ComparisonPresetId,
  type RenderScaleContext,
} from './microScaleEngine';
import {
  MICRO_INTERACTIONS,
  MICRO_PARTICLE_META,
  MICRO_PERFORMANCE_PROFILES,
  buildMicroEmotionFacialState,
  evaluateMicroSurvivalPose,
  getMacroCameraPreset,
  getMacroLightingPreset,
  getMicroDemo,
  type AnthillConfig,
  type GardenProceduralConfig,
  type MacroCameraPresetId,
  type MacroLightingPresetId,
  type MicroDemoId,
  type MicroEmotionId,
  type MicroInteractionId,
  type MicroParticleKindId,
  type MicroPerformanceProfileId,
  type MicroScenarioId,
  type MicroSurvivalActionId,
} from './microAnimationsAndDemos';
import { buildMicroEnvironment, type MicroEnvironmentHandle } from './microEnvironments';
import {
  createMicroSilkWebSystem,
  createMicroWaterSystem,
  type MicroSilkWebHandle,
  type MicroWaterMode,
  type MicroWaterSystemHandle,
  type SilkWebMode,
} from './microWaterAndSilk';
import {
  DEFAULT_ANTHILL_CONFIG,
  DEFAULT_GARDEN_CONFIG,
} from './microAnimationsAndDemos';
import {
  HORMIGA_PROD_DANIEL_HEIGHT_M,
  evaluateHormigaProductionFrame,
  type EvaluatedProductionFrame,
} from './hormigaProduction01';

// ============================================================================
// UNIFIED MICRO WORLD STAGE CONTROLLER
// Reuses existing AnimaCharacterBuilder (Daniel/Elena) & ArthropodRig seamlessly
// ============================================================================

export interface MicroStageConfig {
  activeDemoId: MicroDemoId;
  scenario: MicroScenarioId;
  characterHeightMeters: number;
  lighting: MacroLightingPresetId;
  camera: MacroCameraPresetId;
  danielAction: MicroSurvivalActionId;
  danielEmotion: MicroEmotionId;
  showElena: boolean;
  showArthropod: boolean;
  arthropodSpecies: ArthropodSpeciesId;
  interaction: MicroInteractionId;
  particleKind: MicroParticleKindId;
  particleDensity: number;
  waterMode: MicroWaterMode;
  silkWebMode: SilkWebMode;
  showScaleComparison: boolean;
  comparisonPreset: ComparisonPresetId;
  showPhysicsOverlay: boolean;
  cinemaMode: boolean;
  performanceProfile: MicroPerformanceProfileId;
  gardenConfig: GardenProceduralConfig;
  anthillConfig: AnthillConfig;
  isSoftwareGl: boolean;
}

export interface MicroCameraDirective {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  near: number;
  far: number;
}

export class MicroWorldStageController {
  public readonly scene: THREE.Scene;
  public readonly rootGroup: THREE.Group;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private envHandle: MicroEnvironmentHandle | null = null;
  private waterHandle: MicroWaterSystemHandle | null = null;
  private silkHandle: MicroSilkWebHandle | null = null;

  private daniel: AnimaCharacterHandle;
  private elena: AnimaCharacterHandle | null = null;
  private arthropodRig: ArthropodRigHandle | null = null;
  private arthropodSpeciesLoaded: ArthropodSpeciesId | null = null;
  private arthropodMeasuredLocalSpan = 0.22;

  // Colony ants for Anthill scenario (lightweight procedural markers)
  private colonyGroup: THREE.Group;
  private colonyAnts: { mesh: THREE.Object3D; trackIdx: number; phase: number }[] = [];

  // Scale comparison 3D ruler & visual prop group (hidden in Cinema/Recording mode!)
  private comparisonGroup: THREE.Group;
  private comparisonBuiltKey = '';

  // Demo B comparative fall rig (Normal-scale reference drop guide beside 5 mm Daniel)
  private fallGuideGroup: THREE.Group;
  private normalDropMarker: THREE.Mesh;

  // Instanced 12-type Micro Particle field
  private particleGroup: THREE.Group;
  private particleMesh: THREE.InstancedMesh | null = null;
  private particleSeeds: { x: number; y: number; z: number; speed: number; phase: number; scale: number }[] = [];
  private particleBuiltKey = '';

  // Reusable cinematic production rigs (Air Drag Streaks, Square-Cube Visual, Sticky Silk Tether, Human-Scale Garden)
  private airDragGroup: THREE.Group;
  private airDragStreaks: THREE.Mesh[] = [];
  private squareCubeGroup: THREE.Group;
  private stickySilkMesh: THREE.Mesh;
  private humanGardenGroup: THREE.Group;

  private envBuiltKey = '';
  private waterBuiltKey = '';
  private silkBuiltKey = '';

  private lastConfig: MicroStageConfig | null = null;
  private activeRenderContext: RenderScaleContext = computeRenderScaleContext(0.005);

  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'micro_world_stage_root';
    this.scene.add(this.rootGroup);

    // 3-point macro lighting rig
    this.hemiLight = new THREE.HemisphereLight('#bfe6ff', '#3f5a2e', 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff3cc', 2.4);
    this.keyLight.position.set(10, 14, 7);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -12;
    this.keyLight.shadow.camera.right = 12;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -12;
    this.keyLight.shadow.normalBias = 0.022;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#93c5fd', 0.9);
    this.rimLight.position.set(-9, 7, -8);
    this.scene.add(this.rimLight);

    // Reuse existing Daniel character builder — NO black outlines by default (§3)
    this.daniel = createAnimaCharacter('daniel', {
      outline: false,
      castShadow: true,
    });
    this.daniel.setOutline(false);
    this.rootGroup.add(this.daniel.group);

    this.colonyGroup = new THREE.Group();
    this.colonyGroup.name = 'anthill_colony_workers';
    this.rootGroup.add(this.colonyGroup);

    this.comparisonGroup = new THREE.Group();
    this.comparisonGroup.name = 'scale_comparison_visual_rig';
    this.rootGroup.add(this.comparisonGroup);

    // Demo B Comparative Fall column (shows normal-scale drop vs 5 mm slow drag fall!)
    this.fallGuideGroup = new THREE.Group();
    this.fallGuideGroup.name = 'comparative_fall_guide';
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 6.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.45, metalness: 0.4 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(-1.18, 3.1, -0.2);
    this.fallGuideGroup.add(pole);

    // Meter tick rings along fall column
    const tickGeo = new THREE.TorusGeometry(0.16, 0.022, 6, 16);
    const tickMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    for (let i = 0; i <= 6; i++) {
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.rotation.x = Math.PI / 2;
      tick.position.set(-1.18, i, -0.2);
      this.fallGuideGroup.add(tick);
    }

    // Normal-scale reference falling marker (amber capsule representing rapid 1.75 m gravity drop)
    const markerGeo = new THREE.CapsuleGeometry(0.2, 0.62, 6, 10);
    const markerMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.normalDropMarker = new THREE.Mesh(markerGeo, markerMat);
    this.normalDropMarker.position.set(-1.18, 5.5, -0.2);
    this.normalDropMarker.castShadow = true;
    this.fallGuideGroup.add(this.normalDropMarker);
    this.fallGuideGroup.visible = false;
    this.rootGroup.add(this.fallGuideGroup);

    this.particleGroup = new THREE.Group();
    this.particleGroup.name = 'micro_particles_group';
    this.rootGroup.add(this.particleGroup);

    // 1. Aerodynamic Air-Resistance Streaks (Scene 03 scientific fall)
    this.airDragGroup = new THREE.Group();
    this.airDragGroup.name = 'air_drag_streaks_group';
    const streakGeo = new THREE.CylinderGeometry(0.012, 0.004, 1.45, 5);
    const streakMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(streakGeo, streakMat);
      const ang = (i / 24) * Math.PI * 2;
      const rad = 0.55 + (i % 4) * 0.42;
      m.position.set(Math.cos(ang) * rad, (i % 6) * 1.1, Math.sin(ang) * rad);
      this.airDragGroup.add(m);
      this.airDragStreaks.push(m);
    }
    this.airDragGroup.visible = false;
    this.rootGroup.add(this.airDragGroup);

    // 2. Square-Cube Law Geometric Comparison Visual (Scene 03 Shot 14)
    this.squareCubeGroup = new THREE.Group();
    this.squareCubeGroup.name = 'square_cube_law_visual';
    const outerCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.92),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.85 })
    );
    outerCube.position.set(0, 0, 0);
    const innerCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.45, roughness: 0.25 })
    );
    innerCube.position.set(0, 0, 0);
    this.squareCubeGroup.add(outerCube, innerCube);
    this.squareCubeGroup.visible = false;
    this.rootGroup.add(this.squareCubeGroup);

    // 3. Sticky Silk Tether connecting Daniel's hand to the spider's web (Scenes 08–10)
    const tetherGeo = new THREE.CylinderGeometry(0.008, 0.007, 1.0, 6);
    tetherGeo.translate(0, 0.5, 0);
    tetherGeo.rotateX(Math.PI / 2);
    const tetherMat = new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      emissive: '#bae6fd',
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.85,
    });
    this.stickySilkMesh = new THREE.Mesh(tetherGeo, tetherMat);
    this.stickySilkMesh.visible = false;
    this.rootGroup.add(this.stickySilkMesh);

    // 4. Normal Human-Scale Garden Cutaway (Scene 10 Shot 43 — proves 5 mm drama is invisible at normal scale!)
    this.humanGardenGroup = new THREE.Group();
    this.humanGardenGroup.name = 'human_scale_garden_cutaway';
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({ color: '#4c8232', roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0;
    this.humanGardenGroup.add(lawn);
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#8a6240', roughness: 0.85 });
    for (let p = -12; p <= 12; p += 1.6) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.35, 5.5, 0.22), fenceMat);
      plank.position.set(p, 2.75, -10.5);
      this.humanGardenGroup.add(plank);
    }
    const stonePathMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
    for (let s = 0; s < 5; s++) {
      const paver = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.14, 10), stonePathMat);
      paver.position.set(-4.5 + s * 2.4, 0.07, 2.5 - s * 1.4);
      this.humanGardenGroup.add(paver);
    }
    const bushMat = new THREE.MeshStandardMaterial({ color: '#376b25', roughness: 0.9 });
    for (let b = 0; b < 7; b++) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 + (b % 3) * 0.45, 1), bushMat);
      bush.position.set(-10 + b * 3.4, 1.3, -8.2 + (b % 2) * 1.4);
      this.humanGardenGroup.add(bush);
    }
    this.humanGardenGroup.visible = false;
    this.rootGroup.add(this.humanGardenGroup);
  }

  public syncConfig(cfg: MicroStageConfig): void {
    this.lastConfig = cfg;
    const profile = MICRO_PERFORMANCE_PROFILES[cfg.performanceProfile] ?? MICRO_PERFORMANCE_PROFILES.balanced;

    // 1. Lighting & Atmosphere
    const lightPreset = getMacroLightingPreset(cfg.lighting);
    const renderCtx = computeRenderScaleContext(cfg.characterHeightMeters);
    this.activeRenderContext = renderCtx;

    this.scene.background = new THREE.Color(lightPreset.backgroundHex);
    this.scene.fog = new THREE.Fog(lightPreset.fogHex, renderCtx.fogNear, renderCtx.fogFar);

    this.hemiLight.color.set(lightPreset.hemiSkyHex);
    this.hemiLight.groundColor.set(lightPreset.hemiGroundHex);
    this.hemiLight.intensity = lightPreset.hemiIntensity;

    const anthillBoost = cfg.scenario === 'hormiguero' ? cfg.anthillConfig.lightingIntensity : 1.0;
    this.keyLight.color.set(lightPreset.keyColorHex);
    this.keyLight.intensity = lightPreset.keyIntensity * anthillBoost;
    this.keyLight.position.set(...lightPreset.keyPosition);

    const desiredShadowSize = cfg.isSoftwareGl ? 512 : profile.shadowMapSize;
    if (this.keyLight.shadow.mapSize.x !== desiredShadowSize) {
      this.keyLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }
    const h = renderCtx.shadowFrustumHalfSize;
    this.keyLight.shadow.camera.left = -h;
    this.keyLight.shadow.camera.right = h;
    this.keyLight.shadow.camera.top = h;
    this.keyLight.shadow.camera.bottom = -h;
    this.keyLight.shadow.camera.updateProjectionMatrix();

    this.rimLight.color.set(lightPreset.rimColorHex);
    this.rimLight.intensity = lightPreset.rimIntensity;

    // 2. Active Scenario Environment (strictly 1 loaded at a time — previous disposed!)
    const envKey = [
      cfg.scenario,
      cfg.performanceProfile,
      cfg.scenario === 'jardin_macro' ? JSON.stringify(cfg.gardenConfig) : '',
      cfg.scenario === 'hormiguero' ? JSON.stringify(cfg.anthillConfig) : '',
    ].join('|');

    if (envKey !== this.envBuiltKey) {
      if (this.envHandle) {
        this.rootGroup.remove(this.envHandle.group);
        this.envHandle.dispose();
        this.envHandle = null;
      }
      this.envHandle = buildMicroEnvironment(
        cfg.scenario,
        cfg.performanceProfile,
        cfg.gardenConfig,
        cfg.anthillConfig
      );
      this.rootGroup.add(this.envHandle.group);
      this.envBuiltKey = envKey;
      this.rebuildAnthillWorkers(cfg);
    }

    // 3. Optional Secondary Human (Elena)
    if (cfg.showElena && !this.elena) {
      this.elena = createAnimaCharacter('elena-adult-f', {
        outline: false,
        castShadow: true,
      });
      this.elena.setOutline(false);
      this.rootGroup.add(this.elena.group);
    } else if (!cfg.showElena && this.elena) {
      this.rootGroup.remove(this.elena.group);
      this.elena.dispose();
      this.elena = null;
    }

    // 4. Unified Arthropod Rig (reuses existing createArthropodRig with exact measured species scale!)
    if (this.arthropodSpeciesLoaded !== cfg.arthropodSpecies) {
      if (this.arthropodRig) {
        this.rootGroup.remove(this.arthropodRig.group);
        this.arthropodRig.dispose();
        this.arthropodRig = null;
      }
      const spConfig = createDefaultArthropodConfig(cfg.arthropodSpecies);
      spConfig.outlineDefault = false;
      this.arthropodRig = createArthropodRig(spConfig, {
        outline: false,
        castShadow: true,
      });
      this.arthropodRig.setOutline(false);
      // Measure unscaled rig span ONCE so true physical species dimensions (meters -> render units) are 100% exact!
      this.arthropodRig.group.scale.setScalar(1);
      this.arthropodRig.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.arthropodRig.group);
      const size = new THREE.Vector3();
      box.getSize(size);
      this.arthropodMeasuredLocalSpan = Math.max(0.02, size.x, size.z);
      this.rootGroup.add(this.arthropodRig.group);
      this.arthropodSpeciesLoaded = cfg.arthropodSpecies;
    }
    if (this.arthropodRig) {
      this.arthropodRig.group.visible = cfg.showArthropod;
    }

    // 5. Water & Surface Tension System
    const waterKey = `${cfg.waterMode}|${cfg.scenario}|${cfg.isSoftwareGl || !profile.enableTransmission}`;
    if (waterKey !== this.waterBuiltKey) {
      if (this.waterHandle) {
        this.rootGroup.remove(this.waterHandle.group);
        this.waterHandle.dispose();
        this.waterHandle = null;
      }
      this.waterHandle = createMicroWaterSystem({
        mode: cfg.waterMode,
        dropletRadiusUnits: 1.05,
        surfaceTensionIntensity: 1.0,
        contactIndentation: 0,
        showEducationalVectors: cfg.waterMode === 'surface_tension_edu' || cfg.showPhysicsOverlay,
        isSoftwareGl: cfg.isSoftwareGl || !profile.enableTransmission,
      });
      if (this.envHandle) {
        const wa = this.envHandle.waterAnchor;
        this.waterHandle.group.position.set(wa.x - 1.55, wa.y, wa.z - 0.45);
      }
      this.rootGroup.add(this.waterHandle.group);
      this.waterBuiltKey = waterKey;
    }

    // 6. Silk & Cobweb System
    const silkKey = `${cfg.silkWebMode}|${cfg.scenario}`;
    if (silkKey !== this.silkBuiltKey) {
      if (this.silkHandle) {
        this.rootGroup.remove(this.silkHandle.group);
        this.silkHandle.dispose();
        this.silkHandle = null;
      }
      this.silkHandle = createMicroSilkWebSystem(cfg.silkWebMode);
      this.rootGroup.add(this.silkHandle.group);
      this.silkBuiltKey = silkKey;
    }

    // 7. Scale Comparison Visual Reference Rig (hidden automatically in Cinema / Recording Mode!)
    const showComp = cfg.showScaleComparison && !cfg.cinemaMode;
    this.comparisonGroup.visible = showComp;
    const compKey = `${cfg.comparisonPreset}|${cfg.characterHeightMeters.toFixed(5)}`;
    if (showComp && compKey !== this.comparisonBuiltKey) {
      this.rebuildScaleComparisonProp(cfg.comparisonPreset, cfg.characterHeightMeters);
      this.comparisonBuiltKey = compKey;
    }

    // 8. Instanced 12-Type Micro Particles
    const pCount = Math.max(
      12,
      Math.round(profile.particleCount * Math.max(0.15, Math.min(1.5, cfg.particleDensity)))
    );
    const particleKey = `${cfg.particleKind}|${pCount}`;
    if (particleKey !== this.particleBuiltKey) {
      this.rebuildParticles(cfg.particleKind, pCount);
      this.particleBuiltKey = particleKey;
    }
  }

  private rebuildAnthillWorkers(cfg: MicroStageConfig): void {
    while (this.colonyGroup.children.length > 0) {
      const child = this.colonyGroup.children[0];
      this.colonyGroup.remove(child);
    }
    this.colonyAnts = [];
    if (cfg.scenario !== 'hormiguero') return;

    const count = Math.max(3, Math.min(12, cfg.anthillConfig.antCount));
    const antMat = new THREE.MeshStandardMaterial({ color: '#3b1808', roughness: 0.35 });
    const segGeo = new THREE.SphereGeometry(0.14, 8, 6);

    for (let i = 0; i < count; i++) {
      const ant = new THREE.Group();
      const gaster = new THREE.Mesh(segGeo, antMat);
      gaster.scale.set(1.3, 0.85, 0.85);
      gaster.position.x = -0.22;
      const thorax = new THREE.Mesh(segGeo, antMat);
      thorax.scale.set(0.85, 0.7, 0.7);
      const head = new THREE.Mesh(segGeo, antMat);
      head.scale.set(0.75, 0.75, 0.75);
      head.position.x = 0.2;
      ant.add(gaster, thorax, head);
      this.colonyGroup.add(ant);
      this.colonyAnts.push({ mesh: ant, trackIdx: i % 3, phase: i * 1.1 });
    }
  }

  private rebuildScaleComparisonProp(presetId: ComparisonPresetId, charHeightM: number): void {
    // Clear previous comparison geometry cleanly
    this.comparisonGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
    this.comparisonGroup.clear();

    const preset = buildScaleComparisonPreset(presetId, charHeightM);
    const ctx = computeRenderScaleContext(charHeightM);

    // Reference metric ruler backdrop pole beside Daniel
    const rulerHeight = Math.max(2.2, Math.min(9.5, metersToRenderUnits(Math.max(preset.left.heightMeters, preset.right.heightMeters), ctx)));
    const rulerMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, rulerHeight, 0.04), rulerMat);
    bar.position.set(-1.35, rulerHeight * 0.5, -0.4);
    this.comparisonGroup.add(bar);

    for (let t = 0; t <= 5; t++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.04), rulerMat);
      tick.position.set(-1.21, (t / 5) * rulerHeight, -0.4);
      this.comparisonGroup.add(tick);
    }

    // Companion comparison object silhouette positioned cleanly behind/beside Daniel (never blocking lens!)
    const rightH = Math.min(6.4, Math.max(0.35, metersToRenderUnits(preset.right.heightMeters, ctx)));
    if (presetId === 'daniel_vs_moneda') {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(rightH * 0.45, rightH * 0.45, 0.32, 32),
        new THREE.MeshStandardMaterial({ color: '#d99e32', roughness: 0.28, metalness: 0.84 })
      );
      coin.rotation.set(Math.PI / 2, 0, 0.22);
      coin.position.set(4.6, rightH * 0.45, -3.2);
      coin.castShadow = true;
      this.comparisonGroup.add(coin);
    } else if (presetId === 'daniel_vs_fibra') {
      const fiber = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.3, rightH, 12),
        new THREE.MeshStandardMaterial({ color: '#a855f7', roughness: 0.85 })
      );
      fiber.position.set(2.8, rightH * 0.5, -1.6);
      fiber.castShadow = true;
      this.comparisonGroup.add(fiber);
    } else if (presetId === 'hormiga_vs_zapato') {
      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 2.4, 2.8),
        new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8 })
      );
      shoe.position.set(5.0, 1.2, -3.4);
      shoe.castShadow = true;
      this.comparisonGroup.add(shoe);
    }
  }

  private rebuildParticles(kind: MicroParticleKindId, count: number): void {
    if (this.particleMesh) {
      this.particleGroup.remove(this.particleMesh);
      this.particleMesh.geometry.dispose();
      (this.particleMesh.material as THREE.Material).dispose();
      this.particleMesh = null;
    }

    const meta = MICRO_PARTICLE_META[kind];
    let geo: THREE.BufferGeometry;
    if (kind === 'fibras' || kind === 'cabellos') {
      geo = new THREE.CylinderGeometry(0.012, 0.012, 0.32, 4);
    } else if (kind === 'azucar' || kind === 'arena' || kind === 'tierra') {
      geo = new THREE.OctahedronGeometry(0.042, 0);
    } else if (kind === 'fragmentos_vegetales' || kind === 'semillas') {
      geo = new THREE.PlaneGeometry(0.09, 0.05);
    } else {
      geo = new THREE.IcosahedronGeometry(0.036, 0);
    }

    const mat = new THREE.MeshStandardMaterial({
      color: meta.colorHex,
      roughness: kind === 'gotas_diminutas' || kind === 'azucar' ? 0.14 : 0.78,
      metalness: 0.0,
      transparent: true,
      opacity: kind === 'polvo' || kind === 'esporas' ? 0.65 : 0.85,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    this.particleSeeds = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 13) % 233280) / 233280;
      const r3 = ((seed * 19 + 53) % 233280) / 233280;
      this.particleSeeds.push({
        x: (r1 - 0.5) * 18,
        y: 0.2 + r2 * 6.5,
        z: (r3 - 0.5) * 16,
        speed: 0.25 + r2 * 0.7,
        phase: r1 * Math.PI * 2,
        scale: 0.6 + r3 * 1.2,
      });
    }
    mesh.computeBoundingSphere();
    this.particleGroup.add(mesh);
    this.particleMesh = mesh;
  }

  /**
   * Deterministic evaluation at `timeSec` — guarantees identical forward/backward scrubbing
   * AND smooth real-time playback or frame-by-frame capture.
   */
  public evaluateAtTime(timeSec: number): MicroCameraDirective {
    const cfg = this.lastConfig;
    if (!cfg || !this.envHandle) {
      return {
        position: new THREE.Vector3(3, 1.8, 5),
        target: new THREE.Vector3(0, 1, 0),
        fov: 40,
        near: 0.04,
        far: 220,
      };
    }

    const demo = getMicroDemo(cfg.activeDemoId);
    const t = Math.max(0, timeSec);

    // Optional smooth logarithmic scale transition (e.g., Demo A 8 cm -> 5 mm shrink!)
    let effectiveHeightM = cfg.characterHeightMeters;
    if (demo.scaleTransition && cfg.activeDemoId === 'demo_a_despertar') {
      const { fromMeters, toMeters, startSec, endSec } = demo.scaleTransition;
      const alpha = Math.max(0, Math.min(1, (t - startSec) / Math.max(0.01, endSec - startSec)));
      // Smoothstep easing
      const smooth = alpha * alpha * (3 - 2 * alpha);
      effectiveHeightM = interpolateScaleLog(fromMeters, toMeters, smooth);
    }
    const renderCtx = computeRenderScaleContext(effectiveHeightM);
    this.activeRenderContext = renderCtx;

    // Subtle visual environment scale modulation during zoom transitions
    const envScaleRatio = Math.pow(0.005 / Math.max(0.0005, effectiveHeightM), 0.22);
    const clampedEnvScale = Math.max(0.55, Math.min(1.65, envScaleRatio));
    this.envHandle.group.scale.setScalar(clampedEnvScale);

    // Update environment wind sway
    const wind = cfg.scenario === 'jardin_macro' ? cfg.gardenConfig.windIntensity : 0.25;
    this.envHandle.update(t, wind);

    // ------------------------------------------------------------------------
    // DANIEL POSITION, TERRAIN GROUNDING & MICRO SURVIVAL ANIMATION
    // ------------------------------------------------------------------------
    let danielX = 0;
    let danielZ = 0.2;
    let danielYaw = 0.15;
    let danielExtraY = 0;
    let effectiveAction: MicroSurvivalActionId = cfg.danielAction;

    // Demo B: Comparative Fall Simulation (Normal-scale rapid drop vs 5 mm slow drag descent)
    const isFallDemo = cfg.activeDemoId === 'demo_b_caida';
    this.fallGuideGroup.visible = isFallDemo && !cfg.cinemaMode;

    if (isFallDemo) {
      const phys = computeScalePhysicsReport(effectiveHeightM, 2.0);
      const cycleT = t % 6.0;
      const normalFall = evaluateComparativeFallPosition(cycleT, 2.0, phys.airResistance.normalTerminalVelocityMs);
      const microFall = evaluateComparativeFallPosition(cycleT, 2.0, phys.airResistance.scaledTerminalVelocityMs);

      // Map 0..2 m fall column into 0..5.5 render units for crystal-clear side-by-side framing
      this.normalDropMarker.position.y = 0.45 + (normalFall.altitudeMeters / 2.0) * 5.2;
      danielExtraY = (microFall.altitudeMeters / 2.0) * 5.2;
      danielX = 0.25;
      danielZ = 0.2;
      effectiveAction = microFall.landed ? 'aterrizaje' : 'caida_libre';
    } else if (cfg.danielAction === 'caminar_irregular' || cfg.danielAction === 'correr_obstaculos' || cfg.danielAction === 'equilibrio') {
      const speed = cfg.danielAction === 'correr_obstaculos' ? 1.1 : 0.55;
      const walkAngle = t * speed * 0.42;
      danielX = Math.sin(walkAngle) * 1.45;
      danielZ = Math.cos(walkAngle) * 0.85;
      danielYaw = Math.atan2(Math.cos(walkAngle) * 1.45, -Math.sin(walkAngle) * 0.85);
    } else if (cfg.danielAction === 'rodear_gota') {
      // Position Daniel right beside the hero water droplet reaching out to touch the surface tension membrane!
      const wa = this.envHandle.waterAnchor;
      danielX = wa.x - 1.55;
      danielZ = wa.z + 0.12;
      danielYaw = Math.PI * 0.48;
    } else if (cfg.danielAction === 'esconderse' && cfg.activeDemoId === 'demo_f_arana') {
      danielX = -1.25;
      danielZ = 1.15;
      danielYaw = 0.62;
    }

    const groundY = this.envHandle.getTerrainHeight(danielX / clampedEnvScale, danielZ / clampedEnvScale) * clampedEnvScale;
    const normal = this.envHandle.getSurfaceNormal(danielX / clampedEnvScale, danielZ / clampedEnvScale);
    const slopePitch = Math.atan2(normal.z, normal.y) * 0.65;

    this.daniel.group.position.set(danielX, groundY + danielExtraY, danielZ);
    this.daniel.group.rotation.y = danielYaw;

    // Look toward arthropod or droplet
    const lookYaw = Math.sin(t * 0.8) * 0.28;
    const lookPitch = cfg.activeDemoId === 'demo_f_arana' ? -0.35 : -0.1;

    const survivalPose = evaluateMicroSurvivalPose(
      effectiveAction,
      cfg.danielEmotion,
      t,
      slopePitch,
      lookYaw,
      lookPitch
    );
    const facialState = buildMicroEmotionFacialState(cfg.danielEmotion, t, lookYaw, lookPitch);
    const fatigue =
      cfg.danielEmotion === 'agotamiento'
        ? FATIGUE_PRESETS[2].profile
        : FATIGUE_PRESETS[0].profile;

    if (this.daniel.setUrbanPerformance) {
      this.daniel.setUrbanPerformance({ pose: survivalPose, fatigue, facialState }, t);
    } else {
      this.daniel.setFacialState?.(facialState);
      this.daniel.update(t);
    }

    // Optional companion Elena positioned nearby on grounded terrain
    if (this.elena) {
      const ex = danielX - 1.65;
      const ez = danielZ - 0.85;
      const ey = this.envHandle.getTerrainHeight(ex / clampedEnvScale, ez / clampedEnvScale) * clampedEnvScale;
      this.elena.group.position.set(ex, ey, ez);
      this.elena.group.rotation.y = danielYaw + 0.35;
      const elenaPose = evaluateMicroSurvivalPose('caminar_irregular', 'asombro', t + 0.9, 0, -0.2, -0.15);
      const elenaFace = buildMicroEmotionFacialState('asombro', t + 0.4, -0.2, 0.1);
      if (this.elena.setUrbanPerformance) {
        this.elena.setUrbanPerformance({ pose: elenaPose, fatigue: FATIGUE_PRESETS[0].profile, facialState: elenaFace }, t);
      }
    }

    // ------------------------------------------------------------------------
    // UNIFIED ARTHROPOD RIG (Exact Measured Species Scale + Multi-Leg Locomotion)
    // ------------------------------------------------------------------------
    if (this.arthropodRig && cfg.showArthropod) {
      const sp = findArthropodSpecies(cfg.arthropodSpecies);
      const interaction = MICRO_INTERACTIONS.find((i) => i.id === cfg.interaction) ?? MICRO_INTERACTIONS[0];

      // Convert true species physical length (meters) -> exact render units, divided by measured local rig span!
      // Example at 5 mm (Daniel = 1.75 units): 14 mm Ant = 4.9 render units (~2.8× Daniel's height!).
      const desiredRenderLength = Math.min(9.0, metersToRenderUnits(sp.realLengthMeters, renderCtx));
      const exactRigScale = desiredRenderLength / Math.max(0.02, this.arthropodMeasuredLocalSpan);
      this.arthropodRig.group.scale.setScalar(exactRigScale);

      let ax = 2.65;
      let az = -0.35;
      let ay = 0;
      let aYaw = -Math.PI * 0.52;

      if (cfg.silkWebMode !== 'none' && (cfg.arthropodSpecies === 'arana_domestica' || cfg.arthropodSpecies === 'viuda_negra' || cfg.arthropodSpecies === 'tarantula')) {
        // Spider positioned cleanly on the vibrating radial cobweb facing slightly toward Daniel!
        ax = 1.8 + Math.sin(t * 1.1) * 0.32;
        ay = 2.25 + Math.cos(t * 0.9) * 0.16;
        az = -1.45;
        aYaw = 0.25 + Math.sin(t * 1.3) * 0.18;
        this.arthropodRig.group.rotation.set(Math.PI * 0.42, aYaw, 0);
      } else if (sp.canFly && (interaction.id === 'fly_lands_near' || interaction.id === 'insect_crosses_camera')) {
        const orbit = t * 1.35;
        ax = Math.cos(orbit) * 2.8;
        az = Math.sin(orbit) * 2.1 - 0.5;
        const groundA = this.envHandle.getTerrainHeight(ax / clampedEnvScale, az / clampedEnvScale) * clampedEnvScale;
        ay = groundA + (interaction.id === 'fly_lands_near' ? Math.max(0.05, Math.abs(Math.sin(t * 0.6)) * 2.2) : 1.7 + Math.sin(t * 2.4) * 0.55);
        aYaw = Math.atan2(-Math.sin(orbit), Math.cos(orbit));
        this.arthropodRig.group.rotation.set(0, aYaw, 0);
      } else {
        // Grounded multi-leg approach / exploration beside Daniel
        const patrol = Math.sin(t * 0.55);
        ax = 2.85 - patrol * 0.45;
        az = -0.45 + Math.cos(t * 0.45) * 0.55;
        ay = this.envHandle.getTerrainHeight(ax / clampedEnvScale, az / clampedEnvScale) * clampedEnvScale;
        aYaw = Math.atan2(danielX - ax, danielZ - az);
        this.arthropodRig.group.rotation.set(0, aYaw, 0);
      }

      this.arthropodRig.group.position.set(ax, ay, az);
      const compatAnim = resolveCompatibleArthropodAnimation(cfg.arthropodSpecies, interaction.arthropodAnimation);
      this.arthropodRig.evaluateAtTime(t, {
        animation: compatAnim,
        behavior: interaction.arthropodBehavior,
        surface: 'suelo',
        applySurfaceTransform: false,
      });
    }

    // Animate anthill colony workers along the cutaway tunnels
    if (cfg.scenario === 'hormiguero' && this.colonyAnts.length > 0) {
      const act = cfg.anthillConfig.colonyActivity;
      for (const worker of this.colonyAnts) {
        const p = ((t * 0.22 * act + worker.phase) % 1);
        const laneX = worker.trackIdx === 0 ? -4.2 : worker.trackIdx === 1 ? 4.0 : 0.0;
        worker.mesh.position.set(
          laneX * p + Math.sin(p * Math.PI * 2) * 0.45,
          1.2 + (1 - p) * 5.2,
          -1.45
        );
        worker.mesh.rotation.z = -Math.PI * 0.35;
      }
    }

    // ------------------------------------------------------------------------
    // WATER DEFORMATION & SILK VIBRATION
    // ------------------------------------------------------------------------
    if (this.waterHandle) {
      const contactPulse =
        cfg.danielAction === 'rodear_gota'
          ? 0.45 + 0.45 * Math.max(0, Math.sin(t * 1.9))
          : 0.0;
      const showVectors =
        !cfg.cinemaMode && (cfg.waterMode === 'surface_tension_edu' || cfg.showPhysicsOverlay);
      this.waterHandle.update(t, contactPulse, showVectors);
    }

    if (this.silkHandle) {
      const vib = cfg.interaction === 'spider_reacts_vibration' ? 0.9 + 0.5 * Math.sin(t * 2.5) : 0.35;
      this.silkHandle.update(t, vib);
    }

    // ------------------------------------------------------------------------
    // MICRO PARTICLES (Scale-visibility gated for microscopic spores!)
    // ------------------------------------------------------------------------
    if (this.particleMesh) {
      const meta = MICRO_PARTICLE_META[cfg.particleKind];
      const allowedAtScale = !meta.requiresMicroScale || renderCtx.microscopicParticlesVisible;
      this.particleMesh.visible = allowedAtScale;

      if (allowedAtScale) {
        for (let i = 0; i < this.particleSeeds.length; i++) {
          const s = this.particleSeeds[i];
          const px = s.x + Math.sin(t * s.speed + s.phase) * 0.55;
          const py = ((s.y + t * s.speed * 0.18) % 6.8) + 0.12;
          const pz = s.z + Math.cos(t * s.speed * 0.8 + s.phase) * 0.55;
          this.dummy.position.set(px, py, pz);
          this.dummy.rotation.set(t * 0.4 + s.phase, t * 0.5, s.phase);
          this.dummy.scale.setScalar(s.scale);
          this.dummy.updateMatrix();
          this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        }
        this.particleMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // ------------------------------------------------------------------------
    // MACRO CAMERA DIRECTIVE (14 Presets with Safe Near-Clip & Smooth Framing)
    // ------------------------------------------------------------------------
    const camPreset = getMacroCameraPreset(cfg.camera);
    const orbitAngle = t * camPreset.orbitSpeed;
    const cosA = Math.cos(orbitAngle);
    const sinA = Math.sin(orbitAngle);
    const ox = camPreset.offset[0] * cosA - camPreset.offset[2] * sinA;
    const oz = camPreset.offset[0] * sinA + camPreset.offset[2] * cosA;

    const focusBase = new THREE.Vector3(danielX, groundY + danielExtraY * 0.45, danielZ);
    if (cfg.camera === 'camara_caida') {
      focusBase.set(-0.85, 2.3, 0);
    } else if (cfg.camera === 'exploracion_subterranea') {
      focusBase.set(0, 2.2, -1.2);
    }

    const position = new THREE.Vector3(
      focusBase.x + ox,
      Math.max(groundY + 0.32, focusBase.y + camPreset.offset[1]),
      focusBase.z + oz
    );
    const target = new THREE.Vector3(
      focusBase.x + camPreset.lookOffset[0],
      focusBase.y + camPreset.lookOffset[1],
      focusBase.z + camPreset.lookOffset[2]
    );

    return {
      position,
      target,
      fov: camPreset.fovDeg,
      near: renderCtx.cameraNear,
      far: renderCtx.cameraFar,
    };
  }

  /**
   * Evaluates Micro World Cinematic Production 01 ("¿Qué Pasaría Si Fueras del Tamaño de una Hormiga?")
   * deterministically at any timestamp 0..111.229s using the REAL Three.js Micro World Engine!
   */
  public evaluateProductionAtTime(
    timeSec: number,
    isSoftwareGl: boolean
  ): { camera: MicroCameraDirective; frame: EvaluatedProductionFrame } {
    const frame = evaluateHormigaProductionFrame(timeSec);
    const { shot } = frame;

    // Sync scenario, lighting, species, water, silk & particles via existing unified syncConfig!
    this.syncConfig({
      activeDemoId: 'demo_a_despertar',
      scenario: shot.scenario,
      characterHeightMeters: HORMIGA_PROD_DANIEL_HEIGHT_M,
      lighting: shot.lighting,
      camera: 'macro_ras_suelo',
      danielAction: shot.daniel.action,
      danielEmotion: shot.daniel.emotion,
      showElena: false,
      showArthropod: shot.arthropod.visible,
      arthropodSpecies: shot.arthropod.species,
      interaction: 'ant_approaches',
      particleKind: shot.particles,
      particleDensity: shot.particleDensity,
      waterMode: shot.water.visible ? shot.water.mode : 'none',
      silkWebMode: shot.silk.visible ? shot.silk.mode : 'none',
      showScaleComparison: false,
      comparisonPreset: 'daniel_vs_hormiga',
      showPhysicsOverlay: shot.water.showVectors,
      cinemaMode: true,
      performanceProfile: 'balanced',
      gardenConfig: DEFAULT_GARDEN_CONFIG,
      anthillConfig: DEFAULT_ANTHILL_CONFIG,
      isSoftwareGl,
    });

    const renderCtx = computeRenderScaleContext(HORMIGA_PROD_DANIEL_HEIGHT_M);
    this.activeRenderContext = renderCtx;

    // Suspense scenes (Scenes 08-10) stay richly visible with atmospheric cool-amber contrast (never pitch dark!)
    if (shot.sceneNumber >= 8 && !shot.specialEffects?.humanScaleGardenCutaway) {
      this.scene.background = new THREE.Color('#131b26');
      this.scene.fog = new THREE.Fog('#131b26', 6, 32);
      this.hemiLight.color.set('#7aa7c7');
      this.hemiLight.groundColor.set('#231d19');
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.set('#ffd9a8');
      this.keyLight.intensity = 2.15;
      this.rimLight.color.set('#60a5fa');
      this.rimLight.intensity = 1.35;
    }

    // Human-scale garden cutaway mode (Shot 43)
    const isHumanGarden = Boolean(shot.specialEffects?.humanScaleGardenCutaway);
    this.humanGardenGroup.visible = isHumanGarden;
    if (this.envHandle) {
      this.envHandle.group.visible = !isHumanGarden;
      this.envHandle.group.scale.setScalar(1);
      this.envHandle.update(timeSec, shot.scenario === 'jardin_macro' ? 0.42 : 0.18);
    }

    // Comparative fall & Square-Cube visuals (Scene 03 Shots 13–16)
    const showFallRig = Boolean(shot.specialEffects?.showFallComparisonRig);
    this.fallGuideGroup.visible = showFallRig;
    if (showFallRig) {
      const phys = computeScalePhysicsReport(HORMIGA_PROD_DANIEL_HEIGHT_M, 2.0);
      const localFallT = Math.max(0, (timeSec - 23.0) % 4.5);
      const normalFall = evaluateComparativeFallPosition(
        localFallT,
        2.0,
        phys.airResistance.normalTerminalVelocityMs
      );
      this.normalDropMarker.position.y = 0.45 + (normalFall.altitudeMeters / 2.0) * 5.0;
    }

    this.squareCubeGroup.visible = Boolean(shot.specialEffects?.showSquareCubeVisual);
    if (this.squareCubeGroup.visible) {
      this.squareCubeGroup.position.set(
        frame.danielPos[0] - 0.92,
        Math.max(1.8, frame.danielExtraY + 1.85),
        frame.danielPos[2] - 0.25
      );
      this.squareCubeGroup.children[0].rotation.set(timeSec * 0.5, timeSec * 0.7, 0);
      this.squareCubeGroup.children[1].rotation.set(-timeSec * 0.9, timeSec * 1.1, 0);
    }

    this.airDragGroup.visible = Boolean(shot.specialEffects?.showAirDragStreaks);
    if (this.airDragGroup.visible) {
      this.airDragGroup.position.set(frame.danielPos[0], frame.danielExtraY, frame.danielPos[2]);
      for (let i = 0; i < this.airDragStreaks.length; i++) {
        const s = this.airDragStreaks[i];
        s.position.y = ((timeSec * 6.5 + i * 0.47) % 5.5) - 1.5;
      }
    }

    // Daniel positioning, terrain grounding, eyelids, & performance
    this.daniel.group.visible = shot.daniel.visible && !isHumanGarden;
    let danielWorldY = 0;
    if (this.daniel.group.visible && this.envHandle) {
      const [dx, , dz] = frame.danielPos;
      const gY = this.envHandle.getTerrainHeight(dx, dz);
      danielWorldY = gY + frame.danielExtraY;
      this.daniel.group.position.set(dx, danielWorldY, dz);
      this.daniel.group.rotation.y = frame.danielYaw;

      const normal = this.envHandle.getSurfaceNormal(dx, dz);
      const slopePitch = Math.abs(frame.danielExtraY) > 0.2 ? 0 : Math.atan2(normal.z, normal.y) * 0.55;
      const survivalPose = evaluateMicroSurvivalPose(
        shot.daniel.action,
        shot.daniel.emotion,
        timeSec,
        slopePitch,
        shot.daniel.lookYaw ?? Math.sin(timeSec * 1.1) * 0.14,
        shot.daniel.lookPitch ?? 0
      );
      const facialState = buildMicroEmotionFacialState(
        shot.daniel.emotion,
        timeSec,
        shot.daniel.lookYaw ?? 0,
        shot.daniel.lookPitch ?? 0
      );
      if (frame.danielEyeOpen !== null) {
        facialState.eyeOpenL = frame.danielEyeOpen;
        facialState.eyeOpenR = frame.danielEyeOpen;
      }
      const fatigue =
        shot.daniel.emotion === 'agotamiento' ? FATIGUE_PRESETS[2].profile : FATIGUE_PRESETS[0].profile;
      if (this.daniel.setUrbanPerformance) {
        this.daniel.setUrbanPerformance({ pose: survivalPose, fatigue, facialState }, timeSec);
      } else {
        this.daniel.setFacialState?.(facialState);
        this.daniel.update(timeSec);
      }
    }

    // Arthropod exact physical metric scaling & animation
    if (this.arthropodRig) {
      this.arthropodRig.group.visible = shot.arthropod.visible && !isHumanGarden;
      if (this.arthropodRig.group.visible && this.envHandle) {
        const desiredRenderLength = metersToRenderUnits(
          shot.arthropod.physicalLengthMeters,
          renderCtx
        );
        const exactRigScale = desiredRenderLength / Math.max(0.02, this.arthropodMeasuredLocalSpan);
        this.arthropodRig.group.scale.setScalar(exactRigScale);

        const [ax, aySpec, az] = frame.arthropodPos;
        const ay = shot.arthropod.onWeb
          ? aySpec
          : this.envHandle.getTerrainHeight(ax, az) + aySpec;
        this.arthropodRig.group.position.set(ax, ay, az);
        this.arthropodRig.group.rotation.set(
          shot.arthropod.pitchRad ?? 0,
          frame.arthropodYaw,
          0
        );

        const compatAnim = resolveCompatibleArthropodAnimation(
          shot.arthropod.species,
          shot.arthropod.animation
        );
        this.arthropodRig.evaluateAtTime(timeSec, {
          animation: compatAnim,
          behavior: shot.arthropod.behavior,
          surface: shot.arthropod.onWeb ? 'telarana' : 'suelo',
          applySurfaceTransform: false,
        });
      }
    }

    // Water system positioning & contact deformation — subtract hero droplet local offset so hero drop lands EXACTLY at anchorPos!
    if (this.waterHandle) {
      this.waterHandle.group.visible = shot.water.visible && !isHumanGarden;
      if (this.waterHandle.group.visible && this.envHandle) {
        const wScale = shot.water.radiusUnits ? shot.water.radiusUnits / 1.05 : 1;
        this.waterHandle.group.scale.setScalar(wScale);
        if (shot.water.anchorPos) {
          const [wx, wyOff, wz] = shot.water.anchorPos;
          const wgY = this.envHandle.getTerrainHeight(wx, wz);
          const localOff = this.waterHandle.dropletLocalPosition;
          this.waterHandle.group.position.set(
            wx - localOff.x * wScale,
            wgY + wyOff,
            wz - localOff.z * wScale
          );
        }
        this.waterHandle.update(timeSec, frame.waterContactPulse, shot.water.showVectors);
      }
    }

    // Silk web positioning, harmonic vibration, and sticky tether to Daniel's hand
    if (this.silkHandle) {
      this.silkHandle.group.visible = shot.silk.visible && !isHumanGarden;
      if (this.silkHandle.group.visible) {
        if (shot.silk.anchorPos) {
          this.silkHandle.group.position.set(
            shot.silk.anchorPos[0] - 1.4,
            shot.silk.anchorPos[1] - 1.9,
            shot.silk.anchorPos[2] + 1.5
          );
        }
        this.silkHandle.update(timeSec, frame.silkVibration);
      }
    }

    const showTether = Boolean(shot.daniel.handStuckToSilk && shot.silk.visible && !isHumanGarden);
    this.stickySilkMesh.visible = showTether;
    if (showTether) {
      const handPos = new THREE.Vector3(
        frame.danielPos[0] + Math.sin(frame.danielYaw) * 0.38,
        danielWorldY + 1.18,
        frame.danielPos[2] + Math.cos(frame.danielYaw) * 0.38
      );
      const webAnchor = new THREE.Vector3(
        (shot.silk.anchorPos?.[0] ?? 0.95) - 0.15,
        (shot.silk.anchorPos?.[1] ?? 1.75) + Math.sin(timeSec * 24) * 0.025 * frame.silkVibration,
        shot.silk.anchorPos?.[2] ?? -0.42
      );
      const dist = handPos.distanceTo(webAnchor);
      this.stickySilkMesh.position.copy(handPos);
      this.stickySilkMesh.scale.set(1, 1, Math.max(0.05, dist));
      this.stickySilkMesh.lookAt(webAnchor);
    }

    // Update instanced particles
    if (this.particleMesh) {
      this.particleMesh.visible = true;
      for (let i = 0; i < this.particleSeeds.length; i++) {
        const s = this.particleSeeds[i];
        const px = s.x + Math.sin(timeSec * s.speed + s.phase) * 0.55;
        const py = ((s.y + timeSec * s.speed * 0.18) % 6.8) + 0.12;
        const pz = s.z + Math.cos(timeSec * s.speed * 0.8 + s.phase) * 0.55;
        this.dummy.position.set(px, py, pz);
        this.dummy.rotation.set(timeSec * 0.4 + s.phase, timeSec * 0.5, s.phase);
        this.dummy.scale.setScalar(s.scale * 0.72);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Compute grounded camera position & target
    const camGroundOffset =
      this.envHandle && !isHumanGarden && shot.daniel.visible
        ? this.envHandle.getTerrainHeight(frame.danielPos[0], frame.danielPos[2])
        : 0;

    const camPos = new THREE.Vector3(
      frame.cameraPos[0],
      frame.cameraPos[1] + camGroundOffset,
      frame.cameraPos[2]
    );
    const camTarget = new THREE.Vector3(
      frame.cameraTarget[0],
      frame.cameraTarget[1] + camGroundOffset,
      frame.cameraTarget[2]
    );

    return {
      frame,
      camera: {
        position: camPos,
        target: camTarget,
        fov: frame.cameraFov,
        near: 0.03,
        far: 240,
      },
    };
  }

  public getActiveRenderContext(): RenderScaleContext {
    return this.activeRenderContext;
  }

  public getSilkSpeciesNote(): string {
    return this.silkHandle?.speciesNote ?? '';
  }

  public dispose(): void {
    this.daniel.dispose();
    this.elena?.dispose();
    this.arthropodRig?.dispose();
    this.envHandle?.dispose();
    this.waterHandle?.dispose();
    this.silkHandle?.dispose();
    if (this.particleMesh) {
      this.particleMesh.geometry.dispose();
      (this.particleMesh.material as THREE.Material).dispose();
    }
    this.scene.remove(this.rootGroup, this.hemiLight, this.keyLight, this.rimLight);
  }
}
