/**
 * Síntesis orquestal del Music Engine 2.0 (dic-08): partitura → audio estéreo + pistas separadas (stems).
 *
 * Técnicas (evitar sonido «electrónico/alarma»):
 * - Cuerdas/metales/maderas: osciladores sin aliasing (PolyBLEP), varias voces desafinadas (sección), vibrato con
 *   retardo, ruido de arco/aliento, filtros que se abren con la dinámica, ataques y relajaciones suaves.
 * - Pizzicato, arpa, contrabajo pizz: cuerda pulsada física (Karplus-Strong con retardo fraccional).
 * - Piano: parciales inarmónicos (B), dos cuerdas por parcial (batido), doble caída y apagador.
 * - Timbales: modos de membrana con caída de afinación; gran cassa; caja con bordonera; platillo (ruido + parciales
 *   inarmónicos) con «crash» y «swell»; celesta (barras metálicas).
 * - Sala: reverberación FDN de 8 líneas (RT60 configurable, amortiguación de agudos, predelay) por envío.
 * - Automatización de volumen maestro y limitador suave. Determinista (ruido con semilla).
 */
import { mulberry32 } from './musicComposer';
import type { MusicScore, ScoreInstrumentId, ScoreNote, ScoreTrack } from './musicScore';

export interface RenderedScore {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  stems?: Record<string, { left: Float32Array; right: Float32Array }>;
  peakDb: number;
  rmsDb: number;
}

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const dbToGain = (db: number) => Math.pow(10, db / 20);

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/** Filtro paso bajo de 2 polos (dos one-pole en cascada) con corte por muestra. */
class Lp2 {
  a = 0;
  b = 0;
  run(x: number, coef: number): number {
    this.a += coef * (x - this.a);
    this.b += coef * (this.a - this.b);
    return this.b;
  }
}
const lpCoef = (fc: number, sr: number) => 1 - Math.exp((-2 * Math.PI * Math.min(fc, sr * 0.45)) / sr);

interface VoiceCtx {
  sr: number;
  rng: () => number;
}

/** Sección de cuerda/metal/madera con osciladores sierra o pulso. */
function renderSustained(
  out: Float32Array,
  ctx: VoiceCtx,
  start: number,
  durSec: number,
  f: number,
  vel: number,
  o: {
    voices: number;
    detuneCents: number;
    attack: number;
    release: number;
    vibHz: number;
    vibDepth: number;
    vibDelay: number;
    cutoffBase: number;
    cutoffVel: number;
    cutoffEnvMs?: number;
    wave: 'saw' | 'pulse' | 'tri';
    pulseWidth?: number;
    noise?: number;
    scoopCents?: number;
    tremoloHz?: number;
    swell?: boolean;
    level: number;
  },
): void {
  const { sr, rng } = ctx;
  const relN = Math.round(o.release * sr);
  const n = Math.round(durSec * sr) + relN;
  const i0 = Math.round(start * sr);
  if (i0 >= out.length) return;
  const voices = Array.from({ length: o.voices }, (_, k) => ({
    phase: rng(),
    det: Math.pow(2, ((k - (o.voices - 1) / 2) * o.detuneCents) / (1200 * Math.max(1, (o.voices - 1) / 2))),
    vibPh: rng() * 6.28,
    vibRate: o.vibHz * (0.92 + 0.16 * rng()),
  }));
  const lp = new Lp2();
  const hpState = { x: 0, y: 0 };
  const hpA = Math.exp((-2 * Math.PI * 60) / sr);
  let noiseLp = 0;
  const susN = Math.round(durSec * sr);
  const atkN = Math.max(1, Math.round(o.attack * sr));
  const cutTarget = o.cutoffBase + o.cutoffVel * vel;
  const envMsN = Math.max(1, Math.round(((o.cutoffEnvMs ?? 0) / 1000) * sr));
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const t = i / sr;
    // Envolvente: ataque curvo, sostenido (con «swell» opcional), relajación exponencial
    let env: number;
    if (i < atkN) env = Math.sin((Math.PI / 2) * (i / atkN));
    else env = 1;
    if (o.swell) env *= 0.55 + 0.45 * Math.min(1, i / Math.max(1, susN));
    if (i >= susN) env *= Math.exp((-5 * (i - susN)) / Math.max(1, relN));
    const vib = t > o.vibDelay ? Math.min(1, (t - o.vibDelay) / 0.4) * o.vibDepth : 0;
    const scoop = o.scoopCents ? Math.pow(2, (-o.scoopCents * Math.exp(-t / 0.045)) / 1200) : 1;
    let s = 0;
    for (const v of voices) {
      const fv = f * v.det * scoop * (1 + vib * Math.sin(v.vibPh + 2 * Math.PI * v.vibRate * t));
      const dt = fv / sr;
      v.phase += dt;
      if (v.phase >= 1) v.phase -= 1;
      if (o.wave === 'saw') s += 2 * v.phase - 1 - polyBlep(v.phase, dt);
      else if (o.wave === 'pulse') {
        const pw = o.pulseWidth ?? 0.5;
        let y = v.phase < pw ? 1 : -1;
        y += polyBlep(v.phase, dt);
        const p2 = (v.phase + 1 - pw) % 1;
        y -= polyBlep(p2, dt);
        s += y;
      } else s += 1 - 4 * Math.abs(Math.round(v.phase) - v.phase); // triángulo (suave, pocas armónicas)
    }
    s /= Math.sqrt(o.voices);
    if (o.noise) {
      noiseLp += 0.25 * (rng() * 2 - 1 - noiseLp);
      s += noiseLp * o.noise * (0.5 + 0.5 * env);
    }
    const cutEnv = o.cutoffEnvMs ? Math.min(1, i / envMsN) : 1;
    const fc = f * 1.2 + (cutTarget - f * 1.2) * cutEnv * env;
    let y = lp.run(s, lpCoef(Math.max(f * 1.1, fc), sr));
    // paso alto suave (quita retumbe)
    const hp = hpA * (hpState.y + y - hpState.x);
    hpState.x = y;
    hpState.y = hp;
    y = hp;
    const trem = o.tremoloHz ? 0.75 + 0.25 * Math.sin(2 * Math.PI * o.tremoloHz * t) : 1;
    out[i0 + i] += y * env * vel * o.level * trem;
  }
}

/** Cuerda pulsada (Karplus-Strong con retardo fraccional). */
function renderPluck(out: Float32Array, ctx: VoiceCtx, start: number, f: number, vel: number, decaySec: number, brightness: number, level: number, maxDurSec: number): void {
  const { sr, rng } = ctx;
  const period = sr / f;
  const N = Math.floor(period);
  const frac = period - N;
  const buf = new Float32Array(N + 2);
  // excitación: ruido filtrado según brillo (dedo vs púa)
  let lpState = 0;
  for (let k = 0; k < buf.length; k++) {
    lpState += brightness * (rng() * 2 - 1 - lpState);
    buf[k] = lpState;
  }
  // ganancia de lazo para la caída deseada
  const loopGain = Math.pow(10, -3 / (decaySec * f));
  const i0 = Math.round(start * sr);
  const n = Math.min(Math.round(maxDurSec * sr), out.length - i0);
  let idx = 0;
  let prev = 0;
  const body = new Lp2();
  const bodyC = lpCoef(Math.min(5200, f * 9), sr);
  for (let i = 0; i < n; i++) {
    const a = buf[idx]!;
    const b = buf[(idx + 1) % buf.length]!;
    const y = a + (b - a) * frac;
    const avg = 0.5 * (y + prev);
    prev = y;
    buf[idx] = avg * loopGain;
    idx = (idx + 1) % (N + 1);
    const fade = i > n - 400 ? (n - i) / 400 : 1;
    out[i0 + i] += body.run(y, bodyC) * vel * level * fade;
  }
}

function renderPiano(out: Float32Array, ctx: VoiceCtx, start: number, durSec: number, f: number, vel: number, level: number): void {
  const { sr, rng } = ctx;
  const B = 0.00035 * Math.pow(f / 261.6, 0.5);
  const partials = Math.max(3, Math.min(12, Math.floor(5200 / f)));
  const t60Base = Math.max(0.9, 7.5 * Math.pow(261.6 / f, 0.55));
  const relN = Math.round(0.16 * sr);
  const susN = Math.round(Math.max(0.08, durSec) * sr);
  const total = Math.min(susN + relN, Math.round(t60Base * sr));
  const i0 = Math.round(start * sr);
  const bright = 0.45 + 0.55 * vel;
  const ps = Array.from({ length: partials }, (_, k0) => {
    const k = k0 + 1;
    return {
      w: (2 * Math.PI * f * k * Math.sqrt(1 + B * k * k)) / sr,
      w2: (2 * Math.PI * f * k * Math.sqrt(1 + B * k * k) * 1.0009) / sr,
      a: Math.pow(k, -1.25) * Math.pow(bright, k * 0.35),
      fast: Math.exp(-1 / (sr * 0.18 / (1 + 0.15 * k))),
      slow: Math.exp(-1 / (sr * (t60Base / 6.9) / (1 + 0.28 * k))),
      ph: rng() * 6.28,
    };
  });
  let hammerLp = 0;
  for (let i = 0; i < total && i0 + i < out.length; i++) {
    let s = 0;
    for (const p of ps) {
      const env = 0.55 * Math.pow(p.fast, i) + 0.45 * Math.pow(p.slow, i);
      s += p.a * env * (Math.sin(p.ph + p.w * i) + 0.6 * Math.sin(p.ph + p.w2 * i));
    }
    if (i < sr * 0.006) {
      hammerLp += 0.3 * (rng() * 2 - 1 - hammerLp);
      s += hammerLp * 0.6 * vel;
    }
    const damper = i >= susN ? Math.exp((-6 * (i - susN)) / relN) : 1;
    const atk = Math.min(1, i / (sr * 0.002));
    out[i0 + i] += s * 0.42 * vel * level * damper * atk;
  }
}

function renderTimpani(out: Float32Array, ctx: VoiceCtx, start: number, durSec: number, f: number, vel: number, roll: boolean, level: number): void {
  const { sr, rng } = ctx;
  // el timbalero apaga el parche al final de la nota (golpes y remates secos; los redobles se apagan al terminar)
  const dampAt = roll ? durSec + 0.35 : Math.max(0.25, durSec);
  const strike = (t0: number, v: number) => {
    const modes = [
      [1, 1, 1.9],
      [1.5, 0.5, 1.3],
      [1.98, 0.32, 1.0],
      [2.44, 0.2, 0.8],
      [2.9, 0.12, 0.6],
    ];
    const i0 = Math.round(t0 * sr);
    const n = Math.min(Math.round(2.2 * sr), out.length - i0);
    let nl = 0;
    const phases = modes.map(() => rng() * 6.28);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const glide = 1 + 0.015 * Math.exp(-t / 0.08);
      let s = 0;
      modes.forEach(([r, a, dec], k) => {
        s += a! * Math.exp(-t / dec!) * Math.sin(phases[k]! + 2 * Math.PI * f * r! * glide * t);
      });
      if (i < sr * 0.03) {
        nl += 0.15 * (rng() * 2 - 1 - nl);
        s += nl * 1.2 * (1 - i / (sr * 0.03));
      }
      const tAbs = t0 - start + t;
      const damp = tAbs > dampAt ? Math.exp(-(tAbs - dampAt) / 0.12) : 1;
      out[i0 + i] += s * v * level * 0.6 * damp;
    }
  };
  if (!roll) {
    strike(start, vel);
    return;
  }
  // redoble: golpes alternos cada ~55 ms con crescendo
  const strokes = Math.max(2, Math.floor(durSec / 0.055));
  for (let k = 0; k < strokes; k++) {
    const x = k / strokes;
    strike(start + k * 0.055 + (rng() - 0.5) * 0.008, vel * (0.25 + 0.75 * x * x) * (0.85 + 0.3 * rng()) * 0.45);
  }
}

function renderNoiseHit(
  out: Float32Array,
  ctx: VoiceCtx,
  start: number,
  durSec: number,
  vel: number,
  kind: 'gran_cassa' | 'caja' | 'crash' | 'swell',
  level: number,
): void {
  const { sr, rng } = ctx;
  const i0 = Math.round(start * sr);
  if (kind === 'gran_cassa') {
    const n = Math.min(Math.round(1.8 * sr), out.length - i0);
    let nl = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const f = 46 + 18 * Math.exp(-t / 0.05);
      nl += 0.05 * (rng() * 2 - 1 - nl);
      const s = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.55) + 0.4 * Math.sin(2 * Math.PI * f * 1.6 * t) * Math.exp(-t / 0.3) + nl * 2.5 * Math.exp(-t / 0.04);
      out[i0 + i] += s * vel * level * 0.9;
    }
    return;
  }
  if (kind === 'caja') {
    // redoble de caja: golpes de 1/32 aprox. (18 por segundo) con crescendo
    const strokes = Math.max(2, Math.floor(durSec * 18));
    for (let k = 0; k < strokes; k++) {
      const x = k / strokes;
      const v = vel * (0.2 + 0.8 * x * x) * (0.8 + 0.4 * rng());
      const j0 = i0 + Math.round((k / 18) * sr);
      const n = Math.min(Math.round(0.12 * sr), out.length - j0);
      let hp = 0;
      let prev = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const w = rng() * 2 - 1;
        hp = 0.85 * (hp + w - prev);
        prev = w;
        out[j0 + i] += (hp * Math.exp(-t / 0.035) + 0.5 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.02)) * v * level * 0.5;
      }
    }
    return;
  }
  // Platillo: ruido de agudos + parciales inarmónicos. crash = caída larga; swell = crescendo hasta el final
  const n = Math.min(Math.round((kind === 'swell' ? durSec + 0.6 : 3.5) * sr), out.length - i0);
  const partials = [3410, 4870, 5730, 6990, 8120, 9480].map((p) => ({ w: (2 * Math.PI * p * (0.97 + 0.06 * rng())) / sr, ph: rng() * 6.28 }));
  let hp = 0;
  let prev = 0;
  const swellN = Math.round(durSec * sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const w = rng() * 2 - 1;
    hp = 0.92 * (hp + w - prev);
    prev = w;
    let s = hp * 0.8;
    for (const p of partials) s += 0.08 * Math.sin(p.ph + p.w * i);
    let env: number;
    if (kind === 'crash') env = Math.exp(-t / 1.1) * Math.min(1, i / (sr * 0.002));
    else env = i < swellN ? Math.pow(i / swellN, 2.2) : Math.exp(-(i - swellN) / (sr * 0.25));
    out[i0 + i] += s * env * vel * level * 0.5;
  }
}

function renderBell(out: Float32Array, ctx: VoiceCtx, start: number, f: number, vel: number, level: number): void {
  const { sr } = ctx;
  const partials = [
    [1, 1, 1.6],
    [3.98, 0.32, 0.6],
    [9.1, 0.12, 0.25],
  ];
  const i0 = Math.round(start * sr);
  const n = Math.min(Math.round(2.4 * sr), out.length - i0);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (const [r, a, d] of partials) s += a! * Math.exp(-t / d!) * Math.sin(2 * Math.PI * f * r! * t);
    out[i0 + i] += s * vel * level * 0.35 * Math.min(1, i / (sr * 0.001));
  }
}

function renderNote(out: Float32Array, ctx: VoiceCtx, inst: ScoreInstrumentId, n: ScoreNote, beatSec: number): void {
  const start = n.t * beatSec;
  if (start < 0) return;
  const dur = Math.max(0.03, n.d * beatSec);
  const f = hz(n.m);
  const v = n.v;
  const acc = n.art === 'acento';
  const stacc = n.art === 'staccato';
  switch (inst) {
    case 'cuerdas':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 5, detuneCents: 14, attack: acc ? 0.04 : 0.32, release: acc ? 0.35 : 0.7, vibHz: 5.2, vibDepth: 0.0028, vibDelay: 0.3,
        cutoffBase: 1500, cutoffVel: 2600, wave: 'saw', noise: 0.03, swell: n.art === 'legato' && dur > 1.2, level: 0.32,
        tremoloHz: n.art === 'tremolo' ? 13 : undefined,
      });
    case 'violines':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 3, detuneCents: 9, attack: 0.09, release: 0.45, vibHz: 5.6, vibDepth: 0.0045, vibDelay: 0.18,
        cutoffBase: 2200, cutoffVel: 3400, wave: 'saw', noise: 0.04, level: 0.36,
      });
    case 'cellos':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 3, detuneCents: 8, attack: 0.12, release: 0.5, vibHz: 5, vibDepth: 0.004, vibDelay: 0.22,
        cutoffBase: 900, cutoffVel: 1800, wave: 'saw', noise: 0.035, level: 0.42,
      });
    case 'contrabajos':
      if (n.art === 'pizz') return renderPluck(out, ctx, start, f, v, 0.9, 0.35, 0.95, dur + 0.9);
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 2, detuneCents: 6, attack: 0.14, release: 0.5, vibHz: 4.6, vibDepth: 0.003, vibDelay: 0.3,
        cutoffBase: 420, cutoffVel: 900, wave: 'saw', noise: 0.02, level: 0.55,
      });
    case 'pizzicato':
      return renderPluck(out, ctx, start, f, v, 0.42, 0.45, 0.85, 0.7);
    case 'arpa':
      return renderPluck(out, ctx, start, f, v, 2.6, 0.62, 0.65, 3);
    case 'piano':
      return renderPiano(out, ctx, start, stacc ? Math.min(dur, 0.25) : dur, f, v, 0.8);
    case 'celesta':
      return renderBell(out, ctx, start, f, v, 0.7);
    case 'flauta':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 1, detuneCents: 0, attack: 0.07, release: 0.25, vibHz: 5, vibDepth: 0.004, vibDelay: 0.2,
        cutoffBase: 1800, cutoffVel: 1400, wave: 'tri', noise: 0.06, level: 0.5,
      });
    case 'clarinete':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 1, detuneCents: 0, attack: 0.05, release: 0.18, vibHz: 4.8, vibDepth: 0.0015, vibDelay: 0.3,
        cutoffBase: 1300, cutoffVel: 1600, wave: 'pulse', pulseWidth: 0.5, noise: 0.02, level: 0.32,
      });
    case 'fagot':
      return renderSustained(out, ctx, start, stacc ? Math.min(dur, 0.18) : dur, f, v, {
        voices: 1, detuneCents: 0, attack: 0.035, release: 0.12, vibHz: 4.6, vibDepth: 0.002, vibDelay: 0.3,
        cutoffBase: 650, cutoffVel: 900, wave: 'pulse', pulseWidth: 0.28, noise: 0.015, level: 0.4,
      });
    case 'trompas':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 2, detuneCents: 7, attack: acc ? 0.035 : 0.09, release: 0.4, vibHz: 4.8, vibDepth: 0.0018, vibDelay: 0.35,
        cutoffBase: 520, cutoffVel: 1500, cutoffEnvMs: acc ? 70 : 160, wave: 'saw', scoopCents: 25, level: 0.34,
      });
    case 'trompetas':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 2, detuneCents: 6, attack: 0.03, release: 0.25, vibHz: 5.2, vibDepth: 0.002, vibDelay: 0.3,
        cutoffBase: 900, cutoffVel: 2600, cutoffEnvMs: 60, wave: 'saw', scoopCents: 30, level: 0.26,
      });
    case 'trombones':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 2, detuneCents: 6, attack: 0.08, release: 0.4, vibHz: 4.5, vibDepth: 0.0015, vibDelay: 0.4,
        cutoffBase: 420, cutoffVel: 1100, cutoffEnvMs: 140, wave: 'saw', scoopCents: 20, level: 0.36,
      });
    case 'timbales':
      return renderTimpani(out, ctx, start, dur, f, v, n.art === 'redoble', 0.9);
    case 'gran_cassa':
      return renderNoiseHit(out, ctx, start, dur, v, 'gran_cassa', 0.9);
    case 'caja':
      return renderNoiseHit(out, ctx, start, dur, v, 'caja', 0.7);
    case 'platillo':
      return renderNoiseHit(out, ctx, start, dur, v, n.art === 'swell' ? 'swell' : 'crash', 0.7);
    case 'pad':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 4, detuneCents: 16, attack: 0.9, release: 1.4, vibHz: 0.3, vibDepth: 0.002, vibDelay: 0,
        cutoffBase: 700, cutoffVel: 900, wave: 'saw', level: 0.22,
      });
    case 'sinte':
      return renderSustained(out, ctx, start, dur, f, v, {
        voices: 2, detuneCents: 10, attack: 0.01, release: 0.12, vibHz: 0, vibDepth: 0, vibDelay: 0,
        cutoffBase: 600, cutoffVel: 2400, cutoffEnvMs: 40, wave: 'saw', level: 0.2,
      });
  }
}

/** Reverberación FDN de 8 líneas (estéreo), in-place sobre el bus de envío → devuelve la cola. */
function fdnReverb(sendL: Float32Array, sendR: Float32Array, sr: number, rt60: number, predelayMs: number): { l: Float32Array; r: Float32Array } {
  const n = sendL.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const delaysMs = [29.7, 37.1, 41.1, 43.7, 53.3, 61.7, 67.9, 79.3];
  const lines = delaysMs.map((ms) => {
    const len = Math.round((ms / 1000) * sr);
    return { buf: new Float32Array(len), idx: 0, g: Math.pow(10, (-3 * len) / (rt60 * sr)), lp: 0 };
  });
  const pre = Math.max(1, Math.round((predelayMs / 1000) * sr));
  const preL = new Float32Array(pre);
  const preR = new Float32Array(pre);
  let pi = 0;
  const damp = 0.32; // agudos que decaen más rápido
  const x = new Float32Array(8);
  for (let i = 0; i < n; i++) {
    const inL = preL[pi]!;
    const inR = preR[pi]!;
    preL[pi] = sendL[i]!;
    preR[pi] = sendR[i]!;
    pi = (pi + 1) % pre;
    for (let k = 0; k < 8; k++) {
      const ln = lines[k]!;
      const y = ln.buf[ln.idx]!;
      ln.lp += (1 - damp) * (y - ln.lp);
      x[k] = ln.lp * ln.g;
    }
    // mezcla de Hadamard 8×8 (ortogonal, normalizada)
    const a0 = x[0]! + x[1]!, a1 = x[0]! - x[1]!, a2 = x[2]! + x[3]!, a3 = x[2]! - x[3]!;
    const a4 = x[4]! + x[5]!, a5 = x[4]! - x[5]!, a6 = x[6]! + x[7]!, a7 = x[6]! - x[7]!;
    const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3, b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
    const s = 0.35355339; // 1/√8
    const m = [b0 + b4, b1 + b5, b2 + b6, b3 + b7, b0 - b4, b1 - b5, b2 - b6, b3 - b7];
    for (let k = 0; k < 8; k++) {
      const ln = lines[k]!;
      const inj = k % 2 === 0 ? inL : inR;
      ln.buf[ln.idx] = m[k]! * s + inj * 0.5;
      ln.idx = (ln.idx + 1) % ln.buf.length;
    }
    outL[i] = x[0]! + x[2]! + x[4]! + x[6]!;
    outR[i] = x[1]! + x[3]! + x[5]! + x[7]!;
  }
  return { l: outL, r: outR };
}

function automationAt(points: readonly { sec: number; gain: number }[], sec: number): number {
  if (!points.length) return 1;
  if (sec <= points[0]!.sec) return points[0]!.gain;
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const q = points[i - 1]!;
    if (sec <= p.sec) return q.gain + ((p.gain - q.gain) * (sec - q.sec)) / Math.max(1e-6, p.sec - q.sec);
  }
  return points[points.length - 1]!.gain;
}

export interface RenderScoreOptions {
  sampleRate?: number;
  /** Devolver pistas separadas (para mezcla individual en el editor). */
  stems?: boolean;
  /** Pico máximo del máster (dBFS). Por defecto −1. */
  ceilingDb?: number;
}

export function renderScore(score: MusicScore, opts: RenderScoreOptions = {}): RenderedScore {
  const sr = opts.sampleRate ?? 44100;
  const beatSec = 60 / score.bpm;
  const tail = 2.5;
  const n = Math.ceil((score.durationSec + tail) * sr);
  const mixL = new Float32Array(n);
  const mixR = new Float32Array(n);
  const sendL = new Float32Array(n);
  const sendR = new Float32Array(n);
  const anySolo = score.tracks.some((t) => t.solo);
  const stems: Record<string, { left: Float32Array; right: Float32Array }> = {};
  score.tracks.forEach((track: ScoreTrack, ti) => {
    if (track.muted || (anySolo && !track.solo)) return;
    const mono = new Float32Array(n);
    const ctx: VoiceCtx = { sr, rng: mulberry32(score.seed * 131 + ti * 977 + 3) };
    for (const note of track.notes) renderNote(mono, ctx, track.instrument, note, beatSec);
    const g = dbToGain(track.gainDb);
    const pan = Math.max(-1, Math.min(1, track.pan));
    const gl = Math.cos(((pan + 1) * Math.PI) / 4) * g;
    const gr = Math.sin(((pan + 1) * Math.PI) / 4) * g;
    // ancho estéreo de secciones: pequeño retardo (Haas) decorrelado en el lado contrario
    const wide = track.instrument === 'cuerdas' || track.instrument === 'pad' || track.instrument === 'violines';
    const haas = wide ? Math.round(0.011 * sr) : 0;
    const L = opts.stems ? new Float32Array(n) : null;
    const R = opts.stems ? new Float32Array(n) : null;
    for (let i = 0; i < n; i++) {
      const s = mono[i]!;
      const sd = haas && i >= haas ? mono[i - haas]! : s;
      const l = s * gl;
      const r = (wide ? 0.6 * s + 0.4 * sd : s) * gr;
      mixL[i] += l;
      mixR[i] += r;
      sendL[i] += l * track.reverbSend;
      sendR[i] += r * track.reverbSend;
      if (L && R) {
        L[i] = l;
        R[i] = r;
      }
    }
    if (L && R) stems[track.id] = { left: L, right: R };
  });
  const rev = fdnReverb(sendL, sendR, sr, score.reverb.rt60, score.reverb.predelayMs);
  const wet = score.reverb.wet;
  // Automatización maestra + suma de la sala + limitador suave
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = automationAt(score.masterAutomation, i / sr);
    mixL[i] = (mixL[i]! + rev.l[i]! * wet) * a;
    mixR[i] = (mixR[i]! + rev.r[i]! * wet) * a;
    peak = Math.max(peak, Math.abs(mixL[i]!), Math.abs(mixR[i]!));
  }
  // Limpieza de graves del máster: paso alto 38 Hz (2 polos) + estante grave −3 dB bajo ~120 Hz (evita retumbe)
  {
    const hpC = Math.exp((-2 * Math.PI * 38) / sr);
    const shelfC = lpCoef(120, sr);
    for (const ch of [mixL, mixR]) {
      let x1 = 0, y1 = 0, x2 = 0, y2 = 0, low = 0;
      for (let i = 0; i < n; i++) {
        const x = ch[i]!;
        const a = hpC * (y1 + x - x1);
        x1 = x;
        y1 = a;
        const b = hpC * (y2 + a - x2);
        x2 = a;
        y2 = b;
        low += shelfC * (b - low);
        ch[i] = b - 0.29 * low;
      }
    }
    peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mixL[i]!), Math.abs(mixR[i]!));
  }
  const ceiling = dbToGain(opts.ceilingDb ?? -1);
  const pre = peak > 0 ? Math.min(4, (ceiling * 1.25) / peak) : 1;
  let sumSq = 0;
  let outPeak = 0;
  const soft = (x: number) => ceiling * Math.tanh(x / ceiling);
  for (let i = 0; i < n; i++) {
    mixL[i] = soft(mixL[i]! * pre);
    mixR[i] = soft(mixR[i]! * pre);
    sumSq += mixL[i]! * mixL[i]! + mixR[i]! * mixR[i]!;
    outPeak = Math.max(outPeak, Math.abs(mixL[i]!), Math.abs(mixR[i]!));
  }
  if (opts.stems) for (const st of Object.values(stems)) for (let i = 0; i < n; i++) {
    st.left[i] *= pre;
    st.right[i] *= pre;
  }
  return {
    left: mixL,
    right: mixR,
    sampleRate: sr,
    durationSec: n / sr,
    ...(opts.stems ? { stems } : {}),
    peakDb: 20 * Math.log10(Math.max(1e-9, outPeak)),
    rmsDb: 10 * Math.log10(Math.max(1e-12, sumSq / (2 * n))),
  };
}

/** WAV estéreo PCM 16 bits. */
export function encodeStereoWav(left: Float32Array, right: Float32Array, sampleRate: number): ArrayBuffer {
  const n = Math.min(left.length, right.length);
  const buf = new ArrayBuffer(44 + n * 4);
  const dv = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 4, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * 4, true);
  dv.setUint16(32, 4, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    dv.setInt16(44 + i * 4, Math.max(-32768, Math.min(32767, Math.round(left[i]! * 32767))), true);
    dv.setInt16(46 + i * 4, Math.max(-32768, Math.min(32767, Math.round(right[i]! * 32767))), true);
  }
  return buf;
}
