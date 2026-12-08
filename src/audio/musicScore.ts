/**
 * MUSIC ENGINE 2.0 — partitura editable (ANIMA, producción «¿Sabías que puedes sentarte en una puta silla?», dic-08).
 *
 * El motor 1.1 (`musicEngine.ts`) genera audio directamente a partir de un género. El 2.0 compone primero una
 * PARTITURA (notas, pistas, secciones, acordes, marcadores y automatización) que se guarda en JSON, se edita y se
 * vuelve a sintetizar (`musicScoreRenderer.ts`). La composición es determinista por semilla, se ajusta a una
 * duración objetivo y a marcadores cinematográficos (golpes, silencios, crescendos, remates). Módulo compartido:
 * Music Studio, producciones de ANIMA y cualquier motor que necesite música.
 */

export type ScoreInstrumentId =
  | 'cuerdas' // ensamble legato (colchón armónico)
  | 'violines' // melodía expresiva
  | 'cellos'
  | 'contrabajos'
  | 'pizzicato'
  | 'piano'
  | 'arpa'
  | 'celesta'
  | 'flauta'
  | 'clarinete'
  | 'fagot'
  | 'trompas'
  | 'trompetas'
  | 'trombones'
  | 'timbales'
  | 'gran_cassa'
  | 'caja'
  | 'platillo'
  | 'pad'
  | 'sinte';

export type ScoreArticulation = 'legato' | 'staccato' | 'pizz' | 'acento' | 'redoble' | 'swell' | 'tremolo' | 'crash';

export interface ScoreNote {
  /** Inicio en pulsos (negras) desde el compás 1. */
  t: number;
  /** Duración en pulsos. */
  d: number;
  /** Nota MIDI (percusión sin afinar: 60). */
  m: number;
  /** Velocidad 0..1. */
  v: number;
  art?: ScoreArticulation;
  /** Nota de un marcador (golpe/remate): los silencios intencionales no la cortan. */
  locked?: boolean;
}

export interface ScoreTrack {
  id: string;
  instrument: ScoreInstrumentId;
  label: string;
  /** Ganancia de la pista (dB). */
  gainDb: number;
  /** −1 izquierda … 1 derecha. */
  pan: number;
  /** Envío a la reverberación 0..1. */
  reverbSend: number;
  muted?: boolean;
  solo?: boolean;
  notes: ScoreNote[];
}

export type ScoreSectionKind = 'apertura' | 'desarrollo' | 'puente' | 'climax' | 'pausa' | 'cierre';

export interface ScoreSection {
  id: string;
  kind: ScoreSectionKind;
  label: string;
  startSec: number;
  endSec: number;
  /** 0..1.4 */
  intensity: number;
}

export type ScoreMarkerKind =
  /** Golpe orquestal sincronizado (revelación, palabra fuerte). */
  | 'golpe'
  /** Silencio intencional (la música calla para el chiste/grosería) hasta el siguiente `retoma`. */
  | 'silencio'
  | 'retoma'
  /** Crescendo hacia el marcador siguiente. */
  | 'crescendo'
  /** Remate cómico (acorde corto final, «botón»). */
  | 'remate';

export interface ScoreMarker {
  id: string;
  kind: ScoreMarkerKind;
  sec: number;
  label: string;
  intensity?: number;
}

export interface ScoreAutomationPoint {
  sec: number;
  /** Ganancia lineal 0..1.5 */
  gain: number;
}

export interface MusicScore {
  version: 2;
  id: string;
  name: string;
  styleId: MusicStyleId;
  seed: number;
  bpm: number;
  meter: [number, number];
  /** Inicio de la rejilla de compases (s, ≤ 0): el golpe principal cae en el tiempo 1. */
  gridOffsetSec: number;
  /** Tónica (MIDI) y modo. */
  tonicMidi: number;
  mode: ScoreModeId;
  durationSec: number;
  sections: ScoreSection[];
  markers: ScoreMarker[];
  /** Acorde por compás (texto, p. ej. «Am», «F», «E7»). */
  chordsPerBar: string[];
  /** Clases de altura del acorde por compás y escala del compás (intervalos desde la tónica). */
  chordPcsPerBar: number[][];
  barScalesIv: number[][];
  tracks: ScoreTrack[];
  /** Automatización de volumen maestro (lineal). */
  masterAutomation: ScoreAutomationPoint[];
  reverb: { wet: number; rt60: number; predelayMs: number };
  createdAt: string;
}

export type ScoreModeId = 'mayor' | 'menor' | 'dorico' | 'frigio' | 'lidio' | 'menor_armonico';

export const SCORE_MODES: Record<ScoreModeId, readonly number[]> = {
  mayor: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 10],
  dorico: [0, 2, 3, 5, 7, 9, 10],
  frigio: [0, 1, 3, 5, 7, 8, 10],
  lidio: [0, 2, 4, 6, 7, 9, 11],
  menor_armonico: [0, 2, 3, 5, 7, 8, 11],
};

export type MusicStyleId =
  | 'documental_cientifico'
  | 'cinematografico_epico'
  | 'comedia'
  | 'suspenso'
  | 'terror_psicologico'
  | 'misterio'
  | 'naturaleza'
  | 'ciencia_ficcion'
  | 'ambiente_emocional';

/** Acorde por grado de la escala: grado (0..6) + calidad. */
export interface StyleChord {
  degree: number;
  /** 'd' = diatónico en el modo; M/m explícitos (intencionales); 7 = dominante. */
  quality: 'd' | 'M' | 'm' | 'dim' | 'sus4' | '7' | 'maj7' | 'm7' | 'add9';
}

/** Papel de cada pista en una sección (qué toca y con qué figura). */
export type TrackRole =
  | 'colchon' // acordes largos
  | 'melodia'
  | 'contramelodia'
  | 'bajo_largo'
  | 'bajo_pizz' // bajo saltarín (humor)
  | 'ostinato' // corcheas repetidas (pulso de «descubrimiento»)
  | 'arpegio'
  | 'staccato_humor' // figuras cortas cómicas
  | 'brillo' // celesta/arpa en tiempos clave
  | 'fanfarria' // metales en acordes con ritmo
  | 'pulso_timbal'
  | 'redoble' // redoble que crece hacia el final de la sección
  | 'golpes_climax'; // gran cassa + platillo en tiempos fuertes

export interface StyleOrchestration {
  /** Pistas activas en la sección: instrumento → papel y nivel relativo. */
  [instrument: string]: { role: TrackRole; level: number; octave?: number } | undefined;
}

export interface MusicStyleSpec {
  id: MusicStyleId;
  label: string;
  description: string;
  bpm: [number, number];
  meter: [number, number];
  tonicMidi: number[];
  modes: ScoreModeId[];
  /** Progresiones por tipo de sección (se elige una por semilla). */
  progressions: Partial<Record<ScoreSectionKind, StyleChord[][]>>;
  orchestration: Partial<Record<ScoreSectionKind, StyleOrchestration>>;
  /** Células rítmicas del motivo (duraciones en pulsos; suman un compás). */
  motifRhythms: number[][];
  reverb: { wet: number; rt60: number; predelayMs: number };
  /** Mezcla base por instrumento (dB) y paneo (asientos de orquesta). */
  defaults?: Partial<Record<ScoreInstrumentId, { gainDb?: number; pan?: number; send?: number }>>;
}

/** Asientos de orquesta (paneo) y envío de reverberación por defecto. */
export const SCORE_INSTRUMENT_DEFAULTS: Record<ScoreInstrumentId, { label: string; gainDb: number; pan: number; send: number }> = {
  cuerdas: { label: 'Cuerdas (ensamble)', gainDb: -6, pan: 0, send: 0.45 },
  violines: { label: 'Violines', gainDb: -5, pan: -0.35, send: 0.4 },
  cellos: { label: 'Violonchelos', gainDb: -7, pan: 0.3, send: 0.35 },
  contrabajos: { label: 'Contrabajos', gainDb: -11, pan: 0.42, send: 0.28 },
  pizzicato: { label: 'Pizzicato', gainDb: -6, pan: -0.15, send: 0.3 },
  piano: { label: 'Piano', gainDb: -7, pan: 0.12, send: 0.32 },
  arpa: { label: 'Arpa', gainDb: -9, pan: -0.5, send: 0.45 },
  celesta: { label: 'Celesta', gainDb: -12, pan: 0.45, send: 0.5 },
  flauta: { label: 'Flauta', gainDb: -10, pan: -0.1, send: 0.38 },
  clarinete: { label: 'Clarinete', gainDb: -10, pan: 0.08, send: 0.35 },
  fagot: { label: 'Fagot', gainDb: -8, pan: 0.18, send: 0.3 },
  trompas: { label: 'Trompas', gainDb: -9, pan: -0.25, send: 0.5 },
  trompetas: { label: 'Trompetas', gainDb: -12, pan: 0.2, send: 0.45 },
  trombones: { label: 'Trombones', gainDb: -11, pan: 0.32, send: 0.45 },
  timbales: { label: 'Timbales', gainDb: -6, pan: -0.05, send: 0.45 },
  gran_cassa: { label: 'Gran cassa', gainDb: -10, pan: 0, send: 0.5 },
  caja: { label: 'Caja (redoble)', gainDb: -16, pan: 0.15, send: 0.35 },
  platillo: { label: 'Platillo suspendido', gainDb: -15, pan: 0.25, send: 0.5 },
  pad: { label: 'Pad ambiental', gainDb: -14, pan: 0, send: 0.6 },
  sinte: { label: 'Sintetizador', gainDb: -16, pan: 0, send: 0.4 },
};
