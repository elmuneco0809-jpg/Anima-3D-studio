/**
 * Barba como CAPA DE LA PIEL (dic-08, foto de referencia del usuario: «barba corta»).
 *
 * Antes la barba era media esfera y cápsulas colocadas con medidas fijas de la cabeza (headW/headH): con la cara
 * esculpida (mandíbula, mentón, grasa) quedaba DENTRO de la piel y no se veía, o flotaba. Ahora se copia la propia malla
 * de la cara en la zona de barba (máscara anatómica: bigote, mejillas bajo la línea de la mejilla, patillas, mentón,
 * mandíbula y bajo la mandíbula; sin labios), se eleva sobre la normal según el estilo y el largo y se copian sus morphs
 * (jawOpen, sonrisa, visemas…): la barba sigue cada gesto y cualquier forma de cara. El borde se funde con el color de la
 * piel (grosor y color decrecen). Módulo compartido: Human Studio, fábrica de humanos y producciones.
 */
import * as THREE from 'three';
import type { HumanFacialHairStyleId } from './humanTypes';

export interface BeardRegion {
  /** Semiejes de la cabeza (m). */
  rx: number;
  ry: number;
  rz: number;
  /** Centro de la boca (espacio de la cabeza), semiancho y grosor de labio (IntegratedMouthInfo). */
  mouthCenter: THREE.Vector3;
  mouthHalfWidth: number;
  lipThickness: number;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Interpolación lineal por tramos de pares [x, y] ordenados por x. */
function piecewise(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    const [x0, y0] = points[i - 1]!;
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points[points.length - 1]![1];
}

/**
 * Cobertura 0..1 de la barba en un punto de la piel (espacio de la cabeza) para un estilo. Bordes suaves.
 */
export function beardCoverageAt(style: HumanFacialHairStyleId, x: number, y: number, z: number, r: BeardRegion): number {
  if (style === 'ninguna') return 0;
  const ax = Math.abs(x);
  const ang = Math.atan2(ax, z); // 0 delante … π/2 a un lado (oreja) … π detrás
  const cY = r.mouthCenter.y;
  const ry = r.ry;
  const subnasal = cY + 0.17 * ry;
  const lipTop = cY + r.lipThickness * 1.15;
  const lipBottom = cY - r.lipThickness * 1.45;
  const feather = 0.09 * ry;
  // Labios fuera (elipse alrededor de la boca, solo por delante)
  const lipE = (x / (r.mouthHalfWidth * 1.06)) ** 2 + ((y - cY) / (y > cY ? lipTop - cY + 0.002 : cY - lipBottom + 0.002)) ** 2;
  const noLips = z > 0 ? smooth(1.0, 1.4, lipE) : 1;

  // Bigote: entre el labio superior y la base de la nariz, hasta las comisuras
  const mustache =
    (1 - smooth(r.mouthHalfWidth * 1.05, r.mouthHalfWidth * 1.3, ax)) *
    smooth(lipTop, lipTop + 0.004, y) *
    (1 - smooth(subnasal - 0.004, subnasal, y)) *
    (ang < 0.9 ? 1 : 0);
  // Mentón (perilla): bajo el labio inferior, ancho de la boca
  const chin =
    (1 - smooth(r.mouthHalfWidth * 0.95, r.mouthHalfWidth * 1.25, ax)) *
    (1 - smooth(lipBottom - 0.006, lipBottom - 0.002, y)) *
    smooth(cY - 0.62 * ry, cY - 0.5 * ry, y) *
    (z > 0 ? 1 : 0);
  // Patillas: delante de la oreja, desde media oreja hasta la mandíbula
  const sideburn = smooth(1.12, 1.25, ang) * (1 - smooth(1.55, 1.66, ang)) * (1 - smooth(-0.07 * ry, -0.01 * ry, y)) * smooth(cY - 0.1 * ry, cY + 0.05 * ry, y);

  // Barba completa: todo lo que queda bajo la línea de la mejilla (sube del bigote a la patilla)
  const cheekLine = piecewise(
    [
      [0, subnasal],
      [0.35, subnasal - 0.02 * ry],
      [0.55, cY + 0.3 * ry],
      [0.95, cY + 0.52 * ry],
      [1.3, -0.06 * ry],
      [1.58, -0.03 * ry],
    ],
    ang,
  );
  const underJaw = y < cY - 0.32 * ry;
  const back = underJaw ? 1 - smooth(1.9, 2.15, ang) : 1 - smooth(1.56, 1.66, ang);
  const full = (1 - smooth(cheekLine - feather, cheekLine, y)) * back;

  let c: number;
  switch (style) {
    case 'bigote':
      c = mustache;
      break;
    case 'perilla':
      c = Math.max(mustache, chin);
      break;
    case 'patillas':
      c = sideburn;
      break;
    default:
      c = full;
  }
  return c * noLips;
}

/** Grosor máximo (m) y opacidad de color por estilo (largo 0.5..1.5 escala el grosor). */
export function beardStyleThickness(style: HumanFacialHairStyleId, length: number): { thick: number; tint: number } {
  const L = Math.max(0.5, Math.min(1.5, length || 1));
  switch (style) {
    case 'barba_incipiente':
      return { thick: 0.0004, tint: 0.5 };
    case 'bigote':
      return { thick: 0.003 * L, tint: 1 };
    case 'perilla':
      return { thick: 0.004 * L, tint: 1 };
    case 'patillas':
      return { thick: 0.0028 * L, tint: 1 };
    case 'barba_completa':
      return { thick: 0.006 * L, tint: 1 };
    case 'barba_larga':
      return { thick: 0.008 * L, tint: 1 };
    default:
      return { thick: 0.0035 * L, tint: 1 }; // barba_corta, combinada
  }
}

/**
 * Construye la capa de barba sobre la geometría de la cara (indexada, morphs relativos). null si el estilo no cubre
 * nada. El resultado se coloca en el MISMO espacio que la cara, comparte `morphTargetInfluences` con ella y se pinta con
 * `createBeardMaterial` (color del vello, alfa por vértice + mapa de vello).
 */
export function buildBeardShellGeometry(
  headGeo: THREE.BufferGeometry,
  style: HumanFacialHairStyleId,
  region: BeardRegion,
  opts: { length: number; density: number },
): THREE.BufferGeometry | null {
  if (style === 'ninguna') return null;
  const pos = headGeo.attributes.position as THREE.BufferAttribute;
  const nor = headGeo.attributes.normal as THREE.BufferAttribute | undefined;
  const index = headGeo.index;
  if (!nor || !index) return null;
  const { thick, tint } = beardStyleThickness(style, opts.length);
  const density = Math.max(0.2, Math.min(1, opts.density || 1));
  const cov = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) cov[i] = beardCoverageAt(style, pos.getX(i), pos.getY(i), pos.getZ(i), region);
  // Triángulos con algo de barba (el borde con cobertura 0 queda pegado a la piel, del color de la piel)
  const remap = new Int32Array(pos.count).fill(-1);
  const kept: number[] = [];
  const order: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t);
    const b = index.getX(t + 1);
    const c = index.getX(t + 2);
    if (Math.max(cov[a]!, cov[b]!, cov[c]!) < 0.02) continue;
    for (const v of [a, b, c]) {
      if (remap[v] === -1) {
        remap[v] = order.length;
        order.push(v);
      }
      kept.push(remap[v]!);
    }
  }
  if (!kept.length) return null;
  const n = order.length;
  const outPos = new Float32Array(n * 3);
  const outNor = new Float32Array(n * 3);
  const outCol = new Float32Array(n * 4);
  // Color RGBA: la barba es una capa SEMITRANSPARENTE del color del vello. Alfa = cobertura × densidad (0 en el borde:
  // empalme invisible con la piel); el mapa de vello (alphaMap) deja ver la piel entre pelos, como una barba real.
  // UV propias: proyección cilíndrica en metros / BEARD_TILE_M (los pelos miden lo mismo en cualquier cara).
  const outUv = new Float32Array(n * 2);
  const minOff = 0.00025;
  const alphaMax = tint * (0.7 + 0.3 * density);
  for (let k = 0; k < n; k++) {
    const v = order[k]!;
    const c = cov[v]!;
    const off = minOff + thick * Math.pow(c, 0.8);
    const px = pos.getX(v);
    const py = pos.getY(v);
    const pz = pos.getZ(v);
    const nx = nor.getX(v);
    const ny = nor.getY(v);
    const nz = nor.getZ(v);
    outPos[k * 3] = px + nx * off;
    outPos[k * 3 + 1] = py + ny * off;
    outPos[k * 3 + 2] = pz + nz * off;
    outNor[k * 3] = nx;
    outNor[k * 3 + 1] = ny;
    outNor[k * 3 + 2] = nz;
    outUv[k * 2] = (Math.atan2(px, pz) * region.rx) / BEARD_TILE_M;
    outUv[k * 2 + 1] = py / BEARD_TILE_M;
    // Variación por vértice (zonas más claras/oscuras) ±8 %
    const h = Math.sin(v * 12.9898) * 43758.5453;
    const grain = 0.92 + 0.16 * (h - Math.floor(h));
    outCol[k * 4] = grain;
    outCol[k * 4 + 1] = grain;
    outCol[k * 4 + 2] = grain;
    outCol[k * 4 + 3] = Math.min(1, Math.pow(c, 0.6) * alphaMax);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(outNor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(outCol, 4));
  geo.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  geo.setIndex(kept);
  // Morphs de la cara (relativos): la barba sigue la boca, la mandíbula y las expresiones
  const morphPos = headGeo.morphAttributes.position;
  if (morphPos?.length) {
    geo.morphAttributes.position = morphPos.map((attr) => {
      const out = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        const v = order[k]!;
        out[k * 3] = attr.getX(v);
        out[k * 3 + 1] = attr.getY(v);
        out[k * 3 + 2] = attr.getZ(v);
      }
      return new THREE.BufferAttribute(out, 3);
    });
    const morphNor = headGeo.morphAttributes.normal;
    if (morphNor?.length === morphPos.length) {
      geo.morphAttributes.normal = morphNor.map((attr) => {
        const out = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) {
          const v = order[k]!;
          out[k * 3] = attr.getX(v);
          out[k * 3 + 1] = attr.getY(v);
          out[k * 3 + 2] = attr.getZ(v);
        }
        return new THREE.BufferAttribute(out, 3);
      });
    }
    geo.morphTargetsRelative = headGeo.morphTargetsRelative;
  }
  geo.computeBoundingSphere();
  return geo;
}

/** Tamaño (m) de una repetición del mapa de vello. */
export const BEARD_TILE_M = 0.03;

/**
 * Mapa de vello (alphaMap, canal verde): trazos cortos claros sobre fondo oscuro, determinista. Largo del trazo según
 * el largo de la barba. null fuera del navegador (pruebas en Node): la barba queda con alfa uniforme.
 */
export function createBeardStubbleTexture(length: number, style: HumanFacialHairStyleId): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const stubble = style === 'barba_incipiente';
  ctx.fillStyle = stubble ? '#000' : '#4a4a4a';
  ctx.fillRect(0, 0, size, size);
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const L = Math.max(0.5, Math.min(1.5, length || 1));
  const px = size / (BEARD_TILE_M * 1000); // píxeles por mm
  const hairLen = stubble ? 0.5 * px : (style === 'barba_larga' || style === 'barba_completa' ? 4 : 2.6) * L * px;
  const count = stubble ? 2600 : 5200;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    // El vello de la barba crece hacia abajo (v crece hacia arriba en la cara → trazo hacia −y del lienzo invertido)
    const ang = Math.PI / 2 + (rnd() - 0.5) * 0.9;
    const len = hairLen * (0.6 + rnd() * 0.8);
    const g = Math.round(170 + rnd() * 85);
    ctx.strokeStyle = `rgb(${g},${g},${g})`;
    ctx.lineWidth = stubble ? 1.1 : 0.9 + rnd() * 0.9;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (Math.abs(x + dx - size / 2) > size / 2 + len || Math.abs(y + dy - size / 2) > size / 2 + len) continue;
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx + Math.cos(ang) * len, y + dy + Math.sin(ang) * len);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Parámetros del material de la barba (color del vello, alfa por vértice y mapa de vello). */
export function beardMaterialParams(color: string, alphaMap: THREE.Texture | null): THREE.MeshStandardMaterialParameters {
  return {
    color,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    ...(alphaMap ? { alphaMap } : {}),
    roughness: 0.95,
    metalness: 0,
    envMapIntensity: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  };
}

/**
 * Densidad según el ángulo de visión (Beer-Lambert): de canto la vista atraviesa más vello, así que la capa se ve más
 * cubierta (T = (1 − α)^(1/cos θ)). Sin esto, en la silueta de la mandíbula se ve el fondo a través de la barba (borde gris).
 */
export function applyBeardGrazingDensity(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      diffuseColor.a = 1.0 - pow( max( 1.0 - diffuseColor.a, 0.0 ), 1.0 / max( abs( dot( normal, normalize( vViewPosition ) ) ), 0.12 ) );`,
    );
  };
  material.customProgramCacheKey = () => 'beard-shell-grazing-v1';
}
