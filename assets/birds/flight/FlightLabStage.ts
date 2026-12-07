import * as THREE from 'three';
import type { BirdFlightWaypoint, Vec3Tuple } from './BirdFlightConfig';

export interface FlightLabStageHandle {
  group: THREE.Group;
  bosquePropsGroup: THREE.Group;
  trajectoryOverlayGroup: THREE.Group;
  updateTrajectoryOverlay: (
    polyline: readonly Vec3Tuple[],
    waypoints: readonly BirdFlightWaypoint[],
    visible: boolean,
    selectedWaypointId: string | null
  ) => void;
  setBosqueVisible: (visible: boolean) => void;
  dispose: () => void;
}

function makePineTree(
  x: number,
  z: number,
  height: number,
  trunkMat: THREE.Material,
  foliageMat: THREE.Material,
  foliageDarkMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const trunkH = height * 0.34;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, trunkH, 7), trunkMat);
  trunk.position.y = trunkH * 0.5;
  g.add(trunk);

  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const frac = i / tiers;
    const coneH = height * (0.42 - frac * 0.08);
    const coneR = height * (0.28 - frac * 0.065);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(coneR, coneH, 7),
      i % 2 === 0 ? foliageMat : foliageDarkMat
    );
    cone.position.y = trunkH * 0.85 + frac * (height * 0.52) + coneH * 0.38;
    g.add(cone);
  }
  return g;
}

function makeBranchPerchStand(
  x: number,
  y: number,
  z: number,
  barLength: number,
  woodMat: THREE.Material,
  leafMat: THREE.Material,
  name: string
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, 0, z);

  // Vertical support trunk/post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, y, 8), woodMat);
  post.position.set(-barLength * 0.32, y * 0.5, 0);
  g.add(post);

  // Horizontal branch bar right below y so bird feet rest flush on top at y!
  const barR = 0.038;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(barR * 0.92, barR * 1.08, barLength, 8), woodMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, y - barR * 0.82, 0);
  g.add(bar);

  // Stylized sprout leaves on branch tip
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), leafMat);
  leaf.position.set(barLength * 0.44, y + 0.06, 0.04);
  leaf.rotation.z = -0.65;
  g.add(leaf);

  return g;
}

function makeTropicalFlowerProp(
  x: number,
  y: number,
  z: number,
  stemMat: THREE.Material,
  petalMat: THREE.Material,
  coreMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hummingbird_flower_prop';
  g.position.set(x, 0, z);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.042, y, 7), stemMat);
  stem.position.y = y * 0.5;
  g.add(stem);

  // Pair of stem leaves
  for (const s of [-1, 1] as const) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), stemMat);
    leaf.scale.set(1.6, 0.28, 0.72);
    leaf.position.set(s * 0.16, y * 0.52, 0);
    leaf.rotation.z = -s * 0.42;
    g.add(leaf);
  }

  // Blossom tilted slightly toward the hummingbird hovering spot (-X, +Z)
  const blossom = new THREE.Group();
  blossom.position.set(0, y, 0);
  blossom.rotation.set(0.35, -0.55, 0.2);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), coreMat);
  blossom.add(core);

  const petalCount = 6;
  for (let i = 0; i < petalCount; i++) {
    const ang = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 5), petalMat);
    petal.scale.set(1.45, 0.32, 0.65);
    petal.position.set(Math.cos(ang) * 0.13, 0.03, Math.sin(ang) * 0.13);
    petal.rotation.y = -ang;
    petal.rotation.z = 0.28;
    blossom.add(petal);
  }

  g.add(blossom);
  return g;
}

/**
 * Builds the lightweight low-poly Flight Lab forest stage (Bosque) + reusable trajectory line overlay.
 * Matches every obstacle box and landing surface in BirdFlightCollisions.ts so landings align flush!
 */
export function createFlightLabStage(): FlightLabStageHandle {
  const group = new THREE.Group();
  group.name = 'flight_lab_stage';

  const bosquePropsGroup = new THREE.Group();
  bosquePropsGroup.name = 'flight_lab_bosque';
  group.add(bosquePropsGroup);

  const trajectoryOverlayGroup = new THREE.Group();
  trajectoryOverlayGroup.name = 'flight_trajectory_overlay';
  group.add(trajectoryOverlayGroup);

  // Stylized low-poly ANIMA toon-friendly materials
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x7cb369, roughness: 0.92, metalness: 0.0 });
  const meadowPatchMat = new THREE.MeshStandardMaterial({ color: 0x93c47d, roughness: 0.92, metalness: 0.0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4a2e, roughness: 0.88, metalness: 0.0 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b6e44, roughness: 0.85, metalness: 0.0 });
  const foliageDarkMat = new THREE.MeshStandardMaterial({ color: 0x2d5736, roughness: 0.85, metalness: 0.0 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.92, metalness: 0.05 });
  const woodPerchMat = new THREE.MeshStandardMaterial({ color: 0x8d5e37, roughness: 0.84, metalness: 0.0 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5da449, roughness: 0.82, metalness: 0.0 });
  const flowerPetalMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.52, metalness: 0.0 });
  const flowerCoreMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.0 });

  // Open natural forest clearing ground (extends well past playable clearing with gentle rim)
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.24, 28), grassMat);
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  bosquePropsGroup.add(ground);

  const clearing = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.02, 24), meadowPatchMat);
  clearing.position.y = 0.005;
  clearing.receiveShadow = true;
  bosquePropsGroup.add(clearing);

  // Pine trees aligned EXACTLY with BOSQUE_OBSTACLES in BirdFlightCollisions.ts
  bosquePropsGroup.add(makePineTree(-4.6, -4.2, 5.2, trunkMat, foliageMat, foliageDarkMat));
  bosquePropsGroup.add(makePineTree(5.0, -4.5, 5.8, trunkMat, foliageMat, foliageDarkMat));
  bosquePropsGroup.add(makePineTree(-5.3, 3.5, 4.8, trunkMat, foliageMat, foliageDarkMat));
  bosquePropsGroup.add(makePineTree(5.5, 3.3, 5.4, trunkMat, foliageMat, foliageDarkMat));
  bosquePropsGroup.add(makePineTree(0.0, -5.9, 5.6, trunkMat, foliageMat, foliageDarkMat));
  // Outer horizon pine grove for rich forest backdrop
  const backdropPines: [number, number, number][] = [
    [-9.5, -7.2, 6.2],
    [-2.8, -9.8, 6.6],
    [3.8, -9.5, 6.0],
    [9.6, -6.8, 6.4],
    [10.2, 1.4, 5.5],
    [-10.4, 0.6, 5.8],
    [-8.8, 7.6, 5.6],
    [8.6, 7.8, 5.9],
  ];
  for (const [px, pz, ph] of backdropPines) {
    bosquePropsGroup.add(makePineTree(px, pz, ph, trunkMat, foliageMat, foliageDarkMat));
  }

  // Owl high branch growing cleanly out of pine_nw trunk (-4.6, -4.2) to perch (-3.4, 3.85, -3.1)
  const dxOwl = -3.2 - -4.6;
  const dzOwl = -2.95 - -4.2;
  const owlBranchLen = Math.hypot(dxOwl, dzOwl);
  const owlBranch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.068, owlBranchLen, 8),
    woodPerchMat
  );
  owlBranch.position.set((-4.6 + -3.2) * 0.5, 3.81, (-4.2 + -2.95) * 0.5);
  owlBranch.rotation.order = 'YXZ';
  owlBranch.rotation.y = Math.atan2(dxOwl, dzOwl);
  owlBranch.rotation.x = Math.PI / 2;
  bosquePropsGroup.add(owlBranch);

  // Rocky outcrop at (-0.8, 0.95, 2.05) — pigeon takeoff landmark!
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), rockMat);
  rock.scale.set(1.15, 0.85, 1.05);
  rock.position.set(-0.8, 0.48, 2.05);
  bosquePropsGroup.add(rock);

  // Wooden branches & low hen perch matching BOSQUE_SURFACES exact coordinates
  bosquePropsGroup.add(makeBranchPerchStand(-3.1, 1.72, -0.5, 1.25, woodPerchMat, leafMat, 'rama_oeste'));
  bosquePropsGroup.add(makeBranchPerchStand(3.0, 2.22, 0.4, 1.32, woodPerchMat, leafMat, 'rama_este'));
  bosquePropsGroup.add(makeBranchPerchStand(1.15, 1.25, -0.35, 1.05, woodPerchMat, leafMat, 'percha_baja'));

  // Tropical flower at (0.0, 1.38, 0.2) — hummingbird hovering landmark!
  bosquePropsGroup.add(makeTropicalFlowerProp(0.0, 1.38, 0.2, leafMat, flowerPetalMat, flowerCoreMat));

  // Trajectory overlay shared materials & reusable geometries (sleek unobtrusive markers)
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 });
  const wpGeo = new THREE.SphereGeometry(0.048, 10, 8);
  const wpMatDefault = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.88 });
  const wpMatStart = new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.9 });
  const wpMatEnd = new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.9 });
  const wpMatSelected = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 });

  let activeLine: THREE.Line | null = null;
  const markerMeshes: THREE.Mesh[] = [];

  const updateTrajectoryOverlay = (
    polyline: readonly Vec3Tuple[],
    waypoints: readonly BirdFlightWaypoint[],
    visible: boolean,
    selectedWaypointId: string | null
  ) => {
    trajectoryOverlayGroup.visible = visible;
    if (activeLine) {
      trajectoryOverlayGroup.remove(activeLine);
      activeLine.geometry.dispose();
      activeLine = null;
    }
    for (const m of markerMeshes) {
      trajectoryOverlayGroup.remove(m);
    }
    markerMeshes.length = 0;

    if (!visible || polyline.length < 2) return;

    const pts = polyline.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    activeLine = new THREE.Line(lineGeo, lineMat);
    trajectoryOverlayGroup.add(activeLine);

    // Compute route span so close-up trajectories (e.g. hummingbird flower) get tiny delicate markers
    let maxSpan = 0;
    for (let i = 1; i < waypoints.length; i++) {
      const a = waypoints[0].position;
      const b = waypoints[i].position;
      maxSpan = Math.max(maxSpan, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    const baseScale = maxSpan < 1.8 ? 0.45 : maxSpan < 4.5 ? 0.72 : 1.0;

    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      const mat =
        wp.id === selectedWaypointId
          ? wpMatSelected
          : i === 0
            ? wpMatStart
            : i === waypoints.length - 1
              ? wpMatEnd
              : wpMatDefault;
      const m = new THREE.Mesh(wpGeo, mat);
      m.position.set(wp.position[0], wp.position[1], wp.position[2]);
      m.scale.setScalar(wp.id === selectedWaypointId ? baseScale * 1.32 : baseScale);
      trajectoryOverlayGroup.add(m);
      markerMeshes.push(m);
    }
  };

  return {
    group,
    bosquePropsGroup,
    trajectoryOverlayGroup,
    updateTrajectoryOverlay,
    setBosqueVisible(visible: boolean) {
      bosquePropsGroup.visible = visible;
    },
    dispose() {
      if (activeLine) activeLine.geometry.dispose();
      wpGeo.dispose();
      lineMat.dispose();
      wpMatDefault.dispose();
      wpMatStart.dispose();
      wpMatEnd.dispose();
      wpMatSelected.dispose();
      grassMat.dispose();
      meadowPatchMat.dispose();
      trunkMat.dispose();
      foliageMat.dispose();
      foliageDarkMat.dispose();
      rockMat.dispose();
      woodPerchMat.dispose();
      leafMat.dispose();
      flowerPetalMat.dispose();
      flowerCoreMat.dispose();
      group.clear();
    },
  };
}
