import * as THREE from 'three';
import type { StandalonePropHandle } from './desk';
import { createRoundedRectShape } from './propMaterials';

/**
 * Builds Pedro's standalone cartoon 3D keyboard (0.43 m wide × 0.148 m deep × ~0.032 m tall)
 * with distinctly raised beveled keycaps legible even in vertical close-up video.
 * Origin sits strictly at bottom-center (0, 0, 0).
 */
export function createKeyboardProp(): StandalonePropHandle {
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

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce1ea,
      roughness: 0.6,
      metalness: 0.05,
    })
  );

  const wellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x353c49,
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  const keyLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6f8fb,
      roughness: 0.52,
      metalness: 0.02,
    })
  );

  const keyModMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa5b6,
      roughness: 0.56,
      metalness: 0.03,
    })
  );

  const keyAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.48,
      metalness: 0.04,
    })
  );

  const footMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222731,
      roughness: 0.85,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_teclado';

  const kbW = 0.43;
  const kbD = 0.148;
  const baseH = 0.015;

  // Tilt assembly so back edge sits higher (~6° typing angle) while rubber feet rest at y = 0.000
  const deckGroup = new THREE.Group();
  deckGroup.name = 'keyboard_deck';
  deckGroup.position.set(0, 0.013, 0);
  deckGroup.rotation.x = 0.085;
  group.add(deckGroup);

  // 1. Rounded beveled outer chassis
  const bodyShape = createRoundedRectShape(kbW - 0.01, kbD - 0.01, 0.014);
  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: baseH - 0.006,
      bevelEnabled: true,
      bevelThickness: 0.0045,
      bevelSize: 0.0045,
      bevelSegments: 3,
      curveSegments: 12,
    })
  );
  bodyGeo.rotateX(-Math.PI / 2);
  bodyGeo.translate(0, -baseH * 0.42, 0);
  const bodyMesh = new THREE.Mesh(bodyGeo, chassisMat);
  bodyMesh.name = 'keyboard_chassis';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  deckGroup.add(bodyMesh);

  // 2. Dark recessed keybed plate (gives crisp contrast around every raised keycap!)
  const wellGeo = trackGeo(new THREE.BoxGeometry(kbW - 0.022, 0.003, kbD - 0.022));
  const wellMesh = new THREE.Mesh(wellGeo, wellMat);
  wellMesh.position.set(0, baseH * 0.48, 0);
  wellMesh.receiveShadow = true;
  deckGroup.add(wellMesh);

  // 3. Raised 3D Sculpted Keycaps (full readable desktop keyboard layout)
  const keyTopY = baseH * 0.56;
  const unitPitch = 0.0205;
  const keyGap = 0.0034;
  const keyH = 0.0085;
  const keyDepth = 0.0168;

  // Build reusable sculpted beveled keycap helper
  const keyCapGeoCache = new Map<string, THREE.BufferGeometry>();
  const getKeyGeo = (widthU: number): THREE.BufferGeometry => {
    const cacheKey = widthU.toFixed(2);
    const existing = keyCapGeoCache.get(cacheKey);
    if (existing) return existing;
    const kw = widthU * unitPitch - keyGap;
    const shape = createRoundedRectShape(Math.max(0.008, kw - 0.003), keyDepth - 0.003, 0.0026);
    const geo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: keyH - 0.003,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.0014,
        bevelSegments: 2,
        curveSegments: 6,
      })
    );
    geo.rotateX(-Math.PI / 2);
    keyCapGeoCache.set(cacheKey, geo);
    return geo;
  };

  interface KeyRowDef {
    z: number;
    keys: Array<{ u: number; kind?: 'light' | 'mod' | 'accent'; gapAfter?: number }>;
  }

  // Main alpha block + compact navigation & arrow cluster fitting nicely inside 0.43 m
  const rows: KeyRowDef[] = [
    // Row 0: Esc + F1-F12 + Del/Home/End
    {
      z: -0.052,
      keys: [
        { u: 1.0, kind: 'accent', gapAfter: 0.45 },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light', gapAfter: 0.35 },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light', gapAfter: 0.35 },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light' },
        { u: 1.0, kind: 'light', gapAfter: 0.55 },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
      ],
    },
    // Row 1: Number row + Backspace + Nav
    {
      z: -0.030,
      keys: [
        { u: 1.0, kind: 'mod' },
        ...Array.from({ length: 12 }, () => ({ u: 1.0, kind: 'light' as const })),
        { u: 2.0, kind: 'mod', gapAfter: 0.7 },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
      ],
    },
    // Row 2: Tab + QWERTY + Nav
    {
      z: -0.009,
      keys: [
        { u: 1.5, kind: 'mod' },
        ...Array.from({ length: 12 }, () => ({ u: 1.0, kind: 'light' as const })),
        { u: 1.5, kind: 'mod', gapAfter: 0.7 },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
      ],
    },
    // Row 3: Caps + ASDF + Enter (orange accent!)
    {
      z: 0.012,
      keys: [
        { u: 1.75, kind: 'mod' },
        ...Array.from({ length: 11 }, () => ({ u: 1.0, kind: 'light' as const })),
        { u: 2.25, kind: 'accent' },
      ],
    },
    // Row 4: Shift + ZXCV + Shift + Up arrow
    {
      z: 0.033,
      keys: [
        { u: 2.25, kind: 'mod' },
        ...Array.from({ length: 10 }, () => ({ u: 1.0, kind: 'light' as const })),
        { u: 2.75, kind: 'mod', gapAfter: 1.7 },
        { u: 1.0, kind: 'mod' },
      ],
    },
    // Row 5: Bottom row + Spacebar + Left/Down/Right arrows
    {
      z: 0.054,
      keys: [
        { u: 1.25, kind: 'mod' },
        { u: 1.25, kind: 'mod' },
        { u: 1.25, kind: 'mod' },
        { u: 6.25, kind: 'light' },
        { u: 1.25, kind: 'mod' },
        { u: 1.25, kind: 'mod' },
        { u: 1.25, kind: 'mod' },
        { u: 1.25, kind: 'mod', gapAfter: 0.7 },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
        { u: 1.0, kind: 'mod' },
      ],
    },
  ];

  // Collect standard 1u light & mod matrices into InstancedMeshes for fast rendering
  const light1uMatrices: THREE.Matrix4[] = [];
  const mod1uMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const startX = -0.192;
  for (const row of rows) {
    let cursorX = startX;
    for (const key of row.keys) {
      const span = key.u * unitPitch;
      const cx = cursorX + span / 2;
      const kind = key.kind ?? 'light';

      if (Math.abs(key.u - 1.0) < 0.01 && kind !== 'accent') {
        dummy.position.set(cx, keyTopY, row.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (kind === 'light') {
          light1uMatrices.push(dummy.matrix.clone());
        } else {
          mod1uMatrices.push(dummy.matrix.clone());
        }
      } else {
        const mat =
          kind === 'accent' ? keyAccentMat : kind === 'mod' ? keyModMat : keyLightMat;
        const kMesh = new THREE.Mesh(getKeyGeo(key.u), mat);
        kMesh.position.set(cx, keyTopY, row.z);
        kMesh.castShadow = true;
        kMesh.receiveShadow = true;
        deckGroup.add(kMesh);
      }

      cursorX += span + (key.gapAfter ?? 0) * unitPitch;
    }
  }

  const geo1u = getKeyGeo(1.0);
  if (light1uMatrices.length > 0) {
    const instLight = new THREE.InstancedMesh(geo1u, keyLightMat, light1uMatrices.length);
    instLight.name = 'keyboard_keys_alpha';
    light1uMatrices.forEach((m, i) => instLight.setMatrixAt(i, m));
    instLight.instanceMatrix.needsUpdate = true;
    instLight.computeBoundingSphere();
    instLight.castShadow = true;
    instLight.receiveShadow = true;
    deckGroup.add(instLight);
  }
  if (mod1uMatrices.length > 0) {
    const instMod = new THREE.InstancedMesh(geo1u, keyModMat, mod1uMatrices.length);
    instMod.name = 'keyboard_keys_modifiers';
    mod1uMatrices.forEach((m, i) => instMod.setMatrixAt(i, m));
    instMod.instanceMatrix.needsUpdate = true;
    instMod.computeBoundingSphere();
    instMod.castShadow = true;
    instMod.receiveShadow = true;
    deckGroup.add(instMod);
  }

  // 4. Rear rubber lift feet & front rubber feet seated cleanly at y = 0.000
  const rearFootGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.012, 0.014));
  for (const s of [-1, 1]) {
    const rf = new THREE.Mesh(rearFootGeo, footMat);
    rf.position.set(s * 0.165, 0.006, -0.056);
    rf.castShadow = true;
    group.add(rf);
  }
  const frontFootGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.004, 0.012));
  for (const s of [-1, 1]) {
    const ff = new THREE.Mesh(frontFootGeo, footMat);
    ff.position.set(s * 0.165, 0.002, 0.054);
    group.add(ff);
  }

  // Strictly ground lowest vertex to y = 0.000
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  for (const child of group.children) {
    child.position.y -= box.min.y;
  }
  group.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  finalBox.getSize(size);

  return {
    group,
    dimensions: {
      width: Number(size.x.toFixed(3)),
      depth: Number(size.z.toFixed(3)),
      height: Number(size.y.toFixed(3)),
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
