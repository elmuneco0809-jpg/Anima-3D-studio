/**
 * HUMAN PRESENCE 2.3 — Edad facial (fábrica de humanos, reutilizable por cualquier personaje).
 *
 * Problema de raíz que corrige: el escultor craneofacial solo conocía el canon ADULTO (ojos a media altura, tercio
 * medio largo, arco superciliar, mentón proyectado). Un niño era un adulto encogido con la cabeza agrandada (Leo:
 * «cara de adulto», cuello largo). En una cara infantil real el cráneo domina: los ojos quedan POR DEBAJO de la
 * mitad, el tercio medio es corto, la nariz es pequeña y respingada, hay grasa en las mejillas, mandíbula estrecha y
 * redonda, mentón pequeño y sin arco superciliar. En la vejez: arco más marcado, labios finos, mejillas que bajan,
 * orejas y nariz algo mayores.
 *
 * Modelo: dos morfos continuos 0..1 — `childness` y `seniority` — que viven en el perfil facial
 * (`HumanFaceSculptConfig.childness/seniority`). Si no se fijan a mano se derivan de la edad narrativa
 * (`identity.narrativeAge`) o, en su defecto, de la malla base. El escultor, la boca, los ojos, las orejas y las
 * proporciones leen el MISMO valor: nada se descoloca entre sí.
 */
import type { HumanCharacterProfile, HumanEyeBrowConfig, HumanFaceSculptConfig } from './humanTypes';

export interface FacialAge {
  /** 0 = adulto … 1 = niño de ~6 años. */
  childness: number;
  /** 0 = adulto … 1 = persona mayor (~75 años). */
  seniority: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Edad en años → morfos (6 años → niño pleno; 17+ → adulto; 50 → empieza la vejez; 75 → plena). */
export function facialAgeFromYears(years: number): FacialAge {
  const childness = clamp01((17 - years) / 11);
  return { childness: Math.pow(childness, 0.9), seniority: clamp01((years - 50) / 25) };
}

const BASE_MESH_AGE: Record<string, number> = {
  nino: 8,
  nina: 8,
  adolescente_m: 15,
  adolescente_f: 15,
  adulto_mayor_m: 68,
  adulto_mayor_f: 67,
};

/** Morfos efectivos de un perfil: los fijados en `face` mandan; si no, la edad narrativa; si no, la malla base. */
export function resolveFacialAge(profile: Pick<HumanCharacterProfile, 'face' | 'identity' | 'body'>): FacialAge {
  const byMesh = BASE_MESH_AGE[profile.body.baseMesh];
  const years = Number.isFinite(profile.identity?.narrativeAge) ? profile.identity.narrativeAge : byMesh ?? 28;
  const derived = facialAgeFromYears(years);
  return {
    childness: clamp01(profile.face.childness ?? derived.childness),
    seniority: clamp01(profile.face.seniority ?? derived.seniority),
  };
}

/** Disposición craneofacial por edad (coordenadas unitarias de la cabeza: uy 1 = vértice, −1 = mentón). */
/**
 * HBD 4.1 r3 — ¿cuerpo ADULTO? (≥ 18 años y sin rasgos infantiles). Única puerta para lo que muestra piel del tronco
 * (maniquí de forma, pezones): niños y adolescentes conservan SIEMPRE su ropa. Conservadora: la malla base, la edad
 * narrativa y cualquier `childness` > 0 la cierran.
 */
export function isAdultBody(profile: Pick<HumanCharacterProfile, 'face' | 'identity' | 'body'>): boolean {
  const byMesh = BASE_MESH_AGE[profile.body.baseMesh];
  if (byMesh !== undefined && byMesh < 18) return false;
  const years = profile.identity?.narrativeAge;
  if (Number.isFinite(years) && (years as number) < 18) return false;
  return resolveFacialAge(profile).childness <= 1e-4;
}

export interface FaceAgeLayout {
  /** Desplazamiento de la línea de los ojos (uy). Adulto 0; niño −0.13 (cráneo grande, cara baja). */
  eyeLineU: number;
  /** Base de la nariz respecto a la cuenca (uy). Adulto −0.42; niño −0.31 (tercio medio corto). */
  subnasalFromEye: number;
  /** Boca = −headH · mouthDrop. */
  mouthDrop: number;
  /** Centro de la oreja (fracción de headH). */
  earY: number;
  /** Multiplicador del arco superciliar. */
  browRidge: number;
  /** Grasa de las mejillas (bolsa de Bichat) 0..1. */
  cheekFat: number;
  /** Tamaño del globo ocular respecto a la cabeza. */
  eyeScale: number;
  /** Caída de mejillas / papada lateral en la vejez 0..1. */
  sag: number;
}

export function faceAgeLayout(face: Pick<HumanFaceSculptConfig, 'childness' | 'seniority'>): FaceAgeLayout {
  const c = clamp01(face.childness ?? 0);
  const s = clamp01(face.seniority ?? 0);
  return {
    eyeLineU: -0.13 * c,
    subnasalFromEye: -0.42 + 0.11 * c + 0.02 * s,
    mouthDrop: 0.305 - 0.012 * c + 0.012 * s,
    earY: -0.06 - 0.055 * c - 0.01 * s,
    browRidge: (1 - 0.85 * c) * (1 + 0.25 * s),
    cheekFat: c,
    eyeScale: 1 + 0.1 * c - 0.03 * s,
    sag: s,
  };
}

/**
 * Rasgos ajustados a la edad: se aplica UNA vez en el constructor sobre el perfil (el editor sigue guardando los
 * valores del usuario; la edad los modula). Devuelve también `childness/seniority` resueltos.
 */
export function ageAdjustedFace(face: HumanFaceSculptConfig, age: FacialAge): HumanFaceSculptConfig {
  const c = age.childness;
  const s = age.seniority;
  return {
    ...face,
    childness: c,
    seniority: s,
    foreheadHeight: face.foreheadHeight * (1 + 0.1 * c),
    cheekVolume: face.cheekVolume * (1 + 0.5 * c) * (1 - 0.25 * s),
    jawWidth: face.jawWidth * (1 - 0.12 * c),
    jawRoundness: Math.min(1.6, face.jawRoundness + 0.55 * c),
    chinLength: face.chinLength * (1 - 0.35 * c) * (1 + 0.06 * s),
    chinWidth: face.chinWidth * (1 - 0.1 * c),
    chinProjection: face.chinProjection * (1 - 0.45 * c),
    noseLength: face.noseLength * (1 - 0.3 * c) * (1 + 0.08 * s),
    noseWidth: face.noseWidth * (1 - 0.1 * c) * (1 + 0.05 * s),
    noseBridge: face.noseBridge * (1 - 0.4 * c),
    noseTip: face.noseTip * (1 - 0.25 * c),
    noseTilt: (face.noseTilt ?? 0.08) + 0.14 * c - 0.05 * s,
    mouthWidth: face.mouthWidth * (1 - 0.12 * c),
    lipThickness: face.lipThickness * (1 + 0.04 * c) * (1 - 0.3 * s),
    mouthCorners: face.mouthCorners - 0.15 * s,
    earSize: face.earSize * (1 + 0.06 * c + 0.1 * s),
  };
}

export function ageAdjustedEyes(eyes: HumanEyeBrowConfig, age: FacialAge): HumanEyeBrowConfig {
  const c = age.childness;
  const s = age.seniority;
  return {
    ...eyes,
    browThickness: eyes.browThickness * (1 - 0.3 * c) * (1 - 0.1 * s),
    eyelidOpenness: Math.min(1.15, eyes.eyelidOpenness * (1 + 0.06 * c) * (1 - 0.08 * s)),
    pupilDiameter: eyes.pupilDiameter * (1 + 0.08 * c),
  };
}

/** Proporciones corporales por edad (cabeza/estatura, cuello, ancho de cabeza) — fuente única para presets. */
export function ageBodyRatios(age: FacialAge): { headRatio: number; headWidthRatio: number; headDepthRatio: number; neckLenMul: number; neckRMul: number } {
  const c = age.childness;
  return {
    // Adulto ~6.8 cabezas; niño de 8 años ~5.7 (real ≈ 6); antes 0.192·headScale 1.14 → cabeza de ADULTO en un niño.
    headRatio: 0.148 + 0.028 * c,
    headWidthRatio: 0.75 + 0.05 * c,
    headDepthRatio: 0.86 + 0.04 * c,
    neckLenMul: 1 - 0.3 * c,
    neckRMul: 1 - 0.1 * c,
  };
}
