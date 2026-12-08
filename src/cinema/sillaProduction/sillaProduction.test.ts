/**
 * «¿Sabías que puedes sentarte en una puta silla?» (Archivo Insólito 04/07): proyecto editable, mezcla con la voz
 * dominante (medida con la narración real si hay ffmpeg), dirección determinista con contactos físicos, rótulos sin
 * solapes y subtítulos alineados a las frases medidas.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { buildStylizedHumanRig } from '../../humanStudio/StylizedHumanBuilder';
import { sitContactTimes, type SeatRig } from '../../humanStudio/humanSeatInteraction';
import { deserializeTimeline, findTrack, serializeTimeline, validateTimeline, type CinematicTimelineProject, type TimelineAudioSource } from '../../editor/cinematicTimeline';
import { layoutCallouts, calloutOverlaps } from '../shared/overlayCallouts';
import { resolveCameraCollision } from '../shared/cameraCollision';
import { createSillaCastProfiles } from './sillaCast';
import {
  SILLA_CONTACT_SEC,
  SILLA_MUSIC_GAIN,
  SILLA_NARRATION_SEC,
  SILLA_PHRASES,
  SILLA_SCIENTISTS_FINAL,
  applyTranscriptToSillaProject,
  createSillaProject,
  sfxSourceKey,
  sillaMusicSpec,
  subtitleRuns,
  type SfxPayload,
  type SubtitlePayload,
} from './sillaProject';
import { SILLA_ACTORS, evaluateSillaFrame, planSillaPerformance, sitTimelineFromClip } from './sillaDirector';
import { measureVoiceDominance, renderSillaMusic, renderSillaSfxSources } from './sillaAudio';

const NARRATION_MP3 = new URL('../../../public/productions/silla/sentarte_en_una_puta_silla.mp3', import.meta.url);

test('proyecto: valida, narración intacta, música al 15 %, 12 pistas y guardar/abrir sin pérdidas', () => {
  const p = createSillaProject();
  assert.deepEqual(validateTimeline(p), []);
  assert.equal(p.tracks.length, 12);
  const narr = p.clips.filter((c) => findTrack(p, c.trackId)?.kind === 'narracion');
  assert.equal(narr.length, 1);
  assert.equal(narr[0]!.startSec, 0);
  assert.equal(narr[0]!.sourceInSec, 0);
  assert.ok(Math.abs(narr[0]!.durationSec - SILLA_NARRATION_SEC) < 1e-6, 'la narración no se corta ni se acelera');
  assert.equal(narr[0]!.gainDb, 0);
  const music = p.tracks.find((t) => t.kind === 'musica')!;
  assert.ok(Math.abs(10 ** (music.gainDb / 20) - SILLA_MUSIC_GAIN) < 0.002, `música ${music.gainDb} dB ≈ 15 %`);
  assert.ok(music.duck && music.duck.keyTrackId === narr[0]!.trackId, 'la música se agacha bajo la voz');
  assert.ok(p.durationSec >= SILLA_NARRATION_SEC);
  const json = serializeTimeline(p);
  const back = deserializeTimeline(json);
  assert.deepEqual(JSON.parse(serializeTimeline(back)), JSON.parse(json), 'guardar → abrir → guardar sin pérdidas');
  assert.equal(back.clips.length, p.clips.length);
});

test('efectos: todos sintetizables por el motor propio y ninguno pisa un golpe de narración', () => {
  const p = createSillaProject();
  const src = renderSillaSfxSources(p, 16000);
  const sfx = p.clips.filter((c) => findTrack(p, c.trackId)?.kind === 'sfx');
  assert.ok(sfx.length >= 20);
  for (const c of sfx) {
    const key = sfxSourceKey(c.payload as unknown as SfxPayload);
    assert.ok(src[key] && src[key]!.left.length > 0, `sin audio para ${key}`);
    let peak = 0;
    for (const v of src[key]!.left) peak = Math.max(peak, Math.abs(v));
    assert.ok(Number.isFinite(peak) && peak > 0.01 && peak <= 1.0001, `${key}: pico ${peak}`);
  }
  // el contacto con el asiento cae en la pausa medida antes del golpe 10
  const contact = sfx.find((c) => (c.payload as unknown as SfxPayload).id === 'contacto_asiento');
  assert.ok(contact, 'hay golpe de contacto');
  assert.ok(contact!.startSec > SILLA_PHRASES[9]!.endSec && contact!.startSec < SILLA_PHRASES[10]!.startSec);
});

test('mezcla: la narración domina ≥ 10 dB en cada frase (narración real decodificada con ffmpeg)', { skip: !existsSync(NARRATION_MP3) || spawnSync('ffmpeg', ['-version']).status !== 0 }, () => {
  const sr = 48000; // la frecuencia de la mezcla final (la música sintetizada depende de ella)
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', NARRATION_MP3.pathname, '-f', 'f32le', '-ac', '2', '-ar', String(sr), '-'], { maxBuffer: 128 * 1024 * 1024 });
  assert.equal(dec.status, 0);
  const all = new Float32Array(dec.stdout.buffer.slice(dec.stdout.byteOffset, dec.stdout.byteOffset + dec.stdout.byteLength));
  const left = new Float32Array(all.length / 2);
  const right = new Float32Array(all.length / 2);
  for (let i = 0; i < left.length; i++) {
    left[i] = all[2 * i]!;
    right[i] = all[2 * i + 1]!;
  }
  assert.ok(Math.abs(left.length / sr - SILLA_NARRATION_SEC) < 0.08, `duración ${left.length / sr}`);
  const p = createSillaProject();
  const music = renderSillaMusic(sillaMusicSpec(), sr);
  const narrClip = p.clips.find((c) => findTrack(p, c.trackId)?.kind === 'narracion')!;
  const musicClip = p.clips.find((c) => findTrack(p, c.trackId)?.kind === 'musica')!;
  const sources: Record<string, TimelineAudioSource> = { ...renderSillaSfxSources(p, sr), [narrClip.sourceId!]: { left, right, sampleRate: sr }, [musicClip.sourceId!]: music.source };
  const dom = measureVoiceDominance(p, sources, sr);
  assert.ok(dom.minDb >= 10, `voz sobre fondo: mínima ${dom.minDb.toFixed(1)} dB (${dom.perPhraseDb.map((d) => d.toFixed(1)).join(' ')})`);
});

let planned: { project: CinematicTimelineProject; plan: ReturnType<typeof planSillaPerformance> } | null = null;
const getPlan = () => {
  if (!planned) {
    const prof = createSillaCastProfiles();
    const rigs = Object.fromEntries(SILLA_ACTORS.map((a) => [a, buildStylizedHumanRig(prof[a], { lod: 1, castShadow: false }) as unknown as SeatRig])) as Record<(typeof SILLA_ACTORS)[number], SeatRig>;
    const project = createSillaProject();
    planned = { project, plan: planSillaPerformance(rigs as never, project) };
  }
  return planned;
};

test('dirección: determinista, sentarse sin penetración, peso en el asiento en la pausa, científicos en su marca', () => {
  const { project, plan } = getPlan();
  const m = plan.sit.metrics;
  assert.equal(m.rigidPenetrationM, 0, 'sin penetración rígida');
  assert.ok(plan.sit.contact.feetOnFloor, 'pies en el suelo');
  assert.ok(plan.sit.contact.backContact, 'espalda en el respaldo');
  assert.ok(m.footSlideM < 0.004, `pies sin deslizar (${m.footSlideM})`);
  const sitClip = project.clips.find((c) => (c.payload as { kind?: string }).kind === 'sentarse')!;
  const ct = sitContactTimes(plan.sit, sitTimelineFromClip(sitClip));
  assert.ok(Math.abs(ct.weightOnSeatSec - SILLA_CONTACT_SEC) < 0.05, `peso en el asiento a ${ct.weightOnSeatSec.toFixed(2)} s`);
  assert.ok(ct.weightOnSeatSec > SILLA_PHRASES[9]!.endSec && ct.weightOnSeatSec < SILLA_PHRASES[10]!.startSec);
  assert.ok(ct.firstTouchSec <= ct.weightOnSeatSec);
  // la carga sentada se reparte entre asiento y pies (modelo de dos apoyos) y suma 1
  assert.ok(Math.abs(plan.seatedLoad.seatFrac + plan.seatedLoad.feetFrac - 1) < 1e-6);
  assert.ok(plan.seatedLoad.seatFrac > 0.6 && plan.seatedLoad.seatFrac < 0.95);
  for (const t of [1.2, 9.5, 16, 24.6, 27.9, 30.8, 33]) {
    const a = evaluateSillaFrame(project, plan, t);
    const b = evaluateSillaFrame(project, plan, t);
    assert.deepEqual(a.actors.daniel, b.actors.daniel, `determinista en ${t}`);
    assert.ok(a.camera, `hay cámara en ${t}`);
  }
  const late = evaluateSillaFrame(project, plan, 33);
  assert.deepEqual(late.actors.cientifica.rootPos, SILLA_SCIENTISTS_FINAL.cientifica.pos);
  assert.equal(late.sitPhase === 'cruzado' || late.sitPhase === 'sentado' || late.sitPhase === 'cruzar', true, late.sitPhase);
  // gestos planeados (sin NaN) para cada actor con gestos
  for (const [k, kp] of plan.gestureCache) for (const r of Object.values(kp.arms)) assert.ok(r!.every(Number.isFinite), k);
});

test('subtítulos: transcripción alineada a las frases medidas, sin solapes, máx. 2 líneas, palabras clave en amarillo', () => {
  const text = SILLA_PHRASES.map((_, i) => (i === 3 ? 'la *ciencia* de sentarse en una silla común y corriente' : `frase número ${i + 1} sobre la silla`)).join('\n');
  const p = applyTranscriptToSillaProject(createSillaProject(), text);
  assert.deepEqual(validateTimeline(p), []);
  const subs = p.clips.filter((c) => findTrack(p, c.trackId)?.kind === 'subtitulos' && (c.payload as unknown as SubtitlePayload).text);
  assert.ok(subs.length >= SILLA_PHRASES.length);
  for (const c of subs) {
    const sp = c.payload as unknown as SubtitlePayload;
    assert.ok(sp.text.length <= 60, `≤ 60 caracteres: «${sp.text}»`);
    const ph = SILLA_PHRASES[sp.phraseIndex]!;
    assert.ok(c.startSec >= ph.startSec - 0.25 && c.startSec + c.durationSec <= ph.endSec + 0.6, `alineado a la frase ${sp.phraseIndex}`);
  }
  const yellow = subs.flatMap((c) => subtitleRuns(c.payload as unknown as SubtitlePayload)).filter((r) => r.yellow).map((r) => r.word.toLowerCase());
  assert.ok(yellow.some((w) => w.includes('silla')), 'palabra clave por defecto en amarillo');
  assert.ok(yellow.some((w) => w.includes('ciencia')), '*palabra* forzada en amarillo');
});

test('rótulos: sin solapes entre sí ni con la banda de subtítulos; encabezados apilados', () => {
  const measure = (t: string, size: number) => t.length * size * 0.55;
  const W = 1080;
  const H = 1920;
  const band: [number, number] = [0.66 * H, 0.79 * H];
  const req = [
    { text: 'Cadena articular', color: '#fff', size: 30 },
    { text: 'Trayectoria prevista del centro de masa', color: '#fff', size: 26 },
    { text: 'El tronco se inclina para mantener el CM sobre los pies', color: '#fff', size: 22 },
    { anchor: { x: 560, y: 820 }, text: 'Centro de masa · 1.00 m', color: '#fc0', size: 26, priority: 5 },
    { anchor: { x: 565, y: 900 }, text: 'Cadera 166°', color: '#fff', size: 26, priority: 3 },
    { anchor: { x: 570, y: 1300 }, text: 'Rodilla 180°', color: '#fff', size: 26, priority: 2 },
    { anchor: { x: 572, y: 1700 }, text: 'Tobillo', color: '#fff', size: 26, priority: 1 },
    { anchor: { x: 555, y: 905 }, text: 'Glúteo mayor: controla la cadera', color: '#f87', size: 23 },
    { anchor: { x: 560, y: 1150 }, text: 'Cuádriceps: frena la bajada (excéntrico)', color: '#f87', size: 23 },
    { anchor: { x: 566, y: 1500 }, text: 'Gemelos y tibial: equilibrio del tobillo', color: '#f87', size: 23 },
  ];
  const placed = layoutCallouts(req, { width: W, height: H, marginX: 75, bandTop: 250, bandBottom: 0.95 * H, reserved: [band], gap: 12, headerTop: 0.29 * H }, measure);
  assert.equal(placed.length, req.length);
  assert.equal(calloutOverlaps(placed), 0, 'sin solapes');
  for (const pc of placed) {
    assert.ok(pc.x >= 0 && pc.x + pc.width <= W + 1, `dentro del cuadro: ${pc.request.text}`);
    if (pc.request.anchor) assert.ok(pc.y + pc.height <= band[0] || pc.y >= band[1], `fuera de subtítulos: ${pc.request.text} y=${pc.y.toFixed(0)}`);
  }
});

test('cámara: solo se corrige si penetra un obstáculo (no por oclusión)', () => {
  const target: [number, number, number] = [0, 1, 0];
  const sphere = { kind: 'sphere' as const, c: [0, 1, 1] as [number, number, number], r: 0.2 };
  const free = resolveCameraCollision([0, 1, 2], target, [sphere]);
  assert.deepEqual(free.pos, [0, 1, 2], 'una oclusión no mueve la cámara');
  assert.equal(free.pulledInM, 0);
  const hit = resolveCameraCollision([0, 1, 1.05], target, [sphere]);
  const d = Math.hypot(hit.pos[0] - 0, hit.pos[1] - 1, hit.pos[2] - 1);
  assert.ok(d >= 0.2 + 0.06 - 1e-6, `fuera de la esfera (${d.toFixed(3)})`);
  assert.ok(hit.pulledInM > 0);
});
