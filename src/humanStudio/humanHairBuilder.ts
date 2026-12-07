import * as THREE from 'three';
import { buildGroomedHair, isGroomedHairStyle } from './humanGroomBuilder';
import type { HeadSculptFn } from './humanGeometry';
import type {
  HumanFacialHairConfig,
  HumanHairConfig,
  HumanLodLevel,
} from './humanTypes';

export interface StylizedHairRig {
  group: THREE.Group;
  secondaryPivots: {
    pivot: THREE.Group;
    baseRotX: number;
    baseRotZ: number;
    weight: number;
    phase: number;
  }[];
  updateSecondaryMotion: (
    timeSec: number,
    velocityMag: number,
    yawRate: number,
    windStrength: number
  ) => void;
  /** HP2.2: libera geometrías/materiales/texturas propios del peinado. */
  dispose?: () => void;
}

/**
 * Lofts a sculpted 3D hair lock along a sequence of 3D control points with tapered almond cross-sections.
 * Produces crisp, voluminous stylized low-poly hair strands (zero smooth helmet blobs!).
 */
function createHairLockGeometry(
  points: readonly [number, number, number][],
  widths: readonly number[],
  depths: readonly number[],
  radialSegs = 6
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  const steps = Math.max(points.length * 2, 6);
  const sampled = curve.getPoints(steps);
  const positions: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = sampled[i]!;
    const prev = sampled[Math.max(0, i - 1)]!;
    const next = sampled[Math.min(steps, i + 1)]!;
    tangent.subVectors(next, prev).normalize();
    const ref = Math.abs(tangent.dot(up)) > 0.92 ? altUp : up;
    side.crossVectors(tangent, ref).normalize();
    normal.crossVectors(side, tangent).normalize();

    // Interpolate width/depth along lock
    const fIdx = t * (widths.length - 1);
    const lo = Math.floor(fIdx);
    const hi = Math.min(widths.length - 1, lo + 1);
    const frac = fIdx - lo;
    const w = widths[lo]! * (1 - frac) + widths[hi]! * frac;
    const d = depths[lo]! * (1 - frac) + depths[hi]! * frac;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      // Almond/diamond slightly faceted stylized lock cross-section
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = ca * w;
      const sy = sa * d;
      positions.push(
        p.x + side.x * sx + normal.x * sy,
        p.y + side.y * sx + normal.y * sy,
        p.z + side.z * sx + normal.z * sy
      );
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      const a = i * radialSegs + s;
      const b = i * radialSegs + nextS;
      const c = (i + 1) * radialSegs + s;
      const d = (i + 1) * radialSegs + nextS;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Cap root & tip cleanly
  const rootCenter = positions.length / 3;
  const p0 = sampled[0]!;
  positions.push(p0.x, p0.y, p0.z);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(rootCenter, (s + 1) % radialSegs, s);
  }
  const tipCenter = positions.length / 3;
  const pEnd = sampled[steps]!;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  const tipStart = steps * radialSegs;
  for (let s = 0; s < radialSegs; s++) {
    indices.push(tipCenter, tipStart + s, tipStart + ((s + 1) % radialSegs));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted base hair cap tightly hugging the upper/back cranium so there are never bald gaps.
 */
/**
 * HP2.1 — Línea de nacimiento del cabello. Antes el casquete bajaba hasta las cejas (medido por raycast:
 * pelo visible hasta y≈0.07 con la parte alta de las cejas en y≈0.077), así que tapaba la frente y escondía
 * las cejas al levantarse. Ahora el frente del casquete se ajusta a la piel real: por encima de la línea
 * conserva su volumen, en una banda se afina hasta tocar la piel (el pelo "nace" de la frente) y por debajo
 * queda dentro de la cabeza.
 */
export interface HairlineSpec {
  /** Altura de la línea en el centro (fracción de headH sobre el centro de la cabeza). */
  center: number;
  /** Inicio de la caída hacia sienes/patillas (fracción de la media anchura). */
  templeStart: number;
  /** Altura de la banda de transición (fracción de headH). */
  band: number;
}

const smoothstepHair = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function hairlineHeightAt(x: number, headW: number, headH: number, spec: HairlineSpec): number {
  const ax = Math.abs(x) / (headW * 0.5);
  return headH * (spec.center - 0.05 * ax * ax) - headH * (spec.center + 0.12) * smoothstepHair(spec.templeStart, 1.02, ax);
}

function applyHairline(
  x: number,
  y: number,
  z: number,
  headW: number,
  headH: number,
  headD: number,
  spec: HairlineSpec,
  surfaceZ?: (x: number, y: number) => number
): number {
  const band = headH * spec.band;
  const d = y - hairlineHeightAt(x, headW, headH, spec);
  if (d >= band) return z;
  let sz: number;
  if (surfaceZ) {
    sz = surfaceZ(x, y);
  } else {
    const e = 1 - (x / (headW * 0.5)) ** 2 - (y / (headH * 0.5)) ** 2;
    sz = e > 0 ? headD * 0.5 * Math.sqrt(e) : -Infinity;
  }
  if (!Number.isFinite(sz) || sz <= headD * 0.04) return z; // sin piel frontal útil (sienes/laterales)
  const thick = z - sz;
  const w = smoothstepHair(-band * 0.3, band, d);
  // Bajo la línea: dentro de la cabeza, más hondo cuanto más abajo (los triángulos no asoman en concavidades).
  const inside = -headD * 0.035 - Math.max(0, -d) * 0.9;
  return sz + inside + (thick - inside) * w;
}

/** Líneas de nacimiento por peinado (ajustadas con raycast contra cejas: ver DEVELOPMENT_PROGRESS.md). */
export function hairlineSpecForStyle(style: string): HairlineSpec {
  switch (style) {
    case 'elena_high_ponytail':
      return { center: 0.37, templeStart: 0.6, band: 0.13 };
    case 'daniel_tousled':
      return { center: 0.355, templeStart: 0.64, band: 0.12 };
    default:
      return { center: 0.35, templeStart: 0.62, band: 0.12 };
  }
}

function buildSculptedHairCap(
  headW: number,
  headH: number,
  headD: number,
  hairMat: THREE.MeshStandardMaterial,
  topVolume: number,
  sideVolume: number,
  lod: HumanLodLevel,
  castShadow: boolean,
  hairline: HairlineSpec,
  surfaceZ?: (x: number, y: number) => number
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(
    0.5,
    lod === 0 ? 18 : 14,
    lod === 0 ? 14 : 11,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.65
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rx = headW * 0.578 * sideVolume;
  const ry = headH * 0.555 * topVolume;
  const rz = headD * 0.585;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2;
    const uy = pos.getY(i) * 2;
    const uz = pos.getZ(i) * 2;
    let x = ux * rx;
    let y = uy * ry + headH * 0.048;
    let z = uz * rz - headD * 0.025;

    // Lift front hairline cleanly above forehead & eyebrows so eyes/brows are 100% clear!
    if (uz > 0.06) {
      const frontLift = uz * headH * 0.24;
      const centerArch = Math.max(0, 1 - Math.abs(ux) * 1.12) * uz * headH * 0.05;
      y += frontLift + centerArch;
    } else if (uz < -0.05) {
      // Extend smoothly down the back of the skull to cover the occiput & nape cleanly
      y -= (-uz) * headH * 0.22;
    }
    if (z > 0) z = applyHairline(x, y, z, headW, headH, headD, hairline, surfaceZ);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, hairMat);
  mesh.castShadow = castShadow;
  mesh.userData.humanRegion = 'hair';
  return mesh;
}

/**
 * Builds complete 3D stylized low-poly hairstyles including Daniel's signature tousled locks
 * and Elena's voluminous high wavy ponytail with dynamic secondary motion!
 */
export function buildStylizedHairRig(params: {
  hair: HumanHairConfig;
  headW: number;
  headH: number;
  headD: number;
  castShadow: boolean;
  lod: HumanLodLevel;
  /** HP2.1: z de la piel frontal (x, y) para ajustar la línea de nacimiento a la frente real. */
  headSurfaceZ?: (x: number, y: number) => number;
  /** HP2.2: escultor real de la cabeza → peinado «groomed» ajustado a la cabeza (Elena/Daniel). */
  headSculpt?: HeadSculptFn;
}): StylizedHairRig {
  const { hair, headW, headH, headD, castShadow, lod } = params;
  const group = new THREE.Group();
  group.name = 'HairRig';
  group.userData.humanRegion = 'hair';

  const secondaryPivots: StylizedHairRig['secondaryPivots'] = [];

  if (hair.style === 'calvo') {
    return {
      group,
      secondaryPivots,
      updateSecondaryMotion: () => {},
    };
  }

  // HP2.2: peinados semirrealistas construidos sobre la cabeza esculpida (sin casquete-casco).
  if (params.headSculpt && isGroomedHairStyle(hair.style)) {
    const g = buildGroomedHair({
      hair,
      style: hair.style,
      headW,
      headH,
      headD,
      sculpt: params.headSculpt,
      lod,
      castShadow,
    });
    group.add(g.group);
    secondaryPivots.push(...g.secondaryPivots);
    const updateGroomed = (timeSec: number, velocityMag: number, yawRate: number, windStrength: number) => {
      if (!hair.secondaryMotion.enabled) return;
      const sm = hair.secondaryMotion;
      const energy = Math.min(1.6, velocityMag * sm.motionInfluence + windStrength * sm.windInfluence);
      for (const item of secondaryPivots) {
        // Péndulo amortiguado: inclinación por inercia al avanzar + oscilación suave y giro por cambio de rumbo.
        const swing =
          Math.sin(timeSec * (3.4 + velocityMag * 1.8) + item.phase) * (0.025 + energy * 0.1) * item.weight +
          velocityMag * 0.16 * sm.motionInfluence * item.weight;
        const sway =
          Math.cos(timeSec * (2.6 + windStrength) + item.phase) * (0.02 + energy * 0.07) * item.weight -
          yawRate * 0.22 * item.weight;
        item.pivot.rotation.x = THREE.MathUtils.clamp(item.baseRotX + swing, -0.08, 0.4);
        item.pivot.rotation.z = THREE.MathUtils.clamp(item.baseRotZ + sway, -0.28, 0.28);
      }
    };
    const hairScaleG = THREE.MathUtils.clamp(hair.scale ?? 1.0, 0.82, 1.22);
    group.position.set(
      0,
      THREE.MathUtils.clamp(hair.positionOffsetY ?? 0, -0.06, 0.06),
      THREE.MathUtils.clamp(hair.positionOffsetZ ?? 0, -0.06, 0.06)
    );
    group.scale.setScalar(hairScaleG);
    group.userData.groomTriangles = g.debug.triangles;
    return {
      group,
      secondaryPivots,
      updateSecondaryMotion: updateGroomed,
      dispose: () => {
        for (const x of g.geometries) x.dispose();
        for (const x of g.materials) x.dispose();
        for (const x of g.textures) x.dispose();
      },
    };
  }

  const hairMat = new THREE.MeshStandardMaterial({
    color: hair.color,
    roughness: Math.min(0.84, Math.max(0.68, hair.roughness + 0.16)),
    metalness: 0.01,
    flatShading: false,
  });
  const highlightMat = new THREE.MeshStandardMaterial({
    color: hair.highlightColor || hair.color,
    roughness: Math.min(0.76, Math.max(0.60, hair.roughness + 0.08)),
    metalness: 0.02,
    flatShading: false,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: hair.tieColor || '#9352bf',
    roughness: 0.62,
    metalness: 0.02,
    flatShading: false,
  });

  const segs = lod === 0 ? 8 : 6;
  const rx = headW * 0.5;
  const ry = headH * 0.5;
  const rz = headD * 0.5;
  const volTop = hair.topVolume;
  const volSide = hair.sideVolume;
  const lenMul = hair.length;
  const orient = hair.orientation;

  const addLock = (
    parent: THREE.Object3D,
    pts: readonly [number, number, number][],
    widths: readonly number[],
    depths: readonly number[],
    useHighlight = false
  ) => {
    const mesh = new THREE.Mesh(
      createHairLockGeometry(pts, widths, depths, segs),
      useHighlight ? highlightMat : hairMat
    );
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.humanRegion = 'hair';
    parent.add(mesh);
    return mesh;
  };

  // Base sculpted cap for all non-bald styles
  const cap = buildSculptedHairCap(
    headW,
    headH,
    headD,
    hairMat,
    hair.style === 'rapado' ? 0.96 : Math.max(0.98, volTop * 0.98),
    hair.style === 'rapado' ? 0.97 : volSide,
    lod,
    castShadow,
    hairlineSpecForStyle(hair.style),
    params.headSurfaceZ
  );
  group.add(cap);

  if (hair.style === 'rapado' || hair.style === 'corto_militar') {
    if (hair.style === 'corto_militar') {
      const topRidge = new THREE.Mesh(
        new THREE.BoxGeometry(rx * 1.15, ry * 0.24, rz * 1.25),
        hairMat
      );
      topRidge.position.set(0, ry * 0.95, -rz * 0.05);
      topRidge.castShadow = castShadow;
      topRidge.userData.humanRegion = 'hair';
      group.add(topRidge);
    }
  } else if (
    hair.style === 'daniel_tousled' ||
    hair.style === 'corto_despeinado' ||
    hair.style === 'corto_volumen' ||
    hair.style === 'fleco_corto'
  ) {
    // ── DANIEL SIGNATURE TOUSLED VOLUMINOUS SPIKY-SWEPT LOCKS (Exact Reference Silhouette!) ──
    const sweep = orient >= 0 ? 1 : -1;
    // Hero front-top sweeping spiky crest fanning up & across the forehead
    addLock(group, [
      [-rx * 0.34 * sweep, ry * 0.88, -rz * 0.14],
      [rx * 0.06 * sweep, ry * 1.32 * volTop, rz * 0.12],
      [rx * 0.48 * sweep, ry * 1.38 * volTop, rz * 0.50],
      [rx * 0.78 * sweep, ry * 1.16 * volTop, rz * 0.80],
    ], [rx * 0.38, rx * 0.40, rx * 0.28, rx * 0.05], [ry * 0.24, ry * 0.25, ry * 0.16, ry * 0.03], true);

    addLock(group, [
      [-rx * 0.52 * sweep, ry * 0.86, -rz * 0.02],
      [-rx * 0.16 * sweep, ry * 1.28 * volTop, rz * 0.28],
      [rx * 0.20 * sweep, ry * 1.26 * volTop, rz * 0.68],
      [rx * 0.40 * sweep, ry * 0.98 * volTop, rz * 0.96],
    ], [rx * 0.36, rx * 0.38, rx * 0.24, rx * 0.05], [ry * 0.22, ry * 0.22, ry * 0.14, ry * 0.03]);

    // Iconic front brow-skimming spiky tufts (clear above Daniel's bold thick brows!)
    addLock(group, [
      [rx * 0.20 * sweep, ry * 0.96, rz * 0.28],
      [rx * 0.62 * sweep, ry * 1.06 * volTop, rz * 0.68],
      [rx * 0.94 * sweep, ry * 0.86, rz * 0.84],
    ], [rx * 0.28, rx * 0.24, rx * 0.05], [ry * 0.17, ry * 0.13, ry * 0.03]);

    addLock(group, [
      [-rx * 0.38 * sweep, ry * 0.94, rz * 0.22],
      [-rx * 0.78 * sweep, ry * 1.04 * volTop, rz * 0.58],
      [-rx * 1.02 * sweep, ry * 0.80, rz * 0.70],
    ], [rx * 0.28, rx * 0.25, rx * 0.05], [ry * 0.17, ry * 0.14, ry * 0.03], true);

    addLock(group, [
      [-rx * 0.06 * sweep, ry * 1.02, rz * 0.36],
      [-rx * 0.28 * sweep, ry * 0.98, rz * 0.78],
      [-rx * 0.22 * sweep, ry * 0.76, rz * 1.00],
    ], [rx * 0.24, rx * 0.20, rx * 0.04], [ry * 0.15, ry * 0.12, ry * 0.03]);

    addLock(group, [
      [rx * 0.10 * sweep, ry * 1.04, rz * 0.42],
      [rx * 0.28 * sweep, ry * 0.94, rz * 0.84],
      [rx * 0.20 * sweep, ry * 0.74, rz * 1.04],
    ], [rx * 0.22, rx * 0.18, rx * 0.04], [ry * 0.14, ry * 0.11, ry * 0.03], true);

    // Layered rear crown spikes (distinctive profile silhouette!)
    addLock(group, [
      [0, ry * 0.92, -rz * 0.18],
      [-rx * 0.18 * sweep, ry * 1.28 * volTop, -rz * 0.56],
      [-rx * 0.24 * sweep, ry * 1.20 * volTop, -rz * 1.02],
    ], [rx * 0.40, rx * 0.34, rx * 0.06], [ry * 0.24, ry * 0.20, ry * 0.04], true);

    addLock(group, [
      [rx * 0.28 * sweep, ry * 0.84, -rz * 0.34],
      [rx * 0.46 * sweep, ry * 0.96, -rz * 0.90],
      [rx * 0.36 * sweep, ry * 0.62, -rz * 1.22],
    ], [rx * 0.32, rx * 0.26, rx * 0.05], [ry * 0.20, ry * 0.16, ry * 0.03]);

    addLock(group, [
      [-rx * 0.26 * sweep, ry * 0.74, -rz * 0.44],
      [-rx * 0.40 * sweep, ry * 0.72, -rz * 0.96],
      [-rx * 0.30 * sweep, ry * 0.34, -rz * 1.18],
    ], [rx * 0.30, rx * 0.25, rx * 0.05], [ry * 0.19, ry * 0.15, ry * 0.03]);

    addLock(group, [
      [0, ry * 0.56, -rz * 0.68],
      [0, ry * 0.16, -rz * 1.08],
      [0, -ry * 0.36, -rz * 0.94],
    ], [rx * 0.74, rx * 0.64, rx * 0.28], [ry * 0.24, ry * 0.22, ry * 0.09]);

    // Sculpted side tufts & clean tapered sideburns framing ears
    for (const sideSign of [-1, 1]) {
      addLock(group, [
        [sideSign * rx * 0.76 * volSide, ry * 0.82, rz * 0.08],
        [sideSign * rx * 1.14 * volSide, ry * 0.58, rz * 0.14],
        [sideSign * rx * 1.04 * volSide, ry * 0.06, rz * 0.08],
      ], [rx * 0.24, rx * 0.22, rx * 0.05], [ry * 0.22, ry * 0.18, ry * 0.05]);

      addLock(group, [
        [sideSign * rx * 0.72 * volSide, ry * 0.62, -rz * 0.28],
        [sideSign * rx * 1.06 * volSide, ry * 0.22, -rz * 0.52],
        [sideSign * rx * 0.86 * volSide, -ry * 0.24, -rz * 0.66],
      ], [rx * 0.26, rx * 0.24, rx * 0.06], [ry * 0.22, ry * 0.19, ry * 0.05]);
    }
  } else if (hair.style === 'elena_high_ponytail' || hair.style === 'coleta_baja') {
    // ── ELENA SIGNATURE VOLUMINOUS HIGH WAVY PONYTAIL + SWEEPING BANGS + PURPLE SCRUNCHIE ──
    const isHigh = hair.style === 'elena_high_ponytail';

    // Lush curved side-parted crown waves sweeping gracefully from high forehead part back to scrunchie
    addLock(group, [
      [rx * 0.28, ry * 0.98, rz * 0.68],
      [rx * 0.88 * volSide, ry * 1.10 * volTop, rz * 0.34],
      [rx * 1.04 * volSide, ry * 0.78, -rz * 0.22],
      [rx * 0.34, ry * 0.84, -rz * 0.84],
    ], [rx * 0.24, rx * 0.32, rx * 0.28, rx * 0.14], [ry * 0.18, ry * 0.22, ry * 0.20, ry * 0.12], true);

    addLock(group, [
      [rx * 0.22, ry * 1.00, rz * 0.70],
      [-rx * 0.64 * volSide, ry * 1.18 * volTop, rz * 0.38],
      [-rx * 1.04 * volSide, ry * 0.80, -rz * 0.18],
      [-rx * 0.34, ry * 0.86, -rz * 0.84],
    ], [rx * 0.26, rx * 0.36, rx * 0.30, rx * 0.16], [ry * 0.19, ry * 0.24, ry * 0.20, ry * 0.12], true);

    // Sweeping face-framing curved side bangs curling softly outside temples/cheeks (clear of brows!)
    const bangPivotL = new THREE.Group();
    bangPivotL.position.set(rx * 0.36, ry * 0.98, rz * 0.62);
    group.add(bangPivotL);
    addLock(bangPivotL, [
      [0, 0, 0],
      [rx * 0.64, -ry * 0.14, -rz * 0.04],
      [rx * 0.82, -ry * 0.62, -rz * 0.26],
      [rx * 0.72, -ry * 1.02, -rz * 0.40],
    ], [rx * 0.20, rx * 0.22, rx * 0.15, rx * 0.04], [ry * 0.14, ry * 0.15, ry * 0.09, ry * 0.03], true);
    secondaryPivots.push({ pivot: bangPivotL, baseRotX: 0, baseRotZ: 0, weight: 0.24, phase: 0.4 });

    const bangPivotR = new THREE.Group();
    bangPivotR.position.set(-rx * 0.26, ry * 1.00, rz * 0.62);
    group.add(bangPivotR);
    addLock(bangPivotR, [
      [0, 0, 0],
      [-rx * 0.70, -ry * 0.12, -rz * 0.04],
      [-rx * 0.92, -ry * 0.64, -rz * 0.26],
      [-rx * 0.80, -ry * 1.06, -rz * 0.42],
    ], [rx * 0.22, rx * 0.24, rx * 0.16, rx * 0.04], [ry * 0.15, ry * 0.16, ry * 0.10, ry * 0.03]);
    secondaryPivots.push({ pivot: bangPivotR, baseRotX: 0, baseRotZ: 0, weight: 0.26, phase: 1.2 });

    // Chunky sculpted purple scrunchie hair tie perched proudly high on crown
    const tieY = isHigh ? ry * 0.94 : -ry * 0.22;
    const tieZ = isHigh ? -rz * 0.76 : -rz * 0.96;
    const tieMesh = new THREE.Mesh(
      new THREE.TorusGeometry(rx * 0.36, rx * 0.16, 10, 18),
      tieMat
    );
    tieMesh.position.set(0, tieY, tieZ);
    tieMesh.rotation.set(isHigh ? Math.PI * 0.30 : Math.PI * 0.45, 0, 0);
    tieMesh.castShadow = castShadow;
    tieMesh.userData.humanRegion = 'hair';
    group.add(tieMesh);

    // Dynamic articulated High Wavy Ponytail cluster (ultra-lush silhouette in front, 3/4 & side!)
    const ponyPivot = new THREE.Group();
    ponyPivot.name = 'Ponytail_DynamicPivot';
    ponyPivot.position.set(0, tieY + (isHigh ? ry * 0.10 : 0), tieZ - rz * 0.06);
    group.add(ponyPivot);

    const pLen = headH * (isHigh ? 1.72 : 1.18) * lenMul;
    const wv = 0.08 + hair.wave * 0.16;
    // Main central lush S-wave volume arcing high above scrunchie then cascading down
    addLock(ponyPivot, [
      [0, 0, 0],
      [0, isHigh ? ry * 0.58 : -ry * 0.04, -rz * 0.54],
      [rx * 0.16, -pLen * 0.20, -rz * 0.96],
      [-rx * 0.18, -pLen * 0.56, -rz * 0.74],
      [rx * 0.12, -pLen * 0.84, -rz * 0.94],
      [0, -pLen, -rz * 0.76],
    ], [rx * 0.32, rx * 0.64, rx * 0.72, rx * 0.58, rx * 0.38, rx * 0.07], [ry * 0.26, ry * 0.48, ry * 0.50, ry * 0.42, ry * 0.26, ry * 0.05]);

    // 6 Surrounding layered cascading S-curl locks for full Pixar ponytail volume!
    const strandSpecs: [number, number, number, boolean][] = [
      [1.0, 0.58, 0.96, true],
      [-1.0, 0.60, 1.00, true],
      [0.82, 0.36, 0.78, false],
      [-0.82, 0.38, 0.82, false],
      [0.44, 0.24, 0.62, true],
      [-0.44, 0.26, 0.64, false],
    ];
    for (const [xSign, flare, lScale, hi] of strandSpecs) {
      addLock(ponyPivot, [
        [xSign * rx * 0.10, 0, 0],
        [xSign * rx * (0.56 + flare * 0.48), isHigh ? ry * 0.60 : 0, -rz * 0.44],
        [xSign * rx * (0.94 + flare * 0.58 + wv), -pLen * 0.22 * lScale, -rz * 0.84],
        [xSign * rx * (0.54 + flare * 0.40 - wv), -pLen * 0.58 * lScale, -rz * 0.70],
        [xSign * rx * (0.68 + flare * 0.28), -pLen * 0.92 * lScale, -rz * 0.84],
      ], [rx * 0.22, rx * 0.40, rx * 0.42, rx * 0.32, rx * 0.05], [ry * 0.20, ry * 0.32, ry * 0.34, ry * 0.24, ry * 0.04], hi);
    }

    secondaryPivots.push({
      pivot: ponyPivot,
      baseRotX: 0,
      baseRotZ: 0,
      weight: 1.0,
      phase: 0,
    });
  } else if (
    hair.style === 'elena_long_wavy' ||
    hair.style === 'largo_ondulado' ||
    hair.style === 'largo_lacio' ||
    hair.style === 'largo_rizado' ||
    hair.style === 'fleco_largo'
  ) {
    // ── LOOSE LONG WAVY / STRAIGHT / CURLY HAIR WITH SECONDARY SWAY ──
    const backPivot = new THREE.Group();
    backPivot.position.set(0, ry * 0.42, -rz * 0.68);
    group.add(backPivot);

    const pLen = headH * 1.48 * lenMul;
    const waveAmp = hair.style === 'largo_lacio' ? 0.03 : 0.14 * (0.5 + hair.wave);
    for (const xFrac of [-0.72, -0.36, 0, 0.36, 0.72]) {
      addLock(backPivot, [
        [xFrac * rx * 1.05, ry * 0.25, 0],
        [xFrac * rx * 1.18, -pLen * 0.28, -rz * (0.28 + waveAmp)],
        [xFrac * rx * 1.12, -pLen * 0.62, -rz * (0.18 - waveAmp * 0.5)],
        [xFrac * rx * 0.95, -pLen, -rz * (0.28 + waveAmp * 0.6)],
      ], [rx * 0.34, rx * 0.38, rx * 0.32, rx * 0.08], [ry * 0.2, ry * 0.22, ry * 0.18, ry * 0.05], Math.abs(xFrac) > 0.3);
    }
    secondaryPivots.push({ pivot: backPivot, baseRotX: 0, baseRotZ: 0, weight: 0.78, phase: 0.2 });

    // Front side locks sweeping past shoulders
    for (const sideSign of [-1, 1]) {
      const sp = new THREE.Group();
      sp.position.set(sideSign * rx * 0.76, ry * 0.66, rz * 0.34);
      group.add(sp);
      addLock(sp, [
        [0, 0, 0],
        [sideSign * rx * 0.28, -ry * 0.65, rz * 0.1],
        [sideSign * rx * 0.34, -pLen * 0.78, rz * 0.16],
      ], [rx * 0.26, rx * 0.24, rx * 0.06], [ry * 0.18, ry * 0.16, ry * 0.05], sideSign > 0);
      secondaryPivots.push({ pivot: sp, baseRotX: 0, baseRotZ: 0, weight: 0.45, phase: sideSign });
    }
  } else if (hair.style === 'chongo' || hair.style === 'recogido') {
    const bunY = hair.style === 'chongo' ? ry * 1.08 : ry * 0.42;
    const bunZ = hair.style === 'chongo' ? -rz * 0.48 : -rz * 0.96;
    const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(rx * 0.52 * volTop, 1), hairMat);
    bun.position.set(0, bunY, bunZ);
    bun.castShadow = castShadow;
    bun.userData.humanRegion = 'hair';
    group.add(bun);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(rx * 0.38, rx * 0.08, 7, 14), tieMat);
    tie.position.set(0, bunY - ry * 0.16, bunZ + rz * 0.12);
    tie.rotation.x = Math.PI * 0.42;
    group.add(tie);
  } else if (hair.style === 'trenza' || hair.style === 'doble_trenza') {
    const braids = hair.style === 'doble_trenza' ? [-0.65, 0.65] : [0];
    for (const bx of braids) {
      const bp = new THREE.Group();
      bp.position.set(bx * rx, -ry * 0.1, -rz * 0.82);
      group.add(bp);
      const count = lod === 2 ? 4 : 6;
      for (let i = 0; i < count; i++) {
        const bead = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rx * (0.28 - i * 0.028), 1),
          i % 2 === 0 ? hairMat : highlightMat
        );
        bead.position.set(Math.sin(i * 1.5) * rx * 0.06, -i * ry * 0.38 * lenMul, -rz * 0.12);
        bead.castShadow = castShadow;
        bead.userData.humanRegion = 'hair';
        bp.add(bead);
      }
      secondaryPivots.push({ pivot: bp, baseRotX: 0, baseRotZ: 0, weight: 0.85, phase: bx * 2 });
    }
  } else {
    // ── PEDRO CLASSIC / SHORT / MEDIUM / CURLY / SIDE-PARTED ──
    const isMedium = hair.style.startsWith('medio_');
    const isCurly = hair.style.includes('rizado');
    const lockCount = lod === 2 ? 5 : 8;
    for (let i = 0; i < lockCount; i++) {
      const t = (i / (lockCount - 1)) * 2 - 1; // -1..1
      const angle = t * Math.PI * 0.68;
      const sx = Math.sin(angle) * rx * 0.88 * volSide;
      const sz = Math.cos(angle) * rz * 0.78;
      const drop = (isMedium ? ry * 0.85 : ry * 0.35) * lenMul;
      const puff = isCurly ? 1.32 : 1.0;
      addLock(group, [
        [sx * 0.55, ry * 0.94 * volTop, sz * 0.55],
        [sx * 1.08, ry * (0.64 + (isCurly ? 0.14 : 0)), sz * 1.04],
        [sx * 0.98, ry * 0.34 - drop, sz * 0.96],
      ], [rx * 0.24 * puff, rx * 0.26 * puff, rx * 0.08 * puff], [ry * 0.16 * puff, ry * 0.18 * puff, ry * 0.06 * puff], i % 2 === 0);
    }
  }

  const updateSecondaryMotion = (
    timeSec: number,
    velocityMag: number,
    yawRate: number,
    windStrength: number
  ) => {
    if (!hair.secondaryMotion.enabled || secondaryPivots.length === 0) return;
    const sm = hair.secondaryMotion;
    const energy = Math.min(1.6, velocityMag * sm.motionInfluence + windStrength * sm.windInfluence);
    for (const item of secondaryPivots) {
      const waveX =
        Math.sin(timeSec * (4.2 + velocityMag * 2.2) + item.phase) *
          (0.03 + energy * 0.14) *
          item.weight +
        velocityMag * 0.18 * sm.motionInfluence * item.weight;
      const waveZ =
        Math.cos(timeSec * (3.1 + windStrength) + item.phase) *
          (0.02 + energy * 0.09) *
          item.weight -
        yawRate * 0.24 * item.weight;
      // Clamped so ponytail & bangs NEVER clip into neck/back/face!
      item.pivot.rotation.x = THREE.MathUtils.clamp(item.baseRotX + Math.max(-0.08, waveX), -0.1, 0.48);
      item.pivot.rotation.z = THREE.MathUtils.clamp(item.baseRotZ + waveZ, -0.32, 0.32);
    }
  };

  // Universal hair position & scale adjustments (clamped safely for all head proportions)
  const hairScale = THREE.MathUtils.clamp(hair.scale ?? 1.0, 0.82, 1.22);
  const offsetY = THREE.MathUtils.clamp(hair.positionOffsetY ?? 0, -0.06, 0.06);
  const offsetZ = THREE.MathUtils.clamp(hair.positionOffsetZ ?? 0, -0.06, 0.06);
  group.position.set(0, offsetY, offsetZ);
  group.scale.setScalar(hairScale);

  return { group, secondaryPivots, updateSecondaryMotion };
}

/**
 * Builds modular 3D stylized facial hair (mustache, goatee, short/full/long beard, sideburns).
 */
export function buildStylizedFacialHair(params: {
  facialHair: HumanFacialHairConfig;
  headW: number;
  headH: number;
  headD: number;
  castShadow: boolean;
  mustacheAnchor?: THREE.Group;
  beardAnchor?: THREE.Group;
}): THREE.Group {
  const { facialHair, headW, headH, headD, castShadow } = params;
  const g = new THREE.Group();
  g.name = 'FacialHair';

  const mustacheTarget = params.mustacheAnchor ?? (() => {
    const a = new THREE.Group();
    a.name = 'mustache_anchor';
    g.add(a);
    return a;
  })();
  const beardTarget = params.beardAnchor ?? (() => {
    const a = new THREE.Group();
    a.name = 'beard_anchor';
    g.add(a);
    return a;
  })();

  if (facialHair.style === 'ninguna' || facialHair.style === 'barba_incipiente') return g;

  const mat = new THREE.MeshStandardMaterial({
    color: facialHair.color,
    roughness: 0.72,
    metalness: 0.02,
  });

  const rx = headW * 0.5;
  const ry = headH * 0.5;
  const rz = headD * 0.5;
  const len = facialHair.length;

  const hasMustache =
    facialHair.style === 'bigote' ||
    facialHair.style === 'perilla' ||
    facialHair.style === 'barba_completa' ||
    facialHair.style === 'barba_larga' ||
    facialHair.style === 'combinada';

  if (hasMustache) {
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(rx * 0.085, rx * 0.24, 4, 6),
        mat
      );
      m.position.set(s * rx * 0.14, -ry * 0.26, rz * 0.88);
      m.rotation.set(0, s * 0.25, s * (Math.PI * 0.44));
      m.castShadow = castShadow;
      mustacheTarget.add(m);
    }
  }

  if (facialHair.style === 'perilla') {
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(rx * 0.28, ry * 0.42 * len, 7), mat);
    goatee.position.set(0, -ry * 0.72, rz * 0.68);
    goatee.rotation.x = Math.PI;
    beardTarget.add(goatee);
  }

  if (
    facialHair.style === 'barba_corta' ||
    facialHair.style === 'barba_completa' ||
    facialHair.style === 'barba_larga' ||
    facialHair.style === 'combinada'
  ) {
    const beardH =
      facialHair.style === 'barba_larga'
        ? ry * 0.88 * len
        : facialHair.style === 'barba_completa'
          ? ry * 0.6 * len
          : ry * 0.4 * len;
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(rx * 0.72, 10, 8, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
      mat
    );
    beard.scale.set(1.04, beardH / (rx * 0.65), 0.94);
    beard.position.set(0, -ry * 0.44, rz * 0.18);
    beard.castShadow = castShadow;
    beardTarget.add(beard);
  }

  if (facialHair.style === 'patillas' || facialHair.style === 'combinada') {
    for (const s of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(rx * 0.14, ry * 0.48, rz * 0.24), mat);
      sb.position.set(s * rx * 0.88, -ry * 0.08, rz * 0.12);
      g.add(sb);
    }
  }

  return g;
}
