/**
 * ARCHIVO INSÓLITO — WEEKLY PRODUCTION 04/07 — «¿Sabías que puedes sentarte en una puta silla?»
 *
 * Proyecto editable (Cinematic Timeline 1.0): la producción se adapta al audio maestro, que nunca se recorta,
 * acelera ni modifica. Todos los tiempos salen de la medición real del archivo (`analyzeNarration`, ffmpeg → PCM,
 * frases/pausas/remates) y se pueden re-medir en el navegador sobre el audio decodificado.
 * Pistas: narración, música (Music Engine 2.0 propio, 15 %), efectos (motor de SFX propio), escenas A–E, acción de
 * Daniel, gestos, rostro, cámaras 9:16, gráficos científicos, subtítulos y transiciones.
 */
import type { ScoreMarker, ScoreSectionKind } from '../../audio/musicScore';
import type { ComposeSpec } from '../../audio/musicComposer';
import { alignTextToPhrases } from '../../audio/narrationAnalysis';
import { buildWordTimedSubtitles, type TimedWord } from '../shared/wordSubtitles';
import { SILLA_TRANSCRIPT_MODEL, SILLA_TRANSCRIPT_WORDS } from './sillaTranscript';
import type { SoundEffectId } from '../../audio/soundEngine';
import type { HumanGestureId, HumanMoodId } from '../../humanStudio/humanGestureLibrary';
import {
  addClip,
  addMarker,
  addTrack,
  clipsOfTrack,
  createClip,
  createTimelineProject,
  createTrack,
  type CinematicTimelineProject,
  type TimelineClip,
} from '../../editor/cinematicTimeline';

export const SILLA_PROJECT_ID = 'prod_silla_archivo_insolito_0407';
export const SILLA_AUDIO_URL = 'productions/silla/sentarte_en_una_puta_silla.mp3';
/** Duración exacta del MP3 maestro (ffprobe) — el video dura lo mismo: ni un cuadro de narración se pierde. */
export const SILLA_NARRATION_SEC = 36.284;
export const SILLA_MUSIC_GAIN = 0.15;
export const SILLA_MUSIC_GAIN_DB = 20 * Math.log10(SILLA_MUSIC_GAIN);

/** Frases medidas en el MP3 (s) con `scripts/silla/analyzeNarration.ts`. `punch` = frase corta tras pausa. */
export const SILLA_PHRASES: readonly { startSec: number; endSec: number; punch?: boolean; quiet?: boolean }[] = [
  { startSec: 0.12, endSec: 2.7 },
  { startSec: 3.26, endSec: 5.68 },
  { startSec: 6.16, endSec: 6.74, punch: true },
  { startSec: 6.94, endSec: 11.04 },
  { startSec: 11.4, endSec: 14.12 },
  { startSec: 14.42, endSec: 14.7, punch: true },
  { startSec: 14.94, endSec: 17.26 },
  { startSec: 17.74, endSec: 20.38 },
  { startSec: 20.6, endSec: 24.32 },
  { startSec: 24.72, endSec: 27.42 },
  { startSec: 28.02, endSec: 28.4, punch: true },
  { startSec: 28.58, endSec: 30.52 },
  { startSec: 30.94, endSec: 31.46, punch: true, quiet: true },
  { startSec: 31.66, endSec: 34.32 },
  { startSec: 34.6, endSec: 36.04 },
];

export type SillaSceneId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
/**
 * Escenas = la historia que CUENTA la narración (transcripción real con tiempos por palabra, `sillaTranscript.ts`).
 * Los cortes caen en las pausas medidas o en el inicio de la frase que cambia de idea.
 */
export const SILLA_SCENES: Record<SillaSceneId, { label: string; startSec: number; endSec: number }> = {
  A: { label: 'A · ¿Sabías que puedes sentarte…?', startSec: 0, endSec: 3.06 },
  B: { label: 'B · Primero, localiza la pinche silla', startSec: 3.06, endSec: 6.06 },
  C: { label: 'C · Flexiona las rodillas y deposita el culo', startSec: 6.06, endSec: 11.06 },
  D: { label: 'D · ¡Felicidades, cabrón!', startSec: 11.06, endSec: 14.14 },
  E: { label: 'E · ¿Y si no tienes una silla?', startSec: 14.14, endSec: 17.7 },
  F: { label: 'F · Una puta central hidroeléctrica', startSec: 17.7, endSec: 20.45 },
  G: { label: 'G · Electricidad y un brazo robótico', startSec: 20.45, endSec: 24.45 },
  H: { label: 'H · Millones de dólares', startSec: 24.45, endSec: 27.62 },
  I: { label: 'I · O siéntate en el pinche suelo', startSec: 27.62, endSec: 30.95 },
  J: { label: 'J · Ya empezaste a construir la presa', startSec: 30.95, endSec: SILLA_NARRATION_SEC },
};

export type V3 = [number, number, number];
export type CameraFollow = 'daniel_cabeza' | 'daniel_pecho' | 'daniel_pelvis' | 'silla' | 'cientificos';
export interface CameraKey {
  /** Posición (mundo) o, con `follow`, desplazamiento respecto al punto seguido. */
  pos: V3;
  target: V3;
  fov: number;
}
export interface CameraShotPayload {
  kind: 'camara';
  shot: string;
  from: CameraKey;
  to: CameraKey;
  ease: 'lineal' | 'suave' | 'entrada' | 'salida';
  follow?: CameraFollow;
  /** Órbita alrededor del objetivo (rad recorridos) — se suma a la interpolación. */
  orbitRad?: number;
  roll?: number;
  shake?: number;
  /** Profundidad de campo (0 = sin desenfoque) — en el exportador se usa como viñeta/foco. */
  focus?: number;
}
export interface SitActionPayload {
  kind: 'sentarse';
  turnSec: number;
  prepSec: number;
  descentSec: number;
  settleSec: number;
  /** Cruza las piernas (s relativos al inicio del clip). */
  crossAtSec?: number;
  /** Se levanta (s relativos); si falta, queda sentado. */
  standAtSec?: number;
  /** Dónde se sienta: la silla del set (por defecto) o el suelo (`FLOOR_SEAT_SPEC`). */
  furniture?: 'silla' | 'suelo';
  /** `actor` = donde está parado (sin paso-pivote, `turnSec: 0`); si falta, la colocación de la silla. */
  placement?: 'actor' | { position: V3; rotY: number };
}
/** Marca de posición de un actor (bloqueo): manda sobre la acción mientras dura. Cambia solo en los cortes. */
export interface MarkPayload {
  kind: 'marca';
  actor: 'daniel' | 'cientifica' | 'cientifico';
  pos: V3;
  yaw: number;
}
export type SillaPropId = 'silla_desaparece' | 'presa' | 'electricidad' | 'brazo_robot' | 'confeti' | 'dinero' | 'casco_martillo';
/** Utilería animada: su estado sale del tiempo local del clip (ver `evaluateSillaProps`). */
export interface PropPayload {
  kind: 'utileria';
  prop: SillaPropId;
}
export interface GesturePayload {
  kind: 'gesto';
  actor: 'daniel' | 'cientifica' | 'cientifico';
  gesture: HumanGestureId;
  /** Objetivo de «señalar» (mundo). */
  target?: V3;
}
export interface MoodPayload {
  kind: 'rostro';
  actor: 'daniel' | 'cientifica' | 'cientifico';
  mood: HumanMoodId;
  /** Mirar a cámara (rompe la cuarta pared) en vez de al punto de interés. */
  lookAtCamera?: boolean;
  intensity?: number;
}
export type SillaGraphicType =
  | 'expediente'
  | 'titulo'
  | 'medidas'
  | 'escaneo'
  | 'articulaciones'
  | 'centro_masa'
  | 'trayectoria_cm'
  | 'musculos'
  | 'fuerzas'
  | 'distancia_asiento'
  | 'camara_lenta'
  | 'contacto'
  | 'cierre'
  | 'objetivo'
  | 'felicidades'
  | 'logro'
  | 'pregunta'
  | 'etiqueta'
  | 'contador'
  | 'costo';
export interface GraphicPayload {
  kind: 'grafico';
  type: SillaGraphicType;
  title?: string;
  subtitle?: string;
  /** Punto del mundo al que apunta (retícula, etiqueta). */
  anchor?: V3;
  /** Valor final (contador). */
  value?: number;
}
export interface ScenePayload {
  kind: 'escena';
  scene: SillaSceneId;
}
export interface SubtitlePayload {
  kind: 'subtitulo';
  /** Texto exacto de la narración (lo aporta el usuario; nunca se inventa). Vacío = pendiente. */
  text: string;
  /** Palabras destacadas en amarillo (minúsculas, sin signos). */
  keywords: string[];
  phraseIndex: number;
  words?: { word: string; startSec: number; endSec: number }[];
}
export interface TransitionPayload {
  kind: 'transicion';
  type: 'flash' | 'barrido' | 'iris' | 'fundido_negro';
}
export interface SfxPayload {
  kind: 'sfx';
  id: SoundEffectId;
  durationSec?: number;
  pitch?: number;
  intensity?: number;
  variantSeed?: number;
  resonance?: number;
  depthSub?: number;
  distanceMeters?: number;
  reverbWet?: number;
}
export interface AudioPayload {
  kind: 'audio';
}

/** Clave estable del audio de un efecto (dos clips con los mismos parámetros comparten la síntesis). */
export function sfxSourceKey(p: SfxPayload): string {
  const { kind: _k, ...rest } = p;
  return 'sfx:' + JSON.stringify(Object.keys(rest).sort().map((k) => [k, (rest as Record<string, unknown>)[k]]));
}

// ───────────────────────────── música ─────────────────────────────

/** Partitura: cada sección sigue un tramo de la historia; los golpes caen en las pausas medidas de la voz. */
export function sillaMusicSpec(seed = 404): ComposeSpec {
  const sections: { kind: ScoreSectionKind; startSec: number; endSec: number; intensity?: number; label?: string }[] = [
    { kind: 'apertura', startSec: 0, endSec: 6.06, intensity: 0.45, label: 'Apertura · ¿sabías que…? / localiza la silla' },
    { kind: 'desarrollo', startSec: 6.06, endSec: 11.06, intensity: 0.55, label: 'Desarrollo · flexiona y deposita (con cuidado)' },
    { kind: 'climax', startSec: 11.06, endSec: 14.14, intensity: 0.8, label: 'Celebración · ¡felicidades!' },
    { kind: 'pausa', startSec: 14.14, endSec: 17.7, intensity: 0.3, label: 'Pausa · ¿y si no hay silla?' },
    { kind: 'climax', startSec: 17.7, endSec: 27.62, intensity: 0.95, label: 'Clímax · presa, electricidad, brazo robótico, millones' },
    { kind: 'pausa', startSec: 27.62, endSec: 31.5, intensity: 0.3, label: 'Desinfle · el pinche suelo (y el «Pero…» suave)' },
    { kind: 'cierre', startSec: 31.5, endSec: SILLA_NARRATION_SEC + 0.6, intensity: 0.55, label: 'Cierre · la presa (por andar haciendo mamadas)' },
  ];
  const markers: ScoreMarker[] = [
    { id: 'm_objetivo', kind: 'golpe', sec: 5.72, label: 'Objetivo localizado (pausa tras «silla»)', intensity: 0.8 },
    { id: 'm_contacto', kind: 'golpe', sec: SILLA_CONTACT_SEC, label: 'El culo toca el asiento (pausa 11,04–11,40)', intensity: 1 },
    { id: 'm_sil1', kind: 'silencio', sec: 14.2, label: 'Silencio para «Pero…»' },
    { id: 'm_puf', kind: 'golpe', sec: SILLA_VANISH_SEC, label: '¡Puf! La silla desaparece (pausa 17,26–17,74)', intensity: 0.7 },
    { id: 'm_obra', kind: 'retoma', sec: 17.7, label: 'Arranca la obra absurda' },
    { id: 'm_cresc', kind: 'crescendo', sec: 21.9, label: 'Crescendo · el brazo robótico construye' },
    { id: 'm_caja1', kind: 'golpe', sec: 24.42, label: '«Ka-ching» (pausa 24,32–24,72)', intensity: 0.9 },
    { id: 'm_caja2', kind: 'golpe', sec: 27.46, label: 'Segundo «ka-ching» (pausa 27,42–28,02)', intensity: 0.8 },
    { id: 'm_suelo', kind: 'golpe', sec: SILLA_FLOOR_CONTACT_SEC, label: 'Sentón en el suelo (pausa 30,52–30,94)', intensity: 0.9 },
    { id: 'm_sil2', kind: 'silencio', sec: 30.9, label: 'Silencio para el «Pero…» suave' },
    { id: 'm_ret2', kind: 'retoma', sec: 31.5, label: 'Retoma · la presa' },
    { id: 'm_remate', kind: 'remate', sec: 36.06, label: 'Remate final (martillazo tras «mamadas»)', intensity: 0.9 },
  ];
  return { styleId: 'documental_cientifico', seed, durationSec: SILLA_NARRATION_SEC + 0.6, name: 'Sentarse: guía para pendejos (OST)', sections, markers };
}

// ───────────────────────────── geometría de la escena ─────────────────────────────

/** La silla de madera de la biblioteca, sobre la tarima del laboratorio. */
export const SILLA_STAGE_Y = 0.12;
export const SILLA_PLACEMENT = { id: 'silla_madera' as const, position: [0, SILLA_STAGE_Y, 0] as V3, rotY: 0 };
/** Utilería del tramo «central hidroeléctrica»: la presa detrás de la tarima, el brazo y la silla nueva sobre ella. */
export const SILLA_DAM = { position: [0, 0, -2.35] as V3, rotY: 0, width: 2.2, height: 1.0, reservoirDepth: 1.0 };
export const SILLA_ARM = { position: [-0.85, SILLA_STAGE_Y, -0.85] as V3 };
export const SILLA_NEW_CHAIR = { id: 'silla_madera' as const, position: [-0.74, SILLA_STAGE_Y, -0.06] as V3, rotY: 0 };
/** Línea eléctrica: casa de máquinas → suelo → sube a la tarima → base del brazo (mundo). */
export const SILLA_CABLE: readonly V3[] = [
  [-0.47, 0.46, -1.7],
  [-0.5, 0.3, -1.56],
  [-0.56, 0.012, -1.46],
  [-0.72, 0.012, -1.38],
  [-0.77, 0.13, -1.22],
  [-0.81, 0.128, -1.05],
  [-0.85, 0.128, -0.95],
];
const face = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
/** Bloqueo de los científicos por tramo (cambian de marca solo en los cortes). */
export const SILLA_SCIENTISTS = {
  cientifica: { pos: [-1.45, 0, -0.55] as V3, yaw: Math.atan2(1.45, 0.55) },
  cientifico: { pos: [1.45, 0, -0.7] as V3, yaw: Math.atan2(-1.45, 0.7) },
};
export const SILLA_SCIENTISTS_OBRA = {
  fromSec: 17.7,
  cientifica: { pos: [-1.65, 0, 0.55] as V3, yaw: face([-1.65, 0, 0.55], [-0.4, 0, -1.3]) },
  cientifico: { pos: [1.6, 0, 0.35] as V3, yaw: face([1.6, 0, 0.35], [0, 0, -1.4]) },
};
export const SILLA_SCIENTISTS_PRESA = {
  fromSec: 30.95,
  cientifica: { pos: [0.08, 0, -1.15] as V3, yaw: 0.2 },
  cientifico: { pos: [1.02, 0, -1.18] as V3, yaw: -0.2 },
};
/** Daniel durante la obra (presa → brazo → millones): de pie en la tarima, mirando hacia la silla nueva y la presa. */
export const SILLA_DANIEL_OBRA = { pos: [0.55, SILLA_STAGE_Y, -0.25] as V3, yaw: -Math.PI / 2 };
/** Daniel construyendo la presa: frente a la cortina, martillando la corona. */
export const SILLA_DANIEL_PRESA = { pos: [0.55, 0, -1.71] as V3, yaw: Math.PI };

/**
 * Sentarse en la silla, sincronizado con las palabras: «Después» (6,06) paso-pivote → «flexiona las rodillas»
 * (6,92–7,96) preparación → «deposita cuidadosamente» bajada lenta de 3,6 s → primer roce con «culo» (≈10,1) →
 * peso en el asiento en la pausa medida 11,04–11,40 (11,06). Se levanta en la pausa tras «sentarte» (14,14).
 */
export const SILLA_SIT_START = 6.06;
export const SILLA_SIT: SitActionPayload = { kind: 'sentarse', turnSec: 0.9, prepSec: 0.55, descentSec: 3.6, settleSec: 0.8, standAtSec: 14.14 - 6.06, furniture: 'silla' };
export const SILLA_CONTACT_SEC = 11.06;
/** «O puedes sentarte en el pinche suelo»: se sienta donde está; el sentón cae en la pausa medida 30,52–30,94. */
export const SILLA_FLOOR_START = 28.3;
export const SILLA_FLOOR_SIT: SitActionPayload = { kind: 'sentarse', turnSec: 0, prepSec: 0.4, descentSec: 1.89, settleSec: 0.6, furniture: 'suelo', placement: 'actor' };
export const SILLA_FLOOR_CONTACT_SEC = 30.56;
/** La silla se esfuma justo al terminar «…si no tienes una silla?» (pausa medida 17,26–17,74). */
export const SILLA_VANISH_SEC = 17.3;
export const SILLA_CLAP = { sfxStart: 11.9, rateA: 3.2, rateB: 2.9 };
/** Martillo: 1,8 golpes/s desde 31,18 s (el último golpe cae en 36,06, tras la voz); el golpe cae en local (k + 0,78)/1,8 (`MARTILLAR_STRIKE_PHASE`). */
export const SILLA_HAMMER = { start: 31.18, rate: 1.8, phase: 0.78 };

// ───────────────────────────── proyecto ─────────────────────────────

const cam = (pos: V3, target: V3, fov: number): CameraKey => ({ pos, target, fov });

export function createSillaProject(opts: { musicDurationSec?: number } = {}): CinematicTimelineProject {
  let p = createTimelineProject({
    id: SILLA_PROJECT_ID,
    title: '¿Sabías que puedes sentarte en una puta silla? — Archivo Insólito 04/07',
    durationSec: SILLA_NARRATION_SEC,
    fps: 30,
    width: 1080,
    height: 1920,
    meta: { productionId: 'silla_archivo_insolito', musicSpec: sillaMusicSpec(), narrationUrl: SILLA_AUDIO_URL, cast: ['daniel', 'cientifica', 'cientifico'], transcript: SILLA_TRANSCRIPT_MODEL },
  });
  const tracks: [string, Parameters<typeof createTrack>[1], string, Partial<Parameters<typeof createTrack>[3]>?][] = [
    ['narracion', 'narracion', 'Narración (audio maestro)'],
    // 15 % nominal; bajo la voz cede 4 dB más (compresión lateral) para que las colas de los golpes no tapen los remates
    ['musica', 'musica', 'Música · Sentarse: guía para pendejos', { gainDb: SILLA_MUSIC_GAIN_DB, duck: { keyTrackId: 'narracion', depthDb: 4, thresholdDb: -36, attackSec: 0.03, releaseSec: 0.45 } }],
    ['sfx', 'sfx', 'Efectos · foley y gags', { gainDb: -3, duck: { keyTrackId: 'narracion', depthDb: 10, thresholdDb: -38, attackSec: 0.015, releaseSec: 0.22 } }],
    ['sfx_amb', 'sfx', 'Efectos · ambiente', { gainDb: -10, duck: { keyTrackId: 'narracion', depthDb: 6, thresholdDb: -38, attackSec: 0.05, releaseSec: 0.4 } }],
    ['escenas', 'escena', 'Escenas 3D'],
    ['accion', 'animacion', 'Daniel · acción (sentarse en la silla / en el suelo)'],
    ['bloqueo', 'utileria', 'Bloqueo · marcas de posición'],
    ['utileria', 'utileria', 'Utilería animada'],
    ['gestos', 'animacion', 'Gestos'],
    ['rostro', 'animacion', 'Rostro y miradas'],
    ['camara', 'camara', 'Cámara 9:16'],
    ['graficos', 'graficos', 'Gráficos'],
    ['subtitulos', 'subtitulos', 'Subtítulos (transcripción real)'],
    ['transiciones', 'transicion', 'Transiciones'],
  ];
  for (const [id, kind, label, o] of tracks) p = addTrack(p, createTrack(id, kind, label, o ?? {}));
  let n = 0;
  const add = <P>(trackId: string, label: string, startSec: number, durationSec: number, payload: P, extra: Partial<TimelineClip> = {}) => {
    p = addClip(p, createClip({ id: `${trackId}_${++n}`, trackId, label, startSec, durationSec, payload: payload as unknown as Record<string, unknown>, ...extra }));
  };
  const END = SILLA_NARRATION_SEC;

  // audio
  add<AudioPayload>('narracion', 'Narración maestra', 0, END, { kind: 'audio' }, { sourceId: 'narracion', sourceDurationSec: END });
  const mus = opts.musicDurationSec ?? END + 0.6;
  add<AudioPayload>('musica', 'OST · Sentarse: guía para pendejos', 0, END, { kind: 'audio' }, { sourceId: 'musica', sourceDurationSec: mus, fadeOutSec: 0.15 });

  // escenas
  for (const id of Object.keys(SILLA_SCENES) as SillaSceneId[]) {
    const s = SILLA_SCENES[id];
    add<ScenePayload>('escenas', s.label, s.startSec, s.endSec - s.startSec, { kind: 'escena', scene: id });
  }

  // acciones de Daniel: sentarse en la silla (y levantarse) · sentarse en el suelo
  add<SitActionPayload>('accion', 'Sentarse en la silla (pivote, bajada lenta, acomodo) y levantarse', SILLA_SIT_START, 17.7 - SILLA_SIT_START, SILLA_SIT);
  add<SitActionPayload>('accion', 'Sentarse en el pinche suelo', SILLA_FLOOR_START, 30.95 - SILLA_FLOOR_START, SILLA_FLOOR_SIT);

  // bloqueo (marcas por tramo; cambian en los cortes)
  const B = (actor: MarkPayload['actor'], s: number, e: number, m: { pos: V3; yaw: number }, label: string) =>
    add<MarkPayload>('bloqueo', `${actor} · ${label}`, s, e - s, { kind: 'marca', actor, pos: m.pos, yaw: m.yaw });
  B('cientifica', 0, 17.7, SILLA_SCIENTISTS.cientifica, 'junto a la tarima');
  B('cientifico', 0, 17.7, SILLA_SCIENTISTS.cientifico, 'junto a la tarima');
  // en J1 siguen donde estaban (fuera del eje de cámara); tras el corte a J2 aparecen frente a la presa
  B('cientifica', 17.7, 33.2, SILLA_SCIENTISTS_OBRA.cientifica, 'mirando la obra');
  B('cientifico', 17.7, 33.2, SILLA_SCIENTISTS_OBRA.cientifico, 'mirando la obra');
  B('cientifica', 33.2, END, SILLA_SCIENTISTS_PRESA.cientifica, 'frente a la presa');
  B('cientifico', 33.2, END, SILLA_SCIENTISTS_PRESA.cientifico, 'frente a la presa');
  B('daniel', 17.7, 27.62, SILLA_DANIEL_OBRA, 'mirando la obra');
  B('daniel', 30.95, END, SILLA_DANIEL_PRESA, 'construyendo la presa');

  // utilería animada
  const U = (prop: SillaPropId, s: number, e: number, label: string) => add<PropPayload>('utileria', label, s, e - s, { kind: 'utileria', prop });
  U('confeti', 11.12, 14.6, 'Confeti (¡felicidades!)');
  U('silla_desaparece', SILLA_VANISH_SEC, END, '¡Puf! La silla desaparece');
  U('presa', 17.9, END, 'Central hidroeléctrica (emerge del suelo)');
  U('electricidad', 20.42, END, 'Electricidad por la línea');
  U('brazo_robot', 21.9, END, 'Brazo robótico: aparece y construye una silla');
  U('dinero', 24.5, 30.95, 'Lluvia de billetes');
  U('casco_martillo', 30.95, END, 'Casco y martillo de Daniel');

  // gestos (Daniel y científicos) — sobre las palabras
  const G = (actor: GesturePayload['actor'], gesture: HumanGestureId, s: number, d: number, target?: V3) =>
    add<GesturePayload>('gestos', `${actor} · ${gesture}`, s, d, { kind: 'gesto', actor, gesture, target });
  const CHAIR: V3 = [0, 0.6, 0];
  G('daniel', 'senalar', 1.7, 1.35, CHAIR); // «…en una puta silla?»
  G('daniel', 'buscar', 3.2, 1.8); // «Primero, localiza…»
  G('daniel', 'senalar', 5.02, 1.0, CHAIR); // «…la pinche silla»
  G('daniel', 'celebrar', 11.85, 1.95); // «¡Felicidades, cabrón!» (sentado)
  G('cientifica', 'aplaudir', SILLA_CLAP.sfxStart - 0.5 / SILLA_CLAP.rateA, 2.2);
  G('cientifico', 'aplaudir', SILLA_CLAP.sfxStart + 0.07 - 0.5 / SILLA_CLAP.rateB, 2.1);
  G('daniel', 'sorpresa', SILLA_VANISH_SEC, 1.2); // ¡puf!
  G('cientifica', 'senalar', 18.7, 1.7, [0, 1.0, -2.35]); // la presa
  G('daniel', 'observar', 20.6, 3.0);
  G('cientifico', 'observar', 20.7, 3.4);
  G('daniel', 'sorpresa', 24.7, 1.4); // «millones…»
  G('cientifica', 'sorpresa', 24.75, 1.6);
  G('cientifico', 'sorpresa', 24.8, 1.6);
  G('daniel', 'confusion', 26.15, 1.4);
  G('daniel', 'martillar', SILLA_HAMMER.start, END - SILLA_HAMMER.start);
  // palmadas dentro de J2 (el plano que los encuadra)
  G('cientifica', 'palmada_frente', 33.3, 3.0);
  G('cientifico', 'palmada_frente', 33.55, 2.75);

  // rostro (sin lip-sync: el narrador es externo)
  const F = (actor: MoodPayload['actor'], mood: HumanMoodId, s: number, d: number, lookAtCamera = false, intensity = 1) =>
    add<MoodPayload>('rostro', `${actor} · ${mood}${lookAtCamera ? ' · a cámara' : ''}`, s, d, { kind: 'rostro', actor, mood, lookAtCamera, intensity });
  F('daniel', 'curiosidad', 0, 3.15, true);
  F('daniel', 'concentracion', 3.1, 1.95);
  F('daniel', 'sorpresa', 5.0, 1.1);
  F('daniel', 'concentracion', 6.05, 4.95);
  F('daniel', 'satisfaccion', 10.95, 1.0);
  F('daniel', 'orgullo_exagerado', 11.9, 2.1, true);
  F('daniel', 'curiosidad', 14.0, 3.15, true);
  F('daniel', 'sorpresa', SILLA_VANISH_SEC, 1.4);
  F('daniel', 'confusion', 18.5, 2.0, true);
  F('daniel', 'curiosidad', 20.45, 4.1);
  F('daniel', 'sorpresa', 24.5, 1.7);
  F('daniel', 'confusion', 26.15, 1.5);
  F('daniel', 'satisfaccion', 27.62, 1.8);
  F('daniel', 'orgullo_exagerado', 29.4, 1.6, true);
  F('daniel', 'concentracion', 30.95, 4.35);
  F('daniel', 'orgullo_exagerado', 35.3, END - 35.3, true);
  for (const a of ['cientifica', 'cientifico'] as const) {
    F(a, a === 'cientifica' ? 'concentracion' : 'curiosidad', 0, 11.0);
    F(a, 'satisfaccion', 11.0, 3.0);
    F(a, 'curiosidad', 14.0, 3.65);
    F(a, 'sorpresa', 17.7, 2.9);
    F(a, 'curiosidad', 20.5, 4.0);
    F(a, 'sorpresa', 24.5, 3.1);
    F(a, 'confusion', 27.62, 3.33);
    F(a, 'fastidio', 30.95, END - 30.95);
  }

  // cámaras 9:16 (mundo: silla en el origen mirando a +Z; Daniel empieza delante de ella, mirándola)
  const C = (shot: string, s: number, e: number, from: CameraKey, to: CameraKey, x: Partial<CameraShotPayload> = {}) =>
    add<CameraShotPayload>('camara', shot, s, e - s, { kind: 'camara', shot, from, to, ease: 'suave', ...x });
  C('A1 · ¿Sabías que…? (Daniel a cámara, la silla delante)', 0, 3.06, cam([-0.95, 1.6, -1.95], [0, 1.25, 0.6], 44), cam([-0.8, 1.55, -1.7], [0, 1.3, 0.6], 40));
  C('B1 · Localiza (busca a los lados)', 3.06, 5.0, cam([0.35, 1.3, -1.95], [0, 1.3, 0.7], 46), cam([0.3, 1.3, -1.8], [0, 1.3, 0.7], 44), { ease: 'lineal' });
  C('B2 · ¡La pinche silla! (objetivo fijado)', 5.0, 6.06, cam([0.9, 2.2, -0.9], [0, 0.45, 0.05], 40), cam([0.6, 1.7, -0.6], [0, 0.45, 0.05], 34), { ease: 'salida', shake: 0.2 });
  C('C1 · Después… (paso-pivote)', 6.06, 6.96, cam([2.1, 1.35, 1.9], [0, 0.95, 0.4], 40), cam([1.9, 1.25, 1.75], [0, 0.9, 0.4], 38));
  C('C2 · Flexiona las rodillas (perfil)', 6.96, 8.26, cam([3.2, 1.15, 0.55], [0, 1.05, 0.45], 41), cam([3.0, 1.1, 0.5], [0, 1.0, 0.4], 40), { ease: 'lineal' });
  C('C3 · Deposita cuidadosamente (asiento en primer término)', 8.26, 10.0, cam([0.9, 0.42, -0.5], [0, 0.62, 0.25], 40), cam([0.8, 0.4, -0.45], [0, 0.55, 0.25], 38), { ease: 'lineal' });
  C('C4 · …el culo sobre ella', 10.0, SILLA_CONTACT_SEC, cam([1.25, 0.08, 0.2], [0, -0.04, 0], 36), cam([1.1, 0.06, 0.18], [0, -0.05, 0], 34), { follow: 'daniel_pelvis', ease: 'lineal' });
  C('D1 · ¡Contacto! ¡Felicidades! (general frontal)', SILLA_CONTACT_SEC, 12.6, cam([0, 1.25, 2.7], [0, 0.9, 0.1], 42), cam([0, 1.2, 2.5], [0, 0.9, 0.1], 41), { shake: 0.5, ease: 'salida' });
  C('D2 · Acabas de sentarte (órbita con aplausos)', 12.6, 14.14, cam([1.9, 1.2, 1.9], [0, 0.85, 0], 42), cam([1.9, 1.2, 1.9], [0, 0.85, 0], 42), { orbitRad: -0.45, ease: 'lineal' });
  C('E1 · Pero, ¿qué chingados pasa…? (se levanta)', 14.14, 16.4, cam([0.7, 1.45, 3.2], [0, 1.05, 0.3], 42), cam([0.6, 1.4, 3.0], [0, 1.05, 0.35], 41));
  C('E2 · …si no tienes una silla? ¡Puf!', 16.4, 17.7, cam([1.7, 1.8, 1.9], [0, 0.55, -0.1], 40), cam([1.55, 1.7, 1.75], [0, 0.55, -0.1], 38));
  C('F1 · Una puta central hidroeléctrica (emerge, 3/4 alto)', 17.7, 19.55, cam([-1.3, 2.3, 1.3], [-0.05, 0.45, -2.35], 44), cam([-1.15, 2.15, 1.0], [-0.05, 0.5, -2.35], 42), { ease: 'lineal' });
  C('F2 · Daniel: ¿una presa? (a cámara)', 19.55, 20.45, cam([-0.95, 1.65, -0.5], [0.55, 1.6, -0.25], 40), cam([-0.85, 1.63, -0.48], [0.55, 1.6, -0.25], 38));
  C('G1 · Generar electricidad (turbina y línea)', 20.45, 21.85, cam([0.6, 1.1, -0.6], [-0.6, 0.35, -1.7], 42), cam([0.5, 1.05, -0.7], [-0.6, 0.35, -1.7], 40), { ease: 'lineal' });
  C('G2 · Fabricar un brazo robótico', 21.85, 23.4, cam([0.2, 1.2, 0.5], [-0.85, 0.65, -0.85], 40), cam([0.15, 1.15, 0.42], [-0.85, 0.65, -0.85], 38), { ease: 'lineal' });
  C('G3 · …que construya una (silla nueva y brazo)', 23.4, 24.45, cam([-0.1, 1.2, 1.75], [-0.72, 0.5, -0.2], 40), cam([-0.15, 1.15, 1.6], [-0.72, 0.5, -0.2], 39));
  C('H1 · Millones de dólares (lluvia de billetes)', 24.45, 27.7, cam([-0.1, 1.7, 3.4], [-0.1, 0.95, -0.3], 46), cam([-0.1, 1.6, 3.0], [-0.1, 0.95, -0.3], 44), { ease: 'lineal' });
  C('I1 · O puedes sentarte…', 27.7, 29.4, cam([0.35, 1.4, 3.1], [0, 1.1, 0.4], 44), cam([0.3, 1.3, 2.8], [0, 1.0, 0.4], 42));
  C('I2 · …en el pinche suelo (junto a la silla nueva)', 29.4, 30.95, cam([0.6, 0.9, 2.6], [-0.3, 0.55, 0.25], 42), cam([0.55, 0.85, 2.4], [-0.3, 0.55, 0.25], 41), { ease: 'lineal' });
  C('J1 · Pero seguramente ya empezaste a construir la presa', 30.95, 33.2, cam([2.3, 1.55, 0.1], [0.4, 0.95, -1.9], 46), cam([2.15, 1.5, -0.05], [0.4, 0.95, -1.9], 45), { ease: 'lineal' });
  C('J2 · Los científicos: palmada en la frente', 33.2, 34.6, cam([0.55, 1.45, 1.9], [0.55, 1.15, -1.35], 46), cam([0.55, 1.43, 1.7], [0.55, 1.15, -1.35], 45));
  C('J3 · …por andar haciendo mamadas (final, se abre)', 34.6, END, cam([0.55, 1.6, 2.2], [0.55, 1.1, -1.5], 46), cam([0.55, 2.0, 2.8], [0.55, 0.95, -1.6], 48));

  // gráficos
  const GR = (type: SillaGraphicType, s: number, d: number, title?: string, subtitle?: string, extra: Partial<GraphicPayload> = {}) =>
    add<GraphicPayload>('graficos', `${type}${title ? ` · ${title}` : ''}`, s, d, { kind: 'grafico', type, title, subtitle, ...extra });
  GR('titulo', 0.2, 2.75, 'ARCHIVO INSÓLITO', 'Expedientes que la ciencia no quería abrir');
  GR('objetivo', 4.62, 1.42, 'OBJETIVO LOCALIZADO', 'SILLA · 1 unidad', { anchor: [0, 0.6, 0] });
  GR('articulaciones', 6.92, 1.34, 'Flexiona las rodillas', 'cadera · rodilla · tobillo');
  GR('camara_lenta', 8.26, 2.7, 'CUIDADOSAMENTE');
  GR('distancia_asiento', 8.6, 2.36, 'Distancia culo–asiento');
  GR('contacto', SILLA_CONTACT_SEC, 11.42 - SILLA_CONTACT_SEC, 'CONTACTO CONFIRMADO');
  GR('felicidades', 11.42, 1.45, '¡FELICIDADES!', 'cabrón');
  GR('logro', 12.85, 1.3, 'LOGRO DESBLOQUEADO', 'Sentarse · nivel 1');
  GR('pregunta', SILLA_VANISH_SEC, 17.7 - SILLA_VANISH_SEC, '¿SIN SILLA?');
  GR('etiqueta', 18.75, 0.8, 'CENTRAL HIDROELÉCTRICA', 'escala 1:200', { anchor: [0.4, 1.12, -2.35] });
  GR('etiqueta', 20.95, 0.9, 'ELECTRICIDAD', '⚡ 2,4 MW', { anchor: [-0.47, 0.5, -1.7] });
  GR('etiqueta', 22.35, 1.05, 'BRAZO ROBÓTICO', 'modelo «Hazlo tú»', { anchor: [-0.85, 1.05, -0.85] });
  GR('etiqueta', 23.45, 1.0, 'SILLA N.º 2', 'hecha por el robot', { anchor: [-0.74, 0.62, -0.06] });
  GR('contador', 24.62, 3.0, 'COSTO DEL PROYECTO', 'USD', { value: 7_350_000 });
  GR('costo', 30.56, 0.39, 'COSTO: $0', 'suelo incluido');
  GR('etiqueta', 31.3, 1.8, 'PRESA EN CONSTRUCCIÓN', 'avance: 0,01 %', { anchor: [0.2, 1.1, -2.35] });
  GR('cierre', 34.45, END - 34.45, 'EXPEDIENTE 04/07', 'RESUELTO: siéntate en el suelo');

  // transiciones
  const T = (type: TransitionPayload['type'], center: number, d: number) => add<TransitionPayload>('transiciones', type, Math.max(0, center - d / 2), d, { kind: 'transicion', type });
  T('flash', 5.0, 0.26);
  T('flash', SILLA_CONTACT_SEC, 0.3);
  T('flash', SILLA_VANISH_SEC, 0.24);
  T('barrido', 17.7, 0.45);
  T('barrido', 27.62, 0.45);
  T('barrido', 30.95, 0.45);

  // efectos (motor propio) — los fuertes caen en las pausas de la voz; bajo la voz solo efectos suaves y agachados
  const S = (label: string, s: number, payload: Omit<SfxPayload, 'kind'>, gainDb = 0, track = 'sfx') => {
    const pl: SfxPayload = { kind: 'sfx', ...payload };
    const dur = (pl.durationSec ?? 0.6) + (pl.reverbWet ? 0.38 : 0);
    add<SfxPayload>(track, label, s, dur, pl, { sourceId: sfxSourceKey(pl), sourceDurationSec: dur, gainDb });
  };
  S('Ambiente del laboratorio', 0, { id: 'ambiente_observatorio', durationSec: END, variantSeed: 3 }, -2, 'sfx_amb');
  S('Whoosh (objetivo)', 4.8, { id: 'whoosh_golpe', durationSec: 0.35, intensity: 0.6 }, -14);
  S('Bip de objetivo fijado', 4.9, { id: 'consola_beeps_scifi', durationSec: 0.5, intensity: 0.4 }, -24);
  S('Golpe sub-grave (objetivo)', 5.72, { id: 'golpe_subgrave_cine', durationSec: 0.42, intensity: 0.75 }, -10);
  // paso-pivote: pasos al final de cada medio giro (0.48/1.06 del giro de 1.1 s, escalados a 0.9 s)
  const k = SILLA_SIT.turnSec / 1.1;
  S('Paso (pivote 1)', SILLA_SIT_START + 0.48 * k, { id: 'paso_concreto', durationSec: 0.3, intensity: 0.55, variantSeed: 1 }, -12);
  S('Paso (pivote 2)', SILLA_SIT_START + 1.06 * k, { id: 'paso_concreto', durationSec: 0.3, intensity: 0.5, variantSeed: 2 }, -12);
  S('Ropa (bajada lenta)', 7.6, { id: 'ropa_chamarra', durationSec: 1.6, intensity: 0.4, variantSeed: 4 }, -18);
  S('Crujido de la silla (carga)', 11.05, { id: 'crujido_madera', durationSec: 0.42, intensity: 0.8 }, -10);
  S('Contacto culo-asiento', SILLA_CONTACT_SEC, { id: 'contacto_asiento', intensity: 0.95, durationSec: 0.3 }, -6);
  S('Golpe sub-grave (contacto)', SILLA_CONTACT_SEC, { id: 'golpe_subgrave_cine', durationSec: 0.32, intensity: 0.7, variantSeed: 2 }, -12);
  S('Confeti (lanzador 1)', 11.14, { id: 'confeti_popper', durationSec: 1.0, intensity: 0.8 }, -9);
  S('Confeti (lanzador 2)', 11.22, { id: 'confeti_popper', durationSec: 1.0, intensity: 0.7, variantSeed: 2, pitch: 1.1 }, -12);
  S('Aplausos de los científicos', SILLA_CLAP.sfxStart, { id: 'aplauso_pequeno', durationSec: 2.1, intensity: 0.55 }, -18);
  S('Logro desbloqueado', 12.66, { id: 'pop_burbuja_humor', intensity: 0.6, pitch: 1.2 }, -20);
  S('Ropa (levantarse)', 14.16, { id: 'ropa_chamarra', durationSec: 0.8, intensity: 0.45, variantSeed: 6 }, -16);
  S('Crujido (se levanta)', 14.2, { id: 'crujido_madera', durationSec: 0.4, intensity: 0.45, variantSeed: 3, pitch: 1.1 }, -16);
  S('¡Puf! (la silla desaparece)', SILLA_VANISH_SEC, { id: 'puf_desaparicion', durationSec: 0.5, intensity: 0.8 }, -8);
  S('Boing (¿sin silla?)', SILLA_VANISH_SEC + 0.1, { id: 'boing_comico', durationSec: 0.4, intensity: 0.5, pitch: 1.2 }, -16);
  S('Golpe sub-grave (arranca la obra)', 17.66, { id: 'golpe_subgrave_cine', durationSec: 0.4, intensity: 0.7, variantSeed: 3 }, -12);
  S('Retumbo de la presa que emerge', 17.9, { id: 'zumbido_maquinaria', durationSec: 2.0, intensity: 0.6, variantSeed: 5 }, -18);
  S('Agua del vertedero', 19.3, { id: 'corriente_agua', durationSec: END - 19.3, intensity: 0.5, variantSeed: 2 }, -14, 'sfx_amb');
  S('Chispa (electricidad)', 20.42, { id: 'chispa_electrica', durationSec: 0.3, intensity: 0.8 }, -8);
  S('Arco voltaico (turbina)', 20.95, { id: 'arco_voltaico', durationSec: 0.6, intensity: 0.4 }, -24);
  S('Pulso por la línea', 21.1, { id: 'pulso_energia_scifi', durationSec: 0.7, intensity: 0.4 }, -22);
  S('Escáner (el brazo se materializa)', 21.9, { id: 'escaner_laboratorio', durationSec: 0.6, intensity: 0.5 }, -22);
  for (const [i, t] of [22.55, 23.05, 23.6].entries()) S(`Servo del brazo ${i + 1}`, t, { id: 'servo_robot', durationSec: 0.45, intensity: 0.5, variantSeed: i + 1, pitch: 1 + 0.08 * i }, -22);
  S('Silla terminada', 24.36, { id: 'pop_burbuja_humor', intensity: 0.6 }, -12);
  S('Ka-ching (millones)', 24.42, { id: 'caja_registradora', durationSec: 0.8, intensity: 0.9 }, -7);
  S('Ka-ching (dólares)', 27.46, { id: 'caja_registradora', durationSec: 0.8, intensity: 0.85, variantSeed: 2, pitch: 0.94 }, -8);
  S('Whoosh (el suelo)', 27.62, { id: 'whoosh_golpe', durationSec: 0.35, intensity: 0.5, variantSeed: 5 }, -16);
  S('Ropa (bajar al suelo)', 28.75, { id: 'ropa_chamarra', durationSec: 1.2, intensity: 0.45, variantSeed: 7 }, -18);
  S('Sentón en el suelo', SILLA_FLOOR_CONTACT_SEC, { id: 'caida_cuerpo_concreto', durationSec: 0.3, intensity: 0.55 }, -10);
  S('Contacto culo-suelo', SILLA_FLOOR_CONTACT_SEC, { id: 'contacto_asiento', durationSec: 0.25, intensity: 0.8, variantSeed: 3, pitch: 0.85 }, -9);
  S('Sello «COSTO: $0»', 30.6, { id: 'sello_expediente', durationSec: 0.28, intensity: 0.85 }, -9);
  // martillazos: en el golpe del gesto; bajo la voz muy suaves, el último (tras «mamadas») fuerte
  for (let i = 0; ; i++) {
    const t = SILLA_HAMMER.start + (i + SILLA_HAMMER.phase) / SILLA_HAMMER.rate;
    if (t > END - 0.2) break;
    if (t < SILLA_HAMMER.start + 0.35) continue;
    S(`Martillazo ${i + 1}`, t, { id: 'martillo_golpe', durationSec: 0.22, intensity: 0.8, variantSeed: i + 1 }, t > 36.04 ? -7 : -24);
  }
  S('Sello final', 36.1, { id: 'sello_expediente', intensity: 0.8, variantSeed: 2 }, -10);

  // subtítulos: transcripción real con tiempos por palabra (blanco + palabras clave en amarillo)
  p = applyTimedWordsToSillaProject(p, SILLA_TRANSCRIPT_WORDS.map(([word, startSec, endSec]) => ({ word, startSec, endSec })));

  // marcadores editoriales
  const M = (id: string, sec: number, label: string, kind: string) => (p = addMarker(p, { id, sec, label, kind }));
  M('mk_objetivo', 5.0, 'Objetivo: la silla', 'golpe');
  M('mk_giro', SILLA_SIT_START, '«Después» · paso-pivote', 'accion');
  M('mk_contacto', SILLA_CONTACT_SEC, 'Contacto con el asiento', 'golpe');
  M('mk_levanta', 14.14, 'Se levanta', 'accion');
  M('mk_puf', SILLA_VANISH_SEC, 'La silla desaparece', 'golpe');
  M('mk_presa', 17.9, 'Emerge la presa', 'accion');
  M('mk_brazo', 21.9, 'Aparece el brazo robótico', 'accion');
  M('mk_dinero', 24.42, 'Millones de dólares', 'golpe');
  M('mk_suelo', SILLA_FLOOR_CONTACT_SEC, 'Sentón en el suelo', 'golpe');
  M('mk_remate', 36.06, 'Remate final', 'remate');
  return p;
}

// ───────────────────────────── subtítulos desde la transcripción ─────────────────────────────

/** Palabras clave en amarillo (las que cuentan la historia y los remates). */
export const SILLA_DEFAULT_KEYWORDS = [
  'silla',
  'sentarte',
  'rodillas',
  'culo',
  'felicidades',
  'cabrón',
  'chingados',
  'hidroeléctrica',
  'electricidad',
  'robótico',
  'millones',
  'dólares',
  'suelo',
  'presa',
  'mamadas',
];
const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ0-9]/g, '');

/**
 * Subtítulos desde palabras con tiempo REAL (ASR): bloques de 1–2 líneas (`buildWordTimedSubtitles`), palabras clave
 * en amarillo, sin censura. Sustituye la pista de subtítulos.
 */
export function applyTimedWordsToSillaProject(p: CinematicTimelineProject, words: readonly TimedWord[], keywords = SILLA_DEFAULT_KEYWORDS): CinematicTimelineProject {
  const kw = new Set(keywords.map(norm));
  const track = 'subtitulos';
  let out: CinematicTimelineProject = { ...p, clips: p.clips.filter((c) => c.trackId !== track) };
  buildWordTimedSubtitles(words).forEach((b, i) => {
    const keys = [...new Set(b.words.map((w) => norm(w.word)).filter((w) => kw.has(w)))];
    const payload: SubtitlePayload = { kind: 'subtitulo', text: b.text, keywords: keys, phraseIndex: i, words: b.words };
    out = addClip(out, createClip({ id: `sub_w_${i + 1}`, trackId: track, label: b.text, startSec: b.startSec, durationSec: b.endSec - b.startSec, payload: payload as unknown as Record<string, unknown> }));
  });
  return out;
}

/**
 * Sustituye los subtítulos por una transcripción en texto que aporte el usuario (sin tiempos por palabra). Una línea por frase si coinciden en
 * número; si no, se reparten por sílabas respetando las pausas medidas. `*palabra*` fuerza el amarillo.
 * Las groserías no se censuran. Cada subtítulo queda en 1–2 líneas (≤ 2×30 caracteres): lo más largo se parte por
 * palabras con su tiempo estimado.
 */
export function applyTranscriptToSillaProject(p: CinematicTimelineProject, transcript: string, keywords = SILLA_DEFAULT_KEYWORDS): CinematicTimelineProject {
  const raw = transcript
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lines = raw.length === 1 ? raw[0]!.split(/(?<=[.?!¡¿…])\s+/).filter(Boolean) : raw;
  const forced = new Set<string>();
  const clean = lines.map((l) => l.replace(/\*([^*]+)\*/g, (_m, w: string) => (w.split(/\s+/).forEach((x) => forced.add(norm(x))), w)));
  const aligned = alignTextToPhrases(clean, SILLA_PHRASES);
  const kw = new Set(keywords.map(norm));
  const track = 'subtitulos';
  let out: CinematicTimelineProject = { ...p, clips: p.clips.filter((c) => c.trackId !== track) };
  let n = 0;
  aligned.forEach((a, li) => {
    // trozos de ≤ 60 caracteres (2 líneas de 30)
    const chunks: (typeof a.words)[] = [[]];
    let len = 0;
    for (const w of a.words) {
      if (len + w.word.length + 1 > 60 && chunks[chunks.length - 1]!.length) {
        chunks.push([]);
        len = 0;
      }
      chunks[chunks.length - 1]!.push(w);
      len += w.word.length + 1;
    }
    for (const ws of chunks) {
      if (!ws.length) continue;
      const text = ws.map((w) => w.word).join(' ');
      const keys = ws.map((w) => norm(w.word)).filter((w) => kw.has(w) || forced.has(w));
      const s = ws[0]!.startSec;
      const e = ws[ws.length - 1]!.endSec + 0.12;
      out = addClip(out, createClip({ id: `sub_${li}_${++n}`, trackId: track, label: text, startSec: s, durationSec: e - s, payload: { kind: 'subtitulo', text, keywords: [...new Set(keys)], phraseIndex: li, words: ws } as unknown as Record<string, unknown> }));
    }
  });
  // sin solapes en la pista exclusiva
  const subs = clipsOfTrack(out, track);
  for (let i = 1; i < subs.length; i++) {
    const prev = subs[i - 1]!;
    if (prev.startSec + prev.durationSec > subs[i]!.startSec) {
      out = { ...out, clips: out.clips.map((c) => (c.id === prev.id ? { ...c, durationSec: Math.max(0.05, subs[i]!.startSec - c.startSec) } : c)) };
    }
  }
  return out;
}

/** Palabras del subtítulo con su color (blanco / amarillo). */
export function subtitleRuns(p: SubtitlePayload): { word: string; yellow: boolean }[] {
  const kw = new Set(p.keywords.map(norm));
  return p.text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({ word, yellow: kw.has(norm(word)) }));
}
