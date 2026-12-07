/**
 * HUMAN BODY DIVERSITY 4.1 — Distribución REGIONAL de la grasa por sexo, edad y patrón (fábrica de humanos).
 *
 * La grasa no crece uniforme: cada región recibe una fracción del exceso de grasa según el sexo (patrón androide en
 * hombres: abdomen, cintura, pecho, cuello, espalda baja, cara; ginoide en mujeres: pecho, caderas, glúteos, muslos,
 * abdomen bajo, brazos, cara), el patrón elegido (manzana / uniforme / pera, que matiza al del sexo) y la edad (en
 * mayores la grasa se centraliza en el abdomen y se pierde volumen en glúteos y muslos; en niños es más uniforme).
 * Lo consumen las proporciones (contornos), la anatomía del tronco (vientre, abdomen bajo, flancos, espalda baja,
 * pecho) y el rostro. Módulo hoja (solo tipos), sin dependencias circulares.
 */
import type { HumanBodyShapeConfig, HumanFaceSculptConfig, HumanFatDistributionId } from './humanTypes';

export type FatRegion =
  | 'abdomen'
  | 'lowerAbdomen'
  | 'flanks'
  | 'waist'
  | 'chest'
  | 'back'
  | 'hips'
  | 'glutes'
  | 'thighs'
  | 'calves'
  | 'arms'
  | 'neck'
  | 'face';

export type RegionalFactors = Record<FatRegion, number>;

const R = (
  abdomen: number,
  lowerAbdomen: number,
  flanks: number,
  waist: number,
  chest: number,
  back: number,
  hips: number,
  glutes: number,
  thighs: number,
  calves: number,
  arms: number,
  neck: number,
  face: number
): RegionalFactors => ({ abdomen, lowerAbdomen, flanks, waist, chest, back, hips, glutes, thighs, calves, arms, neck, face });

/**
 * Factores por región (multiplican el exceso de grasa). Calibrados con perímetros reales: mujer 60→90 kg ≈ cintura
 * ×1.39, cadera ×1.24, muslo ×1.18, brazo ×1.33; hombre 75→100 kg (35 %) ≈ cintura ×1.3, pecho ×1.1, cuello ×1.12.
 */
export const FAT_FACTORS: Record<'m' | 'f', Record<HumanFatDistributionId, RegionalFactors>> = {
  //            abd  lowA  flank waist chest back hips glut thigh calf arms neck face
  m: {
    // r2 (sonda de perímetros): brazos y pantorrillas del hombre obeso medían 49/49 cm (real ≈40/43)
    // r4 (usuario: «que se guarde grasa también en piernas, pantorrillas, caderas… de manera uniforme»): menos
    // concentración en el abdomen y más en caderas, glúteos y muslos (el relieve añade la capa de las extremidades).
    // r6 (usuario, con fotos de referencia: «haz que la grasa baje aún más abajo»): del abdomen ALTO al abdomen BAJO
    // (bajo el ombligo, hasta el pubis) y algo más a caderas/glúteos/muslos; en mujeres el vientre bajo domina.
    manzana: R(1.3, 0.75, 0.95, 1.05, 0.55, 0.7, 0.6, 0.45, 0.85, 0.2, 0.32, 0.5, 0.55),
    uniforme: R(1.0, 0.85, 0.85, 0.95, 0.5, 0.6, 0.75, 0.6, 0.95, 0.28, 0.38, 0.42, 0.5),
    pera: R(0.75, 0.95, 0.8, 0.85, 0.35, 0.5, 0.95, 0.8, 1.05, 0.3, 0.36, 0.35, 0.45),
  },
  f: {
    manzana: R(1.15, 1.15, 1.0, 1.1, 0.6, 0.7, 0.7, 0.6, 0.65, 0.32, 0.65, 0.4, 0.5),
    uniforme: R(0.85, 1.2, 0.9, 1.0, 0.6, 0.6, 0.8, 0.8, 0.8, 0.36, 0.7, 0.3, 0.45),
    pera: R(0.6, 1.15, 0.8, 0.8, 0.7, 0.5, 1.0, 1.0, 0.95, 0.4, 0.72, 0.25, 0.45),
  },
};

/** Exceso de grasa (forma) → magnitud: crece más que linealmente con el sobrepeso; con poca grasa resta suave. */
export function fatExcess(bodyFat: number, base = 0.3): number {
  const fd = bodyFat - base;
  return fd > 0 ? fd + 0.6 * fd * fd : fd * 0.6;
}

/** Factores regionales para este cuerpo (sexo + patrón + edad). */
export function regionalFatFactors(
  dist: HumanFatDistributionId,
  feminine: boolean,
  childness = 0,
  seniority = 0
): RegionalFactors {
  const base = FAT_FACTORS[feminine ? 'f' : 'm'][dist];
  const c = Math.max(0, Math.min(1, childness));
  const s = Math.max(0, Math.min(1, seniority));
  const out = { ...base };
  // Mayores: grasa central (abdomen, espalda) y menos glúteos/muslos
  out.abdomen *= 1 + 0.25 * s;
  out.lowerAbdomen *= 1 + 0.2 * s;
  out.back *= 1 + 0.2 * s;
  out.glutes *= 1 - 0.25 * s;
  out.thighs *= 1 - 0.12 * s;
  // Niños: reparto más uniforme (sin patrón sexual marcado) y cara llena
  if (c > 0) {
    const avg = (Object.values(base).reduce((a, b) => a + b, 0) / Object.keys(base).length) as number;
    for (const k of Object.keys(out) as FatRegion[]) out[k] = out[k] + (avg - out[k]) * 0.6 * c;
    out.face += 0.25 * c;
  }
  return out;
}

/** Grasa por región (exceso × factor, con los ajustes locales del perfil −1..1). */
export function regionalFat(
  shape: Pick<HumanBodyShapeConfig, 'bodyFat' | 'fatDistribution' | 'abdomen' | 'lowerAbdomen'>,
  feminine: boolean,
  childness = 0,
  seniority = 0,
  base = 0.3
): RegionalFactors {
  const g = fatExcess(shape.bodyFat, base);
  const k = regionalFatFactors(shape.fatDistribution, feminine, childness, seniority);
  const out = {} as RegionalFactors;
  for (const key of Object.keys(k) as FatRegion[]) out[key] = g * k[key];
  // Forma local: abdomen y abdomen bajo pueden llevar más o menos que su parte (−1..1 → ±60 % de la grasa de la zona,
  // y algo de volumen propio para que el control también funcione en cuerpos delgados).
  if (shape.abdomen) out.abdomen = out.abdomen * (1 + 0.6 * shape.abdomen) + 0.06 * shape.abdomen;
  if (shape.lowerAbdomen) out.lowerAbdomen = out.lowerAbdomen * (1 + 0.6 * shape.lowerAbdomen) + 0.06 * shape.lowerAbdomen;
  return out;
}

/**
 * Rostro según la grasa facial regional (`regionalFat(...).face`): con más grasa mejillas más llenas, mandíbula más
 * ancha y redonda y mentón menos marcado (papada incipiente); muy magro, rasgos algo más angulosos. Solo rasgos que
 * el escultor ya usa (no cambia el ancho de cabeza de las proporciones).
 */
export function faceWithBodyFat<T extends Pick<HumanFaceSculptConfig, 'cheekVolume' | 'jawWidth' | 'jawRoundness' | 'chinWidth' | 'chinProjection' | 'bodyFat'>>(
  face: T,
  faceFat: number
): T {
  const f = Math.max(-0.3, Math.min(1.2, faceFat));
  if (Math.abs(f) < 1e-3) return face;
  // r6 (usuario: «el rostro debería admitir mayor variación de volumen según la composición corporal»): más fuerte y
  // con volúmenes propios en el escultor (`bodyFat`: bolsa de Bichat, carrillos, papada; mejilla hundida si es magro).
  return {
    ...face,
    bodyFat: f,
    cheekVolume: face.cheekVolume * (1 + 0.6 * f),
    jawWidth: Math.min(1.35, face.jawWidth * (1 + 0.14 * f)),
    jawRoundness: Math.max(0, Math.min(1.7, face.jawRoundness + 0.4 * f)),
    chinWidth: face.chinWidth * (1 + 0.12 * f),
    chinProjection: face.chinProjection * (1 - 0.25 * Math.max(0, f)),
  };
}
