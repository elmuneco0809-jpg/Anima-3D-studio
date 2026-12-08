/**
 * HUMAN PRESENCE 2.3 — Anatomía del tronco: CUERPO BASE + capas de ropa (fábrica de humanos).
 *
 * Idea (acordada con el usuario): el cuerpo es un maniquí anatómico completo —entrepierna, cadera, glúteos, vientre,
 * cintura, costillas, pecho/busto, espalda, trapecio— que SIEMPRE lleva una capa mínima de ropa interior (nunca va
 * desnudo, sin detalles íntimos). Las prendas no se modelan aparte: se GENERAN desde la forma del cuerpo con su
 * holgura (`dressRings`) y los volúmenes blandos (busto, vientre, glúteos) se aplican igual a la piel y a la tela
 * (`displaceSoftTissue`) con «puente» (la tela cruza el escote/el pliegue en vez de meterse) y «caída» (una playera
 * cae desde el busto en vez de ceñirse bajo él). Así cualquier cuerpo —delgado, atlético, con sobrepeso, curvilíneo—
 * se viste sin reconstruir nada a mano.
 *
 * Espacio: «espacio de pelvis» (origen = articulación de la pelvis del esqueleto, +y arriba, +z frente).
 */
import * as THREE from 'three';
import type { LoftRing } from './humanGeometry';
import { subdivideLoftRings } from './humanGeometry';
import type { HumanBodyShapeConfig, HumanComputedProportions } from './humanTypes';
import { sliceLoftRings } from './humanLimbAnatomy';
import type { BodyDefinition } from './humanMuscleRelief';
import { limbReliefAt } from './humanMuscleRelief';
import { resolveBodyBase } from './humanBodyBases';
import { regionalFat } from './humanFatDistribution';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** sign(x) continuo: lineal en |x| < w. */
const smoothSign = (x: number, w: number) => Math.max(-1, Math.min(1, x / Math.max(1e-6, w)));

export interface TorsoAnatomyInput {
  props: HumanComputedProportions;
  shape: HumanBodyShapeConfig;
  feminine: boolean;
  childness: number;
  seniority: number;
  /** Tono muscular (limbToneFor): define pectorales y abdomen. */
  tone: number;
  /** Altura de la pieza de pelvis del esqueleto. */
  pelvisH: number;
  /** Músculo/grasa/definición visibles (humanMuscleRelief): abdominales, pectorales, dorsales… Sin él: liso. */
  body?: BodyDefinition;
}

/** Relieve muscular del tronco (espacio de pelvis). */
export interface TorsoRelief {
  def: BodyDefinition;
  spineY: number;
  torsoH: number;
  pelvisTopY: number;
  waistRx: number;
  chestRx: number;
  neckR: number;
  /** Semiancho del recto abdominal. */
  rectHalf: number;
}

interface Lobe {
  /** Centro lateral de cada lóbulo (0 = uno central). */
  cx: number;
  cy: number;
  rx: number;
  up: number;
  down: number;
  depth: number;
}

export interface SoftTissueField {
  /**
   * Un pecho por lado (simétricos en |x|). HBD 4.1 r3: `cx` = columna del pezón (≈ 0.6 del semiancho del pecho, como
   * la distancia real entre pezones ≈ 19–21 cm); `rx` = radio hacia el esternón (el borde medial queda a ~1 cm del
   * plano medio: dos volúmenes, no una bola) y `rxOut` hacia la axila.
   */
  bust: (Lobe & { rxOut: number; outward: number; sag: number; minBridge: number; fullBelow: number }) | null;
  /**
   * `creaseY`/`creaseR`: pliegue del vientre sobre la pretina (espacio de pelvis). Bajo `creaseY` el vientre no empuja
   * (la prenda inferior queda bajo la panza) y encima se redondea en `creaseR`: la panza descansa SOBRE la pretina en
   * vez de arrastrar la tela hacia fuera (antes, en cuerpos obesos el bóxer formaba una «rampa» bajo el abdomen).
   */
  /**
   * r3: `foldRise` = cuánto sube el pliegue hacia las caderas (forma de sonrisa, como el pliegue suprapúbico real que
   * sigue el ligamento inguinal); en los costados el pliegue se desvanece y la panza se funde con la cadera (antes un
   * pliegue horizontal que rodeaba hasta los costados: «llanta»/«hongo»).
   */
  /**
   * r5: `naturalFoldY` = pliegue suprapúbico ANATÓMICO (sin pretina que lo sostenga, p. ej. el maniquí): con obesidad el
   * delantal cuelga hasta el pubis en vez de terminar sobre la cresta ilíaca; `hang` = cuánto baja la masa del vientre
   * en ese caso. Con pretina (ropa interior, pantalón) la panza sigue descansando sobre ella (`creaseY`).
   */
  belly: (Lobe & { sag: number; creaseY: number; creaseR: number; angW: number; foldRise: number; naturalFoldY: number }) | null;
  /**
   * r5 (pedido del usuario: «que la grasa llegue completamente a la pelvis y no quede flotando»): almohadilla
   * suprapúbica = grasa del bajo vientre y del monte del pubis. Central (no un anillo: los muslos no se hinchan por
   * delante), desde poco más arriba de la entrepierna hasta bajo la pretina; con sobrepeso une la panza con la pelvis.
   */
  pubic: (Lobe & { angW: number }) | null;
  glute: (Lobe & { lift: number }) | null;
  /**
   * HBD 4.1 r2 — la grasa abdominal por ZONAS (no una bola pareja): pliegue a la altura del ombligo que separa el
   * abdomen alto del bajo («delantal»), flancos («llantitas») sobre la pretina y rollo de la espalda baja. Todo se
   * pliega sobre la pretina como el vientre (`crease`).
   */
  rolls: {
    navelY: number;
    navelDepth: number;
    navelSigma: number;
    /** Semiancho angular del pliegue (rad desde el frente). */
    navelAng: number;
    flank: { cy: number; up: number; depth: number; R: number } | null;
    backRoll: { cy: number; up: number; depth: number; R: number } | null;
  } | null;
}

export interface TorsoAnatomy {
  /** Anillos de PIEL continuos de la entrepierna a la base del cuello (y ascendente, espacio de pelvis). */
  rings: LoftRing[];
  crotchY: number;
  /** Corte pelvis/torso (la pieza del torso cuelga de la columna). */
  pelvisTopY: number;
  /** Origen de la columna en espacio de pelvis. */
  spineY: number;
  soft: SoftTissueField;
  /** Relieve muscular (abdominales, pectorales, dorsales…); null sin definición corporal. */
  relief: TorsoRelief | null;
  /** Cantidades 0..1 de cada volumen (para la física de tejido blando). */
  amounts: { bust: number; belly: number; glute: number; pubic: number };
  /** Multiplicador de la parte trasera alta del muslo (el glúteo continúa bajo la entrepierna). */
  thighGluteBulge: number;
}

export function buildTorsoAnatomy(inp: TorsoAnatomyInput): TorsoAnatomy {
  const { props: P, shape, pelvisH } = inp;
  const f = inp.feminine ? 1 : 0;
  const child = clamp01(inp.childness);
  const senior = clamp01(inp.seniority);
  const fat = shape.bodyFat;
  const tone = inp.tone;
  const spineY = pelvisH * 0.45;
  const T = (u: number) => spineY + P.torsoH * u;
  const crotchY = -pelvisH * 0.5;
  const pelvisTopY = pelvisH * 0.54;
  const fatX = Math.max(0, fat - 0.3);
  // HBD 4.1: base anatómica v3 (sexo + edad) y grasa REGIONAL (abdomen, abdomen bajo, flancos, espalda, pecho…)
  const base = resolveBodyBase(inp.feminine, child, senior);
  const rf = regionalFat(shape, inp.feminine, child, senior);
  const loveHandles = 1 + 0.12 * Math.max(0, rf.flanks);
  // Definición de cintura: la mujer la marca más y la grasa la borra menos (base.waistFatLoss); niños y mayores
  // tienen el talle más recto (lo trae la base por edad).
  const waistDef = clamp01(base.waistDefinition) * (1 - base.waistFatLoss * clamp01(fatX / 0.6));
  const waistRx = lerp((P.chestW * 0.5 + P.pelvisW * 0.49) * 0.5, P.waistW * 0.5, waistDef);
  // Arco costal: la caja torácica se estrecha hacia la cintura (más en mujeres); nunca más estrecha que la cintura
  // (con mucha grasa abdominal la cintura supera al tórax y el arco solo la acompaña).
  // Mezcla cintura→tórax en el arco: hombre ≈0.75 (tórax ancho que baja recto), mujer ≈0.48 (se estrecha gradual).
  const ribBlend = clamp01(0.4 + 0.35 * ((base.ribcage - 0.9) / 0.09) + 0.08 * (shape.ribcage ?? 0));
  const ribRx = lerp(waistRx * (1 + 0.06 * fatX), P.chestW * 0.5, ribBlend);
  const ribRz = lerp(P.waistD * 0.49, P.chestD * 0.5, 0.6);
  // Contorno (relieve geométrico del anillo) más suave en cuerpos blandos
  const softK = 1 - 0.5 * clamp01(base.softness + (shape.softness ?? 0) * 0.6 - 0.15);
  // HBD 4.1 r2: curva lumbar (perfil en «S»): más marcada en mujeres, menor en niños y mayores (espalda más recta).
  const lordosis = (inp.feminine ? 1 : 0.6) * (1 - 0.5 * child) * (1 - 0.5 * senior);

  // A la altura de la entrepierna la cadera ES el muslo: el anillo abarca el lado externo de los muslos (antes era más
  // estrecho y el muslo asomaba por los costados) y por delante no sobresale del muslo (sin «repisa» de pañal).
  const thighOuter = (k: number) => P.legColX + P.thighR * k;
  const crotchRz = P.pelvisD * 0.44;
  // Profundidad trasera que contiene la parte alta del muslo (con su pliegue glúteo) en x = legColX (la elipse del
  // anillo ya va bajando ahí): por debajo del glúteo no asoma el muslo.
  const crotchRx = Math.max(P.pelvisW * 0.4, thighOuter(1.05));
  const ellipseAtThigh = Math.pow(Math.sqrt(Math.max(0.05, 1 - (P.legColX / crotchRx) ** 2)), 0.9);
  // r2: el glúteo (polo inferior incluido) ya se aplica igual al tronco y al muslo: el anillo solo contiene la parte
  // trasera alta del muslo (≈1.06·r con su pliegue), sin el inflado previo que dejaba un escalón en la prenda.
  const gluteFoldBack = (P.thighR * 1.06) / ellipseAtThigh;
  const trochRx = Math.max(P.pelvisW * (0.505 + 0.6 * base.hipShelf), thighOuter(1.14));
  // r5: volumen ALTO del muslo (músculo + grasa: el mismo relieve que recibe la pierna, humanMuscleRelief) a la altura
  // de la entrepierna. La pierna lo desvanece hacia la unión con el tronco; si el borde inferior del tronco no lo lleva,
  // el contorno se estrecha 1–2 cm justo ahí y queda un surco horizontal sobre la entrepierna (visible en obesidad).
  const uCrotch = (pelvisH * 0.5) / Math.max(0.2, P.thighLength);
  const thighRel = (phi: number) => (inp.body ? Math.max(0, limbReliefAt('thigh', inp.body, uCrotch, phi, P.thighLength, P.thighR).mass) : 0);
  const relFront = P.thighR * (0.25 * thighRel(-0.8) + 0.4 * thighRel(0) + 0.35 * thighRel(0.8));
  const relOut = P.thighR * thighRel(1.6);
  const thighBox = Math.min(0.14, (1.5 * relFront) / crotchRz);
  const keys: LoftRing[] = [
    {
      y: crotchY,
      rx: crotchRx + relOut,
      rz: crotchRz,
      frontScale: Math.min(1, Math.max(0.72, (P.thighR * 1.04) / crotchRz)) + relFront / crotchRz,
      // Por detrás contiene la parte alta del muslo (con su pliegue glúteo): sin muslos asomando bajo el glúteo.
      backScale: Math.max(1, gluteFoldBack / crotchRz),
      // r5: con muslos llenos la sección es más «cuadrada» por delante (dos muslos juntos, no una elipse): sin ella el
      // borde delantero-externo quedaba ~1 cm por dentro del muslo.
      planarity: 0.9 - thighBox,
    },
    {
      y: crotchY + pelvisH * 0.2,
      rx: Math.max(P.pelvisW * 0.475, thighOuter(1.1)) + 0.7 * relOut,
      rz: P.pelvisD * 0.48,
      // r4: la ingle sube gradual del muslo al bajo vientre (antes 2 cm de escalón en 4 cm: línea de «calzón»)
      frontScale: 0.94 + (0.7 * relFront) / (P.pelvisD * 0.48),
      backScale: Math.max(1, (gluteFoldBack * 0.98) / (P.pelvisD * 0.48)),
      planarity: 0.9 - 0.6 * thighBox,
    },
    // Trocánter (cadera más ancha); en mujeres la cadera sigue ancha más arriba
    {
      y: -pelvisH * 0.08,
      rx: trochRx,
      rz: P.pelvisD * 0.5,
      offsetZ: -P.pelvisD * 0.015,
      planarity: 0.9,
    },
    // r4: el glúteo medio rellena el costado entre el trocánter y la cresta ilíaca. Antes, en hombres (cadera = muslo,
    // más ancho que la pelvis ósea) el contorno caía 3.4 cm en 6 cm justo encima de la cadera: una «repisa» con forma
    // de calzón. Ahora baja gradual hasta la cintura.
    { y: pelvisH * 0.24, rx: Math.max(P.pelvisW * (0.48 + 0.01 * f) * loveHandles, trochRx * 0.93), rz: P.pelvisD * 0.48, planarity: 0.9 },
    // Bajo vientre / cresta ilíaca → cintura
    {
      y: T(0.06),
      rx: Math.max(lerp(P.pelvisW * 0.47, waistRx, 0.55) * loveHandles, lerp(trochRx * 0.86, waistRx, 0.25)),
      rz: lerp(P.pelvisD * 0.47, P.waistD * 0.5, 0.55),
      backScale: 1 - 0.09 * lordosis,
      planarity: 0.9,
    },
    {
      y: T(0.2),
      rx: waistRx * (1 + 0.06 * fatX),
      rz: P.waistD * 0.49,
      // Lordosis (la espalda baja se mete entre glúteo y escápulas: la curva en «S» del perfil) y rollo de grasa
      // lumbar (más en hombres y mayores)
      backScale: 1 - 0.16 * lordosis + 0.08 * Math.max(0, rf.back),
      planarity: 0.88,
      torsoContour: 0.25 * tone * (1 - fatX) * softK,
    },
    // Arco costal (borde inferior de la caja torácica): separa tórax y abdomen
    { y: T(0.31), rx: ribRx, rz: ribRz, backScale: 1 - 0.06 * lordosis + 0.04 * Math.max(0, rf.back), planarity: 0.87, torsoContour: 0.35 * (1 - fatX * 0.8) * softK },
    { y: T(0.42), rx: P.chestW * 0.5, rz: P.chestD * 0.5, backScale: 1 + 0.04 * fatX, planarity: 0.86, torsoContour: 0.45 * (1 - fatX * 0.8) * softK },
    // Pecho: pectorales en hombres (tono), escápulas atrás. El busto NO está aquí: es un volumen blando aparte.
    {
      y: T(0.6),
      rx: P.chestW * 0.53,
      rz: P.chestD * 0.52,
      frontScale: f ? 1.02 : 1 + 0.06 * tone,
      backScale: 1.03 + 0.05 * senior,
      planarity: 0.85,
      torsoContour: f ? 0.25 : 0.75 * Math.min(1.2, 0.5 + tone * 0.5),
    },
    { y: T(0.76), rx: lerp(P.chestW * 0.53, P.shoulderHalfW * 0.95, 0.45), rz: P.chestD * 0.5, backScale: 1.02 + 0.06 * senior, planarity: 0.87, torsoContour: 0.4 },
    // Hombros redondeados (superelipse menos cuadrada): con 0.84 la esquina del tronco quedaba como una «hombrera»
    // por encima del deltoides.
    { y: T(0.86), rx: P.shoulderHalfW * 0.95, rz: P.chestD * 0.465, planarity: 0.9, torsoContour: 0.25 },
    // r6 (usuario: «la transición cuello-hombros-clavículas resulta artificial»): trapecio algo menos inclinado (medido
    // 39° → ≈32°); el deltoides (brazo) baja a la altura del acromion y se une al tronco con humanSkinFillet.
    { y: T(0.935), rx: P.neckR * 1.46 + (P.shoulderHalfW * 0.95 - P.neckR * 1.46) * 0.42, rz: P.chestD * 0.4, planarity: 0.9 },
    { y: T(0.985), rx: P.neckR * 1.46, rz: P.neckR * 1.24, planarity: 0.92 },
  ];
  const rings = subdivideLoftRings(keys, 2);

  // ── Volúmenes blandos ──
  // Pecho masculino por grasa: sale de la grasa regional del pecho (patrón androide), no del total
  let bustAmt = inp.feminine ? shape.bust : 0.38 * clamp01((rf.chest - 0.08) / 0.42);
  bustAmt *= 1 - 0.85 * child;
  const firm = shape.bustFirmness;
  // Semiancho del tórax a la altura del busto (anillo T(0.6))
  const halfChest = P.chestW * 0.53;
  const bust =
    bustAmt > 0.02
      ? {
          // r3: antes cx = 0.2·chestW (pezones a 11 cm) y los dos lóbulos se tocaban en el centro → «una bola».
          cx: halfChest * (inp.feminine ? 0.6 + 0.03 * bustAmt : 0.62),
          cy: T(0.64 - 0.06 * bustAmt * (1 - firm) - 0.03 * senior - (inp.feminine ? 0 : 0.02)),
          rx: halfChest * (inp.feminine ? 0.6 + 0.03 * bustAmt - (0.09 - 0.04 * bustAmt) : 0.47),
          rxOut: halfChest * (inp.feminine ? 0.44 + 0.08 * bustAmt : 0.36),
          up: P.torsoH * (0.15 + 0.06 * bustAmt) * (1 + 0.2 * (1 - firm)),
          down: P.torsoH * (inp.feminine ? 0.085 + 0.055 * bustAmt : 0.11 + 0.04 * bustAmt),
          depth: P.chestD * (0.05 + 0.4 * bustAmt) * (inp.feminine ? 1 : 0.6),
          outward: 0.08,
          sag: 0.28 * (1 - firm) * bustAmt,
          // El pecho masculino por grasa nunca tiene escote
          minBridge: inp.feminine ? 0 : 0.6,
          fullBelow: inp.feminine ? 0.6 : 0.2,
        }
      : null;
  // HBD 4.1: el vientre sale de la grasa REGIONAL del abdomen y del abdomen bajo (sexo, edad, patrón y forma local).
  // En hombres domina el abdomen (panza alta y firme, androide); en mujeres el abdomen bajo (vientre suave, bajo el
  // ombligo). Base por edad: los niños tienen el abdomen algo prominente y los mayores algo caído.
  const abd = Math.max(0, rf.abdomen);
  const lowA = Math.max(0, rf.lowerAbdomen);
  const bellyAmt = Math.min(1.05, (abd + 0.5 * lowA) / 1.55 + 1.5 * base.bellyBase);
  const lowShare = abd + lowA > 1e-4 ? lowA / (abd + lowA) : 0.3;
  const lowBias = clamp01((lowShare - 0.25) / 0.4);
  // Proyección del vientre referida al PECHO (la cintura ya crece con la grasa: referirla a la cintura sumaba la
  // panza dos veces y en obesidad extrema salía un «estante» de 20 cm).
  // Perfil elipsoidal (más lleno que el lóbulo de campana): misma panza con algo menos de proyección.
  const bellyDepth = 0.85 * Math.min(P.waistD * (0.05 + 0.34 * bellyAmt), P.chestD * (0.04 + 0.3 * bellyAmt));
  // Holgura del pliegue sobre la pretina: la columna se balancea respecto a la pelvis en reposo (medido HBD 4.1:
  // |rot| ≤ 0.04 rad) y el borde inferior de la panza, a `reach` del eje, baja reach·θ. Con 4 mm fijos la panza de un
  // cuerpo obeso (reach ≈ 0.2 m) asomaba 2–3 mm bajo el borde de la ropa interior al inclinarse de lado.
  const bellyReach = Math.max(P.waistW * 0.5, P.waistD * 0.5 + bellyDepth);
  const creaseY = pelvisTopY + 0.004 + 0.035 * bellyReach;
  // Redondeo del polo inferior sobre la pretina ≈ la proyección del vientre (cuarto de círculo)
  // r2: con un radio menor que la proyección la panza terminaba en un «estante» de base plana sobre la pretina. El
  // vientre androide (alto, firme) se redondea hacia la pretina; el bajo (delantal) cuelga más sobre ella.
  const creaseR = Math.min(0.15, Math.max(0.02, bellyDepth * (1.15 - 0.35 * lowBias) + 0.012));
  // r5: sin pretina el pliegue es el suprapúbico real: con obesidad el delantal baja casi hasta el pubis (≈ altura de la
  // articulación de la cadera); con sobrepeso leve apenas se mueve.
  const hangS = smoothstep(0.25, 1, bellyAmt) * (0.75 + 0.25 * lowBias);
  const naturalFoldY = creaseY - Math.max(0, creaseY - pelvisH * 0.12) * hangS;
  const belly =
    bellyAmt > 0.02
      ? {
          cx: 0,
          // El domo descansa sobre el pliegue (su máximo nunca queda bajo la pretina)
          // r6: la masa se centra más abajo (más con vientre bajo dominante): la grasa «baja» hacia la pelvis.
          cy: Math.max(T(0.09 - 0.08 * bellyAmt - 0.07 * lowBias), creaseY + creaseR * 0.85),
          rx: P.waistW * (0.4 + 0.14 * bellyAmt),
          up: P.torsoH * (0.32 + 0.06 * bellyAmt) * (1 - 0.25 * lowBias),
          down: P.torsoH * (0.15 + 0.05 * bellyAmt),
          depth: bellyDepth,
          // Panza androide (hombres) más firme: cae menos
          sag: 0.25 * bellyAmt * (inp.feminine ? 1 : 0.6),
          creaseY,
          creaseR,
          // Semiancho angular (rad desde el frente): con más grasa la panza rodea los costados («llantas»)
          // (máx. ≈80°: más allá la panza formaba una «llanta» que sobresalía por los costados; los flancos ya van en
          // el ancho de la cintura)
          // r3: la caída angular es ahora un coseno (frontal, se funde con los costados), así puede abarcar algo más.
          angW: 1.05 + 0.45 * bellyAmt,
          foldRise: Math.min(0.12, 0.8 * creaseR + 0.01),
          naturalFoldY,
        }
      : null;
  // r5: almohadilla suprapúbica. Sale sobre todo del abdomen BAJO (en mujeres domina: vientre bajo + monte de Venus) y
  // algo del abdomen; nula en cuerpos delgados. Profundidad referida a la pelvis (≈5 cm en obesidad severa).
  const pubAmt = clamp01((0.75 * lowA + 0.35 * abd - 0.3) / 0.9);
  const pubCy = pelvisH * (0.1 + 0.03 * f);
  // Termina bajo el pliegue de la pretina: con ropa interior/pantalón la panza sigue descansando SOBRE la pretina
  // (la almohadilla queda dentro de la prenda inferior, sin rampa bajo la panza).
  const pubTop = (belly ? belly.creaseY : pelvisTopY) - 0.012;
  const pubic =
    pubAmt > 0.02
      ? {
          cx: 0,
          cy: pubCy,
          rx: P.pelvisW * (0.3 + 0.08 * pubAmt),
          up: Math.max(pelvisH * 0.2, Math.min(pelvisH * (0.4 + 0.12 * pubAmt), pubTop - pubCy)),
          // Polo inferior largo y de arranque suave (exponente alto): sin línea de sombra sobre la entrepierna.
          down: pelvisH * 0.44,
          depth: P.pelvisD * (0.04 + 0.15 * pubAmt) * Math.min(1, pubAmt / 0.15),
          // Rodea hacia las caderas (≈60–80°): la grasa del bajo vientre llega también a los costados de la pelvis.
          angW: 1.05 + 0.4 * pubAmt,
        }
      : null;
  // Grasa por zonas: con poca grasa no hay pliegues; aparecen con el sobrepeso.
  const flankFat = Math.max(0, rf.flanks - 0.06);
  const backFat = Math.max(0, rf.back - 0.12);
  const rolls =
    bellyAmt > 0.12 || flankFat > 0.02 || backFat > 0.02
      ? {
          // Ombligo a la altura de la cintura (fila baja de los abdominales en el relieve)
          navelY: T(0.2),
          // r3: hoyuelo del ombligo (antes un surco ancho de lado a lado que partía la panza en dos «bolas»)
          navelDepth: belly ? Math.min(0.009, 0.003 + belly.depth * 0.1) * clamp01((bellyAmt - 0.1) / 0.3) : 0,
          navelSigma: P.torsoH * (0.016 + 0.01 * bellyAmt),
          navelAng: 0.13 + 0.07 * bellyAmt,
          // Llantitas: sobre la cresta ilíaca, a los costados (más en mujeres y en el patrón «manzana»)
          flank:
            flankFat > 0.02
              ? { cy: pelvisTopY + P.torsoH * 0.09, up: P.torsoH * (0.12 + 0.05 * flankFat), depth: P.waistW * 0.055 * Math.min(1, flankFat), R: 0.012 + P.waistW * 0.05 * Math.min(1, flankFat) }
              : null,
          // Rollo lumbar (sobre la pretina, atrás): obesidad y mayores
          backRoll:
            backFat > 0.02
              ? { cy: pelvisTopY + P.torsoH * 0.06, up: P.torsoH * (0.1 + 0.04 * backFat), depth: P.waistD * 0.07 * Math.min(1, backFat), R: 0.01 + P.waistD * 0.06 * Math.min(1, backFat) }
              : null,
        }
      : null;
  // Mayores: los glúteos pierden volumen y se aplanan
  const g = shape.glutes * (1 - 0.4 * child) * (1 - 0.2 * senior);
  const gt = shape.gluteTone;
  // HBD 4.1 r2 — glúteo anatómico (antes «operado»: una bola entre la pretina y la entrepierna, cortada en la
  // entrepierna porque ahí termina la malla del tronco). Real: nace en la cresta ilíaca con pendiente suave desde la
  // espalda baja (lordosis), su máxima proyección está algo por encima de la entrepierna y el polo inferior CUELGA
  // sobre la parte alta del muslo hasta el pliegue glúteo. El mismo volumen se aplica a las mallas del muslo
  // (`displaceLegSoftTissue`): un glúteo continuo tronco→muslo, en la piel y en la ropa.
  const glute =
    g > 0.02
      ? {
          cx: P.pelvisW * 0.2,
          cy: crotchY + pelvisH * (0.22 + 0.06 * gt),
          rx: P.pelvisW * (0.23 + 0.06 * g),
          up: pelvisH * (0.95 + 0.05 * g),
          down: pelvisH * (0.6 + 0.15 * (1 - gt) * g),
          depth: P.pelvisD * (0.035 + 0.3 * g) * (0.85 + 0.3 * gt),
          lift: 0.08 * gt,
        }
      : null;
  return {
    rings,
    crotchY,
    pelvisTopY,
    spineY,
    soft: { bust, belly, pubic, glute, rolls },
    relief: inp.body
      ? {
          def: inp.body,
          spineY,
          torsoH: P.torsoH,
          pelvisTopY,
          waistRx,
          chestRx: P.chestW * 0.5,
          neckR: P.neckR,
          rectHalf: waistRx * (f ? 0.46 : 0.52),
        }
      : null,
    amounts: { bust: bust ? bustAmt : 0, belly: belly ? bellyAmt : 0, glute: glute ? g : 0, pubic: pubic ? pubAmt : 0 },
    thighGluteBulge: 1,
  };
}

/** Anillos de un tramo [y0, y1] (espacio de pelvis) llevados a otro espacio restando `yOffset`. */
export function torsoSlice(anat: TorsoAnatomy, y0: number, y1: number, yOffset = 0): LoftRing[] {
  return sliceLoftRings(anat.rings, y0, y1).map((r) => ({ ...r, y: r.y - yOffset }));
}

/**
 * Prenda generada desde el cuerpo: misma forma con holgura (`ease`), relieves anatómicos suavizados (la tela no
 * marca el esternón ni la columna) y, con `loose` > 0, la tela no entra en la cintura (cae recta desde el pecho/
 * cadera, como una playera o una sudadera).
 */
export function dressRings(body: readonly LoftRing[], ease: number, opts: { smooth?: number; loose?: number } = {}): LoftRing[] {
  const smooth = opts.smooth ?? 0.5;
  const loose = clamp01(opts.loose ?? 0);
  const out = body.map((r) => ({
    ...r,
    rx: r.rx * ease,
    rz: r.rz * ease,
    // La tela se tensa sobre los volúmenes (pectorales, omóplatos, frente/espalda abombados) y solo puentea los
    // valles: suavizar los volúmenes metía la prenda bajo la piel (pecho musculoso: la piel asomaba por el top).
    frontScale: (r.frontScale ?? 1) >= 1 ? (r.frontScale ?? 1) : 1 + ((r.frontScale ?? 1) - 1) * (1 - smooth * 0.5),
    backScale: (r.backScale ?? 1) >= 1 ? (r.backScale ?? 1) : 1 + ((r.backScale ?? 1) - 1) * (1 - smooth * 0.5),
    torsoContour: r.torsoContour ?? 0,
    contourBridge: smooth,
  }));
  if (loose > 0 && out.length > 2) {
    // La tela no se mete en la cintura: cada anillo es al menos la interpolación lineal de sus vecinos lejanos
    // (envolvente convexa vertical aproximada), mezclada con `loose`.
    const n = out.length;
    const rxs = out.map((r) => r.rx);
    const rzs = out.map((r) => r.rz);
    for (let i = 1; i < n - 1; i++) {
      let hullX = rxs[i]!;
      let hullZ = rzs[i]!;
      for (let a = 0; a < i; a++) {
        for (let b = i + 1; b < n; b++) {
          const t = (out[i]!.y - out[a]!.y) / Math.max(1e-6, out[b]!.y - out[a]!.y);
          hullX = Math.max(hullX, lerp(rxs[a]!, rxs[b]!, t));
          hullZ = Math.max(hullZ, lerp(rzs[a]!, rzs[b]!, t));
        }
      }
      out[i]!.rx = lerp(rxs[i]!, hullX, loose);
      out[i]!.rz = lerp(rzs[i]!, hullZ, loose);
    }
  }
  return out;
}

/** Cómo una capa sigue los volúmenes blandos. */
export interface SoftLayerOptions {
  /** 0 = sigue el escote (piel, sostén con copas) … 1 = la tela cruza recta (playera, top de compresión). */
  bridge: number;
  /** 0 = se ciñe bajo el busto … 1 = la tela cae desde el busto. */
  drape: number;
  /** Puente entre glúteos (0.5 ropa interior … 0.9 pantalón). */
  gluteBridge: number;
  /** Escala del volumen (una prenda gruesa lo suaviza un poco). */
  scale?: number;
  /** 0..1: sujeción (sostén deportivo) — comprime el busto. */
  support?: number;
  /**
   * 0..1: cuánto respeta el pliegue del vientre sobre la pretina (1 = piel y prendas metidas/ceñidas; una prenda suelta
   * por fuera cae sobre la panza: 1 − caída). Por defecto 1.
   */
  crease?: number;
  /**
   * r5: false = no hay pretina que sostenga el vientre (maniquí): la panza cuelga hasta su pliegue suprapúbico natural
   * (`belly.naturalFoldY`). Por defecto true (ropa interior/pantalón: la panza descansa sobre la pretina).
   */
  waistband?: boolean;
  /** Solo la PIEL lleva los surcos de definición (abdominales, línea alba, ombligo…); la ropa no se mete en ellos. */
  grooves?: boolean;
}

/** Perfil redondo del vientre sobre la pretina: 0 bajo el pliegue, 1 a `R` por encima (cuarto de círculo). */
const creaseProfile = (y: number, yc: number, R: number) => {
  if (y <= yc) return 0;
  if (y >= yc + R) return 1;
  const t = (yc + R - y) / R;
  return Math.sqrt(1 - t * t);
};

const lobeWeight = (lobe: Lobe, ax: number, y: number, bridge: number, drape: number, fullBelow = 0, round = 2) => {
  let lx = ax - lobe.cx;
  if (lx < 0) lx *= 1 - bridge;
  const v = y - lobe.cy;
  const vy = v > 0 ? v / lobe.up : (v / lobe.down) * (1 - 0.8 * drape);
  const r2 = (lx / lobe.rx) ** 2 + vy * vy;
  if (r2 >= 1) return 0;
  // Polo inferior más lleno (redondo hasta el pliegue) y polo superior en pendiente suave hacia el pecho.
  const k = v < 0 ? round - fullBelow * (1 - 0.8 * drape) : round;
  return Math.pow(1 - r2, k);
};

/**
 * HBD 4.1 r3 — perfil de UN pecho (0..1). Domo anatómico: polo superior en pendiente suave hacia el pecho (exponente
 * alto), polo inferior redondo que termina en el surco submamario (exponente < 1: tangente casi vertical en el borde);
 * el exponente se mezcla según la dirección, así los costados son continuos. Más ancho hacia la axila (`rxOut`).
 */
const breastDome = (lxn: number, vy: number, kLow: number) => {
  const r2 = lxn * lxn + vy * vy;
  if (r2 >= 1) return 0;
  const r = Math.sqrt(r2);
  const down = r > 1e-6 ? -vy / r : 0; // +1 hacia abajo, −1 hacia arriba
  const k = 1.7 + (kLow - 1.7) * smoothstep(-0.35, 0.65, down);
  return Math.pow(1 - r2, k);
};

/**
 * Busto en la piel o en una prenda. La tela (`bridge` > 0) no entra en el escote: cruza de un pecho al otro a la
 * altura de la columna del pezón con una caída en el centro (más con tela ceñida, menos con tela suelta), así la
 * camiseta muestra DOS volúmenes y no una sola bola (antes `bridge` 1 rellenaba el centro a altura completa).
 */
const bustWeight = (b: NonNullable<SoftTissueField['bust']>, ax: number, y: number, bridge: number, drape: number) => {
  const lx = ax - b.cx;
  const v = y - b.cy;
  const vy = v > 0 ? v / b.up : (v / b.down) * (1 - 0.8 * drape);
  // Surco submamario marcado en mujeres (fullBelow 0.6 → k 0.81); el pecho masculino por grasa se funde (k ≈ 1.2)
  const kLow = 1.35 - 0.9 * b.fullBelow * (1 - 0.8 * drape);
  const skin = breastDome(lx < 0 ? lx / b.rx : lx / b.rxOut, vy, kLow);
  if (lx >= 0 || bridge <= 0) return skin;
  const col = breastDome(0, vy, kLow);
  const t = Math.min(1, -lx / Math.max(1e-6, b.cx));
  // La caída del centro crece lejos del pezón: arriba se ve el escote en «V» y abajo dos arcos, no un borde recto.
  const midSag = Math.min(0.9, 0.6 * (1 - 0.45 * drape) * (1 + 0.8 * Math.min(1, Math.abs(vy))));
  return Math.max(skin, bridge * col * (1 - midSag * t * t));
};

/**
 * Aplica busto, vientre y glúteos a una geometría (piel o prenda) y escribe el atributo `softW` (pesos de
 * busto/vientre/glúteo por vértice) para la física de tejido blando. `yOffset` = altura del espacio de la geometría
 * dentro del espacio de pelvis (p. ej. el origen de la columna para el torso).
 */
/**
 * Desplazamiento de un punto (espacio de pelvis) por los volúmenes blandos: [dx, dy, dz] y pesos [busto, vientre,
 * glúteo]. Lo usan las mallas (`displaceSoftTissue`) y los detalles que van pegados a la superficie (tirantes,
 * hebilla, cuello) para quedar sobre la piel o la tela desplazada.
 */
export function softDisplacementAt(
  anat: TorsoAnatomy,
  x: number,
  y: number,
  z: number,
  o: SoftLayerOptions,
  out: { d: [number, number, number]; w: [number, number, number] } = { d: [0, 0, 0], w: [0, 0, 0] }
): { d: [number, number, number]; w: [number, number, number] } {
  const { bust, belly, glute } = anat.soft;
  const k = o.scale ?? 1;
  const support = clamp01(o.support ?? 0);
  const len = Math.hypot(x, z) || 1;
  const nz = z / len;
  const front = smoothstep(0.02, 0.5, nz);
  const back = smoothstep(0.02, 0.5, -nz);
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let wb = 0;
  let wbe = 0;
  let wg = 0;
  if (bust && front > 0) {
    // Con sujeción el busto se recoge (más arriba, menos proyección hacia abajo)
    const w = bustWeight(bust, Math.abs(x), y - support * bust.down * 0.25, Math.max(o.bridge, bust.minBridge), o.drape) * front;
    if (w > 0) {
      const d = w * bust.depth * k * (1 - 0.18 * support);
      // r3: empuje entre la normal del tórax y el frente → los pezones miran algo hacia fuera (~20°, como en la
      // realidad) y el costado del pecho cae sobre el lateral del tórax. Signo suave: continuo en x = 0.
      dz += d * (0.55 + 0.45 * nz);
      dx += d * (0.45 * (x / len) + smoothSign(x, bust.cx * 0.6) * bust.outward * (1 - support * 0.6));
      dy -= d * bust.sag * (1 - support);
      wb = w;
    }
  }
  if (belly) {
    // Panza = volumen elipsoidal unido suavemente al tronco (unión suave tipo SDF) y empujado en dirección RADIAL:
    // perfil convexo y redondo (antes un lóbulo de campana solo hacia delante → «pico»/«estante» en obesidad) que
    // rodea los costados con más grasa y descansa sobre la pretina (pliegue).
    // r3: perfil vertical elipsoidal × caída angular en coseno (máximo delante, se funde con los costados) y pliegue
    // inferior en «sonrisa» que sube hacia las caderas y se desvanece a los lados.
    // r5: sin pretina (maniquí) la masa del vientre cuelga hasta el pliegue suprapúbico natural: baja el centro y
    // alarga el polo inferior (el delantal se apoya en la almohadilla del pubis en vez de «flotar» sobre la pelvis).
    const hang = o.waistband === false ? belly.creaseY - belly.naturalFoldY : 0;
    const creaseY = belly.creaseY - hang;
    const a = Math.abs(Math.atan2(x, z)) / belly.angW;
    const cs = clamp01(o.crease ?? 1) * (1 - smoothstep(0.55, 1, a));
    const foldY = creaseY + belly.foldRise * Math.min(1, a) ** 1.3;
    const cf = 1 - cs + cs * creaseProfile(y, foldY, belly.creaseR);
    const v = y - (belly.cy - 0.35 * hang);
    // Borde inferior en «sonrisa»: delante la panza baja más (delantal) y hacia los costados termina más arriba; su
    // perfil es redondo con pliegue delante y se suaviza a los lados (antes un borde horizontal afilado: «llanta»).
    const am = Math.min(1, a);
    const downA = (belly.down + 0.7 * hang) * (1 - 0.4 * am * am);
    const vy = v > 0 ? v / belly.up : (v / downA) * (1 - 0.64 * o.drape);
    const pLow = 0.5 + 0.8 * smoothstep(0.3, 0.9, a);
    // Polo superior con tangente nula en su borde (nace del pecho sin escalón).
    const e = Math.abs(vy) < 1 ? (1 - vy * vy) ** (v > 0 ? 1.2 : pLow) : -(Math.abs(vy) - 1) * 2.2;
    const kB = 0.5;
    const hB = Math.max(kB - Math.abs(e), 0) / kB;
    const ang = a < 1 ? Math.cos((a * Math.PI) / 2) ** 1.3 : 0;
    const w = (Math.max(0, e) + (hB * hB * kB) / 4) * ang * cf;
    if (w > 1e-5) {
      const d = w * belly.depth * k;
      dx += (d * x) / len;
      dz += (d * z) / len;
      // La caída no lleva vértices por debajo del pliegue (sin pliegues invertidos)
      let sagD = d * belly.sag;
      if (cs > 0 && y > creaseY) sagD = Math.min(sagD, 0.7 * (y - creaseY));
      dy -= sagD;
      wbe = Math.min(1, w);
    }
  }
  const pubic = anat.soft.pubic;
  if (pubic) {
    // r5: almohadilla suprapúbica — domo ancho, central, empujado en dirección radial (como el vientre), que se funde
    // con los costados de la cadera y no llega a la entrepierna (las piernas nacen igual que antes).
    const a = Math.abs(Math.atan2(x, z)) / pubic.angW;
    const v = y - pubic.cy;
    const vy = v > 0 ? v / pubic.up : v / pubic.down;
    if (a < 1 && Math.abs(vy) < 1) {
      const w = (1 - vy * vy) ** (v > 0 ? 1.6 : 2.4) * Math.cos((a * Math.PI) / 2) ** 1.5;
      const d = w * pubic.depth * k;
      dx += (d * x) / len;
      dz += (d * z) / len;
      // Sin peso de física: la grasa del pubis apenas rebota (va sujeta a la pelvis); el delantal se mueve sobre ella.
    }
  }
  if (glute && back > 0) {
    const w = lobeWeight(glute, Math.abs(x), y, o.gluteBridge, 0, 0.7) * back;
    if (w > 0) {
      const d = w * glute.depth * k;
      dz -= d;
      dy += d * glute.lift;
      dx += smoothSign(x, glute.cx * 0.6) * d * 0.08;
      wg = w;
    }
  }
  const rolls = anat.soft.rolls;
  if (rolls) {
    const cs = clamp01(o.crease ?? 1);
    const ang = Math.atan2(x, z); // 0 = frente, ±π = espalda
    let d = 0;
    // Pliegue del ombligo: surco horizontal en la grasa del vientre (la tela ceñida lo marca poco, la suelta nada)
    if (rolls.navelDepth > 0 && wbe > 0.02) {
      const garmentK = o.grooves ? 1 : 0.3 * cs * (1 - o.drape);
      const a = Math.abs(ang) / rolls.navelAng;
      if (garmentK > 0 && a < 1) {
        const g = Math.exp(-(((y - rolls.navelY) / rolls.navelSigma) ** 2)) * (1 - a * a) ** 2;
        d -= rolls.navelDepth * g * Math.min(1, wbe * 2.5) * garmentK;
      }
    }
    // Llantitas (flancos) y rollo lumbar: lóbulos que cuelgan sobre la pretina
    const roll = (r: { cy: number; up: number; depth: number; R: number }, center: number, halfW: number) => {
      let da = Math.abs(Math.abs(ang) - center) / halfW;
      if (da >= 1) return 0;
      const v = y - r.cy;
      const vy = v > 0 ? v / r.up : v / (r.up * 0.45);
      if (Math.abs(vy) >= 1) return 0;
      da = (1 - da * da) ** 2;
      const prof = (1 - vy * vy) ** (v > 0 ? 2 : 1.2);
      const cfR = 1 - cs + cs * creaseProfile(y, belly ? belly.creaseY : r.cy - r.up * 0.45, r.R);
      return r.depth * da * prof * cfR;
    };
    // Llantitas: sobre la cresta ilíaca, algo hacia atrás (≈105°), no un aro lateral
    if (rolls.flank) d += roll(rolls.flank, Math.PI * 0.58, 0.8) * k;
    if (rolls.backRoll) d += roll(rolls.backRoll, Math.PI, 1.0) * k;
    if (d !== 0) {
      dx += (d * x) / len;
      dz += (d * z) / len;
    }
  }
  if (anat.relief) {
    const rr = torsoReliefAt(anat.relief, x, y, z, len);
    const d = (rr.mass + (o.grooves ? rr.groove : 0)) * (o.scale ?? 1);
    if (d !== 0) {
      dx += (d * x) / len;
      dz += (d * z) / len;
    }
  }
  out.d[0] = dx;
  out.d[1] = dy;
  out.d[2] = dz;
  out.w[0] = wb;
  out.w[1] = wbe;
  out.w[2] = wg;
  return out;
}

/**
 * Aplica busto, vientre y glúteos a una geometría (piel o prenda) y escribe el atributo `softW` (pesos de
 * busto/vientre/glúteo por vértice) para la física de tejido blando. `yOffset` = altura del espacio de la geometría
 * dentro del espacio de pelvis (p. ej. el origen de la columna para el torso).
 */
/**
 * HBD 4.1 r6 — PLIEGUES ABDOMINALES SEGÚN LA POSTURA (pedido del usuario: «los pliegues abdominales deberían variar
 * según la postura»). Desplazamiento por unidad de flexión de la columna (1 ≈ 35° hacia delante, sentado o inclinado),
 * en espacio de pelvis: el abdomen se acorta hacia el ombligo, el pliegue del ombligo se hunde y el abdomen alto y
 * el bajo se abultan por encima y por debajo de él; con grasa, además, los flancos forman su rollo. En extensión
 * (valor negativo) el campo se invierte a medias: el abdomen se estira y el pliegue se aplana.
 * La GPU lo aplica (`softFold · uSpineFlex`, humanSoftTissue) con la flexión medida pecho↔pelvis en cada cuadro;
 * la piel y la ropa usan el MISMO campo (se pliegan juntas). Nulo cerca de la entrepierna (sin grietas en la unión
 * con las piernas del maniquí) y sobre las costillas.
 */
export function postureFoldAt(anat: TorsoAnatomy, x: number, y: number, z: number, out: [number, number, number]): void {
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  const ys = anat.rings;
  const torsoLen = ys[ys.length - 1]!.y - ys[0]!.y;
  const span = Math.max(0.05, anat.pelvisTopY - anat.crotchY);
  const yN = anat.soft.rolls?.navelY ?? anat.pelvisTopY + span * 0.35;
  const yLow = anat.crotchY + span * 0.3;
  const yHigh = yN + torsoLen * 0.24;
  if (y <= yLow || y >= yHigh) return;
  const len = Math.hypot(x, z);
  if (len < 1e-4) return;
  const ang = Math.abs(Math.atan2(x, z)); // 0 delante, π detrás
  const fat = clamp01(anat.amounts.belly);
  const win = smoothstep(yLow, yLow + span * 0.35, y) * (1 - smoothstep(yHigh - torsoLen * 0.08, yHigh, y));
  const front = 1 - smoothstep(0.9, 1.9, ang);
  const s = torsoLen * 0.11;
  const v = (y - yN) / s;
  const crease = Math.exp(-(v * v) / 0.18);
  // El abultamiento bajo el ombligo se apaga al llegar al pliegue suprapúbico (ya esculpido): empujarlo ahí afilaba
  // el borde inferior de la panza como un labio.
  const pubFold = anat.soft.belly ? Math.min(anat.soft.belly.naturalFoldY, anat.soft.belly.creaseY) : yLow;
  const lowFade = smoothstep(pubFold + span * 0.05, pubFold + span * 0.4, y);
  const bulge = Math.exp(-((v - 1.0) ** 2) / 0.5) + 0.5 * Math.exp(-((v + 1.0) ** 2) / 0.6) * lowFade;
  const F = 0.004 + 0.03 * fat;
  const B = 0.003 + 0.026 * fat;
  let radial = (B * bulge - F * crease) * front;
  // Flancos (con grasa): rollo sobre la cintura a los lados
  const fl = anat.soft.rolls?.flank;
  if (fl && fat > 0.05) {
    const side = smoothstep(0.7, 1.2, ang) * (1 - smoothstep(2.0, 2.5, ang));
    const vf = (y - fl.cy) / (s * 0.8);
    radial += side * fat * (0.018 * Math.exp(-((vf - 0.8) ** 2) / 0.4) - 0.014 * Math.exp(-(vf * vf) / 0.15));
  }
  radial *= win;
  out[0] = (x / len) * radial;
  out[2] = (z / len) * radial;
  // El abdomen se acorta hacia el ombligo (lo de arriba baja, lo de abajo sube)
  out[1] = -(y - yN) * (0.08 + 0.06 * fat) * (y < yN ? 0.45 * lowFade : 1) * front * win;
}

export function displaceSoftTissue(
  geo: THREE.BufferGeometry,
  anat: TorsoAnatomy,
  yOffset: number,
  o: SoftLayerOptions,
  averageSeams = true
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const softW = new Float32Array(pos.count * 3);
  const softFold = new Float32Array(pos.count * 3);
  const tmp = { d: [0, 0, 0] as [number, number, number], w: [0, 0, 0] as [number, number, number] };
  const fold: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    softDisplacementAt(anat, x, y + yOffset, z, o, tmp);
    const nx = x + tmp.d[0];
    const ny = y + tmp.d[1];
    const nz = z + tmp.d[2];
    if (tmp.d[0] || tmp.d[1] || tmp.d[2]) pos.setXYZ(i, nx, ny, nz);
    softW[i * 3] = tmp.w[0];
    softW[i * 3 + 1] = tmp.w[1];
    softW[i * 3 + 2] = tmp.w[2];
    // r6: pliegue por postura, evaluado en la superficie ya esculpida (piel o tela: el mismo campo)
    postureFoldAt(anat, nx, ny + yOffset, nz, fold);
    softFold[i * 3] = fold[0];
    softFold[i * 3 + 1] = fold[1];
    softFold[i * 3 + 2] = fold[2];
  }
  pos.needsUpdate = true;
  geo.setAttribute('softW', new THREE.BufferAttribute(softW, 3));
  geo.setAttribute('softFold', new THREE.BufferAttribute(softFold, 3));
  geo.computeVertexNormals();
  if (averageSeams) averageCoincidentNormals(geo);
}

/**
 * HBD 4.1 r2: el polo inferior del glúteo sobre las mallas del MUSLO (piel y perneras). `hipX` = posición lateral de
 * la articulación de la cadera en el espacio de pelvis (la cadera está a la altura del origen de la pelvis). Solo el
 * glúteo (busto y vientre no llegan al muslo); sin pesos de física (el muslo se deforma con su esqueleto).
 */
export function displaceLegSoftTissue(geo: THREE.BufferGeometry, anat: TorsoAnatomy, hipX: number, o: SoftLayerOptions): void {
  if (!anat.soft.glute) return;
  const legOnly: TorsoAnatomy = { ...anat, soft: { bust: null, belly: null, pubic: null, glute: anat.soft.glute, rolls: null }, relief: null };
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const tmp = { d: [0, 0, 0] as [number, number, number], w: [0, 0, 0] as [number, number, number] };
  const top = anat.soft.glute.cy + anat.soft.glute.up;
  const bottom = anat.soft.glute.cy - anat.soft.glute.down * 1.05;
  // Bajo la entrepierna ya no hay surco entre glúteos que la tela deba puentear: el puente de la prenda pasa al de la
  // piel (sin labio en el bajo de la pernera) conservando el de la prenda en la entrepierna (une con la pelvis).
  const fade = anat.soft.glute.down * 0.5;
  const oy: SoftLayerOptions = { ...o };
  let moved = false;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < bottom || y > top) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = smoothstep(0, 1, (anat.crotchY - y) / fade);
    oy.gluteBridge = o.gluteBridge + (Math.min(o.gluteBridge, 0.3) - o.gluteBridge) * t;
    softDisplacementAt(legOnly, x + hipX, y, z, oy, tmp);
    if (tmp.d[0] || tmp.d[1] || tmp.d[2]) {
      pos.setXYZ(i, x + tmp.d[0], y + tmp.d[1], z + tmp.d[2]);
      moved = true;
    }
  }
  if (!moved) return;
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
}

/**
 * Promedia las normales de vértices que ocupan el mismo punto (costura de un loft: s = 0 y s = segs). Sin esto, al
 * recalcular normales tras deformar aparece una línea de sombra justo en el centro delantero (theta = 0).
 */
export function averageCoincidentNormals(geo: THREE.BufferGeometry, eps = 1e-5): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!nor) return;
  const q = 1 / eps;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * q)},${Math.round(pos.getY(i) * q)},${Math.round(pos.getZ(i) * q)}`;
    const g = groups.get(key);
    if (g) g.push(i);
    else groups.set(key, [i]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (const i of g) {
      nx += nor.getX(i);
      ny += nor.getY(i);
      nz += nor.getZ(i);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    for (const i of g) nor.setXYZ(i, nx / l, ny / l, nz / l);
  }
  nor.needsUpdate = true;
}

/** Punto de la superficie de un anillo (elipse con escalas delante/detrás) en el ángulo `theta` (0 = frente). */
export function ringSurfacePoint(r: LoftRing, theta: number): [number, number] {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const p = r.planarity ?? 0.94;
  const zs = c >= 0 ? (r.frontScale ?? 1) : (r.backScale ?? 1);
  return [(r.offsetX ?? 0) + r.rx * Math.sign(s) * Math.abs(s) ** p, (r.offsetZ ?? 0) + r.rz * Math.sign(c) * Math.abs(c) ** p * zs];
}

/** Ángulo (0 = frente) cuyo punto de superficie tiene la coordenada x pedida, del lado delantero o trasero. */
export function ringThetaForX(r: LoftRing, x: number, front: boolean): number {
  const p = r.planarity ?? 0.94;
  const u = Math.min(0.999, Math.abs(x - (r.offsetX ?? 0)) / r.rx);
  const th = Math.asin(u ** (1 / p));
  const signed = Math.sign(x - (r.offsetX ?? 0)) * th;
  return front ? signed : Math.PI - signed;
}

/**
 * Traslape entre la capa del tronco (espacio de la columna) y la de la cadera (espacio de pelvis): la columna gira y
 * se dobla respecto a la pelvis, así que un margen de milímetros no basta. Lo que va DENTRO de la prenda inferior
 * (piel, playera metida) se estrecha bajo la pretina (`amount` < 0); lo que va POR FUERA (playera suelta) se ensancha
 * hasta `amount` > 0 en la zona de traslape. `edgeY` en espacio de pelvis; `yOffset` = origen del espacio de los anillos.
 */
export function overlapRings(rings: readonly LoftRing[], edgeY: number, band: number, amount: number, yOffset = 0): LoftRing[] {
  return rings.map((r) => {
    const y = r.y + yOffset;
    const t = amount < 0 ? smoothstep(edgeY, edgeY - band, y) : smoothstep(edgeY + band, edgeY, y);
    if (t <= 0) return r;
    const k = 1 + amount * t;
    return { ...r, rx: r.rx * k, rz: r.rz * k };
  });
}

/** Anillos densos (paso vertical uniforme) para que el busto y los pliegues tengan resolución. */
export function densifyRings(rings: readonly LoftRing[], step: number): LoftRing[] {
  if (rings.length < 2) return rings.slice();
  const y0 = rings[0]!.y;
  const y1 = rings[rings.length - 1]!.y;
  const n = Math.max(2, Math.ceil((y1 - y0) / step));
  const out: LoftRing[] = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    out.push(sliceLoftRings(rings, y, Math.min(y1, y + 1e-5))[0]!);
  }
  return out;
}

const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const vx = bx - ax;
  const vy = by - ay;
  const l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
};
const gauss = (d: number, w: number) => (d > 3 * w ? 0 : Math.exp(-((d / w) ** 2)));

/**
 * Relieve muscular del tronco en un punto (espacio de pelvis): `mass` (≥ 0: pectorales, dorsales, erectores,
 * trapecio — también en la ropa) y `groove` (≤ 0, solo piel: línea alba, intersecciones de los abdominales, línea
 * semilunar, «V» inguinal, pliegue bajo el pectoral, serrato y ombligo). Metros, en dirección radial.
 */
export function torsoReliefAt(R: TorsoRelief, x: number, y: number, z: number, len = Math.hypot(x, z)): { mass: number; groove: number } {
  const D = R.def;
  const H = R.torsoH;
  const uy = (y - R.spineY) / H;
  const T = (u: number) => R.spineY + H * u;
  const nz = z / (len || 1);
  const nx = Math.abs(x) / (len || 1);
  const ax = Math.abs(x);
  const front = smoothstep(0.15, 0.6, nz);
  const back = smoothstep(0.15, 0.6, -nz);
  const masc = D.feminine ? 0 : 1;
  const sizeK = H / 0.6;
  let mass = 0;
  let groove = 0;
  const ma = D.muscleAmp;
  if (ma > 0.01) {
    // Pectorales (hombres): borde inferior marcado
    if (masc && front > 0 && uy > 0.5 && uy < 0.86) {
      const cx = R.chestRx * 0.45;
      const v = y - T(0.67);
      const vy = v > 0 ? v / (0.13 * H) : v / (0.075 * H);
      const r2 = ((ax - cx) / (R.chestRx * 0.52)) ** 2 + vy * vy;
      // r4: 1.6 → 2.4 cm a músculo 1 (pectoral de culturista ≈ 3–4 cm sobre la caja torácica)
      if (r2 < 1) mass += front * ma * 0.024 * sizeK * Math.pow(1 - r2, v < 0 ? 0.9 : 1.6);
    }
    // Dorsales: ensanchan la espalda bajo la axila (forma en «V»)
    if (uy > 0.3 && uy < 0.8) {
      const lat = smoothstep(0.35, 0.85, nx) * (1 - smoothstep(0.2, 0.6, nz));
      const vy = (y - T(0.56)) / (0.16 * H);
      if (lat > 0 && vy * vy < 1) mass += lat * ma * 0.02 * (D.feminine ? 0.55 : 1) * sizeK * (1 - vy * vy) ** 1.5;
    }
    // Erectores de la columna (zona lumbar, dos columnas)
    if (back > 0 && uy > -0.15 && uy < 0.55) {
      const vy = (y - T(0.18)) / (y > T(0.18) ? 0.3 * H : 0.22 * H);
      const r2 = ((ax - 0.042) / 0.034) ** 2 + vy * vy;
      if (r2 < 1) mass += back * ma * 0.009 * sizeK * (1 - r2) ** 1.5;
    }
    // Trapecio (de la nuca al hombro)
    if (uy > 0.78) {
      const cx = R.neckR * 1.7;
      const vy = (y - T(0.92)) / (0.12 * H);
      const r2 = ((ax - cx) / (R.neckR * 1.6)) ** 2 + vy * vy;
      const up = 1 - smoothstep(0.3, 0.8, nz);
      if (r2 < 1 && up > 0) mass += up * ma * 0.017 * (D.feminine ? 0.5 : 1) * sizeK * (1 - r2) ** 1.5;
    }
  }
  // r6 (usuario: «la transición entre cuello, hombros y clavículas resulta artificial»): clavículas (hueso bajo la
  // piel, del esternón al acromion), hoyo supraclavicular y escotadura yugular. Se ven en cuerpos magros; la grasa las
  // borra. La clavícula es «masa» (también se marca un poco bajo una playera); los hoyos solo en la piel.
  if (front > 0 && uy > 0.83) {
    const lean = clamp01((1.6 - D.fatRatio) / 0.8) * (D.feminine ? 0.9 : 1);
    if (lean > 0.01) {
      const x0 = R.neckR * 0.85;
      const x1 = R.chestRx * 1.02;
      const dc = segDist(ax, y, x0, T(0.936), x1, T(0.905));
      mass += front * lean * 0.0032 * sizeK * gauss(dc, 0.0075);
      const df = segDist(ax, y, x0 * 1.25, T(0.962), x1 * 0.85, T(0.93));
      groove -= front * lean * 0.0028 * sizeK * gauss(df, 0.009) * smoothstep(0.88, 0.92, uy);
      groove -= front * lean * 0.003 * sizeK * gauss(Math.hypot(x, y - T(0.958)), 0.0085);
    }
  }
  if (front > 0) {
    // Ombligo: siempre (más hundido con grasa)
    const nav = gauss(Math.hypot(x, y - T(0.19)), 0.0075);
    if (nav > 0) groove -= front * nav * 0.0042 * (1 + 0.6 * Math.max(0, Math.min(2, D.fatRatio - 1)));
    const av = D.absVisibility;
    if (av > 0.01) {
      // Recto abdominal en BLOQUES (6–8 «cuadros»): la piel solo se hunde entre bloques (línea alba, intersecciones
      // tendinosas y borde lateral), nunca sale hacia fuera → no atraviesa prendas ceñidas. Los surcos tienen ancho
      // ≥ 1 cm para que una malla low poly (≈1.2 cm entre vértices) los resuelva sin «dientes».
      const h = av * (0.0026 + 0.003 * ma) * sizeK;
      const e = 0.011 * sizeK;
      const rh = R.rectHalf;
      const regionX = 1 - smoothstep(rh, rh + 1.6 * e, ax);
      // Tres filas sobre el ombligo (ombligo, mitad, arco costal); por encima termina bajo el borde costal
      const regionY = smoothstep(0.17, 0.205, uy) * (1 - smoothstep(0.47, 0.53, uy));
      if (regionX > 0 && regionY > 0) {
        const blockX = smoothstep(0.004, 0.004 + e, ax) * (1 - smoothstep(rh - e, rh + 0.2 * e, ax));
        // Filas algo más altas hacia los lados (intersecciones inclinadas)
        const ut = uy - (0.12 * ax) / H;
        const rows = [0.2, 0.29, 0.385, 0.48];
        const ey = (0.85 * e) / H;
        let blockY = 0;
        for (let i = 0; i < rows.length - 1; i++) {
          const r0 = rows[i]!;
          const r1 = rows[i + 1]!;
          if (ut > r0 && ut < r1) blockY = smoothstep(r0, r0 + ey, ut) * (1 - smoothstep(r1 - ey, r1, ut));
        }
        groove -= front * h * regionX * regionY * (1 - blockX * blockY);
      }
    }
    const df = D.definition;
    if (df > 0.01) {
      // Línea semilunar (borde externo del recto), se cierra hacia el pubis
      const xs = R.rectHalf * (0.72 + 0.34 * smoothstep(0.08, 0.5, uy));
      groove -= front * df * (0.0026 + 0.002 * ma) * gauss(ax - xs, 0.008) * smoothstep(0.08, 0.16, uy) * (1 - smoothstep(0.52, 0.6, uy));
      // «V» inguinal (de la cresta ilíaca al pubis)
      const dv = segDist(ax, y, R.waistRx * 0.8, T(0.17), R.waistRx * 0.22, R.pelvisTopY - 0.03);
      groove -= front * df * (0.0022 + 0.003 * ma) * (D.feminine ? 0.6 : 1) * gauss(dv, 0.009);
      if (masc && ma > 0.05) {
        // Pliegue bajo el pectoral
        const yp = T(0.6) + 0.07 * H * (ax / R.chestRx) ** 2;
        if (ax > 0.015 && ax < R.chestRx * 0.85) groove -= front * df * ma * 0.004 * gauss(y - yp, 0.009);
      }
    }
  }
  // Serrato anterior (costados bajo la axila): solo cuerpos magros y musculosos
  if (D.definition * ma > 0.05 && uy > 0.42 && uy < 0.66) {
    const side = smoothstep(0.45, 0.8, nx) * smoothstep(-0.3, 0.2, nz);
    if (side > 0) {
      for (const row of [0.47, 0.53, 0.59]) {
        const dsr = segDist(ax, y, R.chestRx * 0.78, T(row) - 0.012, R.chestRx * 0.97, T(row) + 0.012);
        groove -= side * D.definition * ma * 0.0022 * gauss(dsr, 0.006);
      }
    }
  }
  return { mass, groove: Math.max(-0.009, groove) };
}
