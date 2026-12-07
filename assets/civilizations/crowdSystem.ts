import * as THREE from 'three';
import { evaluateHistoricalAnimationPose } from './historicalAnimations';
import type {
  CrowdGeneratorConfig,
  CrowdPresetId,
  CrowdQualityId,
  HistoricalAnimationId,
  HistoricalCharacterArchetypeId,
} from './civilizationTypes';

export interface CrowdPresetSpec {
  id: CrowdPresetId;
  label: string;
  shortLabel: string;
  archetypeId: HistoricalCharacterArchetypeId;
  animationId: HistoricalAnimationId;
  count: number;
  rows: number;
  columns: number;
  spacingMeters: number;
}

export const CROWD_PRESETS: readonly CrowdPresetSpec[] = [
  {
    id: 'legion_rectangular',
    label: 'Legión en formación rectangular',
    shortLabel: 'Legión rect.',
    archetypeId: 'legionario_romano',
    animationId: 'formacion',
    count: 16,
    rows: 4,
    columns: 4,
    spacingMeters: 1.35,
  },
  {
    id: 'columna_marcha',
    label: 'Columna de marcha romana',
    shortLabel: 'Columna',
    archetypeId: 'legionario_romano',
    animationId: 'marchar_escudo',
    count: 12,
    rows: 6,
    columns: 2,
    spacingMeters: 1.45,
  },
  {
    id: 'trabajadores_construccion',
    label: 'Trabajadores de construcción',
    shortLabel: 'Obra',
    archetypeId: 'constructor_historico',
    animationId: 'martillar',
    count: 9,
    rows: 3,
    columns: 3,
    spacingMeters: 1.8,
  },
  {
    id: 'multitud_ciudadana',
    label: 'Multitud ciudadana',
    shortLabel: 'Ciudadanos',
    archetypeId: 'ciudadano_romano',
    animationId: 'escuchar_discurso',
    count: 15,
    rows: 3,
    columns: 5,
    spacingMeters: 1.65,
  },
  {
    id: 'comerciantes_mercado',
    label: 'Comerciantes en mercado',
    shortLabel: 'Mercado',
    archetypeId: 'comerciante',
    animationId: 'negociar',
    count: 8,
    rows: 2,
    columns: 4,
    spacingMeters: 2.0,
  },
  {
    id: 'trabajadores_portuarios',
    label: 'Trabajadores portuarios',
    shortLabel: 'Puerto',
    archetypeId: 'constructor_historico',
    animationId: 'cargar_caja',
    count: 10,
    rows: 2,
    columns: 5,
    spacingMeters: 1.9,
  },
];

export function createDefaultCrowdConfig(): CrowdGeneratorConfig {
  return {
    enabled: true,
    presetId: 'legion_rectangular',
    archetypeId: 'legionario_romano',
    count: 12,
    rows: 3,
    columns: 4,
    spacingMeters: 1.4,
    orientationDeg: 0,
    speedScale: 1.0,
    animationId: 'marchar_escudo',
    appearanceVariation: true,
    temporalVariation: true,
    quality: 'media',
  };
}

interface CrowdActorNode {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  phaseOffset: number;
  speedJitter: number;
  headSeed: number;
  baseYaw: number;
  baseX: number;
  baseZ: number;
}

export interface CrowdSystemHandle {
  group: THREE.Group;
  configure: (config: CrowdGeneratorConfig) => void;
  update: (timeSec: number, config: CrowdGeneratorConfig) => void;
  getActorCount: () => number;
  dispose: () => void;
}

const SKIN_VARIATIONS = ['#f0c7a4', '#e3b28c', '#d59e78', '#efc8ad', '#c9936d'] as const;
const HAIR_VARIATIONS = ['#3b2a1e', '#593d29', '#251c17', '#6d4d32', '#4c3b2d'] as const;
const TUNIC_VARIATIONS: Record<HistoricalCharacterArchetypeId, readonly string[]> = {
  legionario_romano: ['#a82624', '#942020', '#b83228', '#8a1e22'],
  oficial_romano: ['#981f24', '#b82b2b', '#7d1a22', '#c2342c'],
  emperador_romano: ['#5e2262', '#702a72', '#4f1b52', '#7e2f78'],
  guardia_bizantino: ['#1d5668', '#25667a', '#164554', '#2e7286'],
  constructor_historico: ['#c6b193', '#b39978', '#d4c1a5', '#9c8364'],
  comerciante: ['#8c5731', '#a6693a', '#734525', '#9c6f34', '#6d3e42'],
  ciudadano_romano: ['#e5d9c3', '#d4c1a3', '#c68a59', '#9d4347', '#6c7c64'],
  ciudadana_romana: ['#8a3551', '#6e2c52', '#9e4460', '#7c3248', '#3c6270'],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeCrowdPlacements(config: CrowdGeneratorConfig): Array<{ x: number; z: number; yaw: number }> {
  const count = Math.max(1, Math.min(36, Math.round(config.count)));
  const cols = Math.max(1, Math.round(config.columns));
  const spacing = Math.max(0.9, Math.min(4.0, config.spacingMeters));
  const yawRad = (config.orientationDeg * Math.PI) / 180;
  const rowsUsed = Math.ceil(count / cols);
  const rand = mulberry32(count * 97 + cols * 31);

  const result: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const lx = (c - (cols - 1) * 0.5) * spacing;
    const lz = (r - (rowsUsed - 1) * 0.5) * spacing;
    const isOrganic =
      config.presetId === 'multitud_ciudadana' ||
      config.presetId === 'comerciantes_mercado' ||
      config.presetId === 'trabajadores_construccion' ||
      config.presetId === 'trabajadores_portuarios';
    const jitter = isOrganic ? (rand() - 0.5) * 0.48 : (rand() - 0.5) * 0.08;
    result.push({
      x: lx + jitter,
      z: lz + jitter * 0.85,
      yaw: yawRad + (isOrganic ? (rand() - 0.5) * 0.55 : (rand() - 0.5) * 0.07),
    });
  }
  return result;
}

/**
 * Lightweight instanced-geometry crowd & formation engine optimized for iPhone 11 Safari.
 * Reuses a small shared pool of BufferGeometries and Materials across up to 36 articulated actors,
 * with per-actor height, hair, garment tint, speed, and independent head/body phase offsets.
 */
export function createCrowdSystem(castShadow = false): CrowdSystemHandle {
  const group = new THREE.Group();
  group.name = 'HistoricalCrowdSystem';

  // Shared geometry pool (never duplicated per actor!)
  const sharedGeos = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    sphere: new THREE.SphereGeometry(0.5, 10, 8),
  };

  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (color: string, metalness = 0.05, roughness = 0.72) => {
    const key = `${color}|${metalness}|${roughness}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
      matCache.set(key, m);
    }
    return m;
  };

  let actors: CrowdActorNode[] = [];
  let lastSig = '';

  const clearActors = () => {
    for (const a of actors) {
      group.remove(a.root);
    }
    actors = [];
  };

  const buildActor = (
    idx: number,
    config: CrowdGeneratorConfig,
    placement: { x: number; z: number; yaw: number },
    quality: CrowdQualityId
  ): CrowdActorNode => {
    const rand = mulberry32(idx * 179 + 41);
    const heightScale = config.appearanceVariation ? 0.94 + rand() * 0.13 : 1.0;

    const root = new THREE.Group();
    root.position.set(placement.x, 0, placement.z);
    root.rotation.y = placement.yaw;
    root.scale.set(heightScale * (0.96 + rand() * 0.08), heightScale, heightScale);

    const palette = TUNIC_VARIATIONS[config.archetypeId] ?? TUNIC_VARIATIONS.ciudadano_romano;
    const tunicColor = config.appearanceVariation ? palette[idx % palette.length] : palette[0];
    const skinColor = config.appearanceVariation ? SKIN_VARIATIONS[idx % SKIN_VARIATIONS.length] : SKIN_VARIATIONS[0];
    const hairColor = HAIR_VARIATIONS[(idx * 3 + 1) % HAIR_VARIATIONS.length];
    const isMilitary =
      config.archetypeId === 'legionario_romano' ||
      config.archetypeId === 'oficial_romano' ||
      config.archetypeId === 'guardia_bizantino';
    const isByzantine = config.archetypeId === 'guardia_bizantino';

    const tunicMat = getMat(tunicColor, 0.04, 0.78);
    const sashMat = getMat(idx % 2 === 0 ? '#8c2a32' : '#c99c42', 0.08, 0.74);
    const armorMat = getMat(config.archetypeId === 'oficial_romano' ? '#c99c3c' : '#96a0ac', 0.68, 0.34);
    const skinMat = getMat(skinColor, 0.02, 0.65);
    const hairMat = getMat(hairColor, 0.03, 0.85);
    const eyeMat = getMat('#231a14', 0.05, 0.4);
    const shieldMat = getMat(isByzantine ? '#1f5368' : '#a42323', 0.25, 0.55);
    const goldMat = getMat('#d9ac3e', 0.78, 0.3);

    const addPart = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      size: [number, number, number],
      at: [number, number, number],
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(size[0], size[1], size[2]);
      m.position.set(at[0], at[1], at[2]);
      m.castShadow = castShadow && quality === 'alta';
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // Legs
    const legL = new THREE.Group();
    legL.position.set(0.1, 0.78, 0);
    addPart(legL, sharedGeos.box, [0.12, 0.74, 0.13], [0, -0.37, 0], skinMat);
    addPart(legL, sharedGeos.box, [0.13, 0.08, 0.2], [0, -0.74, 0.03], getMat('#5f3c25'));
    root.add(legL);

    const legR = new THREE.Group();
    legR.position.set(-0.1, 0.78, 0);
    addPart(legR, sharedGeos.box, [0.12, 0.74, 0.13], [0, -0.37, 0], skinMat);
    addPart(legR, sharedGeos.box, [0.13, 0.08, 0.2], [0, -0.74, 0.03], getMat('#5f3c25'));
    root.add(legR);

    // Torso
    const torso = new THREE.Group();
    torso.position.set(0, 0.82, 0);
    addPart(torso, sharedGeos.box, [0.38, 0.56, 0.24], [0, 0.26, 0], isMilitary ? armorMat : tunicMat);
    addPart(torso, sharedGeos.box, [0.4, 0.24, 0.26], [0, -0.08, 0], tunicMat);
    // Belt or diagonal toga sash for richer silhouette separation
    if (!isMilitary) {
      addPart(torso, sharedGeos.box, [0.41, 0.08, 0.26], [0, 0.05, 0], sashMat);
    }

    // Articulated Head with Hair Cap & Subtle Eyes so close-ups never look like blank spheres
    const head = new THREE.Group();
    head.position.set(0, 0.58, 0);
    addPart(head, sharedGeos.sphere, [0.24, 0.25, 0.23], [0, 0.12, 0.01], skinMat);
    // Eyes on +Z front face
    addPart(head, sharedGeos.sphere, [0.032, 0.032, 0.02], [-0.048, 0.13, 0.115], eyeMat);
    addPart(head, sharedGeos.sphere, [0.032, 0.032, 0.02], [0.048, 0.13, 0.115], eyeMat);
    if (isMilitary) {
      addPart(head, sharedGeos.sphere, [0.27, 0.17, 0.27], [0, 0.21, -0.01], armorMat);
      if (config.archetypeId === 'oficial_romano') {
        addPart(head, sharedGeos.box, [0.28, 0.1, 0.06], [0, 0.32, -0.01], getMat('#a82222'));
      }
    } else if (config.archetypeId === 'emperador_romano') {
      addPart(head, sharedGeos.sphere, [0.25, 0.14, 0.24], [0, 0.2, -0.01], hairMat);
      addPart(head, sharedGeos.cyl, [0.25, 0.05, 0.25], [0, 0.22, 0], goldMat);
    } else {
      // Sculpted hair cap covering crown and back of head
      addPart(head, sharedGeos.sphere, [0.255, 0.16, 0.245], [0, 0.19, -0.02], hairMat);
      addPart(head, sharedGeos.box, [0.22, 0.12, 0.1], [0, 0.12, -0.08], hairMat);
    }
    torso.add(head);

    // Arms (Left = shield when military)
    const armL = new THREE.Group();
    armL.position.set(0.24, 0.48, 0);
    addPart(armL, sharedGeos.box, [0.11, 0.48, 0.11], [0, -0.22, 0], skinMat);
    if (isMilitary && quality !== 'baja') {
      addPart(armL, sharedGeos.box, [0.05, 0.68, 0.44], [0.09, -0.34, 0.1], shieldMat);
      addPart(armL, sharedGeos.sphere, [0.1, 0.12, 0.12], [0.12, -0.34, 0.1], goldMat);
    }
    torso.add(armL);

    const armR = new THREE.Group();
    armR.position.set(-0.24, 0.48, 0);
    addPart(armR, sharedGeos.box, [0.11, 0.48, 0.11], [0, -0.22, 0], skinMat);
    if (config.archetypeId === 'constructor_historico' && quality !== 'baja') {
      addPart(armR, sharedGeos.box, [0.06, 0.24, 0.06], [0, -0.46, 0.08], getMat('#6e482b'));
    } else if (isMilitary && quality !== 'baja') {
      // Pilum / spear shaft held upright by legionaries
      addPart(armR, sharedGeos.cyl, [0.028, 1.35, 0.028], [-0.02, -0.1, 0.08], getMat('#6e482b'));
      addPart(armR, sharedGeos.cyl, [0.032, 0.22, 0.032], [-0.02, 0.64, 0.08], armorMat);
    }
    torso.add(armR);

    root.add(torso);
    group.add(root);

    // Golden-ratio phase dispersion & organic cadence variation (tighter for marching legions, wider for civilians)
    const phaseSpread = isMilitary ? 0.55 : 2.39996;
    const speedJitter = config.temporalVariation
      ? isMilitary
        ? 0.96 + rand() * 0.08
        : 0.82 + rand() * 0.34
      : 1.0;

    return {
      root,
      torso,
      head,
      armL,
      armR,
      legL,
      legR,
      phaseOffset: config.temporalVariation ? (idx * phaseSpread + rand() * 0.6) % (Math.PI * 2) : 0,
      speedJitter,
      headSeed: idx * 1.618 + rand() * 3.1,
      baseYaw: placement.yaw,
      baseX: placement.x,
      baseZ: placement.z,
    };
  };

  const configure = (config: CrowdGeneratorConfig) => {
    const sig = JSON.stringify({
      enabled: config.enabled,
      presetId: config.presetId,
      archetypeId: config.archetypeId,
      count: config.count,
      columns: config.columns,
      spacingMeters: config.spacingMeters,
      orientationDeg: config.orientationDeg,
      appearanceVariation: config.appearanceVariation,
      temporalVariation: config.temporalVariation,
      quality: config.quality,
    });
    if (sig === lastSig) return;
    lastSig = sig;
    clearActors();
    if (!config.enabled) return;

    const placements = computeCrowdPlacements(config);
    const maxVisible = config.quality === 'baja' ? Math.min(placements.length, 16) : placements.length;
    for (let i = 0; i < maxVisible; i++) {
      actors.push(buildActor(i, config, placements[i], config.quality));
    }
  };

  const update = (timeSec: number, config: CrowdGeneratorConfig) => {
    if (!config.enabled || actors.length === 0) return;
    configure(config);
    const tBase = timeSec * config.speedScale;
    const isMilitary =
      config.archetypeId === 'legionario_romano' ||
      config.archetypeId === 'oficial_romano' ||
      config.archetypeId === 'guardia_bizantino';

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const localT = tBase * a.speedJitter;
      const pose = evaluateHistoricalAnimationPose(config.animationId, localT, a.phaseOffset);
      const sway = Math.sin(localT * 1.15 + a.headSeed) * (isMilitary ? 0.015 : 0.045);

      a.root.rotation.y = a.baseYaw + Math.sin(localT * 0.65 + a.headSeed) * (isMilitary ? 0.02 : 0.12);
      a.torso.position.y = 0.82 + pose.pelvisOffsetY * 0.4 + Math.sin(localT * 2.1 + a.phaseOffset) * 0.008;
      a.torso.rotation.set(pose.spinePitch, pose.spineYaw + sway, pose.spineRoll + sway * 0.4);
      a.head.rotation.set(
        pose.headPitch + Math.sin(localT * 1.4 + a.headSeed) * 0.06,
        pose.headYaw + Math.sin(localT * 0.95 + a.headSeed * 1.7) * (isMilitary ? 0.06 : 0.22),
        pose.headRoll + Math.cos(localT * 0.8 + a.headSeed) * 0.04
      );
      a.armL.rotation.set(pose.leftArm.pitch, pose.leftArm.yaw, pose.leftArm.out);
      a.armR.rotation.set(pose.rightArm.pitch, pose.rightArm.yaw, -pose.rightArm.out);

      const stride =
        pose.walkAmplitude > 0.01
          ? Math.sin((localT + a.phaseOffset) * pose.walkFreq) * pose.walkAmplitude * 0.48
          : 0;
      if (pose.sitWeight > 0.1) {
        a.legL.rotation.x = -1.25;
        a.legR.rotation.x = -1.25;
      } else {
        a.legL.rotation.x = -stride;
        a.legR.rotation.x = stride;
      }
    }
  };

  return {
    group,
    configure,
    update,
    getActorCount: () => actors.length,
    dispose: () => {
      clearActors();
      group.parent?.remove(group);
      Object.values(sharedGeos).forEach((g) => g.dispose());
      matCache.forEach((m) => m.dispose());
      matCache.clear();
    },
  };
}
