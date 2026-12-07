import * as THREE from 'three';
import type { PropCardMeta, PropCategoryId } from '../props/propConfig';
import { getCivilizationTextures } from './civilizationTextures';

export type HistoricalArchitecturePropId =
  | 'bloque_piedra'
  | 'columna_romana'
  | 'capitel_clasico'
  | 'arco_piedra'
  | 'muro_modular'
  | 'almena'
  | 'puerta_fortificada'
  | 'pedestal'
  | 'escalera_piedra'
  | 'cupula_bizantina';

export type HistoricalConstructionPropId =
  | 'andamio_madera'
  | 'grua_romana'
  | 'polea'
  | 'cuerda_construccion'
  | 'carreta_construccion'
  | 'rampa_obra'
  | 'lote_bloques';

export type HistoricalCommercePropId =
  | 'anfora'
  | 'barril_historico'
  | 'caja_madera_hist'
  | 'saco_grano'
  | 'puesto_mercado'
  | 'mesa_comercio'
  | 'monedas_oro'
  | 'pergamino_prop'
  | 'estandarte_prop'
  | 'barra_jabon';

export type HistoricalPropId =
  | HistoricalArchitecturePropId
  | HistoricalConstructionPropId
  | HistoricalCommercePropId;

export const HISTORICAL_ARCHITECTURE_PROP_ORDER: readonly HistoricalArchitecturePropId[] = [
  'bloque_piedra',
  'columna_romana',
  'capitel_clasico',
  'arco_piedra',
  'muro_modular',
  'almena',
  'puerta_fortificada',
  'pedestal',
  'escalera_piedra',
  'cupula_bizantina',
];

export const HISTORICAL_CONSTRUCTION_PROP_ORDER: readonly HistoricalConstructionPropId[] = [
  'andamio_madera',
  'grua_romana',
  'polea',
  'cuerda_construccion',
  'carreta_construccion',
  'rampa_obra',
  'lote_bloques',
];

export const HISTORICAL_COMMERCE_PROP_ORDER: readonly HistoricalCommercePropId[] = [
  'anfora',
  'barril_historico',
  'caja_madera_hist',
  'saco_grano',
  'puesto_mercado',
  'mesa_comercio',
  'monedas_oro',
  'pergamino_prop',
  'estandarte_prop',
  'barra_jabon',
];

export const ALL_HISTORICAL_PROP_IDS: readonly HistoricalPropId[] = [
  ...HISTORICAL_ARCHITECTURE_PROP_ORDER,
  ...HISTORICAL_CONSTRUCTION_PROP_ORDER,
  ...HISTORICAL_COMMERCE_PROP_ORDER,
];

const HISTORICAL_PROP_ID_SET = new Set<string>(ALL_HISTORICAL_PROP_IDS);

export function isHistoricalPropId(value: string): value is HistoricalPropId {
  return HISTORICAL_PROP_ID_SET.has(value);
}

function meta(
  id: HistoricalPropId,
  category: PropCategoryId,
  label: string,
  shortLabel: string,
  dimensionLabel: string,
  summary: string,
  dimensions: { width: number; depth: number; height: number },
  cameraDir: readonly [number, number, number] = [0.76, 0.44, 0.84]
): PropCardMeta {
  return {
    id: id as unknown as PropCardMeta['id'],
    category,
    label,
    shortLabel,
    dimensionLabel,
    summary,
    dimensions,
    cameraDir,
    targetHeightRatio: 0.5,
    frameMargin: 1.42,
    shadowFootprint: [Math.max(0.28, dimensions.width * 1.25), Math.max(0.28, dimensions.depth * 1.25)],
    modulePath: 'assets/civilizations/historicalProps.ts',
  };
}

export const HISTORICAL_PROP_CATALOG: Record<HistoricalPropId, PropCardMeta> = {
  // Arquitectura (10)
  bloque_piedra: meta('bloque_piedra', 'arquitectura_historica', 'Bloque de piedra', 'Bloque', '0.80 × 0.50 × 0.45 m', 'Sillar tallado con aristas biseladas y muescas de izado.', { width: 0.8, depth: 0.5, height: 0.45 }),
  columna_romana: meta('columna_romana', 'arquitectura_historica', 'Columna romana', 'Columna', '0.68 × 0.68 × 3.20 m', 'Basa ática, fuste estriado y capitel clásico completo.', { width: 0.68, depth: 0.68, height: 3.2 }),
  capitel_clasico: meta('capitel_clasico', 'arquitectura_historica', 'Capitel clásico', 'Capitel', '0.78 × 0.78 × 0.52 m', 'Ábaco escalonado y volutas corintias esculpidas.', { width: 0.78, depth: 0.78, height: 0.52 }),
  arco_piedra: meta('arco_piedra', 'arquitectura_historica', 'Arco de piedra', 'Arco', '2.40 × 0.70 × 2.60 m', 'Pilares con impostas y dovelas radiales de medio punto.', { width: 2.4, depth: 0.7, height: 2.6 }),
  muro_modular: meta('muro_modular', 'arquitectura_historica', 'Muro modular', 'Muro', '2.40 × 0.65 × 2.20 m', 'Tramo conectable de sillería y bandas de ladrillo bizantino.', { width: 2.4, depth: 0.65, height: 2.2 }),
  almena: meta('almena', 'arquitectura_historica', 'Almena defensiva', 'Almena', '0.90 × 0.55 × 1.15 m', 'Merlón escalonado y parapeto de muralla teodosiana.', { width: 0.9, depth: 0.55, height: 1.15 }),
  puerta_fortificada: meta('puerta_fortificada', 'arquitectura_historica', 'Puerta fortificada', 'Puerta', '2.40 × 0.85 × 3.10 m', 'Arco de acceso con portón doble de roble y herrajes de hierro.', { width: 2.4, depth: 0.85, height: 3.1 }),
  pedestal: meta('pedestal', 'arquitectura_historica', 'Pedestal monumental', 'Pedestal', '0.95 × 0.95 × 1.35 m', 'Plinto moldurado con fuste e inscripción SPQR en bronce.', { width: 0.95, depth: 0.95, height: 1.35 }),
  escalera_piedra: meta('escalera_piedra', 'arquitectura_historica', 'Escalera de piedra', 'Escalera', '1.60 × 1.80 × 1.10 m', 'Gradería de mármol travertino con cinco peldaños.', { width: 1.6, depth: 1.8, height: 1.1 }),
  cupula_bizantina: meta('cupula_bizantina', 'arquitectura_historica', 'Cúpula bizantina', 'Cúpula', '2.80 × 2.80 × 2.30 m', 'Tambor con arcada de ventanas, cúpula gallonada y remate dorado.', { width: 2.8, depth: 2.8, height: 2.3 }),

  // Construcción (7)
  andamio_madera: meta('andamio_madera', 'construccion_historica', 'Andamio de madera', 'Andamio', '2.00 × 0.95 × 2.40 m', 'Postes, crucetas diagonales y plataforma entablada de obra.', { width: 2.0, depth: 0.95, height: 2.4 }),
  grua_romana: meta('grua_romana', 'construccion_historica', 'Grúa romana (Polyspastos)', 'Grúa romana', '1.80 × 2.40 × 3.40 m', 'Pluma en A, rueda de carga, polipasto y bloque suspendido.', { width: 1.8, depth: 2.4, height: 3.4 }),
  polea: meta('polea', 'construccion_historica', 'Polea de obra', 'Polea', '0.46 × 0.24 × 0.72 m', 'Bastidor de roble, roldana de bronce y gancho de izado.', { width: 0.46, depth: 0.24, height: 0.72 }),
  cuerda_construccion: meta('cuerda_construccion', 'construccion_historica', 'Rollo de cuerda', 'Cuerda', '0.52 × 0.52 × 0.34 m', 'Espiral de cáñamo trenzado para aparejos y anclajes.', { width: 0.52, depth: 0.52, height: 0.34 }),
  carreta_construccion: meta('carreta_construccion', 'construccion_historica', 'Carreta de obra', 'Carreta', '1.05 × 1.65 × 0.85 m', 'Eje de madera, ruedas radiadas con llanta férrea y carga pétrea.', { width: 1.05, depth: 1.65, height: 0.85 }),
  rampa_obra: meta('rampa_obra', 'construccion_historica', 'Rampa de obra', 'Rampa', '1.20 × 2.40 × 0.85 m', 'Plano inclinado entablonado sobre caballetes de carpintería.', { width: 1.2, depth: 2.4, height: 0.85 }),
  lote_bloques: meta('lote_bloques', 'construccion_historica', 'Lote de bloques', 'Lote bloques', '1.45 × 1.15 × 0.95 m', 'Estiba apilada de sillares de mármol y ladrillo romano.', { width: 1.45, depth: 1.15, height: 0.95 }),

  // Comercio y cotidianos (10)
  anfora: meta('anfora', 'comercio_cotidiano', 'Ánfora romana', 'Ánfora', '0.36 × 0.36 × 0.78 m', 'Vasija de terracota de dos asas con cuello esbelto y sello.', { width: 0.36, depth: 0.36, height: 0.78 }),
  barril_historico: meta('barril_historico', 'comercio_cotidiano', 'Barril histórico', 'Barril', '0.56 × 0.56 × 0.78 m', 'Duelas de roble sujetas con aros de hierro remachado.', { width: 0.56, depth: 0.56, height: 0.78 }),
  caja_madera_hist: meta('caja_madera_hist', 'comercio_cotidiano', 'Caja de madera', 'Caja madera', '0.68 × 0.54 × 0.50 m', 'Embalaje mercantil reforzado con listones y sello marítimo.', { width: 0.68, depth: 0.54, height: 0.5 }),
  saco_grano: meta('saco_grano', 'comercio_cotidiano', 'Saco de mercancía', 'Saco', '0.46 × 0.38 × 0.58 m', 'Fardo abultado de lino atado con cuerda en la boca.', { width: 0.46, depth: 0.38, height: 0.58 }),
  puesto_mercado: meta('puesto_mercado', 'comercio_cotidiano', 'Puesto de mercado', 'Puesto', '2.10 × 1.20 × 2.15 m', 'Toldo rayado mediterráneo, mostrador, ánforas y mercancías.', { width: 2.1, depth: 1.2, height: 2.15 }),
  mesa_comercio: meta('mesa_comercio', 'comercio_cotidiano', 'Mesa de comercio', 'Mesa', '1.45 × 0.74 × 0.78 m', 'Tablero robusto de madera con balanza de bronce y monedas.', { width: 1.45, depth: 0.74, height: 0.78 }),
  monedas_oro: meta('monedas_oro', 'comercio_cotidiano', 'Monedas de oro', 'Monedas', '0.32 × 0.32 × 0.16 m', 'Pilas de áureos y sólidos bizantinos sobre bandeja de bronce.', { width: 0.32, depth: 0.32, height: 0.16 }),
  pergamino_prop: meta('pergamino_prop', 'comercio_cotidiano', 'Pergamino imperial', 'Pergamino', '0.44 × 0.34 × 0.12 m', 'Rollo desplegado con sello lacrado rojo y ejes de madera.', { width: 0.44, depth: 0.34, height: 0.12 }),
  estandarte_prop: meta('estandarte_prop', 'comercio_cotidiano', 'Estandarte romano', 'Estandarte', '0.58 × 0.28 × 2.15 m', 'Asta ceremonial, vexillum carmesí SPQR y águila dorada.', { width: 0.58, depth: 0.28, height: 2.15 }),
  barra_jabon: meta('barra_jabon', 'comercio_cotidiano', 'Barra de jabón', 'Barra jabón', '0.24 × 0.15 × 0.08 m', 'Barra artesanal satinada con sello ovalado y espuma brillante.', { width: 0.24, depth: 0.15, height: 0.08 }),
};

export interface HistoricalPropHandle {
  group: THREE.Group;
  dimensions: { width: number; depth: number; height: number };
  dispose: () => void;
}

/**
 * Builds any of the 27 historical props as a multi-part PBR composite `THREE.Group`
 * grounded strictly at bottom-center (y = 0) with procedural surface textures.
 */
export function createHistoricalProp(
  propId: HistoricalPropId,
  options?: { castShadow?: boolean }
): HistoricalPropHandle {
  const castShadow = options?.castShadow ?? true;
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = `HistoricalProp_${propId}`;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e6dccb',
      map: tex.travertineMarble,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b8ad9a',
      map: tex.cobblestone,
      roughness: 0.85,
      metalness: 0.03,
    })
  );
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d49a74',
      map: tex.byzantineBrickBand,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9e7047',
      map: tex.woodPlank,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5c3c24',
      map: tex.woodPlank,
      roughness: 0.76,
      metalness: 0.06,
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ddb142',
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#464d56',
      roughness: 0.42,
      metalness: 0.76,
    })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b95b3c',
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const linenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d9ccb2',
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const crimsonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9c2323',
      roughness: 0.76,
      metalness: 0.05,
    })
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rt, rb, h, segs)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  switch (propId) {
    case 'bloque_piedra': {
      addBox(0.8, 0.42, 0.5, 0, 0.21, 0, stoneMat);
      addBox(0.76, 0.03, 0.46, 0, 0.435, 0, darkStoneMat);
      addBox(0.1, 0.06, 0.52, -0.22, 0.22, 0, darkStoneMat);
      addBox(0.1, 0.06, 0.52, 0.22, 0.22, 0, darkStoneMat);
      break;
    }
    case 'columna_romana': {
      addBox(0.68, 0.14, 0.68, 0, 0.07, 0, darkStoneMat);
      addCyl(0.28, 0.31, 0.14, 16, 0, 0.21, 0, stoneMat);
      addCyl(0.21, 0.24, 2.48, 16, 0, 1.52, 0, stoneMat);
      addCyl(0.32, 0.22, 0.28, 16, 0, 2.9, 0, stoneMat);
      addBox(0.68, 0.14, 0.68, 0, 3.13, 0, darkStoneMat);
      break;
    }
    case 'capitel_clasico': {
      addCyl(0.24, 0.22, 0.12, 16, 0, 0.06, 0, darkStoneMat);
      addCyl(0.35, 0.24, 0.26, 16, 0, 0.25, 0, stoneMat);
      for (const sx of [-0.28, 0.28]) {
        for (const sz of [-0.28, 0.28]) {
          addCyl(0.08, 0.08, 0.16, 10, sx, 0.36, sz, goldMat, [0, 0, Math.PI / 2]);
        }
      }
      addBox(0.78, 0.11, 0.78, 0, 0.465, 0, stoneMat);
      break;
    }
    case 'arco_piedra': {
      for (const side of [-0.92, 0.92]) {
        addBox(0.56, 0.18, 0.74, side, 0.09, 0, darkStoneMat);
        addBox(0.48, 1.44, 0.66, side, 0.9, 0, stoneMat);
        addBox(0.58, 0.14, 0.74, side, 1.69, 0, darkStoneMat);
      }
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * 0.1 + (i / 6) * Math.PI * 0.8;
        const r = 0.82;
        addBox(0.34, 0.28, 0.66, Math.cos(a) * r, 1.7 + Math.sin(a) * r, 0, i === 3 ? darkStoneMat : stoneMat, [0, 0, a - Math.PI / 2]);
      }
      break;
    }
    case 'muro_modular': {
      addBox(2.4, 0.3, 0.74, 0, 0.15, 0, darkStoneMat);
      addBox(2.4, 0.78, 0.64, 0, 0.69, 0, brickMat);
      addBox(2.4, 0.24, 0.68, 0, 1.2, 0, stoneMat);
      addBox(2.4, 0.64, 0.64, 0, 1.64, 0, brickMat);
      addBox(2.4, 0.16, 0.7, 0, 2.04, 0, darkStoneMat);
      break;
    }
    case 'almena': {
      addBox(0.9, 0.36, 0.56, 0, 0.18, 0, brickMat);
      addBox(0.58, 0.66, 0.48, 0, 0.69, 0, stoneMat);
      addBox(0.68, 0.13, 0.54, 0, 1.085, 0, darkStoneMat);
      break;
    }
    case 'puerta_fortificada': {
      for (const side of [-0.94, 0.94]) {
        addBox(0.52, 2.2, 0.84, side, 1.1, 0, brickMat);
      }
      addBox(2.4, 0.52, 0.86, 0, 2.46, 0, stoneMat);
      addBox(2.48, 0.24, 0.9, 0, 2.84, 0, darkStoneMat);
      // Oak doors
      addBox(0.68, 2.04, 0.12, -0.35, 1.02, 0.04, darkWoodMat);
      addBox(0.68, 2.04, 0.12, 0.35, 1.02, 0.04, darkWoodMat);
      for (const y of [0.45, 1.1, 1.72]) {
        addBox(1.36, 0.07, 0.15, 0, y, 0.04, ironMat);
      }
      break;
    }
    case 'pedestal': {
      addBox(0.95, 0.18, 0.95, 0, 0.09, 0, darkStoneMat);
      addBox(0.68, 0.88, 0.68, 0, 0.62, 0, stoneMat);
      addBox(0.46, 0.38, 0.04, 0, 0.66, 0.35, goldMat);
      addBox(0.88, 0.2, 0.88, 0, 1.16, 0, darkStoneMat);
      addBox(0.76, 0.09, 0.76, 0, 1.305, 0, stoneMat);
      break;
    }
    case 'escalera_piedra': {
      for (let i = 0; i < 5; i++) {
        const depth = 1.8 - i * 0.32;
        const h = 0.22;
        addBox(1.6, h, depth, 0, h * 0.5 + i * h, -i * 0.16, i % 2 === 0 ? stoneMat : darkStoneMat);
      }
      for (const side of [-0.74, 0.74]) {
        addBox(0.14, 0.52, 1.72, side, 0.66, -0.02, darkStoneMat, [-0.46, 0, 0]);
      }
      break;
    }
    case 'cupula_bizantina': {
      addCyl(1.34, 1.38, 0.72, 16, 0, 0.36, 0, brickMat);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        addBox(0.16, 0.38, 0.08, Math.sin(a) * 1.33, 0.42, Math.cos(a) * 1.33, darkStoneMat, [0, a, 0]);
      }
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(1.32, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: '#c2a67a',
            map: tex.goldMosaic,
            roughness: 0.48,
            metalness: 0.28,
          })
        )
      );
      dome.position.set(0, 0.72, 0);
      dome.castShadow = castShadow;
      dome.receiveShadow = true;
      group.add(dome);
      addCyl(0.04, 0.06, 0.38, 8, 0, 2.15, 0, goldMat);
      break;
    }
    case 'andamio_madera': {
      for (const sx of [-0.92, 0.92]) {
        for (const sz of [-0.4, 0.4]) {
          addCyl(0.045, 0.055, 2.4, 8, sx, 1.2, sz, woodMat);
        }
        addBox(0.06, 0.06, 0.88, sx, 1.15, 0, darkWoodMat);
        addBox(0.06, 0.06, 0.88, sx, 2.2, 0, darkWoodMat);
      }
      addBox(1.96, 0.07, 0.84, 0, 1.2, 0, woodMat);
      addBox(1.96, 0.07, 0.84, 0, 2.25, 0, woodMat);
      addBox(2.15, 0.045, 0.045, 0, 1.2, -0.4, darkWoodMat, [0, 0, 0.62]);
      addBox(2.15, 0.045, 0.045, 0, 1.2, -0.4, darkWoodMat, [0, 0, -0.62]);
      break;
    }
    case 'grua_romana': {
      addBox(1.65, 0.14, 2.2, 0, 0.07, 0, darkWoodMat);
      // A-frame jib
      addCyl(0.07, 0.09, 3.25, 10, -0.48, 1.6, 0.12, woodMat, [-0.28, 0, -0.14]);
      addCyl(0.07, 0.09, 3.25, 10, 0.48, 1.6, 0.12, woodMat, [-0.28, 0, 0.14]);
      // Treadwheel
      addCyl(0.68, 0.68, 0.34, 18, 0, 0.92, -0.45, woodMat, [0, 0, Math.PI / 2]);
      addCyl(0.05, 0.05, 1.1, 10, 0, 0.92, -0.45, ironMat, [0, 0, Math.PI / 2]);
      // Hanging rope & stone block
      addCyl(0.018, 0.018, 1.65, 8, 0, 2.15, 0.58, linenMat);
      addBox(0.56, 0.34, 0.42, 0, 1.15, 0.58, stoneMat);
      break;
    }
    case 'polea': {
      addBox(0.14, 0.48, 0.22, -0.12, 0.38, 0, darkWoodMat);
      addBox(0.14, 0.48, 0.22, 0.12, 0.38, 0, darkWoodMat);
      addCyl(0.16, 0.16, 0.08, 16, 0, 0.38, 0, goldMat, [0, 0, Math.PI / 2]);
      addCyl(0.03, 0.03, 0.22, 8, 0, 0.11, 0, ironMat);
      break;
    }
    case 'cuerda_construccion': {
      for (let i = 0; i < 4; i++) {
        const torus = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.18 - i * 0.014, 0.042, 8, 20)),
          linenMat
        );
        torus.rotation.x = Math.PI / 2;
        torus.position.set(0, 0.042 + i * 0.068, 0);
        torus.castShadow = castShadow;
        torus.receiveShadow = true;
        group.add(torus);
      }
      break;
    }
    case 'carreta_construccion': {
      addBox(0.84, 0.1, 1.15, 0, 0.38, -0.05, woodMat);
      for (const sx of [-0.39, 0.39]) {
        addBox(0.06, 0.26, 1.15, sx, 0.52, -0.05, darkWoodMat);
        addCyl(0.04, 0.04, 0.72, 8, sx * 0.75, 0.46, 0.85, woodMat, [Math.PI / 2 + 0.15, 0, 0]);
        addCyl(0.32, 0.32, 0.08, 16, sx + (sx > 0 ? 0.09 : -0.09), 0.32, -0.08, darkWoodMat, [0, 0, Math.PI / 2]);
        addCyl(0.12, 0.12, 0.1, 10, sx + (sx > 0 ? 0.09 : -0.09), 0.32, -0.08, ironMat, [0, 0, Math.PI / 2]);
      }
      addBox(0.62, 0.24, 0.64, 0, 0.55, -0.1, stoneMat);
      break;
    }
    case 'rampa_obra': {
      addBox(1.2, 0.1, 2.55, 0, 0.49, 0, woodMat, [0.34, 0, 0]);
      addBox(1.16, 0.5, 0.16, 0, 0.25, -0.58, darkWoodMat);
      addBox(1.16, 0.84, 0.16, 0, 0.42, -1.06, darkWoodMat);
      break;
    }
    case 'lote_bloques': {
      addBox(0.68, 0.42, 0.48, -0.36, 0.21, -0.25, stoneMat);
      addBox(0.68, 0.42, 0.48, 0.36, 0.21, -0.25, darkStoneMat);
      addBox(0.68, 0.42, 0.48, -0.36, 0.21, 0.28, darkStoneMat);
      addBox(0.68, 0.42, 0.48, 0.36, 0.21, 0.28, stoneMat);
      addBox(0.72, 0.42, 0.48, 0, 0.63, 0, brickMat);
      break;
    }
    case 'anfora': {
      addCyl(0.06, 0.03, 0.14, 12, 0, 0.07, 0, terracottaMat);
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 16, 12)), terracottaMat);
      body.scale.set(1, 1.35, 1);
      body.position.set(0, 0.34, 0);
      body.castShadow = castShadow;
      body.receiveShadow = true;
      group.add(body);
      addCyl(0.075, 0.055, 0.22, 12, 0, 0.63, 0, terracottaMat);
      addCyl(0.095, 0.095, 0.04, 12, 0, 0.75, 0, terracottaMat);
      for (const s of [-1, 1]) {
        addBox(0.04, 0.22, 0.04, s * 0.12, 0.56, 0, terracottaMat, [0, 0, -s * 0.26]);
      }
      break;
    }
    case 'barril_historico': {
      addCyl(0.24, 0.24, 0.76, 16, 0, 0.38, 0, woodMat);
      addCyl(0.28, 0.28, 0.44, 16, 0, 0.38, 0, woodMat);
      for (const y of [0.12, 0.28, 0.48, 0.64]) {
        addCyl(0.268, 0.268, 0.038, 16, 0, y, 0, ironMat);
      }
      break;
    }
    case 'caja_madera_hist': {
      addBox(0.68, 0.5, 0.54, 0, 0.25, 0, woodMat);
      addBox(0.7, 0.07, 0.56, 0, 0.46, 0, darkWoodMat);
      addBox(0.7, 0.07, 0.56, 0, 0.04, 0, darkWoodMat);
      addBox(0.08, 0.52, 0.56, -0.28, 0.26, 0, darkWoodMat);
      addBox(0.08, 0.52, 0.56, 0.28, 0.26, 0, darkWoodMat);
      break;
    }
    case 'saco_grano': {
      const sack = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 14, 10)), linenMat);
      sack.scale.set(1.0, 1.25, 0.85);
      sack.position.set(0, 0.275, 0);
      sack.castShadow = castShadow;
      sack.receiveShadow = true;
      group.add(sack);
      addCyl(0.07, 0.12, 0.1, 10, 0, 0.515, 0, linenMat);
      addCyl(0.075, 0.075, 0.03, 10, 0, 0.475, 0, darkWoodMat);
      break;
    }
    case 'puesto_mercado': {
      // 4 posts + counter + striped awning + amphora & crate on top
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-0.52, 0.52]) {
          addCyl(0.045, 0.05, 2.05, 8, sx, 1.025, sz, darkWoodMat);
        }
      }
      addBox(1.98, 0.82, 0.95, 0, 0.41, 0, woodMat);
      addBox(2.06, 0.08, 1.04, 0, 0.84, 0, darkWoodMat);
      for (let i = 0; i < 5; i++) {
        addBox(0.42, 0.06, 1.28, -0.84 + i * 0.42, 2.02, 0, i % 2 === 0 ? crimsonMat : linenMat, [0.18, 0, 0]);
      }
      addCyl(0.1, 0.12, 0.34, 10, -0.58, 1.05, 0.12, terracottaMat);
      addBox(0.32, 0.22, 0.28, 0.52, 0.99, 0.08, darkWoodMat);
      break;
    }
    case 'mesa_comercio': {
      addBox(1.45, 0.08, 0.74, 0, 0.74, 0, woodMat);
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.28, 0.28]) {
          addBox(0.08, 0.72, 0.08, sx, 0.36, sz, darkWoodMat);
        }
      }
      // Small brass balance scale on top
      addCyl(0.06, 0.08, 0.03, 12, -0.25, 0.795, 0, goldMat);
      addCyl(0.015, 0.015, 0.26, 8, -0.25, 0.92, 0, goldMat);
      addBox(0.28, 0.02, 0.02, -0.25, 1.04, 0, goldMat);
      break;
    }
    case 'monedas_oro': {
      addCyl(0.16, 0.14, 0.03, 16, 0, 0.015, 0, ironMat);
      for (const [ox, oz, h] of [
        [-0.06, -0.02, 0.12],
        [0.05, -0.04, 0.09],
        [0.0, 0.06, 0.07],
        [0.07, 0.04, 0.05],
      ]) {
        addCyl(0.038, 0.038, h, 12, ox, 0.03 + h * 0.5, oz, goldMat);
      }
      break;
    }
    case 'pergamino_prop': {
      addBox(0.38, 0.018, 0.26, 0, 0.02, 0, linenMat);
      addCyl(0.036, 0.036, 0.3, 12, -0.19, 0.04, 0, linenMat, [Math.PI / 2, 0, 0]);
      addCyl(0.036, 0.036, 0.3, 12, 0.19, 0.04, 0, linenMat, [Math.PI / 2, 0, 0]);
      addCyl(0.042, 0.042, 0.02, 12, 0.08, 0.035, 0.05, crimsonMat);
      break;
    }
    case 'estandarte_prop': {
      addCyl(0.08, 0.11, 0.08, 12, 0, 0.04, 0, darkStoneMat);
      addCyl(0.026, 0.03, 2.02, 10, 0, 1.05, 0, woodMat);
      addBox(0.56, 0.035, 0.035, 0, 1.84, 0, goldMat);
      addBox(0.46, 0.56, 0.02, 0, 1.54, 0, crimsonMat);
      addBox(0.28, 0.08, 0.04, 0, 2.08, 0, goldMat);
      break;
    }
    case 'barra_jabon': {
      const soapMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#f7d6e4',
          map: tex.soapSheenMap,
          roughness: 0.22,
          metalness: 0.05,
        })
      );
      const dishMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#eef2f7',
          roughness: 0.2,
          metalness: 0.12,
        })
      );
      addBox(0.22, 0.018, 0.15, 0, 0.009, 0, dishMat);
      addBox(0.16, 0.046, 0.105, 0, 0.041, 0, soapMat);
      addCyl(0.04, 0.04, 0.014, 14, 0, 0.068, 0, trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })), [0, 0, 0]);
      break;
    }
  }

  return {
    group,
    dimensions: HISTORICAL_PROP_CATALOG[propId].dimensions,
    dispose: () => {
      group.parent?.remove(group);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}
