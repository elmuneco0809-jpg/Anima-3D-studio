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

export type SillaSceneId = 'A' | 'B' | 'C' | 'D' | 'E';
export const SILLA_SCENES: Record<SillaSceneId, { label: string; startSec: number; endSec: number }> = {
  A: { label: 'A · El descubrimiento', startSec: 0, endSec: 6.94 },
  B: { label: 'B · La investigación', startSec: 6.94, endSec: 14.94 },
  C: { label: 'C · Biomecánica humana', startSec: 14.94, endSec: 20.5 },
  D: { label: 'D · La gran hazaña', startSec: 20.5, endSec: 31.6 },
  E: { label: 'E · Resolución', startSec: 31.6, endSec: SILLA_NARRATION_SEC },
};

// ───────────────────────────── payloads de los clips ─────────────────────────────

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
  | 'cierre';
export interface GraphicPayload {
  kind: 'grafico';
  type: SillaGraphicType;
  title?: string;
  subtitle?: string;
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

export function sillaMusicSpec(seed = 404): ComposeSpec {
  const sections: { kind: ScoreSectionKind; startSec: number; endSec: number; intensity?: number; label?: string }[] = [
    { kind: 'apertura', startSec: 0, endSec: 6.94, intensity: 0.45, label: 'Apertura · el descubrimiento' },
    { kind: 'desarrollo', startSec: 6.94, endSec: 20.5, intensity: 0.6, label: 'Desarrollo · investigación y biomecánica' },
    { kind: 'climax', startSec: 20.5, endSec: 30.94, intensity: 0.95, label: 'Clímax · la gran hazaña (sentarse)' },
    { kind: 'cierre', startSec: 31.6, endSec: SILLA_NARRATION_SEC + 0.6, intensity: 0.55, label: 'Cierre · resolución y remate' },
  ];
  const markers: ScoreMarker[] = [
    { id: 'm_revela', kind: 'golpe', sec: 5.96, label: 'Revelación (pausa antes de la frase golpe 2)', intensity: 0.9 },
    { id: 'm_sil1', kind: 'silencio', sec: 14.38, label: 'Silencio para la frase golpe 5' },
    { id: 'm_ret1', kind: 'retoma', sec: 14.8, label: 'Retoma' },
    { id: 'm_cresc', kind: 'crescendo', sec: 24.1, label: 'Crescendo hacia el contacto' },
    { id: 'm_contacto', kind: 'golpe', sec: 27.78, label: 'Contacto con el asiento (antes de la frase golpe 10)', intensity: 1 },
    { id: 'm_sil2', kind: 'silencio', sec: 30.9, label: 'Silencio para la frase golpe 12' },
    { id: 'm_ret2', kind: 'retoma', sec: 31.6, label: 'Retoma · cierre' },
    { id: 'm_remate', kind: 'remate', sec: 36.04, label: 'Remate final', intensity: 0.9 },
  ];
  return { styleId: 'documental_cientifico', seed, durationSec: SILLA_NARRATION_SEC + 0.6, name: 'La ciencia de sentarse (OST)', sections, markers };
}

// ───────────────────────────── geometría de la escena ─────────────────────────────

/** La silla de madera de la biblioteca, sobre la tarima del laboratorio. */
export const SILLA_STAGE_Y = 0.12;
export const SILLA_PLACEMENT = { id: 'silla_madera' as const, position: [0, SILLA_STAGE_Y, 0] as V3, rotY: 0 };
/** Científicos detrás de la tarima, flanqueando la silla (fondo de los planos frontales, fuera de los laterales). */
export const SILLA_SCIENTISTS = {
  cientifica: { pos: [-1.45, 0, -0.55] as V3, yaw: Math.atan2(1.45, 0.55) },
  cientifico: { pos: [1.45, 0, -0.7] as V3, yaw: Math.atan2(-1.45, 0.7) },
};
/**
 * Marcas de la escena E (celebración): los científicos se acercan a la silla para entrar en el plano general. El
 * cambio de marca ocurre en el corte de 31.6 s (D8 es un primer plano de las piernas: ellos no están en cuadro),
 * técnica estándar de continuidad entre planos; nunca se ve un salto dentro de un mismo plano.
 */
export const SILLA_SCIENTISTS_FINAL = {
  fromSec: 31.6,
  cientifica: { pos: [-0.82, 0, -0.5] as V3, yaw: Math.atan2(0.82, 1.2) },
  cientifico: { pos: [0.86, 0, -0.62] as V3, yaw: Math.atan2(-0.86, 1.3) },
};
/**
 * Acción de sentarse: el contacto pelvis-asiento cae en la pausa medida 27.42–28.02 s (27.78 s), de modo que la frase
 * golpe 10 (28.02 s) suena justo DESPUÉS del golpe y nada la tapa. El cruce de piernas empieza en la pausa 30.52–30.94.
 */
export const SILLA_CONTACT_SEC = 27.78;
export const SILLA_SIT: SitActionPayload = { kind: 'sentarse', turnSec: 1.3, prepSec: 0.5, descentSec: 2.1, settleSec: 0.8, crossAtSec: 30.56 - (27.78 - 3.9) };
export const SILLA_CLAP = { sfxStart: 31.85, rateA: 3.2, rateB: 2.9 };
export const SILLA_SIT_START = SILLA_CONTACT_SEC - (SILLA_SIT.turnSec + SILLA_SIT.prepSec + SILLA_SIT.descentSec);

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
    meta: { productionId: 'silla_archivo_insolito', musicSpec: sillaMusicSpec(), narrationUrl: SILLA_AUDIO_URL, cast: ['daniel', 'cientifica', 'cientifico'] },
  });
  const tracks: [string, Parameters<typeof createTrack>[1], string, Partial<Parameters<typeof createTrack>[3]>?][] = [
    ['narracion', 'narracion', 'Narración (audio maestro)'],
    // 15 % nominal; bajo la voz cede 4 dB más (compresión lateral) para que las colas de los golpes no tapen los remates
    ['musica', 'musica', 'Música · La ciencia de sentarse', { gainDb: SILLA_MUSIC_GAIN_DB, duck: { keyTrackId: 'narracion', depthDb: 4, thresholdDb: -36, attackSec: 0.03, releaseSec: 0.45 } }],
    ['sfx', 'sfx', 'Efectos · foley y laboratorio', { gainDb: -3, duck: { keyTrackId: 'narracion', depthDb: 10, thresholdDb: -38, attackSec: 0.015, releaseSec: 0.22 } }],
    ['sfx_amb', 'sfx', 'Efectos · ambiente', { gainDb: -10, duck: { keyTrackId: 'narracion', depthDb: 6, thresholdDb: -38, attackSec: 0.05, releaseSec: 0.4 } }],
    ['escenas', 'escena', 'Escenas 3D'],
    ['accion', 'animacion', 'Daniel · acción'],
    ['gestos', 'animacion', 'Gestos'],
    ['rostro', 'animacion', 'Rostro y miradas'],
    ['camara', 'camara', 'Cámara 9:16'],
    ['graficos', 'graficos', 'Gráficos científicos'],
    ['subtitulos', 'subtitulos', 'Subtítulos'],
    ['transiciones', 'transicion', 'Transiciones'],
  ];
  for (const [id, kind, label, o] of tracks) p = addTrack(p, createTrack(id, kind, label, o ?? {}));
  let n = 0;
  const add = <P>(trackId: string, label: string, startSec: number, durationSec: number, payload: P, extra: Partial<TimelineClip> = {}) => {
    p = addClip(p, createClip({ id: `${trackId}_${++n}`, trackId, label, startSec, durationSec, payload: payload as unknown as Record<string, unknown>, ...extra }));
  };

  // audio
  add<AudioPayload>('narracion', 'Narración maestra', 0, SILLA_NARRATION_SEC, { kind: 'audio' }, { sourceId: 'narracion', sourceDurationSec: SILLA_NARRATION_SEC });
  const mus = opts.musicDurationSec ?? SILLA_NARRATION_SEC + 0.6;
  add<AudioPayload>('musica', 'OST · documental científico', 0, SILLA_NARRATION_SEC, { kind: 'audio' }, { sourceId: 'musica', sourceDurationSec: mus, fadeOutSec: 0.15 });

  // escenas
  for (const id of Object.keys(SILLA_SCENES) as SillaSceneId[]) {
    const s = SILLA_SCENES[id];
    add<ScenePayload>('escenas', s.label, s.startSec, s.endSec - s.startSec, { kind: 'escena', scene: id });
  }

  // acción de Daniel: sentarse (el inicio = el paso-pivote; antes está de pie frente a la silla)
  add<SitActionPayload>('accion', 'Sentarse (paso-pivote, bajada, acomodo, cruzar piernas)', SILLA_SIT_START, SILLA_NARRATION_SEC - SILLA_SIT_START, SILLA_SIT);

  // gestos (Daniel y científicos) — tiempos sobre las frases medidas
  const G = (actor: GesturePayload['actor'], gesture: HumanGestureId, s: number, d: number, target?: V3) =>
    add<GesturePayload>('gestos', `${actor} · ${gesture}`, s, d, { kind: 'gesto', actor, gesture, target });
  G('daniel', 'observar', 2.0, 3.9);
  G('daniel', 'sorpresa', 5.94, 1.6);
  G('cientifica', 'senalar', 7.4, 2.6, [0, 0.7, 0]);
  G('cientifico', 'observar', 9.6, 3.2);
  G('daniel', 'senalar', 11.5, 2.6, [0, 0.62, 0]);
  G('daniel', 'confusion', 14.3, 1.6);
  G('cientifica', 'senalar', 17.8, 2.4, [0.4, 1.0, 1.0]);
  G('daniel', 'orgullo', 20.7, 3.0);
  G('daniel', 'celebrar', 31.7, 2.3);
  // aplausos sincronizados con el efecto (palmas juntas en local (k+½)/rate = golpes del SFX que empieza en 31.85 s)
  G('cientifica', 'aplaudir', SILLA_CLAP.sfxStart - 0.5 / SILLA_CLAP.rateA, 2.6);
  G('cientifico', 'aplaudir', SILLA_CLAP.sfxStart + 0.07 - 0.5 / SILLA_CLAP.rateB, 2.4);
  G('cientifico', 'celebrar', 34.5, 1.78);

  // rostro (sin lip-sync: el narrador es externo)
  const F = (actor: MoodPayload['actor'], mood: HumanMoodId, s: number, d: number, lookAtCamera = false, intensity = 1) =>
    add<MoodPayload>('rostro', `${actor} · ${mood}${lookAtCamera ? ' · a cámara' : ''}`, s, d, { kind: 'rostro', actor, mood, lookAtCamera, intensity });
  F('daniel', 'curiosidad', 0, 6.1);
  F('daniel', 'sorpresa', 5.94, 1.76);
  F('daniel', 'concentracion', 7.7, 6.6);
  F('daniel', 'confusion', 14.3, 1.8);
  F('daniel', 'curiosidad', 16.1, 4.4);
  F('daniel', 'concentracion', 20.5, 7.4);
  F('daniel', 'satisfaccion', 27.75, 2.95);
  F('daniel', 'orgullo_exagerado', 30.55, 5.734, true);
  F('cientifica', 'concentracion', 6.9, 13.6);
  F('cientifico', 'curiosidad', 6.9, 13.6);
  F('cientifica', 'sorpresa', 27.8, 1.5);
  F('cientifico', 'sorpresa', 27.9, 1.4);
  F('cientifica', 'satisfaccion', 31.6, 4.68);
  F('cientifico', 'orgullo_exagerado', 31.6, 4.68);

  // cámaras 9:16 (mundo: silla en el origen mirando a +Z; Daniel de pie delante, mirando a la silla)
  const C = (shot: string, s: number, e: number, from: CameraKey, to: CameraKey, x: Partial<CameraShotPayload> = {}) =>
    add<CameraShotPayload>('camara', shot, s, e - s, { kind: 'camara', shot, from, to, ease: 'suave', ...x });
  // A–C: Daniel de pie frente a la silla, mirando a −Z → contraplanos desde detrás de la silla (pizarrón al fondo)
  C('A1 · Gran plano desde detrás de la silla', 0, 3.2, cam([-1.7, 2.25, -2.5], [0, 0.95, 0.35], 46), cam([-1.05, 1.75, -1.75], [0, 0.95, 0.4], 42));
  C('A2 · Primer plano de Daniel, curiosidad', 3.2, 5.94, cam([-0.38, 0.02, -0.82], [0, -0.06, 0], 34), cam([-0.3, 0.0, -0.68], [0, -0.06, 0], 32), { follow: 'daniel_cabeza' });
  C('A3 · Revelación: zoom rápido a la silla', 5.94, 6.94, cam([1.55, 1.75, 1.35], [0, 0.5, 0], 38), cam([1.1, 1.4, 0.95], [0, 0.5, 0], 34), { ease: 'salida', shake: 0.25 });
  C('B1 · Órbita científica con mediciones', 6.94, 9.4, cam([2.1, 1.25, 1.6], [0, 0.55, 0], 40), cam([2.1, 1.25, 1.6], [0, 0.55, 0], 40), { orbitRad: -1.25, ease: 'lineal' });
  C('B2 · Plano medio: la científica señala', 9.4, 11.4, cam([-0.85, 1.5, 1.95], [-1.2, 1.1, -0.45], 42), cam([-0.7, 1.45, 1.75], [-1.15, 1.1, -0.45], 40));
  C('B3 · Daniel señala la silla (contraplano bajo)', 11.4, 14.3, cam([0.95, 0.7, -1.65], [0, 1.2, 0.6], 44), cam([0.8, 0.65, -1.5], [0, 1.2, 0.6], 42));
  C('B4 · Confusión, primer plano', 14.3, 14.94, cam([-0.42, 0.04, -0.72], [0, 0.0, 0], 34), cam([-0.36, 0.04, -0.62], [0, 0.0, 0], 32), { follow: 'daniel_cabeza', shake: 0.15 });
  C('C1 · Plano anatómico lateral (perfil)', 14.94, 17.6, cam([3.35, 1.0, 0.7], [0, 1.0, 0.7], 38), cam([3.1, 1.0, 0.7], [0, 0.98, 0.7], 37), { ease: 'lineal' });
  C('C2 · Trayectoria del centro de masa (perfil cercano)', 17.6, 20.5, cam([3.2, 1.0, 0.45], [0, 0.92, 0.42], 40), cam([2.95, 0.98, 0.4], [0, 0.9, 0.38], 39), { ease: 'lineal' });
  C('D1 · Plano heroico contrapicado (silla en primer término)', 20.5, SILLA_SIT_START, cam([0.65, 0.32, -1.95], [0, 1.15, 0.5], 46), cam([0.45, 0.36, -1.6], [0, 1.12, 0.5], 42), { ease: 'lineal' });
  C('D2 · El giro (seguimiento)', SILLA_SIT_START, 25.3, cam([2.3, 1.5, 2.3], [0, 1.0, 0.45], 42), cam([2.0, 1.35, 2.15], [0, 0.95, 0.4], 40));
  C('D3 · Cámara lenta lateral', 25.3, 26.45, cam([3.0, 1.1, 0.4], [0, 1.02, 0.3], 41), cam([2.85, 1.05, 0.3], [0, 0.94, 0.25], 40), { ease: 'lineal' });
  C('D4 · Asiento en primer término (distancia)', 26.45, 27.2, cam([0.95, 0.45, -0.55], [0, 0.6, 0.2], 40), cam([0.85, 0.42, -0.5], [0, 0.55, 0.2], 38), { ease: 'lineal' });
  C('D5 · Primer plano: concentración', 27.2, SILLA_CONTACT_SEC, cam([0.12, -0.04, 0.9], [0, -0.06, 0], 32), cam([0.1, -0.05, 0.8], [0, -0.07, 0], 31), { follow: 'daniel_cabeza' });
  C('D6 · ¡Contacto! Plano general frontal', SILLA_CONTACT_SEC, 28.9, cam([0, 1.1, 2.6], [0, 0.7, 0.1], 40), cam([0, 1.05, 2.45], [0, 0.7, 0.1], 39), { shake: 0.5, ease: 'salida' });
  C('D7 · Órbita del logro', 28.9, 30.5, cam([2.1, 1.15, 1.7], [0, 0.85, 0.1], 42), cam([2.1, 1.15, 1.7], [0, 0.85, 0.1], 42), { orbitRad: 0.9, ease: 'lineal' });
  C('D8 · Cruce de piernas (satisfacción)', 30.5, 31.6, cam([1.15, 1.05, 2.35], [0, 0.85, 0.3], 42), cam([1.05, 1.0, 2.2], [0, 0.85, 0.3], 40));
  C('E1 · Plano general: los científicos celebran', 31.6, 34.3, cam([0.2, 1.5, 4.2], [0, 0.9, 0.3], 44), cam([0.1, 1.4, 3.7], [0, 0.85, 0.3], 42));
  C('E2 · Acercamiento final: orgullo a cámara', 34.3, SILLA_NARRATION_SEC, cam([0, 0.0, 1.05], [0, -0.04, 0], 34), cam([0, 0.0, 0.62], [0, -0.03, 0], 30), { follow: 'daniel_cabeza' });

  // gráficos científicos
  const GR = (type: SillaGraphicType, s: number, d: number, title?: string, subtitle?: string) =>
    add<GraphicPayload>('graficos', `${type}${title ? ` · ${title}` : ''}`, s, d, { kind: 'grafico', type, title, subtitle });
  GR('titulo', 0.25, 2.7, 'ARCHIVO INSÓLITO', 'Expedientes que la ciencia no quería abrir');
  GR('expediente', 6.76, 2.4, 'EXPEDIENTE 04/07', 'Objeto: SILLA · Estado: sin explicar');
  GR('escaneo', 6.94, 2.6);
  GR('medidas', 7.2, 4.3, 'Mediciones del objeto');
  GR('articulaciones', 14.94, 5.56, 'Cadena articular', 'cadera · rodilla · tobillo');
  GR('centro_masa', 15.4, 5.1, 'Centro de masa');
  GR('trayectoria_cm', 17.6, 2.9, 'Trayectoria prevista del centro de masa');
  GR('musculos', 17.9, 2.6);
  GR('titulo', 20.7, 2.9, 'LA GRAN HAZAÑA', 'Intento n.º 1');
  GR('camara_lenta', 25.3, 2.45, 'CÁMARA LENTA');
  GR('distancia_asiento', 25.9, 1.9, 'Distancia pelvis-asiento');
  GR('contacto', SILLA_CONTACT_SEC, 2.0, 'CONTACTO CONFIRMADO');
  GR('fuerzas', 28.6, 2.3, 'Reparto del peso (modelo)');
  GR('cierre', 34.4, SILLA_NARRATION_SEC - 34.4, 'EXPEDIENTE 04/07', 'RESUELTO: sí se puede');

  // transiciones
  const T = (type: TransitionPayload['type'], center: number, d: number) => add<TransitionPayload>('transiciones', type, Math.max(0, center - d / 2), d, { kind: 'transicion', type });
  T('flash', 5.96, 0.3);
  T('barrido', 6.94, 0.45);
  T('barrido', 14.94, 0.45);
  T('iris', 20.5, 0.5);
  T('flash', SILLA_CONTACT_SEC, 0.32);
  T('barrido', 31.6, 0.45);

  // efectos (motor propio) — sincronizados con la acción y los golpes; ninguno tapa la voz (se miden en la prueba)
  const S = (label: string, s: number, payload: Omit<SfxPayload, 'kind'>, gainDb = 0, track = 'sfx') => {
    const pl: SfxPayload = { kind: 'sfx', ...payload };
    const dur = (pl.durationSec ?? 0.6) + (pl.reverbWet ? 0.38 : 0);
    add<SfxPayload>(track, label, s, dur, pl, { sourceId: sfxSourceKey(pl), sourceDurationSec: dur, gainDb });
  };
  S('Ambiente del laboratorio', 0, { id: 'ambiente_observatorio', durationSec: SILLA_NARRATION_SEC, variantSeed: 3 }, -2, 'sfx_amb');
  S('Zumbido de equipos', 6.94, { id: 'zumbido_maquinaria', durationSec: 13.5, intensity: 0.5, variantSeed: 2 }, -12, 'sfx_amb');
  S('Whoosh de revelación', 5.6, { id: 'whoosh_golpe', durationSec: 0.4, intensity: 0.7 }, -8);
  S('Golpe sub-grave (revelación)', 5.96, { id: 'golpe_subgrave_cine', durationSec: 0.5, intensity: 0.8 }, -10);
  S('Sello del expediente', 6.76, { id: 'sello_expediente', intensity: 0.9 }, -8);
  S('Escáner', 7.0, { id: 'escaner_laboratorio', durationSec: 2.4, intensity: 0.6 }, -16);
  S('Consola de medición', 9.5, { id: 'consola_beeps_scifi', durationSec: 0.8, intensity: 0.5 }, -18);
  S('Boing (confusión)', 14.72, { id: 'boing_comico', durationSec: 0.55, intensity: 0.6, pitch: 1.15 }, -14);
  S('Barrido científico', 14.8, { id: 'whoosh_golpe', durationSec: 0.35, intensity: 0.5, variantSeed: 5 }, -14);
  S('Señal de análisis', 15.2, { id: 'senal_scifi_radar', durationSec: 1.4, intensity: 0.4 }, -22);
  S('Pulso de datos (trayectoria)', 17.7, { id: 'pulso_energia_scifi', durationSec: 0.7, intensity: 0.4 }, -22);
  S('Ropa (preparación)', 21.0, { id: 'ropa_chamarra', durationSec: 0.6, intensity: 0.6 }, -12);
  // paso-pivote: pasos al final de cada medio giro (0.5/1.1 del giro de 1.1 s, escalados a 1.3 s)
  const k = SILLA_SIT.turnSec / 1.1;
  S('Paso (pivote 1)', SILLA_SIT_START + 0.48 * k, { id: 'paso_concreto', durationSec: 0.3, intensity: 0.55, variantSeed: 1 }, -10);
  S('Paso (pivote 2)', SILLA_SIT_START + 1.06 * k, { id: 'paso_concreto', durationSec: 0.3, intensity: 0.5, variantSeed: 2 }, -10);
  S('Ropa (bajada)', SILLA_SIT_START + SILLA_SIT.turnSec + 0.2, { id: 'ropa_chamarra', durationSec: 1.4, intensity: 0.45, variantSeed: 4 }, -14);
  S('Crujido de la silla (carga)', 27.42, { id: 'crujido_madera', durationSec: 0.42, intensity: 0.8 }, -9);
  S('Contacto cuerpo-asiento', SILLA_CONTACT_SEC, { id: 'contacto_asiento', intensity: 0.95, durationSec: 0.3 }, -6);
  S('Golpe sub-grave (contacto)', SILLA_CONTACT_SEC, { id: 'golpe_subgrave_cine', durationSec: 0.32, intensity: 0.7, variantSeed: 2 }, -12);
  S('Crujido (acomodo)', 28.42, { id: 'crujido_madera', durationSec: 0.5, intensity: 0.5, variantSeed: 3, pitch: 1.1 }, -14);
  S('Ropa (cruzar piernas)', 30.56, { id: 'ropa_chamarra', durationSec: 0.6, intensity: 0.5, variantSeed: 6 }, -13);
  S('Pop de satisfacción', 31.47, { id: 'pop_burbuja_humor', intensity: 0.5 }, -18);
  S('Aplausos de los científicos', SILLA_CLAP.sfxStart, { id: 'aplauso_pequeno', durationSec: 2.6, intensity: 0.6 }, -14);
  S('Sello final', 36.04, { id: 'sello_expediente', intensity: 0.8, variantSeed: 2 }, -8);

  // subtítulos: un clip por frase medida; el texto lo aporta el usuario (pendiente hasta entonces)
  SILLA_PHRASES.forEach((ph, i) =>
    add<SubtitlePayload>('subtitulos', `Frase ${i + 1} (pendiente de texto)`, ph.startSec, ph.endSec - ph.startSec + 0.12, { kind: 'subtitulo', text: '', keywords: [], phraseIndex: i })
  );

  // marcadores editoriales
  const M = (id: string, sec: number, label: string, kind: string) => (p = addMarker(p, { id, sec, label, kind }));
  M('mk_revela', 5.96, 'Revelación', 'golpe');
  M('mk_conf', 14.42, 'Frase golpe · confusión', 'silencio');
  M('mk_giro', SILLA_SIT_START, 'Inicio del giro', 'accion');
  M('mk_contacto', SILLA_CONTACT_SEC, 'Contacto con el asiento', 'golpe');
  M('mk_cruce', 30.56, 'Cruce de piernas', 'accion');
  M('mk_remate', 36.04, 'Remate final', 'remate');
  return p;
}

// ───────────────────────────── subtítulos desde la transcripción ─────────────────────────────

export const SILLA_DEFAULT_KEYWORDS = ['silla', 'sentarte', 'sentarse', 'puta', 'ciencia', 'gravedad', 'rodillas'];
const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ0-9]/g, '');

/**
 * Sustituye los subtítulos por la transcripción REAL que aporta el usuario. Una línea por frase si coinciden en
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
