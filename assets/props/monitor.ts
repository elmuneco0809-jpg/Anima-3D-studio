import * as THREE from 'three';
import {
  MONITOR_SCREEN_HEIGHT,
  MONITOR_SCREEN_WIDTH,
  type MonitorScreenMode,
  type PropDimensions,
} from './propConfig';
import { createRoundedRectShape, createVideoCallTestTexture } from './propMaterials';

export interface MonitorPropHandle {
  group: THREE.Group;
  screenMesh: THREE.Mesh;
  screenMaterial: THREE.MeshStandardMaterial;
  dimensions: PropDimensions;
  setScreenMode: (mode: MonitorScreenMode) => void;
  /** Replaces the active screen image with any Three.js texture (upright, zero distortion) */
  setScreenTexture: (texture: THREE.Texture | null) => void;
  /** Convenience helper to load a custom image URL/DataURL onto the screen surface */
  setScreenImageUrl: (url: string, onLoaded?: () => void) => void;
  dispose: () => void;
}

export interface MonitorPropOptions {
  maxAnisotropy?: number;
  initialMode?: MonitorScreenMode;
}

/**
 * Builds Pedro's standalone 3D monitor with a 0.50 m wide (16:9) visible screen surface.
 * The visible screen is its own dedicated mesh & material supporting instant texture swaps
 * and toggling between Off and the bundled upright Video-Call test image.
 * Origin sits strictly at bottom-center of the stand base (0, 0, 0).
 */
export function createMonitorProp(options: MonitorPropOptions = {}): MonitorPropHandle {
  const maxAniso = options.maxAnisotropy ?? 4;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const defaultVideoCallTex = createVideoCallTestTexture(maxAniso);
  ownedTextures.push(defaultVideoCallTex);

  let activeCustomTexture: THREE.Texture | null = null;
  let customOwnedTexture: THREE.Texture | null = null;
  let currentMode: MonitorScreenMode = options.initialMode ?? 'videocall';

  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c3340,
      roughness: 0.56,
      metalness: 0.08,
    })
  );

  const standMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e98a8,
      roughness: 0.42,
      metalness: 0.45,
    })
  );

  const rubberPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e232c,
      roughness: 0.85,
      metalness: 0.0,
    })
  );

  const powerDotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 1.2,
      roughness: 0.3,
    })
  );

  // Dedicated independent material for the visible screen surface (easily replaceable!)
  const screenMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'monitor_screen_material',
      color: 0xffffff,
      map: defaultVideoCallTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: defaultVideoCallTex,
      emissiveIntensity: 0.44,
      roughness: 0.24,
      metalness: 0.02,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_monitor';

  const screenW = MONITOR_SCREEN_WIDTH; // 0.500 m
  const screenH = MONITOR_SCREEN_HEIGHT; // ~0.2813 m (16:9)
  const bezelSide = 0.015;
  const bezelTop = 0.015;
  const bezelBottom = 0.026;
  const outerW = screenW + bezelSide * 2; // 0.530 m
  const outerH = screenH + bezelTop + bezelBottom; // ~0.322 m

  // 1. Sturdy rounded base resting flush on desk at y = 0.000
  const padH = 0.003;
  const baseH = 0.014;
  const baseShape = createRoundedRectShape(0.24, 0.165, 0.026);
  const baseGeo = trackGeo(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: baseH - 0.006,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 3,
      curveSegments: 14,
    })
  );
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.computeBoundingBox();
  if (baseGeo.boundingBox) {
    baseGeo.translate(0, padH - baseGeo.boundingBox.min.y, 0.0);
  }
  const baseMesh = new THREE.Mesh(baseGeo, standMat);
  baseMesh.name = 'monitor_stand_base';
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Underside rubber pad strictly at y = 0.000
  const padGeo = trackGeo(new THREE.BoxGeometry(0.21, padH, 0.14));
  const padMesh = new THREE.Mesh(padGeo, rubberPadMat);
  padMesh.position.set(0, padH / 2, 0);
  group.add(padMesh);

  // 2. Sculpted neck column curving neatly from rear of base up to monitor back
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, baseH, -0.042),
    new THREE.Vector3(0, 0.11, -0.056),
    new THREE.Vector3(0, 0.225, -0.036),
    new THREE.Vector3(0, 0.255, -0.008),
  ]);
  const neckGeo = trackGeo(new THREE.TubeGeometry(neckCurve, 20, 0.019, 14, false));
  neckGeo.scale(1.45, 1.0, 0.65);
  const neckMesh = new THREE.Mesh(neckGeo, standMat);
  neckMesh.name = 'monitor_stand_neck';
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  group.add(neckMesh);

  // 3. Display assembly (slightly tilted back -3° for natural ergonomic reading angle)
  const displayGroup = new THREE.Group();
  displayGroup.name = 'monitor_display_head';
  const displayCenterY = 0.268;
  displayGroup.position.set(0, displayCenterY, 0.014);
  displayGroup.rotation.x = -0.045;
  group.add(displayGroup);

  // Outer rounded monitor chassis
  const bezelShape = createRoundedRectShape(outerW - 0.012, outerH - 0.012, 0.018);
  const bezelGeo = trackGeo(
    new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 3,
      curveSegments: 14,
    })
  );
  bezelGeo.translate(0, 0, -0.022);
  const bezelMesh = new THREE.Mesh(bezelGeo, bodyMat);
  bezelMesh.name = 'monitor_frame_bezel';
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  displayGroup.add(bezelMesh);

  // Rounded rear electronics hump (clean profile & back volume)
  const backHumpShape = createRoundedRectShape(outerW * 0.72, outerH * 0.68, 0.024);
  const backHumpGeo = trackGeo(
    new THREE.ExtrudeGeometry(backHumpShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 12,
    })
  );
  backHumpGeo.translate(0, 0, -0.040);
  const backHump = new THREE.Mesh(backHumpGeo, bodyMat);
  backHump.castShadow = true;
  displayGroup.add(backHump);

  // Subtle webcam dot at top bezel center
  const camGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 12));
  camGeo.rotateX(Math.PI / 2);
  const camMesh = new THREE.Mesh(camGeo, rubberPadMat);
  camMesh.position.set(0, outerH / 2 - 0.008, 0.003);
  displayGroup.add(camMesh);

  // Power status dot on bottom-right chin
  const dotGeo = trackGeo(new THREE.SphereGeometry(0.0032, 10, 8));
  const dotMesh = new THREE.Mesh(dotGeo, powerDotMat);
  dotMesh.position.set(outerW / 2 - 0.032, -outerH / 2 + 0.012, 0.0035);
  displayGroup.add(dotMesh);

  // 4. Dedicated visible screen mesh (exact 0.500 m × 0.2813 m, upright 0..1 UVs, zero Z-fighting)
  const screenGeo = trackGeo(new THREE.PlaneGeometry(screenW, screenH));
  const screenMesh = new THREE.Mesh(screenGeo, screenMaterial);
  screenMesh.name = 'monitor_screen_surface';
  // Shift up slightly to account for thicker bottom chin
  const screenOffsetY = (bezelBottom - bezelTop) / 2;
  screenMesh.position.set(0, screenOffsetY, 0.0032);
  displayGroup.add(screenMesh);

  const applyScreenVisuals = () => {
    const tex = activeCustomTexture ?? defaultVideoCallTex;
    if (currentMode === 'off') {
      screenMaterial.map = null;
      screenMaterial.emissiveMap = null;
      screenMaterial.color.setHex(0x161b24);
      screenMaterial.emissive.setHex(0x000000);
      screenMaterial.emissiveIntensity = 0.0;
      screenMaterial.roughness = 0.16;
      powerDotMat.color.setHex(0x475569);
      powerDotMat.emissive.setHex(0x000000);
      powerDotMat.emissiveIntensity = 0.0;
    } else {
      screenMaterial.map = tex;
      screenMaterial.emissiveMap = tex;
      screenMaterial.color.setHex(0xffffff);
      screenMaterial.emissive.setHex(0xffffff);
      screenMaterial.emissiveIntensity = 0.44;
      screenMaterial.roughness = 0.24;
      powerDotMat.color.setHex(0x22c55e);
      powerDotMat.emissive.setHex(0x22c55e);
      powerDotMat.emissiveIntensity = 1.2;
    }
    screenMaterial.needsUpdate = true;
  };

  const setScreenMode = (mode: MonitorScreenMode) => {
    currentMode = mode;
    applyScreenVisuals();
  };

  const setScreenTexture = (texture: THREE.Texture | null) => {
    if (customOwnedTexture && customOwnedTexture !== texture) {
      customOwnedTexture.dispose();
      customOwnedTexture = null;
    }
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = maxAniso;
      texture.needsUpdate = true;
    }
    activeCustomTexture = texture;
    if (texture && currentMode === 'off') {
      currentMode = 'videocall';
    }
    applyScreenVisuals();
  };

  const setScreenImageUrl = (url: string, onLoaded?: () => void) => {
    const loader = new THREE.TextureLoader();
    loader.load(url, (loadedTex) => {
      if (customOwnedTexture) {
        customOwnedTexture.dispose();
      }
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      loadedTex.anisotropy = maxAniso;
      loadedTex.flipY = true;
      loadedTex.needsUpdate = true;
      customOwnedTexture = loadedTex;
      activeCustomTexture = loadedTex;
      currentMode = 'videocall';
      applyScreenVisuals();
      onLoaded?.();
    });
  };

  applyScreenVisuals();

  return {
    group,
    screenMesh,
    screenMaterial,
    dimensions: { width: outerW, depth: 0.185, height: displayCenterY + outerH / 2 },
    setScreenMode,
    setScreenTexture,
    setScreenImageUrl,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
      if (customOwnedTexture) {
        customOwnedTexture.dispose();
      }
    },
  };
}
