import * as THREE from 'three';
import { buildGroomedHair, isGroomedHairStyle, type HairBodyReference } from './humanGroomBuilder';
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
 * Línea de nacimiento simple (compatibilidad: cejas/pruebas antiguas).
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

/**
 * HP2.3 — Fábrica de peinados: TODOS los estilos se construyen con la biblioteca «groomed» sobre la cabeza esculpida
 * (cuero con línea de nacimiento + mechones con dirección de crecimiento + melena/fleco/colas/chongo/trenzas).
 * El constructor antiguo (casquete-esfera + mechones de picos) se eliminó: daba cascos con púas en casi todo el elenco.
 */
export function buildStylizedHairRig(params: {
  hair: HumanHairConfig;
  headW: number;
  headH: number;
  headD: number;
  castShadow: boolean;
  lod: HumanLodLevel;
  /** Escultor real de la cabeza: el peinado se ajusta a la piel. */
  headSculpt: HeadSculptFn;
  /** HP2.3: hombros/cuello/torso vistos desde la cabeza → la melena cae sobre el cuerpo sin atravesarlo. */
  body?: HairBodyReference;
}): StylizedHairRig {
  const { hair, headW, headH, headD, castShadow, lod } = params;
  const group = new THREE.Group();
  group.name = 'HairRig';
  group.userData.humanRegion = 'hair';
  const secondaryPivots: StylizedHairRig['secondaryPivots'] = [];
  if (hair.style === 'calvo' || !isGroomedHairStyle(hair.style)) {
    return { group, secondaryPivots, updateSecondaryMotion: () => {} };
  }
  const g = buildGroomedHair({
    hair,
    style: hair.style,
    headW,
    headH,
    headD,
    sculpt: params.headSculpt,
    lod,
    castShadow,
    body: params.body,
  });
  group.add(g.group);
  secondaryPivots.push(...g.secondaryPivots);
  const updateSecondaryMotion = (timeSec: number, velocityMag: number, yawRate: number, windStrength: number) => {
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
  const hairScale = THREE.MathUtils.clamp(hair.scale ?? 1.0, 0.82, 1.22);
  group.position.set(
    0,
    THREE.MathUtils.clamp(hair.positionOffsetY ?? 0, -0.06, 0.06),
    THREE.MathUtils.clamp(hair.positionOffsetZ ?? 0, -0.06, 0.06)
  );
  group.scale.setScalar(hairScale);
  group.userData.groomTriangles = g.debug.triangles;
  group.userData.groomComponents = g.debug.components;
  return {
    group,
    secondaryPivots,
    updateSecondaryMotion,
    dispose: () => {
      for (const x of g.geometries) x.dispose();
      for (const x of g.materials) x.dispose();
      for (const x of g.textures) x.dispose();
    },
  };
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
