/**
 * HUMAN BODY DIVERSITY 4.1 — Bases anatómicas v3 (`male_body_base_v3`, `female_body_base_v3`).
 *
 * Las diferencias ESTRUCTURALES entre sexos viven aquí (no en el busto): hombros y tórax más anchos, cuello más
 * robusto, pelvis estrecha y cintura poco marcada en el hombre; pelvis ancha, caja torácica que se estrecha hacia una
 * cintura marcada (suave con grasa), muslos más presentes y transición abdomen→cadera suave en la mujer. Toda la
 * variedad (peso, músculo, edad, forma local) se aplica SOBRE estas bases. La edad no es solo escala: en la infancia el
 * dimorfismo casi desaparece (pelvis estrecha, cintura recta, abdomen algo prominente, cuello fino); en la vejez se
 * estrechan los hombros, la cintura pierde definición y los glúteos se aplanan.
 *
 * Las medidas son relativas a la estatura (o al ancho base del tronco) y las consume
 * `computeStylizedHumanProportions` (humanPresets) y la anatomía del tronco (humanTorsoAnatomy).
 */

export interface BodyBaseV3 {
  id: 'male_body_base_v3' | 'female_body_base_v3' | 'blend';
  /** Ancho base del tronco / estatura. */
  torsoW: number;
  /** Ancho del tórax sobre el ancho base. */
  chestWMul: number;
  /** Profundidad del tórax / estatura. */
  chestD: number;
  /** Cintura / ancho del tórax. */
  waistW: number;
  /** Profundidad de la cintura / profundidad del tórax. */
  waistD: number;
  /** Pelvis / ancho base. */
  pelvisW: number;
  /** Profundidad de la pelvis / profundidad del tórax. */
  pelvisD: number;
  /** Semiancho de hombros / estatura. */
  shoulder: number;
  /** Radio del cuello / ancho de la cabeza. */
  neckR: number;
  /** Radio del muslo / estatura. */
  thighR: number;
  /** Radio del brazo / estatura. */
  upperArmR: number;
  /** Fracción de pierna del cuerpo bajo la cabeza. */
  legFrac: number;
  /** Ancho del arco costal (anillo bajo del tórax) / ancho del tórax: <1 = la caja torácica se estrecha a la cintura. */
  ribcage: number;
  /** 0..1 cuánto se marca la cintura en la anatomía (la mujer la marca más; el hombre la tiene más recta). */
  waistDefinition: number;
  /** Cuánto borra la grasa la cintura (0 = la conserva; 1 = la borra). */
  waistFatLoss: number;
  /** Ensanche del trocánter (cadera bajo la cintura). */
  hipShelf: number;
  /** Abdomen prominente (niños) o caído (mayores), en fracción de la profundidad de la cintura. */
  bellyBase: number;
  /** Suavidad base de las transiciones (0..1). */
  softness: number;
}

export const MALE_BODY_BASE_V3: BodyBaseV3 = {
  id: 'male_body_base_v3',
  torsoW: 0.19,
  chestWMul: 1.0,
  chestD: 0.126,
  // HBD 4.1 r2 (sonda de perímetros): cintura de hombre promedio 80 cm / 20.6 cm de fondo → ≈86 cm (real ≈85–88).
  waistW: 0.95,
  waistD: 0.95,
  pelvisW: 0.92,
  pelvisD: 0.95,
  shoulder: 0.119,
  neckR: 0.34,
  thighR: 0.0458,
  upperArmR: 0.0305,
  legFrac: 0.535,
  ribcage: 0.99,
  waistDefinition: 0.55,
  waistFatLoss: 0.6,
  hipShelf: 0,
  bellyBase: 0,
  softness: 0.15,
};

export const FEMALE_BODY_BASE_V3: BodyBaseV3 = {
  id: 'female_body_base_v3',
  torsoW: 0.172,
  chestWMul: 0.97,
  chestD: 0.114,
  // Medido (QA HBD 4.1): con 0.86 × la cintura de la malla (0.82) la cintura de una mujer promedio de 1.68 m medía
  // ≈20 cm de ancho (real ≈24–27 cm; relación frontal cintura/cadera ≈0.72) → «avispa». 1.05 → ≈24 cm.
  // HBD 4.1 r2 (sonda de perímetros, cinta métrica): aun así la cintura medía 61 cm con 13.7 cm de FONDO (real ≈72–76 cm
  // y ≈18–20 cm): cintura/cadera 0.64 = silueta de cirugía (cintura de avispa + glúteos de bola). → ancho 1.13, fondo 0.98.
  waistW: 1.13,
  waistD: 0.98,
  pelvisW: 1.1,
  pelvisD: 1.05,
  shoulder: 0.103,
  neckR: 0.29,
  // r2: muslo (bajo el pliegue glúteo) 53 → ≈57 cm y brazo 25 → ≈27.5 cm en la mujer promedio (real ≈56–60 / 27–29).
  thighR: 0.049,
  upperArmR: 0.0285,
  legFrac: 0.555,
  ribcage: 0.92,
  waistDefinition: 1.0,
  waistFatLoss: 0.3,
  hipShelf: 0.02,
  bellyBase: 0,
  softness: 0.35,
};

/** Base infantil (sin dimorfismo): pelvis estrecha, cintura recta, abdomen algo prominente. */
const CHILD_BASE: Omit<BodyBaseV3, 'id'> = {
  torsoW: 0.18,
  chestWMul: 0.98,
  chestD: 0.122,
  waistW: 0.95,
  waistD: 0.95,
  pelvisW: 0.95,
  pelvisD: 0.98,
  shoulder: 0.106,
  neckR: 0.29,
  thighR: 0.0455,
  upperArmR: 0.027,
  legFrac: 0.49,
  ribcage: 1.0,
  waistDefinition: 0.35,
  waistFatLoss: 0.6,
  hipShelf: 0,
  bellyBase: 0.06,
  softness: 0.55,
};

const NUM_KEYS = Object.keys(CHILD_BASE) as (keyof Omit<BodyBaseV3, 'id'>)[];

/** Base efectiva por sexo y edad (childness/seniority 0..1 de humanFaceAge). */
export function resolveBodyBase(feminine: boolean, childness = 0, seniority = 0): BodyBaseV3 {
  const sexBase = feminine ? FEMALE_BODY_BASE_V3 : MALE_BODY_BASE_V3;
  const c = Math.max(0, Math.min(1, childness));
  const s = Math.max(0, Math.min(1, seniority));
  if (c === 0 && s === 0) return sexBase;
  const out = { ...sexBase, id: 'blend' as const };
  // Infancia: el dimorfismo aparece con la pubertad (curva > lineal)
  const k = Math.pow(c, 0.8);
  for (const key of NUM_KEYS) out[key] = sexBase[key] + (CHILD_BASE[key] - sexBase[key]) * k;
  if (s > 0) {
    out.shoulder *= 1 - 0.04 * s;
    out.waistW *= 1 + 0.06 * s;
    out.waistD *= 1 + 0.08 * s;
    out.waistDefinition *= 1 - 0.35 * s;
    out.chestD *= 1 + 0.03 * s;
    out.bellyBase += 0.05 * s;
    out.softness = Math.min(1, out.softness + 0.25 * s);
  }
  return out;
}
