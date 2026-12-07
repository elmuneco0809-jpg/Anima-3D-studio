/**
 * «Plática antes de entrar» (Human Presence 2.1): duración, diálogo sin solapes, cobertura de planos, actuación
 * coherente con el audio REAL (Voice Engine 2.0 + Dialogue Scheduler), puerta y set.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderFrecuencia404MasterAudio } from '../audioStudioDemo/frecuencia404Timeline';
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
import { computeStylizedHumanProportions } from '../../humanStudio/humanPresets';
import {
  PLATICA_LINES,
  createPlaticaEntradaProject,
  describePlaticaPlan,
  evaluatePlaticaEntradaScene,
  platicaDoorOpenAt,
} from './platicaEntradaProduction';
import { ENTRADA_DOOR_MAX_RAD, ENTRADA_LAYOUT, entradaDoorHandleWorld } from './entradaCalidaSet';

const project = createPlaticaEntradaProject();
const audio = renderFrecuencia404MasterAudio(project);
const entries = audio.schedulePlan.entries;
const elenaProps = computeStylizedHumanProportions(resolveCastCharacterProfile('elena-adult-f'));
const danielProps = computeStylizedHumanProportions(resolveCastCharacterProfile('daniel'));
const plan = describePlaticaPlan(entries, danielProps);

const evalAt = (t: number) =>
  evaluatePlaticaEntradaScene({
    timeSec: t,
    project,
    elenaProps,
    danielProps,
    visemeMap: audio.visemeMap,
    scheduledDialogues: entries,
    effectiveDurationSec: audio.effectiveDurationSec,
  });

test('Plática: 45-70 s, voz 2.0, 12 líneas sin solapes, exportable, subtítulos limpios', () => {
  assert.equal(project.dialogueScript.voiceEngine, 'formant_es_mx_v2');
  assert.equal(project.dialogueScript.turns.length, PLATICA_LINES.length);
  assert.ok(audio.effectiveDurationSec >= 45 && audio.effectiveDurationSec <= 70, `duración ${audio.effectiveDurationSec}`);
  assert.ok(Math.abs(audio.effectiveDurationSec - plan.total) < 0.05, 'la cola del proyecto coincide con el plan');
  assert.equal(audio.validation.canExport, true);
  assert.equal(audio.validation.stats.accidentalOverlaps, 0);
  for (let i = 1; i < entries.length; i++) assert.ok(entries[i]!.startSec >= entries[i - 1]!.endSec, 'sin solapes');
  assert.equal(audio.subtitleCues.length, PLATICA_LINES.length);
  for (const c of audio.subtitleCues) assert.ok(!/[[\]*]/.test(c.text), c.text);
  // Guion base del usuario presente
  const all = audio.subtitleCues.map((c) => c.text).join(' | ');
  for (const frag of ['parece que vine a una entrevista', 'ya vas mejorando', 'diez minutos practicando', 'Se nota', 'disimula que me conoces', 'No prometo nada', '¿Entramos?', 'Ahora sí'])
    assert.ok(all.includes(frag), frag);
});

test('Plática: planos contiguos, sin cortes rápidos (≥1.3 s) y cobertura cinematográfica completa', () => {
  const shots = plan.shots;
  assert.equal(shots[0]!.start, 0);
  for (let i = 1; i < shots.length; i++) assert.ok(Math.abs(shots[i]!.start - shots[i - 1]!.end) < 1e-6, 'contiguos');
  for (const s of shots) assert.ok(s.end - s.start >= 1.3 - 1e-6, `${s.kind} dura ${(s.end - s.start).toFixed(2)} s`);
  assert.ok(shots[shots.length - 1]!.end >= plan.total);
  const kinds = new Set(shots.map((s) => s.kind));
  for (const k of ['cu_elena', 'cu_daniel', 'two_medium', 'reaction_elena', 'reaction_daniel', 'ots_on_elena', 'ots_on_daniel', 'hands_phone', 'hands_touch', 'wide_exit'])
    assert.ok(kinds.has(k), `falta el plano ${k}`);
});

test('Plática: el hablante mueve la boca con visemas reales y el que escucha mira al otro', () => {
  for (const e of entries) {
    const mid = (e.startSec + e.endSec) / 2;
    const ev = evalAt(mid);
    const speaker = e.characterId === 'daniel' ? ev.daniel : ev.elena;
    const listener = e.characterId === 'daniel' ? ev.elena : ev.daniel;
    assert.equal(speaker.speaking, true, e.id);
    assert.equal(listener.speaking, false, e.id);
    // Coarticulación: mezcla de visemas presente en la mayor parte de la línea
    let voiced = 0;
    let n = 0;
    for (let t = e.startSec + 0.05; t < e.endSec - 0.05; t += 0.05, n++) {
      const sp = e.characterId === 'daniel' ? evalAt(t).daniel : evalAt(t).elena;
      if ((sp.frame.visemeBlend ?? []).some((v) => v.id !== 'silencio' && v.weight > 0.15)) voiced++;
    }
    assert.ok(voiced / Math.max(1, n) > 0.45, `${e.id}: visemas activos ${voiced}/${n}`);
    // Mirada del que escucha: hacia la cabeza del hablante (salvo desvíos breves dirigidos)
    const g = listener.frame.gazeTargetWorld!;
    const sp = speaker.worldPos;
    const dHead = Math.hypot(g.x - sp[0], g.z - sp[2]);
    assert.ok(dHead < 0.7 || e.id.includes('entrevista') || e.id.includes('prometo'), `${e.id}: mirada del oyente a ${dHead.toFixed(2)} m`);
  }
});

test('Plática: frames finitos, teléfono al inicio, puerta abre al final y cámara siempre válida', () => {
  for (let t = 0; t <= plan.total; t += 0.25) {
    const ev = evalAt(t);
    for (const a of [ev.elena, ev.daniel]) {
      for (const c of a.worldPos) assert.ok(Number.isFinite(c), `pos t=${t}`);
      assert.ok(Number.isFinite(a.worldYaw));
      for (const v of Object.values(a.frame.jointOverrides ?? {})) for (const c of v!) assert.ok(Number.isFinite(c), `joint t=${t}`);
      const g = a.frame.gazeTargetWorld!;
      assert.ok(Number.isFinite(g.x + g.y + g.z));
    }
    for (const c of [...ev.camera.position, ...ev.camera.target]) assert.ok(Number.isFinite(c), `cam t=${t}`);
    assert.ok(ev.camera.fov > 20 && ev.camera.fov < 50);
  }
  assert.equal(evalAt(1).daniel.holdingPhone, true, 'Daniel mira el teléfono al inicio');
  assert.equal(evalAt(9).daniel.holdingPhone, false, 'lo guardó antes de hablar');
  assert.equal(evalAt(plan.doorT0 - 0.1).setState?.doorOpen, 0);
  assert.ok((evalAt(plan.total - 0.5).setState?.doorOpen ?? 0) > 0.98, 'la puerta queda abierta');
  // Entran de verdad: al final ambos están detrás de la fachada (dentro del vano/interior)
  const end = evalAt(plan.total - 0.3);
  assert.ok(end.elena.worldPos[2] < ENTRADA_LAYOUT.facadeZ - 0.5 && end.daniel.worldPos[2] < ENTRADA_LAYOUT.facadeZ - 0.3);
  assert.ok(Math.abs(end.elena.worldPos[0]) < ENTRADA_LAYOUT.door.width / 2 - 0.15, 'pasan por el vano');
  assert.ok(end.fadeToBlackAlpha > 0.5);
});

test('Plática: apertura de puerta continua (empuje → giro libre) y manija coherente con el set', () => {
  const t0 = 10;
  let prevU = 0;
  let prevV = 0;
  for (let t = t0; t <= t0 + 2.6; t += 0.01) {
    const u = platicaDoorOpenAt(t0, t);
    const v = (u - prevU) / 0.01;
    assert.ok(u >= prevU - 1e-9, 'monótona');
    if (t > t0 + 0.02) assert.ok(Math.abs(v - prevV) < 0.08, `sin saltos de velocidad en t=${(t - t0).toFixed(2)}`);
    prevU = u;
    prevV = v;
  }
  assert.ok(platicaDoorOpenAt(t0, t0 + 2.4) > 0.999);
  // Manija cerrada: lado izquierdo de la hoja (bisagra derecha) y a la altura de la mano
  const h0 = entradaDoorHandleWorld(0);
  assert.ok(h0[0] < 0 && h0[0] > -ENTRADA_LAYOUT.door.width / 2);
  assert.ok(Math.abs(h0[1] - 1.02) < 1e-9);
  // Abierta: la hoja gira hacia DENTRO (z menor que la fachada) y la manija recorre el arco del radio correcto
  const h1 = entradaDoorHandleWorld(1);
  assert.ok(h1[2] < ENTRADA_LAYOUT.facadeZ - 0.5);
  const hinge = [ENTRADA_LAYOUT.door.width / 2, ENTRADA_LAYOUT.facadeZ + 0.02];
  const r0 = Math.hypot(h0[0] - hinge[0]!, h0[2] - hinge[1]!);
  const r1 = Math.hypot(h1[0] - hinge[0]!, h1[2] - hinge[1]!);
  assert.ok(Math.abs(r0 - r1) < 1e-9);
  assert.ok(ENTRADA_DOOR_MAX_RAD > 1.3);
});

test('HP2.2 Plática: agarres por dedo REALES (teléfono, manija, mano en el brazo de Daniel) — cada dedo toca sin atravesar', async () => {
  const THREE = await import('three');
  const { buildStylizedHumanRig } = await import('../../humanStudio/StylizedHumanBuilder');
  const E = buildStylizedHumanRig(resolveCastCharacterProfile('elena-adult-f'), { lod: 2 });
  const D = buildStylizedHumanRig(resolveCastCharacterProfile('daniel'), { lod: 2 });
  const apply = (t: number) => {
    const ev = evalAt(t);
    for (const [rig, a] of [[E, ev.elena], [D, ev.daniel]] as const) {
      rig.root.position.set(a.worldPos[0], a.worldPos[1], a.worldPos[2]);
      rig.root.rotation.y = a.worldYaw;
      rig.applyPhysicalActorFrame(a.frame, t, 0);
      rig.root.updateMatrixWorld(true);
    }
    return ev;
  };
  const summary = (g: NonNullable<typeof E.hands.left.lastGrasp>) => {
    const vals = Object.values(g);
    return { touching: vals.filter((r) => r.contacts.some(Boolean)).length, worst: Math.min(...vals.map((r) => r.minGap)) };
  };
  // 1) Teléfono (inicio): dorso en la palma, los dedos rodean el borde
  apply(1);
  const ph = summary(D.hands.right.lastGrasp!);
  assert.ok(ph.touching >= 4, `teléfono: ${ph.touching} dedos tocan`);
  assert.ok(ph.worst > -0.003, `teléfono: sin atravesar (${(ph.worst * 1000).toFixed(1)} mm)`);
  // 2) Manija: barra frente a la palma, dedos alrededor (instantes con el agarre a peso completo)
  let handleSamples = 0;
  for (let t = plan.doorT0 - 1.2; t <= plan.doorT0 + 0.6; t += 0.1) {
    const ev = apply(t);
    const g = ev.daniel.frame.rightGrasp;
    if (!g || g.space !== 'world' || (g.weight ?? 1) < 0.95) continue;
    handleSamples++;
    const s = summary(D.hands.right.lastGrasp!);
    assert.ok(s.touching >= 4, `manija t=${t.toFixed(1)}: ${s.touching} dedos tocan`);
    assert.ok(s.worst > -0.003, `manija t=${t.toFixed(1)}: sin atravesar (${(s.worst * 1000).toFixed(1)} mm)`);
  }
  assert.ok(handleSamples >= 2, `muestras de manija: ${handleSamples}`);
  // 3) Mano de Elena en el brazo de Daniel: la cápsula sigue al brazo REAL del rig y los dedos se apoyan en la manga
  let touchSamples = 0;
  const sh = new THREE.Vector3();
  const el = new THREE.Vector3();
  for (let t = 30; t <= 42; t += 0.2) {
    const ev = apply(t);
    const g = ev.elena.frame.leftGrasp;
    if (!g || g.shape.kind !== 'capsule' || (g.weight ?? 1) < 0.85) continue;
    touchSamples++;
    D.joints.shoulderR.getWorldPosition(sh);
    D.joints.elbowR.getWorldPosition(el);
    const b = new THREE.Vector3(g.shape.b.x, g.shape.b.y, g.shape.b.z);
    assert.ok(b.distanceTo(el) < 0.012, `cápsula = codo real del rig (${(b.distanceTo(el) * 1000).toFixed(1)} mm)`);
    const s = summary(E.hands.left.lastGrasp!);
    assert.ok(s.touching >= 3, `brazo t=${t.toFixed(1)}: ${s.touching} dedos tocan`);
    assert.ok(s.worst > -0.003, `brazo t=${t.toFixed(1)}: sin atravesar (${(s.worst * 1000).toFixed(1)} mm)`);
  }
  assert.ok(touchSamples >= 3, `muestras de contacto en el brazo: ${touchSamples}`);
});

test('HP2.2 Plática: al caminar el punto de apoyo no patina y la suela no atraviesa ni flota sobre el suelo', async () => {
  const THREE = await import('three');
  const { buildStylizedHumanRig } = await import('../../humanStudio/StylizedHumanBuilder');
  const E = buildStylizedHumanRig(resolveCastCharacterProfile('elena-adult-f'), { lod: 2 });
  const dt = 1 / 30;
  const slips: number[] = [];
  let minSole = Infinity;
  let maxStanceSole = -Infinity;
  let prev: { h: InstanceType<typeof THREE.Vector3>; b: InstanceType<typeof THREE.Vector3> }[] | null = null;
  for (let t = 4.4; t <= 8.0; t += dt) {
    const ev = evalAt(t);
    const a = ev.elena;
    E.root.position.set(a.worldPos[0], a.worldPos[1], a.worldPos[2]);
    E.root.rotation.y = a.worldYaw;
    E.applyPhysicalActorFrame(a.frame, t, 0);
    E.root.updateMatrixWorld(true);
    const feet = [E.joints.ankleL, E.joints.ankleR].map((j) => ({
      h: j.localToWorld(new THREE.Vector3(0, -elenaProps.footHeight, -0.38 * elenaProps.footLength)),
      b: j.localToWorld(new THREE.Vector3(0, -elenaProps.footHeight, 0.4 * elenaProps.footLength)),
    }));
    const walkingFull = !!a.frame.locomotionOverride && (a.frame.locomotionBlend ?? 0) > 0.99;
    if (walkingFull) {
      const lows = feet.map((f) => Math.min(f.h.y, f.b.y));
      minSole = Math.min(minSole, ...lows);
      maxStanceSole = Math.max(maxStanceSole, Math.min(...lows));
      if (prev) {
        feet.forEach((f, i) => {
          const pv = prev![i]!;
          if (Math.min(f.h.y, f.b.y) < 0.002 && Math.min(pv.h.y, pv.b.y) < 0.002) {
            const vh = Math.hypot(f.h.x - pv.h.x, f.h.z - pv.h.z) / dt;
            const vb = Math.hypot(f.b.x - pv.b.x, f.b.z - pv.b.z) / dt;
            slips.push(Math.min(vh, vb));
          }
        });
      }
    }
    prev = feet;
  }
  assert.ok(slips.length > 20, `muestras de apoyo: ${slips.length}`);
  const avg = slips.reduce((x, y) => x + y, 0) / slips.length;
  assert.ok(avg < 0.05, `patinaje medio del apoyo ${avg.toFixed(3)} m/s (antes de HP2.2: ~1.45 m/s)`);
  assert.ok(Math.max(...slips) < 0.5, `pico de patinaje ${Math.max(...slips).toFixed(2)} m/s`);
  assert.ok(minSole > -0.004, `la suela no atraviesa el suelo (${(minSole * 1000).toFixed(1)} mm)`);
  assert.ok(maxStanceSole < 0.004, `siempre hay un pie en el suelo (${(maxStanceSole * 1000).toFixed(1)} mm)`);
});
