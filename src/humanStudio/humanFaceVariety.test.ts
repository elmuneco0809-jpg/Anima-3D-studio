/**
 * Variedad de rostros y peinados del generador (dic-08: «que no todos los rostros se parezcan»).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRandomHumanProfile } from './humanPresets';
import { faceDistance } from './humanFaceVariety';
import { FACE_FEATURES, getFaceParam } from './humanFaceFeaturePresets';
import type { HumanCharacterProfile } from './humanTypes';

test('rostros generados muy distintos entre sí y dentro de rango', () => {
  const made: HumanCharacterProfile[] = [];
  for (let i = 0; i < 12; i++) made.push(generateRandomHumanProfile(900 + i, { baseMesh: 'mujer_adulta', avoid: made }));
  const d: number[] = [];
  for (let i = 0; i < made.length; i++) for (let j = i + 1; j < made.length; j++) d.push(faceDistance(made[i]!, made[j]!));
  const mean = d.reduce((a, b) => a + b) / d.length;
  // antes (generador viejo, mismas semillas): mínimo 0.029 (casi gemelos), media 0.107
  assert.ok(Math.min(...d) > 0.2, `sin gemelos: mínimo ${Math.min(...d).toFixed(3)}`);
  assert.ok(mean > 0.3, `media ${mean.toFixed(3)}`);
  for (const p of made) {
    for (const f of FACE_FEATURES) {
      for (const s of f.sliders) {
        const v = getFaceParam(p, s.key);
        assert.ok(v >= s.min - 1e-9 && v <= s.max + 1e-9, `${s.key} = ${v} fuera de [${s.min}, ${s.max}]`);
      }
    }
  }
  // determinista
  const a = generateRandomHumanProfile(4242, { baseMesh: 'hombre_adulto', avoid: [made[0]!] });
  const b = generateRandomHumanProfile(4242, { baseMesh: 'hombre_adulto', avoid: [made[0]!] });
  assert.deepEqual(a.face, b.face);
});

test('peinados variados: cortos, largos, rizados y afro; sin barba en menores', () => {
  const styles = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const p = generateRandomHumanProfile(2000 + i);
    styles.add(p.hair.style);
    if (p.body.baseMesh.startsWith('nin') || p.body.baseMesh.startsWith('adolescente')) assert.equal(p.facialHair.style, 'ninguna', p.body.baseMesh);
  }
  assert.ok(styles.size >= 15, `${styles.size} peinados distintos`);
  assert.ok([...styles].some((s) => s === 'afro'), 'afro');
  assert.ok([...styles].some((s) => /rizado/.test(s)), 'rizado');
  assert.ok([...styles].some((s) => /^largo_/.test(s)), 'largo');
  assert.ok([...styles].some((s) => /^corto_|rapado/.test(s)), 'corto');
});
