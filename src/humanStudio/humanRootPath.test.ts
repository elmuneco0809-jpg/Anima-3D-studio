/**
 * HP2.3 — Trayectorias con perfil de velocidad y pisadas reales (fábrica de locomoción).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRootPolyline, createSpeedProfile, smoothStopDistance } from './humanRootPath';
import { gaitCycleLength, plantedGaitContactTimes } from './humanPlantedGait';

describe('HP2.3 humanRootPath', () => {
  it('la curva por puntos se recorre por distancia (longitud y orientación correctas)', () => {
    const line = createRootPolyline([[0, 0], [4, 0]]);
    assert.ok(Math.abs(line.length - 4) < 1e-6);
    const m = line.at(1.5);
    assert.ok(Math.abs(m.x - 1.5) < 1e-6 && Math.abs(m.z) < 1e-6);
    assert.ok(Math.abs(m.yaw - Math.PI / 2) < 1e-6, 'avanzar en +x = yaw π/2');
    const beyond = line.at(5);
    assert.ok(Math.abs(beyond.x - 5) < 1e-6, 'más allá del final sigue recto');
  });

  it('el perfil de velocidad integra exacto: la distancia derivada coincide con la velocidad', () => {
    const v = 3.3;
    const T = 3;
    const prof = createSpeedProfile(1, [
      { duration: 2, v0: v, v1: v },
      { duration: T, v0: v, v1: 0 },
    ]);
    assert.ok(Math.abs(prof.sEnd - (2 * v + smoothStopDistance(v, T))) < 1e-9);
    assert.ok(Math.abs(prof.sAt(prof.tEnd) - prof.sEnd) < 1e-9);
    for (const t of [1.2, 2.5, 3.4, 4.1, 5.6]) {
      const h = 1e-4;
      const num = (prof.sAt(t + h) - prof.sAt(t - h)) / (2 * h);
      assert.ok(Math.abs(num - prof.speedAt(t)) < 1e-3, `t=${t}: ${num} vs ${prof.speedAt(t)}`);
    }
    assert.equal(prof.speedAt(prof.tEnd + 1), 0);
  });

  it('las pisadas siguen la cadencia real de la marcha/carrera', () => {
    const props = { legLength: 0.86 };
    const v = 3.2;
    const steps = plantedGaitContactTimes(props, (t) => [v * t, 0], 0, 4, { phase0: 0 });
    const expected = (4 * v) / gaitCycleLength(props, v) * 2; // dos pisadas por ciclo
    assert.ok(Math.abs(steps.length - expected) <= 1.5, `${steps.length} pisadas vs ${expected.toFixed(1)}`);
    for (let i = 1; i < steps.length; i++) {
      assert.ok(steps[i]!.t > steps[i - 1]!.t);
      assert.notEqual(steps[i]!.foot, steps[i - 1]!.foot, 'alternan pies');
    }
    // Quieto: sin pisadas
    assert.equal(plantedGaitContactTimes(props, () => [0, 0], 0, 2).length, 0);
  });
});
