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
import { applyBodyPose, collectBodyVertices, sitContactTimes, type SeatRig } from '../../humanStudio/humanSeatInteraction';
import { deserializeTimeline, findTrack, serializeTimeline, validateTimeline, type CinematicTimelineProject, type TimelineAudioSource } from '../../editor/cinematicTimeline';
import { layoutCallouts, calloutOverlaps } from '../shared/overlayCallouts';
import { resolveCameraCollision } from '../shared/cameraCollision';
import { createSillaCastProfiles } from './sillaCast';
import {
  SILLA_CONTACT_SEC,
  SILLA_MUSIC_GAIN,
  SILLA_NARRATION_SEC,
  SILLA_PHRASES,
  SILLA_DANIEL_PRESA,
  SILLA_FLOOR_CONTACT_SEC,
  SILLA_SCIENTISTS_PRESA,
  SILLA_VANISH_SEC,
  applyTranscriptToSillaProject,
  createSillaProject,
  sfxSourceKey,
  sillaMusicSpec,
  subtitleRuns,
  type SfxPayload,
  type SubtitlePayload,
} from './sillaProject';
import { SILLA_ACTORS, evaluateSillaFrame, evaluateSillaProps, planSillaPerformance } from './sillaDirector';
import { SILLA_TRANSCRIPT_WORDS } from './sillaTranscript';
import { measureVoiceDominance, renderSillaMusic, renderSillaSfxSources } from './sillaAudio';

const NARRATION_MP3 = new URL('../../../public/productions/silla/sentarte_en_una_puta_silla.mp3', import.meta.url);

test('proyecto: valida, narración intacta, música al 15 %, 14 pistas y guardar/abrir sin pérdidas', () => {
  const p = createSillaProject();
  assert.deepEqual(validateTimeline(p), []);
  assert.equal(p.tracks.length, 14);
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
  // los golpes fuertes (≥ −10 dB) caen en pausas medidas de la narración, nunca sobre una frase
  const inPause = (t: number) => SILLA_PHRASES.every((ph) => t < ph.startSec - 0.02 || t > ph.endSec);
  for (const c of sfx) {
    if (findTrack(p, c.trackId)?.id !== 'sfx' || (c.gainDb ?? 0) < -10) continue;
    assert.ok(inPause(c.startSec), `${c.label} (${c.startSec.toFixed(2)} s) pisa la voz`);
  }
  const contact = sfx.find((c) => (c.payload as unknown as SfxPayload).id === 'contacto_asiento');
  assert.ok(contact && Math.abs(contact.startSec - SILLA_CONTACT_SEC) < 1e-6, 'contacto culo-asiento sincronizado');
  assert.ok(sfx.some((c) => (c.payload as unknown as SfxPayload).id === 'caja_registradora'), '«ka-ching» de los millones');
});

test('mezcla: la narración domina ≥ 10 dB en cada frase (narración real decodificada con ffmpeg)', { skip: !existsSync(NARRATION_MP3) || spawnSync('ffmpeg', ['-version']).status !== 0 }, () => {
  const sr = 48000; // la frecuencia de la mezcla final (la música sintetizada depende de ella)
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', NARRATION_MP3.pathname, '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-'], { maxBuffer: 128 * 1024 * 1024 });
  assert.equal(dec.status, 0);
  // el maestro es MONO: se duplica a L/R con ganancia 1, igual que decodeAudioData del navegador (ffmpeg -ac 2
  // lo repartiría como canal central a −3 dB y subestimaría la voz)
  const left = new Float32Array(dec.stdout.buffer.slice(dec.stdout.byteOffset, dec.stdout.byteOffset + dec.stdout.byteLength));
  const right = left;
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

test('dirección: sigue la narración — silla, felicidades, se levanta, la silla desaparece, obra, suelo, presa', () => {
  const { project, plan } = getPlan();
  const m = plan.sit.metrics;
  assert.equal(m.rigidPenetrationM, 0, 'sin penetración rígida');
  assert.ok(plan.sit.contact.feetOnFloor, 'pies en el suelo');
  assert.ok(plan.sit.contact.backContact, 'espalda en el respaldo');
  assert.ok(m.footSlideM < 0.004, `pies sin deslizar (${m.footSlideM})`);
  assert.equal(plan.actions.length, 2, 'dos acciones: silla y suelo');
  const [chair, floor] = plan.actions;
  // «deposita cuidadosamente el culo»: primer roce con «culo» (10,06–10,38) y peso en la pausa 11,04–11,40
  const ct = sitContactTimes(chair!.plan, chair!.tl);
  assert.ok(Math.abs(ct.weightOnSeatSec - SILLA_CONTACT_SEC) < 0.03, `peso en el asiento a ${ct.weightOnSeatSec.toFixed(2)} s`);
  assert.ok(ct.weightOnSeatSec > SILLA_PHRASES[3]!.endSec && ct.weightOnSeatSec < SILLA_PHRASES[4]!.startSec);
  const culo = SILLA_TRANSCRIPT_WORDS.find((w) => w[0] === 'culo')!;
  assert.ok(ct.firstTouchSec > culo[1] - 0.3 && ct.firstTouchSec < culo[2] + 0.3, `primer roce ${ct.firstTouchSec.toFixed(2)} s con «culo»`);
  // suelo: plan compartido, sin atravesar el piso, sentón en la pausa 30,52–30,94
  assert.equal(floor!.plan.furnitureId, 'suelo');
  assert.ok(floor!.plan.contact.feetOnFloor);
  const cf = sitContactTimes(floor!.plan, floor!.tl);
  assert.ok(Math.abs(cf.weightOnSeatSec - SILLA_FLOOR_CONTACT_SEC) < 0.03, `sentón a ${cf.weightOnSeatSec.toFixed(2)} s`);
  assert.ok(cf.weightOnSeatSec > SILLA_PHRASES[11]!.endSec && cf.weightOnSeatSec < SILLA_PHRASES[12]!.startSec);
  const rig = plan.rigs.daniel;
  applyBodyPose(rig, floor!.plan.seatedPose);
  const v = collectBodyVertices(rig);
  let minY = Infinity;
  for (let i = 1; i < v.length; i += 3) minY = Math.min(minY, v[i]!);
  applyBodyPose(rig, plan.sit.standPose);
  assert.ok(minY > -0.02, `sentado en el suelo sin atravesarlo (y mín. ${minY.toFixed(3)} m)`);
  // continuidad: se sienta en el suelo donde estaba parado (sin saltos de la raíz)
  const before = evaluateSillaFrame(project, plan, floor!.startSec - 0.01).actors.daniel;
  const after = evaluateSillaFrame(project, plan, floor!.startSec + 0.01).actors.daniel;
  assert.ok(Math.hypot(before.rootPos[0] - after.rootPos[0], before.rootPos[2] - after.rootPos[2]) < 1e-6 && Math.abs(before.rootYaw - after.rootYaw) < 1e-6, 'sin salto al sentarse en el suelo');
  // la carga sentada se reparte entre asiento y pies (modelo de dos apoyos) y suma 1
  assert.ok(Math.abs(plan.seatedLoad.seatFrac + plan.seatedLoad.feetFrac - 1) < 1e-6);
  assert.ok(plan.seatedLoad.seatFrac > 0.6 && plan.seatedLoad.seatFrac < 0.95);
  // fases por tramo de la historia
  const phase = (t: number) => evaluateSillaFrame(project, plan, t).sitPhase;
  assert.equal(phase(4), 'llegada', 'busca la silla de pie');
  assert.equal(phase(9), 'descenso', '«deposita cuidadosamente»: bajando');
  assert.equal(phase(12.5), 'sentado', '«¡Felicidades!»: sentado');
  assert.equal(phase(16.5), 'erguido', 'ya se levantó antes de «…si no tienes una silla?»');
  assert.equal(phase(30.8), 'acomodo', 'recién sentado en el suelo');
  for (const t of [1.2, 4.0, 9.5, 12.5, 16, 19, 22.8, 25.5, 29.5, 33, 35.5]) {
    const x = evaluateSillaFrame(project, plan, t);
    const y = evaluateSillaFrame(project, plan, t);
    assert.deepEqual(x.actors.daniel, y.actors.daniel, `determinista en ${t}`);
    assert.deepEqual(x.props, y.props, `utilería determinista en ${t}`);
    assert.ok(x.camera, `hay cámara en ${t}`);
    for (const a of SILLA_ACTORS) for (const r of Object.values(x.actors[a].pose.joints)) assert.ok(r!.every(Number.isFinite), `${a} ${t}`);
  }
  const late = evaluateSillaFrame(project, plan, 34);
  assert.deepEqual(late.actors.cientifica.rootPos, SILLA_SCIENTISTS_PRESA.cientifica.pos);
  assert.deepEqual(late.actors.daniel.rootPos, SILLA_DANIEL_PRESA.pos);
  assert.ok(late.props.hardHat && late.props.hammer, 'casco y martillo en la presa');
  // utilería: la silla se esfuma en la pausa, la presa emerge, el robot termina la silla nueva antes de «millones»
  assert.equal(evaluateSillaProps(project, SILLA_VANISH_SEC - 0.05).chairScale, 1);
  assert.equal(evaluateSillaProps(project, SILLA_VANISH_SEC + 0.3).chairScale, 0);
  assert.ok(SILLA_VANISH_SEC > SILLA_PHRASES[6]!.endSec && SILLA_VANISH_SEC < SILLA_PHRASES[7]!.startSec);
  assert.equal(evaluateSillaProps(project, 17.8).dam.rise, 0);
  assert.equal(evaluateSillaProps(project, 20).dam.rise, 1);
  assert.ok(evaluateSillaProps(project, 24.4).newChair.parts.every((g) => g === 1), 'silla nueva terminada');
  assert.ok(evaluateSillaProps(project, 22.9).newChair.parts.some((g) => g > 0 && g < 1) || evaluateSillaProps(project, 22.9).arm.weld === 0);
  // gestos planeados (sin NaN) para cada actor con gestos
  for (const [k, kp] of plan.gestureCache) for (const r of Object.values(kp.arms)) assert.ok(r!.every(Number.isFinite), k);
  assert.ok([...plan.gestureCache.keys()].some((k) => k.includes('|buscar|')) && [...plan.gestureCache.keys()].some((k) => k.includes('|martillar|')));
});

test('subtítulos: transcripción real por palabra — todo el texto, en orden, sin solapes, 1–2 líneas, clave en amarillo', () => {
  const p = createSillaProject();
  assert.deepEqual(validateTimeline(p), []);
  const subs = p.clips.filter((c) => findTrack(p, c.trackId)?.kind === 'subtitulos').sort((x, y) => x.startSec - y.startSec);
  assert.ok(subs.length >= 15, `${subs.length} bloques`);
  const all = subs.map((c) => (c.payload as unknown as SubtitlePayload).text).join(' ');
  assert.equal(all, SILLA_TRANSCRIPT_WORDS.map((w) => w[0]).join(' '), 'el texto completo, sin censura y en orden');
  for (let i = 0; i < subs.length; i++) {
    const c = subs[i]!;
    const sp = c.payload as unknown as SubtitlePayload;
    assert.ok(sp.text.length <= 38, `≤ 38 caracteres (2 líneas): «${sp.text}»`);
    assert.ok(Math.abs(c.startSec - sp.words![0]!.startSec) < 1e-6, 'entra con su primera palabra');
    assert.ok(c.startSec + c.durationSec >= sp.words![sp.words!.length - 1]!.endSec - 1e-6, 'no sale antes de la última palabra');
    if (subs[i + 1]) assert.ok(c.startSec + c.durationSec <= subs[i + 1]!.startSec + 1e-6, 'sin solapes');
  }
  const yellow = subs.flatMap((c) => subtitleRuns(c.payload as unknown as SubtitlePayload)).filter((r) => r.yellow).map((r) => r.word.toLowerCase());
  for (const k of ['silla', 'culo', 'felicidades', 'hidroeléctrica', 'suelo', 'presa']) assert.ok(yellow.some((w) => w.includes(k)), `«${k}» en amarillo`);
  // la transcripción de texto que aporte el usuario sigue funcionando (alineada a las frases medidas)
  const text = SILLA_PHRASES.map((_, i) => (i === 3 ? 'la *ciencia* de sentarse en una silla común y corriente' : `frase número ${i + 1} sobre la silla`)).join('\n');
  const q = applyTranscriptToSillaProject(createSillaProject(), text);
  assert.deepEqual(validateTimeline(q), []);
  const ys = q.clips.filter((c) => findTrack(q, c.trackId)?.kind === 'subtitulos').flatMap((c) => subtitleRuns(c.payload as unknown as SubtitlePayload)).filter((r) => r.yellow);
  assert.ok(ys.some((r) => r.word.toLowerCase().includes('ciencia')), '*palabra* forzada en amarillo');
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
