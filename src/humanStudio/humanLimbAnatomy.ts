/**
 * HUMAN PRESENCE 2.3 — Anatomía de extremidades (fábrica de humanos, reutilizable por cualquier personaje).
 *
 * Problema de raíz: brazos y piernas eran tubos de 3–4 anillos circulares (mismo radio delante/detrás/lados) y las
 * articulaciones no tenían volumen: al doblar el codo o la rodilla aparecía un hueco o un pliegue duro. Aquí cada
 * segmento se describe con anillos anatómicos (deltoides, bíceps/tríceps, epicóndilos, braquiorradial, muñeca
 * ovalada; cuádriceps, vasto medial, isquiotibiales, rótula, gemelos, tibia plana, tendón de Aquiles, maléolos) y
 * cada articulación lleva un «casquete» que rellena el pliegue al flexionar. Todo depende de `LimbAnatomyParams`
 * (medidas del perfil + tono muscular), así sirve para niños, adultos, mayores y cualquier complexión.
 *
 * Convenciones (espacio local del segmento): y baja a lo largo del hueso (0 = articulación proximal), +z = frente
 * del personaje, x lateral = `side` (+1 lado izquierdo del personaje, −1 derecho). Los anillos van de abajo arriba.
 */
import type { LoftRing } from './humanGeometry';
import type { HumanComplexionId } from './humanTypes';

export interface LimbAnatomyParams {
  side: -1 | 1;
  /** Definición muscular 0 (blanda/infantil) … ~1.5 (musculosa). */
  tone: number;
  /** 0..1 grasa/suavidad (robusta, mayores): redondea y aplana los relieves. */
  softness: number;
}

/** Tono muscular por complexión, edad y género (fuente única para brazos y piernas). */
export function limbToneFor(complexion: HumanComplexionId, opts: { feminine: boolean; childness: number; seniority: number }): {
  tone: number;
  softness: number;
} {
  const base: Record<HumanComplexionId, number> = {
    delgada: 0.55,
    promedio: 0.8,
    atletica: 1.15,
    musculosa: 1.5,
    robusta: 0.75,
    personalizada: 0.8,
  };
  const soft: Record<HumanComplexionId, number> = {
    delgada: 0.1,
    promedio: 0.3,
    atletica: 0.1,
    musculosa: 0.05,
    robusta: 0.8,
    personalizada: 0.3,
  };
  const c = Math.max(0, Math.min(1, opts.childness));
  const s = Math.max(0, Math.min(1, opts.seniority));
  return {
    tone: base[complexion] * (opts.feminine ? 0.78 : 1) * (1 - 0.7 * c) * (1 - 0.3 * s),
    softness: Math.min(1, soft[complexion] + 0.45 * c + 0.3 * s),
  };
}

const bump = (p: LimbAnatomyParams, k: number) => 1 + k * p.tone * (1 - 0.5 * p.softness);
/** r4: grasa (0..1) desde la blandura: con grasa las articulaciones se acolchan (tobillo, rodilla, muñeca menos finos). */
const padK = (p: LimbAnatomyParams) => Math.max(0, Math.min(1, (p.softness - 0.3) / 0.6));

/** Brazo (hombro → codo). r = radio del brazo; fr = radio del antebrazo; len = largo. */
export function upperArmRings(p: LimbAnatomyParams, r: number, fr: number, len: number): LoftRing[] {
  const s = p.side;
  return [
    // Codo: epicóndilos (más ancho a los lados que de frente), olécranon atrás.
    // r6 (usuario: «las articulaciones de los codos son demasiado visibles»): menos «cintura» sobre el codo (0.84 → 0.9 del
    // radio) y relleno con la suavidad/grasa; el codo pasa del brazo al antebrazo sin estrangularse.
    { y: -len, rx: fr * (1.08 + 0.04 * padK(p)), rz: fr * (0.92 + 0.06 * padK(p)), offsetZ: -fr * 0.05, planarity: 0.9 },
    // Encima del codo: el brazo se estrecha algo (tendones).
    { y: -len * 0.88, rx: r * (0.9 + 0.05 * padK(p)), rz: r * (0.88 + 0.06 * padK(p)), frontScale: bump(p, 0.03), planarity: 0.9 },
    // Vientre del bíceps (delante) — más bajo que el del tríceps.
    { y: -len * 0.6, rx: r * 0.95, rz: r * 0.96, frontScale: bump(p, 0.18), backScale: bump(p, 0.05), planarity: 0.9 },
    // Tríceps (detrás) y transición al deltoides (lado).
    { y: -len * 0.38, rx: r * 1.0, rz: r * 0.98, frontScale: bump(p, 0.08), backScale: bump(p, 0.16), offsetX: s * r * 0.03, planarity: 0.9 },
    // Inserción del deltoides (lateral).
    { y: -len * 0.2, rx: r * 1.06, rz: r * 1.0, offsetX: s * r * 0.08 * bump(p, 0.3), planarity: 0.9 },
    // Vientre del deltoides: el hombro redondo. r6: su punto más ancho ~5 cm bajo la articulación (como el real), el
    // contorno lateral sube en arco y el tope queda ~3 cm sobre la articulación (acromion), algo METIDO hacia el tronco
    // (medido antes: 6 cm, a la altura de la base del cuello → «hombrera» / pieza aparte).
    // Alturas proporcionales al brazo: con −6 cm fijos el vientre quedaba pegado al anillo de inserción (−0.2·len) en
    // brazos cortos y la superficie se plegaba en una línea («costura» alrededor del brazo).
    { y: -len * 0.14, rx: r * 1.14, rz: r * 1.06, offsetX: s * r * 0.1 * bump(p, 0.3), frontScale: bump(p, 0.04), planarity: 0.92 },
    { y: -len * 0.075, rx: r * 1.1, rz: r * 1.04, offsetX: s * r * 0.06, planarity: 0.93 },
    { y: -0.008, rx: r * 1.0, rz: r * 0.98, offsetX: -s * r * 0.02, planarity: 0.94 },
    { y: 0.01, rx: r * 0.86, rz: r * 0.86, offsetX: -s * r * 0.12, planarity: 0.95 },
    { y: 0.021, rx: r * 0.64, rz: r * 0.65, offsetX: -s * r * 0.24, planarity: 0.96 },
    { y: 0.028, rx: r * 0.36, rz: r * 0.37, offsetX: -s * r * 0.33, planarity: 0.98 },
    { y: 0.032, rx: r * 0.12, rz: r * 0.12, offsetX: -s * r * 0.38, planarity: 1 },
  ];
}

/** Antebrazo (codo → muñeca). */
export function forearmRings(p: LimbAnatomyParams, fr: number, len: number): LoftRing[] {
  const s = p.side;
  return [
    // Muñeca ovalada (radio y cúbito), más estrecha que el antebrazo.
    { y: -len, rx: fr * (0.62 + 0.05 * padK(p)), rz: fr * (0.78 + 0.03 * padK(p)), planarity: 0.84 },
    { y: -len * 0.82, rx: fr * (0.66 + 0.06 * padK(p)), rz: fr * (0.8 + 0.04 * padK(p)), planarity: 0.86 },
    // Mitad: los músculos se vuelven tendones.
    { y: -len * 0.52, rx: fr * 0.84, rz: fr * 0.88, frontScale: bump(p, 0.03), planarity: 0.88 },
    // Braquiorradial y flexores: el antebrazo es más grueso cerca del codo (y algo hacia fuera).
    { y: -len * 0.22, rx: fr * 1.04, rz: fr * 0.98, offsetX: s * fr * 0.06 * bump(p, 0.4), frontScale: bump(p, 0.06), planarity: 0.9 },
    { y: -len * 0.04, rx: fr * 1.05, rz: fr * 0.94, offsetX: s * fr * 0.03, planarity: 0.9 },
    { y: 0.012, rx: fr * 1.02, rz: fr * 0.9, planarity: 0.92 },
  ];
}

/** Muslo (cadera → rodilla). tr = radio del muslo, cr = radio de la pantorrilla. */
export function thighRings(p: LimbAnatomyParams, tr: number, cr: number, len: number, feminine: boolean): LoftRing[] {
  const s = p.side;
  const med = -s; // dirección medial (hacia la otra pierna)
  return [
    // Rodilla: más ancha que profunda (cóndilos).
    { y: -len, rx: cr * (1.04 + 0.07 * padK(p)), rz: cr * (0.98 + 0.05 * padK(p)), planarity: 0.9 },
    // Vasto medial («lágrima» interna sobre la rodilla).
    { y: -len * 0.9, rx: cr * 1.12, rz: cr * 1.04, offsetX: med * cr * 0.06 * bump(p, 0.5), frontScale: bump(p, 0.04), planarity: 0.9 },
    { y: -len * 0.74, rx: tr * 0.8, rz: tr * 0.8, offsetX: med * tr * 0.04, frontScale: bump(p, 0.07), backScale: bump(p, 0.04), planarity: 0.9 },
    // Cuádriceps delante, isquiotibiales detrás.
    { y: -len * 0.5, rx: tr * 0.92, rz: tr * 0.9, frontScale: bump(p, 0.15), backScale: bump(p, 0.1), planarity: 0.9 },
    // Vasto lateral: curva exterior del muslo (en mujeres la cadera continúa más ancha).
    { y: -len * 0.26, rx: tr * (feminine ? 1.02 : 0.99), rz: tr * 0.96, offsetX: s * tr * (feminine ? 0.05 : 0.04), frontScale: bump(p, 0.07), backScale: bump(p, 0.09), planarity: 0.9 },
    // Pliegue del glúteo (detrás, arriba).
    { y: -len * 0.07, rx: tr * 1.01, rz: tr * 0.98, backScale: 1.1, offsetX: s * tr * 0.03, planarity: 0.92 },
    { y: 0.012, rx: tr * 0.98, rz: tr * 0.98, planarity: 0.94 },
  ];
}

/** Pierna (rodilla → tobillo). */
export function shinRings(p: LimbAnatomyParams, cr: number, len: number): LoftRing[] {
  const med = -p.side;
  return [
    // Tobillo: maléolos (ancho lateral) y tendón de Aquiles.
    { y: -len, rx: cr * (0.64 + 0.05 * padK(p)), rz: cr * (0.62 + 0.04 * padK(p)), planarity: 0.88 },
    { y: -len * 0.86, rx: cr * (0.58 + 0.08 * padK(p)), rz: cr * (0.6 + 0.07 * padK(p)), offsetZ: -cr * 0.03, planarity: 0.88 },
    { y: -len * 0.62, rx: cr * (0.74 + 0.07 * padK(p)), rz: cr * (0.74 + 0.06 * padK(p)), backScale: bump(p, 0.06), frontScale: 0.95, planarity: 0.88 },
    // Gemelos: el vientre medial baja más que el lateral; la tibia es plana delante.
    { y: -len * 0.38, rx: cr * 0.92, rz: cr * 0.86, backScale: bump(p, 0.32), frontScale: 0.9, offsetX: med * cr * 0.04, planarity: 0.88 },
    { y: -len * 0.2, rx: cr * 1.0, rz: cr * 0.9, backScale: bump(p, 0.34), frontScale: 0.9, offsetX: med * cr * 0.02, planarity: 0.9 },
    { y: -len * 0.05, rx: cr * 0.98, rz: cr * 0.92, backScale: 1.04, planarity: 0.9 },
    { y: 0.015, rx: cr * 1.0, rz: cr * 0.96, planarity: 0.92 },
  ];
}

/** Ropa que sigue la anatomía (licra/leggings): mismos anillos inflados y algo suavizados. */
export function hugRings(rings: readonly LoftRing[], inflate: number, smooth = 0.4): LoftRing[] {
  return rings.map((r) => ({
    ...r,
    rx: r.rx * inflate,
    rz: r.rz * inflate,
    frontScale: 1 + ((r.frontScale ?? 1) - 1) * (1 - smooth),
    backScale: 1 + ((r.backScale ?? 1) - 1) * (1 - smooth),
    offsetX: (r.offsetX ?? 0) * (1 - smooth * 0.5),
  }));
}

/**
 * Recorta una lista de anillos (ordenada por y ascendente) al intervalo [y0, y1], interpolando los anillos de corte:
 * permite partir un segmento en tramos de distintos materiales (short + piel, top corto + abdomen) sin costuras.
 */
export function sliceLoftRings(rings: readonly LoftRing[], y0: number, y1: number): LoftRing[] {
  const lerpRing = (a: LoftRing, b: LoftRing, y: number): LoftRing => {
    const t = (y - a.y) / (b.y - a.y || 1);
    const m = (k: keyof LoftRing, d: number) => {
      const va = (a[k] as number | undefined) ?? d;
      const vb = (b[k] as number | undefined) ?? d;
      return va + (vb - va) * t;
    };
    return {
      y,
      rx: m('rx', 0),
      rz: m('rz', 0),
      offsetX: m('offsetX', 0),
      offsetZ: m('offsetZ', 0),
      frontScale: m('frontScale', 1),
      backScale: m('backScale', 1),
      planarity: m('planarity', 0.94),
      torsoContour: m('torsoContour', 0),
      contourBridge: m('contourBridge', 0),
    };
  };
  const at = (y: number): LoftRing => {
    if (y <= rings[0]!.y) return { ...rings[0]!, y };
    for (let i = 1; i < rings.length; i++) {
      if (y <= rings[i]!.y) return lerpRing(rings[i - 1]!, rings[i]!, y);
    }
    return { ...rings[rings.length - 1]!, y };
  };
  const out: LoftRing[] = [at(y0)];
  for (const r of rings) if (r.y > y0 + 1e-6 && r.y < y1 - 1e-6) out.push(r);
  out.push(at(y1));
  return out;
}
