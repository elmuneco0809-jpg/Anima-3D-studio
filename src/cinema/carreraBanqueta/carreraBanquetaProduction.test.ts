/**
 * HP2.3 — «Carrera en la banqueta»: llega corriendo, frena junto a Daniel, platica y se va corriendo.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARRERA_ARRIVE_SEC,
  CARRERA_LINES,
  carreraElenaRoot,
  createCarreraBanquetaProject,
  describeCarreraPlan,
  evaluateCarreraBanquetaScene,
  resolveCarreraLineTimes,
} from './carreraBanquetaProduction';
import { computeStylizedHumanProportions } from '../../humanStudio/humanPresets';
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
import { PRODUCTION_DESCRIPTORS } from '../productionDescriptors';
import { FILMOTECA_CATALOG } from '../filmotecaCatalog';

const elenaProps = computeStylizedHumanProportions(resolveCastCharacterProfile('elena-adult-f'));
const danielProps = computeStylizedHumanProportions(resolveCastCharacterProfile('daniel'));
const project = createCarreraBanquetaProject();

describe('HP2.3 Carrera en la banqueta', () => {
  it('proyecto: guion voz 2.0, música, pisadas sincronizadas y salida anclada al fin del diálogo', () => {
    assert.equal(project.dialogueScript?.turns.length, CARRERA_LINES.length);
    assert.ok(project.dialogueScript?.turns.every((t) => t.voiceEngine === 'formant_es_mx_v2'));
    assert.ok(project.musicConfig);
    const cues = project.customSfxCues ?? [];
    const inSteps = cues.filter((c) => c.id.startsWith('cb_paso_in_'));
    const outSteps = cues.filter((c) => c.id.startsWith('cb_paso_out_'));
    assert.ok(inSteps.length >= 6, `pisadas de llegada: ${inSteps.length}`);
    assert.ok(outSteps.length >= 8, `pisadas de salida: ${outSteps.length}`);
    assert.ok(inSteps.every((c) => c.startSec <= CARRERA_ARRIVE_SEC + 0.01));
    assert.ok(outSteps.every((c) => c.anchor === 'after_last_dialogue'));
    assert.ok(cues.some((c) => c.sfxId === 'respiracion_agitada'));
  });

  it('trayectoria: corre (>3 m/s), frena hasta detenerse junto a Daniel y vuelve a correr', () => {
    const lines = resolveCarreraLineTimes();
    const tB0 = describeCarreraPlan().departSec;
    const speed = (t: number) => {
      const a = carreraElenaRoot(t - 0.02, tB0);
      const b = carreraElenaRoot(t + 0.02, tB0);
      return Math.hypot(b.x - a.x, b.z - a.z) / 0.04;
    };
    assert.ok(speed(0.6) > 3.0, `llegada ${speed(0.6).toFixed(2)} m/s`);
    assert.ok(speed(CARRERA_ARRIVE_SEC + 0.5) < 0.01, 'quieta en la plática');
    assert.ok(speed(tB0 + 3.0) > 3.2, `salida ${speed(tB0 + 3.0).toFixed(2)} m/s`);
    assert.ok(lines.temprano!.start < CARRERA_ARRIVE_SEC, 'Daniel la llama mientras frena');
    // Distancia de conversación y paso por delante de Daniel sin atravesarlo
    const e = carreraElenaRoot(lines.cinco!.start, tB0);
    const dDist = Math.hypot(e.x - 0.78, e.z + 0.58);
    assert.ok(dDist > 0.75 && dDist < 1.25, `distancia de plática ${dDist.toFixed(2)}`);
    let minD = Infinity;
    for (let t = tB0; t < tB0 + 4; t += 0.05) {
      const r = carreraElenaRoot(t, tB0);
      minD = Math.min(minD, Math.hypot(r.x - 0.78, r.z + 0.58));
    }
    assert.ok(minD > 0.7, `rodea a Daniel (mín ${minD.toFixed(2)} m)`);
  });

  it('frames: carrera con pie plantado y puños sueltos; quieta en la plática; nada indefinido', () => {
    const plan = describeCarreraPlan();
    const at = (t: number) =>
      evaluateCarreraBanquetaScene({ timeSec: t, project, elenaProps, danielProps, effectiveDurationSec: plan.total });
    const run = at(0.8).elena.frame;
    assert.equal(run.locomotionOverride, 'trotar');
    assert.ok((run.locomotionSpeed ?? 0) > 3);
    assert.equal(run.leftHandPose, 'puno');
    const talk = at(CARRERA_ARRIVE_SEC + 2).elena.frame;
    assert.equal(talk.locomotionOverride, undefined);
    for (let t = 0; t <= plan.total; t += 0.5) {
      const s = at(t);
      for (const v of [...s.camera.position, ...s.camera.target, ...s.elena.worldPos, s.elena.worldYaw, s.daniel.worldYaw]) {
        assert.ok(Number.isFinite(v), `t=${t}: valor no finito`);
      }
    }
  });

  it('registrada en descriptores y Filmoteca', () => {
    assert.equal(PRODUCTION_DESCRIPTORS.carrera_banqueta.variant, 'carrera_banqueta');
    assert.ok(FILMOTECA_CATALOG.some((f) => f.launchKey === 'carrera_banqueta'));
  });
});
