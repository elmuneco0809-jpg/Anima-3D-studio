/**
 * «CARRERA EN LA BANQUETA» — producción corta de HUMAN PRESENCE 2.3 (Elena y Daniel, ~25 s).
 *
 * Elena, con el atuendo «Atlético · Correr» de la fábrica, llega corriendo por la banqueta, frena (el régimen pasa
 * solo de correr a trotar y caminar con la velocidad real), platica con Daniel —que mira el teléfono frente a «La
 * Aurora»— y se va corriendo otra vez. Música alegre de mañana, pasos sincronizados con los pies, respiración.
 *
 * Todo con lo que ya existe: workspace/mezcla/exportador de «Frecuencia 404», set «entrada cálida», voz 2.0 ES-MX,
 * y la actuación compartida (`sceneActorPerformance`) + trayectorias con perfil de velocidad (`humanRootPath`).
 */
import { cleanDialogueDisplayText, type ScheduledDialogueEntry } from '../../audio/dialogueScheduler';
import type { VoiceVisemeCue } from '../../audio/voiceEngine';
import {
  createDefaultFrecuencia404Project,
  type EvaluatedFrecuencia404Scene,
  type Frecuencia404Project,
  type Frecuencia404SfxCue,
} from '../audioStudioDemo/frecuencia404Timeline';
import type { HumanComputedProportions } from '../../humanStudio/humanTypes';
import { CONVERSATION_TEMPERAMENTS, type ConversationBodyAction, type ConversationTemperament } from '../../humanStudio/humanConversationBody';
import { plantedGaitContactTimes, plantedGaitFromRootPath } from '../../humanStudio/humanPlantedGait';
import { createRootPolyline, createSpeedProfile, smoothStopDistance, type XZ } from '../../humanStudio/humanRootPath';
import { applyOutfitPresetPreservingIdentity, computeStylizedHumanProportions, UNIVERSAL_OUTFIT_PRESETS } from '../../humanStudio/humanPresets';
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
import {
  actorEyeWorld,
  closeUpCamera,
  createDialogueScriptFromSeeds,
  createLineTimeResolver,
  evaluateSceneActor,
  lerpAngle,
  lerpNum,
  overShoulderCamera,
  smoothUnit,
  yawTowards,
  type ExpressionCue,
  type GazeCue,
  type SceneLineSeed,
  type SceneRoot,
  type V3,
} from '../shared/sceneActorPerformance';

export const CARRERA_BANQUETA_PROJECT_ID = 'prod_carrera_banqueta_hp23';
/** Atuendo de Elena en esta producción (preset de la fábrica). */
export const CARRERA_ELENA_OUTFIT = 'outfit-preset-correr';
/** Primera línea (Daniel la llama mientras ella frena). */
export const CARRERA_INTRO_SEC = 3.3;
/** Después de la última línea: arranque, carrera hasta salir de cuadro y fundido. */
export const CARRERA_TAIL_SEC = 5.3;

const CAST = {
  E: { characterId: 'elena-adult-f', characterName: 'Elena', profileId: 'voice-elena' },
  D: { characterId: 'daniel', characterName: 'Daniel', profileId: 'voice-daniel' },
} as const;
type Who = keyof typeof CAST;

export const CARRERA_LINES: readonly SceneLineSeed<Who>[] = [
  { key: 'temprano', who: 'D', text: '¡Elena! ¿Otra vez corriendo tan temprano?', emotion: 'sorpresa', intensity: 'moderada', pause: 0.45, facial: 'sorpresa', body: 'conversar_pie' },
  { key: 'cinco', who: 'E', text: 'Cinco kilómetros… ya casi termino.', emotion: 'cansancio', intensity: 'moderada', pause: 0.5, facial: 'alegre', body: 'conversar_pie' },
  { key: 'cafe', who: 'D', text: 'Yo apenas pude levantarme por el café.', emotion: 'humor', intensity: 'sutil', pause: 0.4, facial: 'alegre', body: 'conversar_pie' },
  { key: 'siete', who: 'E', text: '[risa] Mañana te espero aquí a las siete.', emotion: 'humor', intensity: 'moderada', pause: 0.45, facial: 'alegre', body: 'conversar_pie' },
  { key: 'concafe', who: 'D', text: '¿A las siete? Mejor te espero con el café.', emotion: 'humor', intensity: 'moderada', pause: 0.4, facial: 'alegre', body: 'conversar_pie' },
  { key: 'trato', who: 'E', text: '¡Trato hecho! Nos vemos al rato.', emotion: 'alegria', intensity: 'moderada', pause: 0.3, facial: 'alegre', body: 'conversar_pie' },
];

export function createCarreraBanquetaDialogueScript() {
  return createDialogueScriptFromSeeds({
    id: 'dlg_carrera_banqueta_hp23',
    title: 'Carrera en la banqueta · Elena y Daniel',
    description: 'Human Presence 2.3: Elena atlética llega corriendo, platica con Daniel y se va corriendo (Voice Engine 2.0 ES-MX).',
    idPrefix: 'cb',
    cast: CAST,
    lines: CARRERA_LINES,
    createdAt: '2026-12-07T00:00:00.000Z',
  });
}

export const resolveCarreraLineTimes = createLineTimeResolver({ idPrefix: 'cb', lines: CARRERA_LINES, introSec: CARRERA_INTRO_SEC });

// ── Recorrido (banqueta frente a «La Aurora»: fachada en z = −2.3, guarnición en z ≈ 2.95) ─────────────────────
const D0 = { x: 0.78, z: -0.58 };
const E0 = { x: -0.14, z: -0.42 };
/**
 * Puesta en escena abierta: el cuerpo de cada uno se abre ~17° hacia la cámara (lado de la calle, +z); la cabeza y
 * la mirada siguen al otro. Así los primeros planos ven la cara en 3/4 y no la nuca.
 */
const OPEN_STANCE = 0.3;
const YAW_E_TO_D = yawTowards(E0, D0) - OPEN_STANCE;
const RUN_SPEED = 3.3;
const DEPART_SPEED = 3.4;
const ARRIVE_START_T = 0.15;
const DECEL_SEC = 3.1;
const ACCEL_SEC = 2.2;
/** Pausa entre el fin de la última línea y el arranque. */
const DEPART_DELAY = 0.35;

const APPROACH = createRootPolyline([[-7.4, 0.6], [-3.6, 0.45], [-1.3, -0.2], [E0.x, E0.z]] as XZ[]);
const APPROACH_SPEED = createSpeedProfile(ARRIVE_START_T, [
  { duration: (APPROACH.length - smoothStopDistance(RUN_SPEED, DECEL_SEC)) / RUN_SPEED, v0: RUN_SPEED, v1: RUN_SPEED },
  { duration: DECEL_SEC, v0: RUN_SPEED, v1: 0 },
]);
/** Instante en que Elena queda quieta frente a Daniel. */
export const CARRERA_ARRIVE_SEC = APPROACH_SPEED.tEnd;
// Rodea a Daniel por el lado de la calle y sigue recta por la banqueta
const DEPART = createRootPolyline([[E0.x, E0.z], [0.3, 0.38], [1.7, 0.74], [4.2, 0.8], [12, 0.75]] as XZ[]);
const departProfile = (tB0: number) => createSpeedProfile(tB0, [{ duration: ACCEL_SEC, v0: 0, v1: DEPART_SPEED }]);

function approachRoot(t: number): SceneRoot {
  const p = APPROACH.at(APPROACH_SPEED.sAt(Math.max(ARRIVE_START_T, t)));
  // Al detenerse termina de girar hacia Daniel
  const u = smoothUnit((t - (CARRERA_ARRIVE_SEC - 0.4)) / 1.0);
  return { x: p.x, z: p.z, yaw: lerpAngle(p.yaw, YAW_E_TO_D, u) };
}
function departRoot(t: number, tB0: number): SceneRoot {
  const p = DEPART.at(departProfile(tB0).sAt(t));
  return { x: p.x, z: p.z, yaw: lerpAngle(YAW_E_TO_D, p.yaw, smoothUnit((t - tB0) / 0.55)) };
}

// ── Sonido: pasos REALES (instantes de contacto de los pies de Elena), respiración, calle y música ─────────────
let elenaLegCache: Pick<HumanComputedProportions, 'legLength'> | null = null;
function elenaLeg(): Pick<HumanComputedProportions, 'legLength'> {
  if (!elenaLegCache) {
    const preset = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === CARRERA_ELENA_OUTFIT);
    const base = resolveCastCharacterProfile('elena-adult-f');
    const props = computeStylizedHumanProportions(preset ? applyOutfitPresetPreservingIdentity(base, preset) : base);
    elenaLegCache = { legLength: props.legLength };
  }
  return elenaLegCache;
}

function stepCue(id: string, t: number, x: number, speed: number, anchor?: 'after_last_dialogue') {
  const run = Math.min(1, Math.max(0, (speed - 1.6) / 1.4));
  return {
    id,
    sfxId: 'paso_concreto' as const,
    startSec: Number(t.toFixed(3)),
    volume: 0.13 + 0.09 * run,
    pan: Math.max(-0.8, Math.min(0.8, x / 6)),
    pitch: 1.18 + 0.12 * run,
    trackId: 'foley' as const,
    label: run > 0.5 ? 'Pisada de carrera (Elena)' : 'Pisada (Elena)',
    ...(anchor ? { anchor } : {}),
  };
}

export function createCarreraBanquetaSfxCues(): (Frecuencia404SfxCue & { anchor?: 'after_last_dialogue' })[] {
  const leg = elenaLeg();
  const posA = (t: number) => {
    const r = approachRoot(t);
    return [r.x, r.z] as const;
  };
  const steps = plantedGaitContactTimes(leg, posA, ARRIVE_START_T, CARRERA_ARRIVE_SEC, { phase0: 0 }).map((c, i) =>
    stepCue(`cb_paso_in_${i}`, c.t, approachRoot(c.t).x, c.speed)
  );
  // Salida: relativa al fin real de la última línea (tB0 = fin + DEPART_DELAY)
  const posB = (t: number) => {
    const r = departRoot(t, 0);
    return [r.x, r.z] as const;
  };
  const out = plantedGaitContactTimes(leg, posB, 0, 4.4, { phase0: 0.8 }).map((c, i) =>
    stepCue(`cb_paso_out_${i}`, DEPART_DELAY + c.t, departRoot(c.t, 0).x, c.speed, 'after_last_dialogue')
  );
  const A = CARRERA_ARRIVE_SEC;
  return [
    { id: 'cb_brisa', sfxId: 'brisa_bosque', startSec: 0, durationSec: 32, volume: 0.16, pan: 0, trackId: 'ambiente', label: 'Brisa de la mañana' },
    { id: 'cb_aves_1', sfxId: 'canto_aves', startSec: 0.3, durationSec: 12, volume: 0.13, pan: -0.45, distanceMeters: 12, trackId: 'ambiente', label: 'Aves de la mañana' },
    { id: 'cb_aves_2', sfxId: 'canto_aves', startSec: 13, durationSec: 14, volume: 0.1, pan: 0.5, distanceMeters: 16, trackId: 'ambiente', label: 'Aves lejanas' },
    { id: 'cb_auto_1', sfxId: 'paso_vehiculo_doppler', startSec: 1.2, durationSec: 4, volume: 0.13, pan: 0.5, distanceMeters: 12, trackId: 'ambiente', label: 'Auto que pasa' },
    { id: 'cb_auto_2', sfxId: 'paso_vehiculo_doppler', startSec: 1.6, durationSec: 4, volume: 0.1, pan: -0.4, distanceMeters: 16, trackId: 'ambiente', label: 'Auto lejano', anchor: 'after_last_dialogue' },
    ...steps,
    { id: 'cb_jadeo_1', sfxId: 'respiracion_agitada', startSec: A - 0.5, durationSec: 0.9, volume: 0.2, pan: -0.1, trackId: 'foley', label: 'Elena recupera el aire' },
    { id: 'cb_jadeo_2', sfxId: 'respiracion_agitada', startSec: A + 0.55, durationSec: 0.9, volume: 0.16, pan: -0.1, trackId: 'foley', label: 'Elena respira' },
    { id: 'cb_ropa', sfxId: 'ropa_chamarra', startSec: 2.3, durationSec: 0.7, volume: 0.16, pan: 0.15, trackId: 'foley', label: 'Daniel guarda el teléfono' },
    ...out,
    { id: 'cb_esfuerzo', sfxId: 'reaccion_esfuerzo', startSec: DEPART_DELAY + 0.15, durationSec: 0.36, volume: 0.13, pan: 0, trackId: 'foley', label: 'Arranque de Elena', anchor: 'after_last_dialogue' },
  ];
}

export function createCarreraBanquetaProject(): Frecuencia404Project {
  const base = createDefaultFrecuencia404Project();
  const mixerConfig = structuredClone(base.mixerConfig);
  mixerConfig.tracks.dialogos.label = 'Diálogos Voice Engine 2.0 (Elena y Daniel)';
  mixerConfig.tracks.dialogos.volume = 1.15;
  mixerConfig.tracks.musica.volume = 0.3;
  mixerConfig.tracks.ambiente.volume = 0.5;
  mixerConfig.duckAmount = 0.62;
  return {
    ...base,
    id: CARRERA_BANQUETA_PROJECT_ID,
    title: 'Carrera en la banqueta',
    subtitle: 'Elena atlética y Daniel · mañana en la banqueta · ES-MX',
    durationSec: 26,
    dialogueScript: createCarreraBanquetaDialogueScript(),
    musicConfig: {
      ...base.musicConfig,
      id: 'music_carrera_banqueta',
      name: 'Mañana activa · Carrera en la banqueta',
      genre: 'comedia_tacos',
      key: 'D',
      scale: 'mayor',
      progression: 'clasica',
      rhythmStyle: 'sincopa_comedia',
      intensity: 0.46,
      reverbWet: 0.18,
      variantSeed: 2323,
      phases: (base.musicConfig.phases ?? []).map((p) => ({ ...p, intensityMul: Math.min(0.75, Math.max(0.45, p.intensityMul)) })),
      instruments: {
        ...base.musicConfig.instruments,
        drums: 0.42,
        cinematic_perc: 0.08,
        brass: 0.12,
        synth: 0.22,
        bells: 0.32,
        guitar: 0.78,
        piano: 0.5,
      },
    },
    mixerConfig,
    initialCursorSec: CARRERA_INTRO_SEC,
    tailPaddingSec: CARRERA_TAIL_SEC,
    sfxCueIds: [],
    customSfxCues: createCarreraBanquetaSfxCues(),
  };
}

// ── Plan (cacheado por tiempos de línea) ────────────────────────────────────
type ShotKind = 'track_in' | 'arrival_two' | 'cu_elena' | 'cu_daniel' | 'ots_on_elena' | 'ots_on_daniel' | 'two_medium' | 'depart_two' | 'track_out';
const SHOT_LABEL: Record<ShotKind, string> = {
  track_in: 'Travelling lateral · Elena corre',
  arrival_two: 'Plano general · llegada',
  cu_elena: 'Primer plano · Elena',
  cu_daniel: 'Primer plano · Daniel',
  ots_on_elena: 'Sobre el hombro de Daniel',
  ots_on_daniel: 'Sobre el hombro de Elena',
  two_medium: 'Plano medio de los dos',
  depart_two: 'Plano general · arranque',
  track_out: 'Travelling lateral · se va corriendo',
};
interface Plan {
  total: number;
  tB0: number;
  shots: { kind: ShotKind; start: number; end: number }[];
  fade: [number, number];
  E: { actions: ConversationBodyAction[]; expr: ExpressionCue[]; gaze: GazeCue[] };
  D: { actions: ConversationBodyAction[]; expr: ExpressionCue[]; gaze: GazeCue[] };
}
type Lines = ReturnType<typeof resolveCarreraLineTimes>;
const planCache = new WeakMap<Lines, Plan>();

function buildPlan(lines: Lines): Plan {
  const hit = planCache.get(lines);
  if (hit) return hit;
  const L = (k: string) => lines[k]!;
  const A = CARRERA_ARRIVE_SEC;
  const tEnd = L('trato').end;
  const tB0 = tEnd + DEPART_DELAY;
  const total = tB0 + 4.55;
  const shots: Plan['shots'] = [
    { kind: 'track_in', start: 0, end: A - 1.35 },
    { kind: 'arrival_two', start: A - 1.35, end: L('cinco').start - 0.05 },
    { kind: 'cu_elena', start: L('cinco').start - 0.05, end: L('cafe').start - 0.1 },
    { kind: 'ots_on_daniel', start: L('cafe').start - 0.1, end: L('siete').start - 0.1 },
    { kind: 'two_medium', start: L('siete').start - 0.1, end: L('concafe').start - 0.1 },
    { kind: 'cu_daniel', start: L('concafe').start - 0.1, end: L('trato').start - 0.1 },
    { kind: 'ots_on_elena', start: L('trato').start - 0.1, end: tB0 + 0.15 },
    { kind: 'depart_two', start: tB0 + 0.15, end: tB0 + 1.9 },
    { kind: 'track_out', start: tB0 + 1.9, end: total },
  ];
  const plan: Plan = {
    total,
    tB0,
    shots,
    fade: [total - 1.25, total - 0.05],
    E: {
      actions: [
        { id: 'suspiro', startSec: A - 0.25, endSec: A + 1.35, intensity: 0.9 },
        { id: 'risa', startSec: L('siete').start + 0.05, endSec: L('siete').start + 1.35, intensity: 0.8 },
        { id: 'saludar', startSec: lerpNum(L('trato').start, L('trato').end, 0.5), endSec: tB0 + 0.4, hand: 'R', intensity: 0.85 },
      ],
      expr: [
        { a: 0, b: A + 0.3, blend: { determinacion: 0.35, cansancio: 0.2 } },
        { a: A - 0.6, b: L('cinco').end + 0.4, blend: { cansancio: 0.35, sonrisa: 0.4 } },
        { a: L('cafe').start, b: L('cafe').end + 0.3, blend: { escucha: 0.35, sonrisa_leve: 0.35 } },
        { a: L('siete').start, b: L('siete').end + 0.4, blend: { risa: 0.55, alegria: 0.3 } },
        { a: L('concafe').start, b: L('concafe').end + 0.4, blend: { sonrisa: 0.5, afecto: 0.2 } },
        { a: L('trato').start, b: tB0 + 0.8, blend: { alegria: 0.6 } },
        { a: tB0 + 0.8, b: total, blend: { determinacion: 0.4, sonrisa_leve: 0.3 } },
      ],
      gaze: [
        // Corriendo mira hacia delante (banqueta), no a Daniel
        { a: 0, b: A - 1.4, target: () => [E0.x + 3, 1.45, E0.z + 0.2] },
        { a: tB0 + 0.6, b: total + 1, target: () => [12, 1.45, 0.7] },
      ],
    },
    D: {
      actions: [
        { id: 'mirar_telefono', startSec: -3, endSec: 2.35 },
        { id: 'guardar_telefono', startSec: 2.2, endSec: 3.3 },
        { id: 'nuca', startSec: L('cafe').start + 0.2, endSec: L('cafe').end + 0.4, hand: 'L', intensity: 0.8 },
        { id: 'risa', startSec: L('siete').end - 0.4, endSec: L('siete').end + 0.8, intensity: 0.6 },
        // Saluda cuando ella ya pasó frente a él (el brazo no la cruza)
        { id: 'saludar', startSec: tB0 + 1.0, endSec: tB0 + 3.2, hand: 'R', intensity: 0.9 },
      ],
      expr: [
        { a: 0, b: 2.4, blend: { concentracion: 0.3, cansancio: 0.25 } },
        { a: 2.3, b: L('temprano').end + 0.3, blend: { sorpresa: 0.45, sonrisa: 0.35 } },
        { a: L('cinco').start, b: L('cinco').end + 0.2, blend: { escucha: 0.4, asombro: 0.2 } },
        { a: L('cafe').start, b: L('cafe').end + 0.3, blend: { verguenza: 0.3, sonrisa: 0.4 } },
        { a: L('siete').start, b: L('siete').end + 0.3, blend: { sorpresa: 0.3, sonrisa: 0.3 } },
        { a: L('concafe').start, b: L('concafe').end + 0.4, blend: { sonrisa: 0.55, alegria: 0.2 } },
        { a: L('trato').start, b: total, blend: { sonrisa: 0.5, afecto: 0.2 } },
      ],
      gaze: [],
    },
  };
  planCache.set(lines, plan);
  return plan;
}

/** Raíz de Elena en el instante t (llegada, plática, salida). */
export function carreraElenaRoot(t: number, tB0: number): SceneRoot {
  return t >= tB0 ? departRoot(t, tB0) : approachRoot(t);
}

/** Daniel: quieto; el cuerpo gira poco (sin pasos) y la cabeza/mirada sigue a Elena. */
function danielRoot(t: number, elena: SceneRoot): SceneRoot {
  const phoneYaw = -0.55;
  const track = yawTowards(D0, elena) + OPEN_STANCE;
  const clamped = Math.max(-1.35, Math.min(0.6, track));
  return { x: D0.x, z: D0.z, yaw: lerpAngle(phoneYaw, clamped, smoothUnit((t - 2.0) / 1.1)) };
}

const ELENA_TEMPERAMENT: ConversationTemperament = { energy: 0.62, nervousness: 0.06, warmth: 0.86, gestureScale: 0.66, dominant: 'R' };

export function evaluateCarreraBanquetaScene(params: {
  timeSec: number;
  project: Frecuencia404Project;
  elenaProps: HumanComputedProportions;
  danielProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedFrecuencia404Scene {
  const entries = params.scheduledDialogues ?? [];
  const lines = resolveCarreraLineTimes(entries);
  const plan = buildPlan(lines);
  const total = Math.max(params.effectiveDurationSec ?? 0, plan.total);
  const t = Math.max(0, Math.min(total, params.timeSec));
  const A = CARRERA_ARRIVE_SEC;

  const eRoot = carreraElenaRoot(t, plan.tB0);
  const dRoot = danielRoot(t, carreraElenaRoot(Math.max(0, t - 0.35), plan.tB0));
  const eEye = actorEyeWorld(eRoot, params.elenaProps);
  const dEye = actorEyeWorld(dRoot, params.danielProps);

  // Locomoción de Elena (pie plantado, régimen por velocidad real)
  let locomotion = null as Parameters<typeof evaluateSceneActor>[0]['locomotion'];
  if (t < A + 0.3) {
    const pos = (tt: number) => {
      const r = approachRoot(tt);
      return [r.x, r.z] as const;
    };
    locomotion = { mode: 'trotar', fields: plantedGaitFromRootPath(params.elenaProps, pos, ARRIVE_START_T, t, { phase0: 0 }) };
  } else if (t >= plan.tB0) {
    const pos = (tt: number) => {
      const r = departRoot(tt, plan.tB0);
      return [r.x, r.z] as const;
    };
    locomotion = { mode: 'trotar', fields: plantedGaitFromRootPath(params.elenaProps, pos, plan.tB0, t, { phase0: 0.8 }) };
  }
  // Agitación: máxima al llegar y se calma durante la plática; vuelve al correr
  const exertion = t < A ? 0.55 + 0.45 * smoothUnit((t - 1) / 2) : t < plan.tB0 ? Math.exp(-(t - A) / 7.5) : 0.5;

  const estimated = Object.values(lines).map((l) => ({ characterId: CAST[l.who].characterId, start: l.start, end: l.end }));
  const elenaEval = evaluateSceneActor({
    t,
    seed: 11,
    props: params.elenaProps,
    temperament: ELENA_TEMPERAMENT,
    characterId: CAST.E.characterId,
    partnerId: CAST.D.characterId,
    root: eRoot,
    partnerEye: dEye,
    entries,
    visemeMap: params.visemeMap ?? {},
    estimatedLines: estimated,
    actions: plan.E.actions,
    expressionBase: { sonrisa_leve: 0.2 },
    expressionCues: plan.E.expr,
    gazeCues: plan.E.gaze,
    blinkSlot: 3.6,
    doubleBlinkChance: 0.14,
    locomotion,
    exertion,
  });
  const danielEval = evaluateSceneActor({
    t,
    seed: 23,
    props: params.danielProps,
    temperament: CONVERSATION_TEMPERAMENTS.daniel_nervioso,
    characterId: CAST.D.characterId,
    partnerId: CAST.E.characterId,
    root: dRoot,
    partnerEye: eEye,
    entries,
    visemeMap: params.visemeMap ?? {},
    estimatedLines: estimated,
    actions: plan.D.actions,
    expressionBase: { sonrisa_leve: 0.15 },
    expressionCues: plan.D.expr,
    gazeCues: plan.D.gaze,
    blinkSlot: 2.7,
    doubleBlinkChance: 0.24,
    expressiveness: 0.9,
  });

  // Cámara
  let shot = plan.shots[0]!;
  for (const s of plan.shots) if (t >= s.start) shot = s;
  const u = smoothUnit((t - shot.start) / Math.max(0.5, shot.end - shot.start));
  const cam = cameraFor(shot.kind, u, eRoot, eEye, dEye);
  const fadeIn = 1 - smoothUnit(t / 0.7);
  const fadeOut = smoothUnit((t - plan.fade[0]) / (plan.fade[1] - plan.fade[0]));

  let activeSubtitle: EvaluatedFrecuencia404Scene['activeSubtitle'] = null;
  if (params.project.subtitlesEnabled) {
    if (entries.length) {
      const live = entries.find((en) => t >= en.startSec && t <= en.endSec + 0.25);
      if (live) activeSubtitle = { speaker: live.characterName, text: cleanDialogueDisplayText(live.text), characterId: live.characterId };
    } else {
      const l = Object.values(lines).find((x) => t >= x.start && t <= x.end + 0.25);
      const seed = l ? CARRERA_LINES.find((s) => s.key === l.key) : undefined;
      if (l && seed) activeSubtitle = { speaker: CAST[l.who].characterName, text: cleanDialogueDisplayText(seed.text), characterId: CAST[l.who].characterId };
    }
  }
  const elena = elenaEval.actor;
  const daniel = danielEval.actor;
  const speakingName = elena.speaking ? 'Elena' : daniel.speaking ? 'Daniel' : null;
  return {
    timeSec: t,
    act: { id: 'carrera_banqueta', label: 'Carrera en la banqueta', startSec: 0, endSec: total, musicPhaseLabel: 'Mañana activa' },
    shot: {
      id: `cb_${shot.kind}`,
      label: SHOT_LABEL[shot.kind],
      startSec: shot.start,
      endSec: shot.end,
      fromPos: cam.pos,
      toPos: cam.pos,
      fromTarget: cam.target,
      toTarget: cam.target,
      fov: cam.fov,
    },
    camera:
      params.project.cameraMode === 'libre_manual'
        ? { position: [0.4, 1.6, 3.2], target: [0.2, 1.1, -0.4], fov: 40, isManual: true }
        : { position: cam.pos, target: cam.target, fov: cam.fov, isManual: false },
    elena,
    daniel,
    entityCore: { active: false, speaking: false, energy: 0, colorHex: '#f59e0b', bars: [0, 0, 0, 0, 0, 0, 0, 0], ringRotationRad: 0 },
    activeSubtitle,
    activeEngines: {
      voice: Boolean(speakingName),
      musicPhase: 'Mañana activa',
      sfxActive: 'Exterior: brisa, aves, autos, pisadas de carrera',
      dialogueActor: speakingName,
      subtitles: params.project.subtitlesEnabled,
    },
    fadeToBlackAlpha: Math.max(fadeIn, fadeOut),
    setState: { doorOpen: 0 },
  };
}

function cameraFor(kind: ShotKind, u: number, e: SceneRoot, eEye: V3, dEye: V3): { pos: V3; target: V3; fov: number } {
  switch (kind) {
    case 'track_in': {
      // Lateral desde la calle, un poco por detrás: se ve el braceo, el vuelo y el apoyo
      const x = Math.max(-5.6, e.x);
      return { pos: [x - 0.7, 1.1, e.z + 3.3], target: [x + 0.45, 0.95, e.z - 0.1], fov: 42 };
    }
    case 'arrival_two':
      return { pos: [lerpNum(-0.35, 0.05, u), 1.45, lerpNum(3.25, 2.95, u)], target: [lerpNum(-0.4, 0.3, u), 1.08, -0.4], fov: 40 };
    case 'cu_elena':
      return { ...closeUpCamera(eEye, dEye, 1.08, 0.12 * u), fov: 30 };
    case 'cu_daniel':
      return { ...closeUpCamera(dEye, eEye, 1.12, 0.12 * u), fov: 30 };
    case 'ots_on_daniel':
      return { ...overShoulderCamera(dEye, eEye, 0.08 * u, 0.74), fov: 34 };
    case 'ots_on_elena':
      return { ...overShoulderCamera(eEye, dEye, 0.08 * u), fov: 34 };
    case 'two_medium': {
      const mid: V3 = [(eEye[0] + dEye[0]) / 2, (eEye[1] + dEye[1]) / 2, (eEye[2] + dEye[2]) / 2];
      const dist = 2.05 - 0.2 * u;
      return { pos: [mid[0] + 0.1, mid[1] + 0.08, mid[2] + dist], target: [mid[0], mid[1] - 0.2, mid[2]], fov: 38 };
    }
    case 'depart_two':
      return { pos: [lerpNum(0.4, 1.1, u), 1.45, 3.4], target: [lerpNum(0.4, e.x * 0.6 + 0.6, u), 1.05, lerpNum(-0.3, 0.1, u)], fov: 40 };
    case 'track_out':
    default: {
      // Acompaña a Elena y se detiene ANTES de la farola (x = 3.9, z = 2.3): el poste queda fuera de cuadro y ella
      // sale por la derecha
      const lead = Math.min(e.x, 2.2);
      return { pos: [lead - 0.9, 1.15, e.z + 3.3 - 0.2 * u], target: [lead + 0.4, 0.98, 0.2], fov: 42 };
    }
  }
}

/** Plan de tomas con los tiempos reales (bundle ANIMA / Centro de exportación). */
export function describeCarreraPlan(entries?: readonly ScheduledDialogueEntry[]): {
  total: number;
  /** Instante en que Elena arranca a correr de nuevo. */
  departSec: number;
  shots: { kind: string; label: string; start: number; end: number }[];
} {
  const plan = buildPlan(resolveCarreraLineTimes(entries));
  return { total: plan.total, departSec: plan.tB0, shots: plan.shots.map((s) => ({ kind: s.kind, label: SHOT_LABEL[s.kind], start: s.start, end: s.end })) };
}
