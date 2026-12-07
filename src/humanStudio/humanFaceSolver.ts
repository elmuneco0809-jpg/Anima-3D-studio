/**
 * HUMAN PRESENCE 2.1 — Solver facial (puro, determinista y testeable).
 *
 * Combina expresiones (mezcla de varias), visemas (con coarticulación), el estado facial universal del
 * Facial Lab y canales directos de actuación (parpadeo, microexpresiones, escucha) en:
 *  - pesos de los morph targets de la malla facial integrada (humanFaceMesh.ts),
 *  - apertura mandibular (que también gira dientes inferiores/lengua),
 *  - párpados, mejillas y cejas por lado.
 *
 * Reglas clave:
 *  - Los bilabiales (M/B/P) CIERRAN los labios aunque la emoción tenga la boca abierta.
 *  - F/V meten el labio inferior bajo los dientes superiores (no es un simple «cerrar»).
 *  - Sonreír y redondear compiten (no se puede hacer «O» con sonrisa completa).
 *  - Nada se intercambia por visibilidad: todo es continuo y mezclable.
 */
import type { UniversalFacialState } from '../facial';
import { HUMAN_EXPRESSIONS } from './humanPresets';
import { createZeroFaceMorphWeights, type FaceMorphWeights } from './humanFaceMesh';
import type { HumanExpressionId, HumanVisemeId } from './humanTypes';

/** Forma bucal objetivo por visema (valores de morph). */
export interface VisemeFaceShape {
  jaw: number;
  wide?: number;
  pucker?: number;
  press?: number;
  lowerLipTuck?: number;
  upperLipRaise?: number;
  tongue?: number;
}

export const VISEME_FACE_SHAPES: Record<HumanVisemeId, VisemeFaceShape> = {
  silencio: { jaw: 0, press: 0.08 },
  A: { jaw: 0.72, wide: 0.12, upperLipRaise: 0.18, tongue: 0.05 },
  E: { jaw: 0.4, wide: 0.55, upperLipRaise: 0.22, tongue: 0.25 },
  I: { jaw: 0.22, wide: 0.78, upperLipRaise: 0.16, tongue: 0.42 },
  O: { jaw: 0.56, pucker: 0.74, upperLipRaise: 0.1, tongue: 0.1 },
  U: { jaw: 0.3, pucker: 1, upperLipRaise: 0.06, tongue: 0.15 },
  MBP: { jaw: 0.02, press: 1, tongue: 0 },
  FV: { jaw: 0.15, lowerLipTuck: 0.9, upperLipRaise: 0.26, tongue: 0.1 },
  L: { jaw: 0.34, wide: 0.12, tongue: 0.85 },
  S: { jaw: 0.15, wide: 0.45, upperLipRaise: 0.1, tongue: 0.45 },
  TDN: { jaw: 0.26, wide: 0.2, tongue: 0.72 },
  R: { jaw: 0.3, pucker: 0.35, tongue: 0.58 },
  SH: { jaw: 0.22, pucker: 0.62, upperLipRaise: 0.2, tongue: 0.4 },
};

/** Matices por expresión que la tabla clásica (browLift…cheekSquint) no expresa. */
export interface ExpressionFaceExtras {
  chinRaise?: number;
  press?: number;
  upperLipRaise?: number;
  /** -1..1: sesgo de sonrisa hacia el lado izquierdo (+) o derecho (-) del personaje. */
  smileAsym?: number;
  /** -1..1: desplazamiento lateral de la boca. */
  shift?: number;
}

export const EXPRESSION_FACE_EXTRAS: Partial<Record<HumanExpressionId, ExpressionFaceExtras>> = {
  alegria: { upperLipRaise: 0.28 },
  risa: { upperLipRaise: 0.42 },
  sonrisa: {},
  sonrisa_leve: { smileAsym: 0.12 },
  verguenza: { chinRaise: 0.32, press: 0.28, smileAsym: 0.35 },
  nerviosismo: { press: 0.3, smileAsym: 0.22, chinRaise: 0.12 },
  afecto: { smileAsym: 0.08 },
  incomodidad: { press: 0.38, chinRaise: 0.22, shift: 0.3, smileAsym: 0.3 },
  escucha: {},
  tristeza: { chinRaise: 0.42, press: 0.14 },
  llanto: { chinRaise: 0.58 },
  confusion: { shift: 0.4, smileAsym: -0.25 },
  sospecha: { shift: 0.25, press: 0.25 },
  incredulidad: { shift: 0.18, smileAsym: 0.3 },
  desprecio: { smileAsym: 0.85, shift: 0.15 },
  asco: { upperLipRaise: 0.62 },
  determinacion: { press: 0.35 },
  concentracion: { press: 0.3 },
  frustracion: { press: 0.4, chinRaise: 0.3 },
  enojo: { upperLipRaise: 0.22, press: 0.18 },
  preocupacion: { press: 0.2, chinRaise: 0.18 },
  cansancio: {},
  alivio: {},
};

/** Canales directos (aditivos) que produce la capa de actuación facial (parpadeo, escucha, micro). */
export interface HumanFaceChannels {
  /** 0..1 cierre de ambos párpados (parpadeo). */
  blink?: number;
  blinkL?: number;
  blinkR?: number;
  /** -0.6..0.4 apertura extra del párpado superior (negativo = más cerrado). */
  lidUpper?: number;
  /** 0..1 subida del párpado inferior. */
  lidLower?: number;
  /** Elevación aditiva de cejas (ambas / por lado), -1..1. */
  browLift?: number;
  browL?: number;
  browR?: number;
  browFurrow?: number;
  /** + = interior arriba (preocupación), - = interior abajo (enojo). */
  browTilt?: number;
  smileL?: number;
  smileR?: number;
  frown?: number;
  jaw?: number;
  press?: number;
  pucker?: number;
  wide?: number;
  chinRaise?: number;
  upperLipRaise?: number;
  /** -1..1 desplazamiento lateral de la boca. */
  shift?: number;
  cheekSquint?: number;
}

export interface FaceSolverOverrides {
  browAsymmetry?: number;
  mouthAsymmetry?: number;
  eyelidUpper?: number;
  eyelidLower?: number;
  jawOpenManual?: number;
}

export interface FaceSolverInput {
  expressions: Partial<Record<HumanExpressionId, number>>;
  /** Escala global de expresión (peso de capa × intensidad de personalidad). */
  expressionScale?: number;
  /** Visema único (compatibilidad) … */
  viseme?: { id: HumanVisemeId; strength: number } | null;
  /** … o mezcla coarticulada (pesos que suman ≤ 1). Tiene prioridad sobre `viseme`. */
  visemeBlend?: readonly { id: HumanVisemeId; weight: number }[] | null;
  visemeScale?: number;
  universal?: UniversalFacialState | null;
  overrides?: FaceSolverOverrides;
  channels?: HumanFaceChannels | null;
  /** Comisuras en reposo del perfil (profile.face.mouthCorners). */
  restSmile?: number;
  /** Apertura neutra del perfil (profile.face.neutralOpenness). */
  neutralOpenness?: number;
}

export interface FaceSolverOutput {
  morph: FaceMorphWeights;
  /** 0..1 apertura mandibular (pivote = jaw × FACE_JAW_MAX_RAD). */
  jaw: number;
  tongueLift: number;
  tongueOut: number;
  browLiftL: number;
  browLiftR: number;
  browFurrow: number;
  browTiltL: number;
  browTiltR: number;
  /** 0 cerrado · 1 abierto · hasta 1.3 muy abierto (antes de multiplicar por eyelidOpenness del perfil). */
  eyeOpenL: number;
  eyeOpenR: number;
  /** 0..1 subida del párpado inferior (mejilla en sonrisa auténtica / entrecerrar). */
  lowerLidL: number;
  lowerLidR: number;
  /** Peso total de sonrisa (para cuello/cabeza y párpados). */
  smile: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function solveFaceRig(input: FaceSolverInput): FaceSolverOutput {
  const exprScale = input.expressionScale ?? 1;
  const visScale = input.visemeScale ?? 1;

  // ── 1. Expresiones (promedio ponderado si la suma supera 1) ──
  let browLift = 0;
  let browFurrow = 0;
  let browTilt = 0;
  let eyeOpen = 1;
  let smile = 0;
  let mouthOpen = 0;
  let mouthWidth = 1;
  let cheekSquint = 0;
  let chinRaise = 0;
  let press = 0;
  let upperLipRaise = 0;
  let smileAsym = 0;
  let shift = 0;
  let totalW = 0;
  for (const expr of HUMAN_EXPRESSIONS) {
    const w = input.expressions[expr.id] ?? 0;
    if (w <= 0.001) continue;
    browLift += expr.browLift * w;
    browFurrow += expr.browFurrow * w;
    browTilt += expr.browTilt * w;
    eyeOpen += (expr.eyeOpen - 1) * w;
    smile += expr.smile * w;
    mouthOpen += expr.mouthOpen * w;
    mouthWidth += (expr.mouthWidth - 1) * w;
    cheekSquint += expr.cheekSquint * w;
    const ex = EXPRESSION_FACE_EXTRAS[expr.id];
    if (ex) {
      chinRaise += (ex.chinRaise ?? 0) * w;
      press += (ex.press ?? 0) * w;
      upperLipRaise += (ex.upperLipRaise ?? 0) * w;
      smileAsym += (ex.smileAsym ?? 0) * w;
      shift += (ex.shift ?? 0) * w;
    }
    totalW += w;
  }
  if (totalW > 1) {
    const inv = 1 / totalW;
    browLift *= inv;
    browFurrow *= inv;
    browTilt *= inv;
    eyeOpen = 1 + (eyeOpen - 1) * inv;
    smile *= inv;
    mouthOpen *= inv;
    mouthWidth = 1 + (mouthWidth - 1) * inv;
    cheekSquint *= inv;
    chinRaise *= inv;
    press *= inv;
    upperLipRaise *= inv;
    smileAsym *= inv;
    shift *= inv;
  }
  browLift *= exprScale;
  browFurrow *= exprScale;
  browTilt *= exprScale;
  eyeOpen = 1 + (eyeOpen - 1) * exprScale;
  smile = clamp(smile * exprScale, -1, 1);
  mouthOpen *= exprScale;
  cheekSquint *= exprScale;
  chinRaise *= exprScale;
  press *= exprScale;
  upperLipRaise *= exprScale;

  let exprWide = Math.max(0, mouthWidth - 1) * 2.2 * exprScale;
  let exprPucker = Math.max(0, 1 - mouthWidth) * 1.5 * smoothstep(0.08, 0.3, mouthOpen) * exprScale;
  let jawExpr = Math.max(mouthOpen, input.neutralOpenness ?? 0);

  let smileL = Math.max(0, smile) * (1 + smileAsym * 0.6);
  let smileR = Math.max(0, smile) * (1 - smileAsym * 0.6);
  let frownL = Math.max(0, -smile);
  let frownR = Math.max(0, -smile);
  // Asimetría pura (sin sonrisa base): media sonrisa de lado (desprecio, vergüenza).
  if (smileAsym > 0) smileL += smileAsym * 0.25;
  if (smileAsym < 0) smileR += -smileAsym * 0.25;
  const rest = (input.restSmile ?? 0) * 0.35;
  smileL += rest;
  smileR += rest;

  // ── 2. Overrides finos ──
  const ov = input.overrides ?? {};
  const browAsym = ov.browAsymmetry ?? 0;
  const mouthAsym = ov.mouthAsymmetry ?? 0;
  if (mouthAsym > 0) smileL += mouthAsym * 0.4;
  if (mouthAsym < 0) smileR += -mouthAsym * 0.4;
  jawExpr = Math.max(jawExpr, ov.jawOpenManual ?? 0);

  let browLiftL = browLift + browAsym * 0.38;
  let browLiftR = browLift - browAsym * 0.38;
  let browTiltL = browTilt + browAsym * 0.28;
  let browTiltR = browTilt - browAsym * 0.28;
  let eyeOpenL = eyeOpen + (ov.eyelidUpper ?? 0);
  let eyeOpenR = eyeOpen + (ov.eyelidUpper ?? 0);
  let lowerLid = clamp(cheekSquint * 0.42 + (ov.eyelidLower ?? 0) * 0.65, 0, 0.9);

  // ── 3. Estado facial universal (Facial Lab / narrativa urbana) ──
  const u = input.universal;
  let tongueLift = 0;
  let tongueOut = 0;
  if (u) {
    smileL = Math.max(0, u.smileL);
    smileR = Math.max(0, u.smileR);
    frownL = Math.max(0, -u.smileL);
    frownR = Math.max(0, -u.smileR);
    jawExpr = clamp(u.jawOpen, 0, 1);
    exprWide = Math.max(0, u.mouthWidth) * 0.9;
    exprPucker = Math.max(clamp(u.lipRound, 0, 1), Math.max(0, -u.mouthWidth) * 0.7);
    upperLipRaise = Math.max(upperLipRaise, clamp(u.upperLipLift, 0, 1));
    if (u.lowerLipDrop < 0) press = Math.max(press, 0);
    browLiftL = browLiftL * 0.4 + u.browRaiseL * 0.65;
    browLiftR = browLiftR * 0.4 + u.browRaiseR * 0.65;
    browTiltL = -u.browTiltL * 0.6;
    browTiltR = -u.browTiltR * 0.6;
    browFurrow += Math.max(0, (u.browTiltL + u.browTiltR) * 0.5) * 0.65 + u.tension * 0.4;
    eyeOpenL = u.eyeOpenL;
    eyeOpenR = u.eyeOpenR;
    lowerLid = clamp(Math.max(lowerLid, (u.eyeSquintL + u.eyeSquintR) * 0.5), 0, 0.9);
    tongueLift = clamp(u.tongueHeight, 0, 1);
    tongueOut = clamp(u.tongueOut, 0, 1);
  }

  // ── 4. Visemas (coarticulación) ──
  let visJaw = 0;
  let visWide = 0;
  let visPucker = 0;
  let visPress = 0;
  let visTuck = 0;
  let visUpper = 0;
  let visTongue = 0;
  let vStr = 0;
  const blend =
    input.visemeBlend && input.visemeBlend.length > 0
      ? input.visemeBlend
      : input.viseme
        ? [{ id: input.viseme.id, weight: input.viseme.strength }]
        : [];
  for (const b of blend) {
    const w = clamp(b.weight, 0, 1.25) * visScale;
    if (w <= 0) continue;
    const sh = VISEME_FACE_SHAPES[b.id] ?? VISEME_FACE_SHAPES.silencio;
    visJaw += sh.jaw * w;
    visWide += (sh.wide ?? 0) * w;
    visPucker += (sh.pucker ?? 0) * w;
    visPress += (sh.press ?? 0) * w;
    visTuck += (sh.lowerLipTuck ?? 0) * w;
    visUpper += (sh.upperLipRaise ?? 0) * w;
    visTongue += (sh.tongue ?? 0) * w;
    vStr += w;
  }
  vStr = clamp(vStr, 0, 1);

  // La articulación domina la mandíbula mientras se habla; la emoción conserva una parte.
  let jaw = clamp(jawExpr * (1 - vStr * 0.7) + visJaw, 0, 1);
  let pucker = clamp(Math.max(exprPucker * (1 - vStr), visPucker), 0, 1);
  let wide = clamp(Math.max(exprWide * (1 - vStr * 0.5), visWide), 0, 1);
  press = clamp(Math.max(press * (1 - vStr * 0.6), visPress), 0, 1);
  let lowerLipTuck = clamp(visTuck, 0, 1);
  upperLipRaise = clamp(Math.max(upperLipRaise * (1 - vStr * 0.4), visUpper), 0, 1);
  tongueLift = Math.max(tongueLift, clamp(visTongue, 0, 1));

  // ── 5. Canales directos de actuación (aditivos) ──
  const ch = input.channels;
  let blinkL = 0;
  let blinkR = 0;
  if (ch) {
    smileL += (ch.smileL ?? 0) + (ch.frown ? 0 : 0);
    smileR += ch.smileR ?? 0;
    frownL += ch.frown ?? 0;
    frownR += ch.frown ?? 0;
    jaw = clamp(jaw + (ch.jaw ?? 0), 0, 1);
    press = clamp(press + (ch.press ?? 0), 0, 1);
    pucker = clamp(pucker + (ch.pucker ?? 0), 0, 1);
    wide = clamp(wide + (ch.wide ?? 0), 0, 1);
    chinRaise += ch.chinRaise ?? 0;
    upperLipRaise = clamp(upperLipRaise + (ch.upperLipRaise ?? 0), 0, 1);
    shift += ch.shift ?? 0;
    browLiftL += (ch.browLift ?? 0) + (ch.browL ?? 0);
    browLiftR += (ch.browLift ?? 0) + (ch.browR ?? 0);
    browFurrow += ch.browFurrow ?? 0;
    browTiltL += ch.browTilt ?? 0;
    browTiltR += ch.browTilt ?? 0;
    eyeOpenL += ch.lidUpper ?? 0;
    eyeOpenR += ch.lidUpper ?? 0;
    lowerLid = clamp(lowerLid + (ch.lidLower ?? 0) + (ch.cheekSquint ?? 0) * 0.42, 0, 0.9);
    blinkL = Math.max(ch.blink ?? 0, ch.blinkL ?? 0);
    blinkR = Math.max(ch.blink ?? 0, ch.blinkR ?? 0);
  }

  // ── 6. Reglas de compatibilidad muscular ──
  // Bilabiales: los labios cierran aunque la emoción abra la boca.
  jaw *= 1 - press * 0.94;
  // F/V: el labio inferior necesita una mínima apertura para meterse bajo los dientes.
  if (lowerLipTuck > 0) jaw = Math.max(jaw * (1 - lowerLipTuck * 0.35), lowerLipTuck * 0.12);
  // Redondear y sonreír compiten.
  const roundBlock = 1 - pucker * 0.65;
  smileL = clamp(smileL * roundBlock, 0, 1.15);
  smileR = clamp(smileR * roundBlock, 0, 1.15);
  wide *= 1 - pucker * 0.8;
  frownL = clamp(frownL, 0, 1);
  frownR = clamp(frownR, 0, 1);

  const smileAvg = (smileL + smileR) * 0.5;
  // Sonrisa auténtica (Duchenne): las mejillas suben y el párpado inferior acompaña.
  const duchenne = clamp(smileAvg * 0.32 + cheekSquint * 0.18, 0, 0.6);
  const lowerLidL = clamp(lowerLid + duchenne + Math.max(0, smileL - smileAvg) * 0.2, 0, 0.92);
  const lowerLidR = clamp(lowerLid + duchenne + Math.max(0, smileR - smileAvg) * 0.2, 0, 0.92);
  eyeOpenL = clamp(eyeOpenL - duchenne * 0.35, 0, 1.35) * (1 - clamp(blinkL, 0, 1));
  eyeOpenR = clamp(eyeOpenR - duchenne * 0.35, 0, 1.35) * (1 - clamp(blinkR, 0, 1));

  const morph = createZeroFaceMorphWeights();
  morph.jawOpen = jaw;
  morph.smileL = smileL;
  morph.smileR = smileR;
  morph.frownL = frownL;
  morph.frownR = frownR;
  morph.pucker = pucker;
  morph.wide = clamp(wide, 0, 1);
  morph.press = press;
  morph.lowerLipTuck = lowerLipTuck;
  morph.upperLipRaise = upperLipRaise;
  morph.chinRaise = clamp(chinRaise, 0, 1);
  morph.mouthShiftL = clamp(shift, 0, 1);
  morph.mouthShiftR = clamp(-shift, 0, 1);

  return {
    morph,
    jaw,
    tongueLift: clamp(tongueLift, 0, 1),
    tongueOut: clamp(tongueOut, 0, 1),
    browLiftL,
    browLiftR,
    browFurrow,
    browTiltL,
    browTiltR,
    eyeOpenL,
    eyeOpenR,
    lowerLidL,
    lowerLidR,
    smile: smileAvg - (frownL + frownR) * 0.5,
  };
}
