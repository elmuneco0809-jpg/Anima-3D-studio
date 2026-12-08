/**
 * Compositor del Music Engine 2.0 (dic-08): estilo + semilla + duración + marcadores → partitura editable.
 *
 * Estructura (no notas al azar): progresión armónica por sección, MOTIVO de dos compases que se desarrolla
 * (repetición, secuencia, inversión, aumentación en el clímax), conducción de voces en los acordes, papeles por
 * instrumento (colchón, melodía, ostinato, pizzicato cómico, fanfarria, timbal, redoble…) y sincronización con
 * marcadores: golpes orquestales exactos, silencios intencionales (para el chiste), crescendos y remate final.
 * El tempo se ajusta ±4 % para que el golpe principal caiga en un tiempo fuerte.
 */
import {
  SCORE_INSTRUMENT_DEFAULTS,
  SCORE_MODES,
  type MusicScore,
  type MusicStyleId,
  type ScoreAutomationPoint,
  type ScoreInstrumentId,
  type ScoreMarker,
  type ScoreModeId,
  type ScoreNote,
  type ScoreSection,
  type ScoreSectionKind,
  type ScoreTrack,
  type StyleChord,
  type TrackRole,
} from './musicScore';
import { MUSIC_STYLE_LIBRARY } from './musicStyleLibrary';

export interface ComposeSpec {
  styleId: MusicStyleId;
  seed: number;
  durationSec: number;
  name?: string;
  bpm?: number;
  tonicMidi?: number;
  mode?: ScoreModeId;
  /** Secciones en segundos; si faltan, plan por defecto (apertura, desarrollo, puente, clímax, cierre). */
  sections?: { kind: ScoreSectionKind; startSec: number; endSec: number; intensity?: number; label?: string }[];
  markers?: ScoreMarker[];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Acorde por grado: diatónico en el modo elegido (terceras apiladas de la escala). Una calidad explícita M/m
 * distinta de la diatónica es intencional (tónica mayor final, dominante mayor en menor). Si el grado diatónico
 * sale disminuido sin pedirlo (p. ej. VI en dórico), se usa el acorde de la escala base (menor natural o mayor).
 */
export function buildChord(tonic: number, mode: ScoreModeId, ch: StyleChord): { rootPc: number; pcs: number[]; name: string } {
  const isMajorish = mode === 'mayor' || mode === 'lidio';
  let scale = SCORE_MODES[mode];
  const deg = ((ch.degree % 7) + 7) % 7;
  const tri = (sc: readonly number[]) => [sc[deg]!, sc[(deg + 2) % 7]! + (deg + 2 >= 7 ? 12 : 0), sc[(deg + 4) % 7]! + (deg + 4 >= 7 ? 12 : 0)];
  let t = tri(scale);
  const isDim = (x: number[]) => x[1]! - x[0]! === 3 && x[2]! - x[0]! === 6;
  if (isDim(t) && ch.quality !== 'dim') {
    scale = SCORE_MODES[isMajorish ? 'mayor' : 'menor'];
    t = tri(scale);
  }
  const rootPc = (tonic + t[0]!) % 12;
  let iv = t.map((x) => x - t[0]!);
  if (ch.quality === 'M') iv = [0, 4, 7];
  else if (ch.quality === 'm') iv = [0, 3, 7];
  else if (ch.quality === 'sus4') iv = [0, 5, 7];
  else if (ch.quality === 'dim') iv = [0, 3, 6];
  const seventh = (scale[(deg + 6) % 7]! + (deg + 6 >= 7 ? 12 : 0)) - t[0]!;
  if (ch.quality === '7') iv = [0, 4, 7, 10];
  else if (ch.quality === 'maj7' || ch.quality === 'm7') iv = [...iv.slice(0, 3), seventh];
  else if (ch.quality === 'add9') iv = [...iv, 14];
  const pcs = iv.map((x) => (rootPc + x) % 12);
  const third = iv[1]! === 3 ? 'm' : '';
  const suffix = ch.quality === 'sus4' ? 'sus4' : ch.quality === 'dim' || (iv[1] === 3 && iv[2] === 6) ? 'dim' : third + (ch.quality === '7' ? '7' : ch.quality === 'maj7' ? 'maj7' : ch.quality === 'm7' ? '7' : ch.quality === 'add9' ? 'add9' : '');
  return { rootPc, pcs, name: `${NOTE_NAMES[rootPc]}${suffix}` };
}

const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];

const SECTION_LABEL: Record<ScoreSectionKind, string> = {
  apertura: 'Apertura',
  desarrollo: 'Desarrollo',
  puente: 'Puente',
  climax: 'Clímax',
  pausa: 'Pausa',
  cierre: 'Cierre',
};
const DEFAULT_INTENSITY: Record<ScoreSectionKind, number> = { apertura: 0.55, desarrollo: 0.75, puente: 0.85, climax: 1.25, pausa: 0, cierre: 0.6 };
/** Registro (MIDI central) por instrumento. */
const REGISTER: Record<ScoreInstrumentId, number> = {
  cuerdas: 62,
  violines: 76,
  cellos: 55,
  contrabajos: 40,
  pizzicato: 62,
  piano: 64,
  arpa: 60,
  celesta: 84,
  flauta: 79,
  clarinete: 67,
  fagot: 50,
  trompas: 62,
  trompetas: 70,
  trombones: 52,
  timbales: 45,
  gran_cassa: 36,
  caja: 60,
  platillo: 60,
  pad: 60,
  sinte: 64,
};
const ORCHESTRA_ORDER: ScoreInstrumentId[] = [
  'flauta', 'clarinete', 'fagot', 'trompas', 'trompetas', 'trombones', 'timbales', 'gran_cassa', 'caja', 'platillo',
  'celesta', 'arpa', 'piano', 'sinte', 'pad', 'violines', 'cuerdas', 'pizzicato', 'cellos', 'contrabajos',
];

interface BarInfo {
  index: number;
  startBeat: number;
  section: ScoreSection;
  chordPcs: number[]; // clases de altura (0..11) con la fundamental primero
  chordRootPc: number;
  chordName: string;
  barInSection: number;
  sectionBars: number;
  /** Escala del compás (intervalos desde la tónica): la del modo con las notas del acorde si las toma prestadas. */
  scaleIv: number[];
}

export function composeScore(spec: ComposeSpec): MusicScore {
  const style = MUSIC_STYLE_LIBRARY[spec.styleId];
  const rng = mulberry32(spec.seed * 7919 + 17);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length) % arr.length]!;
  const dur = Math.max(4, spec.durationSec);
  const meter = style.meter;
  const beatsPerBar = meter[0] * (4 / meter[1]);
  const markers = [...(spec.markers ?? [])].sort((a, b) => a.sec - b.sec);

  // 1) Tempo y rejilla: el golpe/remate principal cae en el TIEMPO 1 de un compás. Primero se ajusta el tempo ±4 %
  //    para acercarlo; el resto se corrige desplazando la rejilla (la música entra a mitad de compás, como una
  //    anacrusa), sin estirar el audio.
  let bpm = spec.bpm ?? Math.round(style.bpm[0] + rng() * (style.bpm[1] - style.bpm[0]));
  const main = [...markers].filter((m) => m.kind === 'golpe' || m.kind === 'remate').sort((a, b) => (b.intensity ?? 1) - (a.intensity ?? 1))[0];
  if (main && !spec.bpm) {
    let best = bpm;
    let bestErr = Infinity;
    for (let b = bpm * 0.96; b <= bpm * 1.04; b += 0.05) {
      const bars = (main.sec * b) / 60 / beatsPerBar;
      const err = Math.abs(bars - Math.round(bars));
      if (err < bestErr) {
        bestErr = err;
        best = b;
      }
    }
    bpm = Math.round(best * 100) / 100;
  }
  const beatSec = 60 / bpm;
  const barSec = beatsPerBar * beatSec;
  // desplazamiento (≤ 0): el compás que contiene el golpe empieza exactamente en él
  const gridOffsetSec = main ? main.sec - Math.ceil(main.sec / barSec - 1e-9) * barSec : 0;
  const offsetBeats = gridOffsetSec / beatSec;
  const nBars = Math.ceil((dur - gridOffsetSec) / barSec);
  const tonic = spec.tonicMidi ?? pick(style.tonicMidi);
  const mode = spec.mode ?? pick(style.modes);
  const scale = SCORE_MODES[mode];

  // 2) Secciones
  const sections: ScoreSection[] = (
    spec.sections ?? [
      { kind: 'apertura' as const, startSec: 0, endSec: dur * 0.2 },
      { kind: 'desarrollo' as const, startSec: dur * 0.2, endSec: dur * 0.55 },
      { kind: 'puente' as const, startSec: dur * 0.55, endSec: dur * 0.68 },
      { kind: 'climax' as const, startSec: dur * 0.68, endSec: dur * 0.88 },
      { kind: 'cierre' as const, startSec: dur * 0.88, endSec: dur },
    ]
  ).map((s, i) => ({
    id: `sec_${i + 1}`,
    kind: s.kind,
    label: s.label ?? SECTION_LABEL[s.kind],
    startSec: s.startSec,
    endSec: s.endSec,
    intensity: s.intensity ?? DEFAULT_INTENSITY[s.kind],
  }));
  const sectionAt = (sec: number) => sections.find((s) => sec >= s.startSec && sec < s.endSec) ?? sections[sections.length - 1]!;

  // 3) Armonía por compás (una progresión por sección, elegida con la semilla)
  const progBySection = new Map<string, StyleChord[]>();
  for (const s of sections) {
    const pool = style.progressions[s.kind] ?? style.progressions.desarrollo ?? Object.values(style.progressions)[0]!;
    progBySection.set(s.id, pick(pool));
  }
  const bars: BarInfo[] = [];
  const sectionFirstBar = new Map<string, number>();
  const sectionBarCount = new Map<string, number>();
  for (let b = 0; b < nBars; b++) {
    const s = sectionAt(Math.max(0, gridOffsetSec + (b + 0.5) * barSec));
    if (!sectionFirstBar.has(s.id)) sectionFirstBar.set(s.id, b);
    sectionBarCount.set(s.id, (sectionBarCount.get(s.id) ?? 0) + 1);
  }
  for (let b = 0; b < nBars; b++) {
    const s = sectionAt(Math.max(0, gridOffsetSec + (b + 0.5) * barSec));
    const prog = progBySection.get(s.id)!;
    const inSec = b - sectionFirstBar.get(s.id)!;
    const secBars = sectionBarCount.get(s.id)!;
    // El último compás del cierre resuelve en el acorde final de la progresión
    const ch = s.kind === 'cierre' && inSec === secBars - 1 ? prog[prog.length - 1]! : prog[inSec % prog.length]!;
    const { rootPc, pcs, name } = buildChord(tonic, mode, ch);
    // acorde-escala: una nota del acorde fuera del modo sustituye al grado vecino (±1 semitono) en la melodía
    const scaleIv = [...scale];
    for (const pc of pcs) {
      const iv = (pc - tonic + 120) % 12;
      if (scaleIv.includes(iv)) continue;
      const k = scaleIv.findIndex((x) => Math.abs(x - iv) === 1 || Math.abs(x - iv) === 11);
      if (k >= 0) scaleIv[k] = iv;
    }
    bars.push({ index: b, startBeat: offsetBeats + b * beatsPerBar, section: s, scaleIv, chordPcs: pcs, chordRootPc: rootPc, chordName: name, barInSection: inSec, sectionBars: secBars });
  }

  // 4) Motivo: ritmo del estilo + contorno por grados (termina en nota del acorde)
  const motifRhythm = pick(style.motifRhythms);
  const motifSteps: number[] = [];
  let deg = pick([2, 4, 0]);
  for (let i = 0; i < motifRhythm.length; i++) {
    motifSteps.push(deg);
    deg += pick([-2, -1, 1, 1, 2, 3, -1]);
    deg = Math.max(-3, Math.min(9, deg));
  }
  const answerRhythm = pick(style.motifRhythms);

  // 5) Generación por pista/papel
  const trackNotes = new Map<ScoreInstrumentId, ScoreNote[]>();
  // Interpretación humana: velocidad ±7 % (menos «robótico») salvo notas de marcador
  const add = (inst: ScoreInstrumentId, n: ScoreNote) => {
    if (!trackNotes.has(inst)) trackNotes.set(inst, []);
    const human = n.locked ? 1 : 0.93 + 0.14 * rng();
    trackNotes.get(inst)!.push({ ...n, v: Math.min(1, Math.round(n.v * human * 1000) / 1000) });
  };
  // Figuras de ostinato (una por sección, elegida con la semilla)
  const OSTINATOS = [
    [0, 2, 1, 2],
    [0, 1, 2, 1],
    [0, 2, 0, 1],
    [1, 0, 2, 0],
  ];
  const ostinatoBySection = new Map(sections.map((sec) => [sec.id, pick(OSTINATOS)] as const));
  const scaleMidi = (degree: number, center: number, sc: readonly number[] = scale) => {
    // grado de escala relativo a la tónica, en el registro del instrumento (escala del compás)
    const oct = Math.floor(degree / 7);
    const d = ((degree % 7) + 7) % 7;
    const sorted = [...sc].sort((a, b) => a - b);
    let m = tonic + sorted[d]! + 12 * oct;
    while (m < center - 7) m += 12;
    while (m > center + 9) m -= 12;
    return m;
  };
  const nearestChordTone = (m: number, pcs: number[]) => {
    let best = m;
    let bd = 99;
    for (let k = -6; k <= 6; k++) {
      const c = m + k;
      if (pcs.includes(((c % 12) + 12) % 12) && Math.abs(k) < bd) {
        bd = Math.abs(k);
        best = c;
      }
    }
    return best;
  };
  const voicings = new Map<ScoreInstrumentId, number[]>();
  const voiceChord = (inst: ScoreInstrumentId, pcs: number[], center: number, voices = 4) => {
    const prev = voicings.get(inst);
    const candidates: number[][] = [];
    for (let inv = 0; inv < pcs.length; inv++) {
      const v: number[] = [];
      let m = center - 6;
      for (let k = 0; k < voices; k++) {
        const pc = pcs[(inv + k) % pcs.length]!;
        while (((m % 12) + 12) % 12 !== pc) m++;
        v.push(m);
        m++;
      }
      candidates.push(v);
    }
    let best = candidates[0]!;
    if (prev) {
      let bd = Infinity;
      for (const c of candidates) {
        const d = c.reduce((a, x, i) => a + Math.abs(x - (prev[i] ?? x)), 0);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
    }
    voicings.set(inst, best);
    return best;
  };

  for (const bar of bars) {
    const s = bar.section;
    if (s.kind === 'pausa') continue;
    const orch = style.orchestration[s.kind] ?? style.orchestration.desarrollo ?? {};
    const I = s.intensity;
    const b0 = bar.startBeat;
    const lastBarOfSection = bar.barInSection === bar.sectionBars - 1;
    const phraseBar = bar.barInSection % 2; // motivo (0) / respuesta (1)
    const phraseNo = Math.floor(bar.barInSection / 2);
    for (const [instName, conf] of Object.entries(orch)) {
      if (!conf) continue;
      const inst = instName as ScoreInstrumentId;
      const role: TrackRole = conf.role;
      const lvl = conf.level;
      const v = (base: number) => Math.max(0.05, Math.min(1, base * lvl * (0.6 + 0.45 * I)));
      const center = REGISTER[inst] + 12 * (conf.octave ?? 0);
      switch (role) {
        case 'colchon': {
          const vc = voiceChord(inst, bar.chordPcs, center, inst === 'trombones' ? 3 : 4);
          for (const m of vc) add(inst, { t: b0, d: beatsPerBar, m, v: v(0.7), art: 'legato' });
          break;
        }
        case 'melodia':
        case 'contramelodia': {
          if (role === 'contramelodia') {
            // notas largas: 3.ª o 5.ª del acorde, movimiento por grado
            const target = nearestChordTone(center, bar.chordPcs.slice(1));
            add(inst, { t: b0, d: beatsPerBar / 2, m: target, v: v(0.6), art: 'legato' });
            add(inst, { t: b0 + beatsPerBar / 2, d: beatsPerBar / 2, m: nearestChordTone(target + (rng() < 0.5 ? 2 : -1), bar.chordPcs), v: v(0.58), art: 'legato' });
            break;
          }
          const climax = s.kind === 'climax';
          const rhythm = phraseBar === 0 ? motifRhythm : answerRhythm;
          // desarrollo del motivo: secuencia (+1 grado por frase), inversión en frases impares del desarrollo
          const shift = s.kind === 'desarrollo' ? phraseNo % 3 : s.kind === 'climax' ? 2 : 0;
          const invert = s.kind === 'desarrollo' && phraseNo % 2 === 1;
          let t = b0;
          rhythm.forEach((d, i) => {
            const stepRaw = phraseBar === 0 ? motifSteps[i % motifSteps.length]! : motifSteps[(motifSteps.length - 1 - i + motifSteps.length) % motifSteps.length]! - 1;
            const step = invert ? 4 - stepRaw : stepRaw;
            let m = scaleMidi(step + shift, center, bar.scaleIv);
            const strong = Math.abs(t - b0) < 1e-6 || Math.abs(t - b0 - beatsPerBar / 2) < 1e-6;
            if (strong || i === rhythm.length - 1) m = nearestChordTone(m, bar.chordPcs);
            const dd = climax ? d : d;
            add(inst, { t, d: dd * 0.98, m, v: v(0.72 + (strong ? 0.12 : 0)), art: 'legato' });
            t += d;
          });
          break;
        }
        case 'bajo_largo': {
          const root = nearestChordTone(center, [bar.chordRootPc]);
          if (I > 1) {
            add(inst, { t: b0, d: beatsPerBar / 2, m: root, v: v(0.8), art: 'legato' });
            add(inst, { t: b0 + beatsPerBar / 2, d: beatsPerBar / 2, m: root, v: v(0.72), art: 'legato' });
          } else add(inst, { t: b0, d: beatsPerBar, m: root, v: v(0.75), art: 'legato' });
          break;
        }
        case 'bajo_pizz': {
          const root = nearestChordTone(center, [bar.chordRootPc]);
          const fifth = nearestChordTone(root + 7, [bar.chordPcs[2] ?? bar.chordRootPc]);
          const pat = rng() < 0.5 ? [0, 2] : [0, 1.5, 2, 3.5];
          pat.forEach((bt, i) => bt < beatsPerBar && add(inst, { t: b0 + bt, d: 0.45, m: i % 2 ? fifth : root, v: v(0.8), art: 'pizz' }));
          break;
        }
        case 'ostinato': {
          const vc = voiceChord(`${inst}` as ScoreInstrumentId, bar.chordPcs, center, 3);
          const pattern = ostinatoBySection.get(s.id)!.map((k) => vc[k]!);
          const eighths = I < 0.5 ? 0 : 1; // con poca intensidad, negras
          const step = eighths ? 0.5 : 1;
          let k = 0;
          for (let bt = 0; bt < beatsPerBar - 1e-6; bt += step, k++) {
            const accent = Math.abs(bt % 1) < 1e-6 && Math.floor(bt) % 2 === 0;
            add(inst, { t: b0 + bt, d: step * 0.9, m: pattern[k % 4]! + (k >= 4 && I > 0.9 ? 12 : 0), v: v(accent ? 0.62 : 0.48), art: 'staccato' });
          }
          break;
        }
        case 'arpegio': {
          const vc = voiceChord(`${inst}` as ScoreInstrumentId, bar.chordPcs, center - 5, 4);
          const notes = [...vc, ...vc.map((m) => m + 12)];
          const step = I > 1 ? 0.25 : 0.5;
          let k = 0;
          for (let bt = 0; bt < beatsPerBar - 1e-6; bt += step, k++) add(inst, { t: b0 + bt, d: step * 2.2, m: notes[k % notes.length]!, v: v(0.5), art: 'legato' });
          break;
        }
        case 'staccato_humor': {
          // figura cómica: corcheas cortas en contratiempo + bordadura al final del compás
          const vc = voiceChord(`${inst}` as ScoreInstrumentId, bar.chordPcs, center, 3);
          const fig = phraseBar === 0 ? [0.5, 1.5, 2.5, 3.5] : [0.5, 1.5, 3, 3.5];
          fig.forEach((bt, i) => {
            if (bt >= beatsPerBar) return;
            const m = i === fig.length - 1 && phraseBar === 1 ? vc[0]! + 2 : vc[i % vc.length]!;
            add(inst, { t: b0 + bt, d: 0.3, m, v: v(0.7), art: 'pizz' });
          });
          break;
        }
        case 'brillo': {
          const top = nearestChordTone(center, bar.chordPcs);
          add(inst, { t: b0, d: 1.5, m: top, v: v(0.55), art: 'legato' });
          if (bar.barInSection === 0 || rng() < 0.35) {
            add(inst, { t: b0 + 2, d: 0.5, m: nearestChordTone(top + 4, bar.chordPcs), v: v(0.45) });
            add(inst, { t: b0 + 2.5, d: 1.5, m: nearestChordTone(top + 7, bar.chordPcs), v: v(0.5) });
          }
          break;
        }
        case 'fanfarria': {
          const vc = voiceChord(inst, bar.chordPcs, center, 3);
          const rhythm: [number, number][] = [
            [0, 1.5],
            [1.5, 0.5],
            [2, 2],
          ];
          for (const [bt, d] of rhythm) for (const m of vc) add(inst, { t: b0 + bt, d: d * 0.95, m, v: v(bt === 0 ? 0.85 : 0.7), art: bt === 0 ? 'acento' : 'legato' });
          break;
        }
        case 'pulso_timbal': {
          const root = nearestChordTone(45, [bar.chordRootPc]);
          const five = nearestChordTone(root - 5, [bar.chordPcs[2] ?? bar.chordRootPc]);
          if (lastBarOfSection && I >= 0.7 && s.kind !== 'cierre') add(inst, { t: b0 + 2, d: 2, m: root, v: v(0.75), art: 'redoble' });
          else {
            add(inst, { t: b0, d: 1, m: root, v: v(0.8) });
            if (I > 0.95) add(inst, { t: b0 + 2, d: 1, m: five, v: v(0.65) });
          }
          break;
        }
        case 'redoble': {
          if (lastBarOfSection || bar.barInSection >= bar.sectionBars - 2) add(inst, { t: b0, d: beatsPerBar, m: 60, v: v(0.6), art: 'redoble' });
          break;
        }
        case 'golpes_climax': {
          if (inst === 'platillo') {
            if (bar.barInSection === 0) add(inst, { t: b0, d: 3, m: 60, v: v(0.85), art: 'crash' });
          } else {
            add(inst, { t: b0, d: 1, m: 36, v: v(0.85) });
            if (I > 1.1) add(inst, { t: b0 + 2, d: 1, m: 36, v: v(0.65) });
          }
          break;
        }
      }
    }
  }

  // 6) Marcadores
  const toBeat = (sec: number) => sec / beatSec;
  const masterAutomation: ScoreAutomationPoint[] = [];
  const tonicChord = (sec: number) => {
    const bar = bars[Math.max(0, Math.min(bars.length - 1, Math.floor((sec - gridOffsetSec) / barSec)))]!;
    return bar.chordPcs;
  };
  const cutRanges: [number, number][] = [];
  for (let i = 0; i < markers.length; i++) {
    const mk = markers[i]!;
    const bt = toBeat(mk.sec);
    const k = mk.intensity ?? 1;
    if (mk.kind === 'golpe') {
      const pcs = tonicChord(mk.sec);
      const root = nearestChordTone(45, [pcs[0]!]);
      add('timbales', { t: bt, d: 1.5, m: root, v: Math.min(1, 0.85 * k), art: 'acento' });
      add('gran_cassa', { t: bt, d: 1.5, m: 36, v: Math.min(1, 0.8 * k) });
      if (k >= 0.8) add('platillo', { t: bt, d: 3, m: 60, v: Math.min(1, 0.7 * k), art: 'crash' });
      for (const m of voiceChord('trompas', pcs, REGISTER.trompas, 3)) add('trompas', { t: bt, d: 1.2, m, v: Math.min(1, 0.8 * k), art: 'acento' });
      for (const m of voiceChord('cuerdas', pcs, REGISTER.cuerdas, 4)) add('cuerdas', { t: bt, d: 0.9, m, v: Math.min(1, 0.75 * k), art: 'acento' });
    } else if (mk.kind === 'crescendo') {
      const next = markers.slice(i + 1).find((m) => m.kind !== 'crescendo');
      const end = next ? next.sec : Math.min(dur, mk.sec + 3);
      const root = nearestChordTone(45, [tonicChord(mk.sec)[0]!]);
      add('timbales', { t: bt, d: toBeat(end) - bt, m: root, v: Math.min(1, 0.8 * k), art: 'redoble' });
      add('platillo', { t: bt, d: toBeat(end) - bt, m: 60, v: Math.min(1, 0.6 * k), art: 'swell' });
    } else if (mk.kind === 'silencio') {
      const resume = markers.slice(i + 1).find((m) => m.kind === 'retoma' || m.kind === 'golpe' || m.kind === 'remate');
      const end = resume ? resume.sec : Math.min(dur, mk.sec + 1.2);
      cutRanges.push([mk.sec, end]);
    } else if (mk.kind === 'remate') {
      cutRanges.push([mk.sec - 0.02, dur + 10]);
      // anacrusa de pizzicato (dominante → tónica) y acorde final corto de toda la orquesta
      const finalPcs = bars[bars.length - 1]!.chordPcs;
      const tonicNote = nearestChordTone(REGISTER.pizzicato, [finalPcs[0]!]);
      add('pizzicato', { t: bt - 1, d: 0.3, m: nearestChordTone(tonicNote - 5, [(finalPcs[0]! + 7) % 12]), v: 0.7, art: 'pizz', locked: true });
      add('pizzicato', { t: bt - 0.5, d: 0.3, m: nearestChordTone(tonicNote - 1, [(finalPcs[0]! + 11) % 12, (finalPcs[0]! + 7) % 12]), v: 0.72, art: 'pizz', locked: true });
      cutRanges[cutRanges.length - 1]![0] = mk.sec - 1.05 * beatSec; // la anacrusa queda sola
      const tutti: [ScoreInstrumentId, number, number][] = [
        ['pizzicato', 4, 0.9],
        ['cuerdas', 4, 0.85],
        ['trompas', 3, 0.85],
        ['piano', 4, 0.8],
        ['contrabajos', 1, 0.9],
        ['celesta', 2, 0.6],
      ];
      for (const [inst, voices, vel] of tutti) {
        voicings.delete(inst);
        for (const m of voiceChord(inst, finalPcs, REGISTER[inst], voices)) add(inst, { t: bt, d: 0.35, m, v: vel * k, art: inst === 'pizzicato' ? 'pizz' : 'staccato', locked: true });
      }
      add('timbales', { t: bt, d: 0.8, m: nearestChordTone(45, [finalPcs[0]!]), v: 0.9 * k, art: 'acento', locked: true });
    }
  }
  // Silencios: se cortan las notas (la reverberación decae natural) y la automatización baja. Las notas de los
  // marcadores (`locked`) no se cortan.
  for (const [inst, notes] of trackNotes) {
    trackNotes.set(
      inst,
      notes
        .filter((n) => n.locked || !cutRanges.some(([a, b]) => n.t * beatSec >= a && n.t * beatSec < b))
        .map((n) => {
          if (n.locked) return n;
          const s0 = n.t * beatSec;
          const s1 = (n.t + n.d) * beatSec;
          for (const [a] of cutRanges) if (s0 < a && s1 > a) return { ...n, d: Math.max(0.05, (a - s0) / beatSec) };
          return n;
        }),
    );
  }
  // Notas anteriores al inicio (rejilla desplazada): se recortan para empezar en 0
  for (const [inst, notes] of trackNotes) {
    trackNotes.set(
      inst,
      notes.filter((n) => n.t + n.d > 0.05).map((n) => (n.t < 0 ? { ...n, t: 0, d: n.d + n.t } : n)),
    );
  }
  // Automatización maestra: rampa por sección + silencios
  for (const s of sections) {
    masterAutomation.push({ sec: s.startSec, gain: s.kind === 'pausa' ? 0 : 0.7 + 0.25 * s.intensity });
  }
  for (const [a, b] of cutRanges) {
    if (b > dur) continue;
    const g = masterAutomation.filter((p) => p.sec <= a).pop()?.gain ?? 0.9;
    masterAutomation.push({ sec: a, gain: g }, { sec: a + 0.12, gain: 0.0 }, { sec: b - 0.05, gain: 0.0 }, { sec: b + 0.25, gain: g });
  }
  masterAutomation.sort((x, y) => x.sec - y.sec);

  // 7) Pistas en orden de orquesta
  const tracks: ScoreTrack[] = ORCHESTRA_ORDER.filter((i) => trackNotes.get(i)?.length).map((inst) => {
    const d = SCORE_INSTRUMENT_DEFAULTS[inst];
    const sd = style.defaults?.[inst];
    return {
      id: `trk_${inst}`,
      instrument: inst,
      label: d.label,
      gainDb: sd?.gainDb ?? d.gainDb,
      pan: sd?.pan ?? d.pan,
      reverbSend: sd?.send ?? d.send,
      notes: trackNotes.get(inst)!.sort((a, b) => a.t - b.t || a.m - b.m),
    };
  });

  return {
    version: 2,
    id: `score_${spec.styleId}_${spec.seed}`,
    name: spec.name ?? `${style.label} · semilla ${spec.seed}`,
    styleId: spec.styleId,
    seed: spec.seed,
    bpm,
    meter,
    gridOffsetSec,
    tonicMidi: tonic,
    mode,
    durationSec: dur,
    sections,
    markers,
    chordsPerBar: bars.map((b) => b.chordName),
    chordPcsPerBar: bars.map((b) => b.chordPcs),
    barScalesIv: bars.map((b) => b.scaleIv),
    tracks,
    masterAutomation,
    reverb: { ...style.reverb },
    createdAt: new Date(0).toISOString(),
  };
}

/** Segundos de un pulso de la partitura. */
export const scoreBeatSec = (score: Pick<MusicScore, 'bpm'>) => 60 / score.bpm;

/** Estadísticas para validar coherencia (notas fuera de escala, densidad, rango). */
export function scoreStats(score: MusicScore) {
  const scale = SCORE_MODES[score.mode].map((x) => (x + score.tonicMidi) % 12);
  const barSec = (60 / score.bpm) * score.meter[0] * (4 / score.meter[1]);
  const beatSec = 60 / score.bpm;
  let total = 0;
  let outOfScale = 0;
  let clashes = 0;
  for (const t of score.tracks) {
    if (t.instrument === 'gran_cassa' || t.instrument === 'caja' || t.instrument === 'platillo') continue;
    for (const n of t.notes) {
      total++;
      const pc = ((n.m % 12) + 12) % 12;
      if (!scale.includes(pc)) outOfScale++;
      const b = Math.max(0, Math.min(score.chordPcsPerBar.length - 1, Math.floor((n.t * beatSec - score.gridOffsetSec) / barSec + 1e-6)));
      const barScale = (score.barScalesIv[b] ?? []).map((x) => (x + score.tonicMidi) % 12);
      if (!barScale.includes(pc) && !(score.chordPcsPerBar[b] ?? []).includes(pc)) clashes++;
    }
  }
  return {
    tracks: score.tracks.length,
    notes: total,
    /** Notas fuera del modo (incluye préstamos modales legítimos del acorde). */
    outOfScaleRatio: total ? outOfScale / total : 0,
    /** Notas fuera de la escala del compás y de su acorde (choques reales). */
    clashRatio: total ? clashes / total : 0,
    bars: score.chordsPerBar.length,
  };
}
