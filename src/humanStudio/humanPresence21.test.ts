/**
 * HUMAN PRESENCE 2.1 — pruebas del rostro integrado (malla, solver, párpados, línea del cabello) y de la
 * actuación facial procedural. Verifican las correcciones de raíz descritas en DEVELOPMENT_PROGRESS.md.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStylizedHumanRig, UPPER_LID_OPEN_RAD, LOWER_LID_OPEN_RAD } from './StylizedHumanBuilder';
import {
  computeStylizedHumanProportions,
  createDanielProfile,
  createElenaProfile,
  createPedroProfile,
} from './humanPresets';
import { createIntegratedHeadGeometry, FACE_MORPH_NAMES, FACE_JAW_MAX_RAD } from './humanFaceMesh';
import { solveFaceRig } from './humanFaceSolver';
import {
  blendVisemeCues,
  evaluateNaturalBlink,
  evaluateSaccades,
  evaluateListeningNods,
} from './humanFacePerformance';

const PROFILES = { daniel: createDanielProfile, elena: createElenaProfile, pedro: createPedroProfile };

describe('HP2.1 — malla facial integrada', () => {
  for (const lod of [0, 1, 2] as const) {
    it(`LOD ${lod}: 13 morphs relativos, sin NaN, presupuesto semirrealista (HP2.2) y caja ajustada`, () => {
      const p = createElenaProfile();
      const pr = computeStylizedHumanProportions(p);
      const r = createIntegratedHeadGeometry({
        headW: pr.headW,
        headH: pr.headH,
        headD: pr.headD,
        face: p.face,
        isFeminine: true,
        lod,
        skinColor: p.skin.skinColor,
        lipColor: '#c47566',
      });
      const g = r.geometry;
      assert.equal(g.morphAttributes.position!.length, FACE_MORPH_NAMES.length);
      assert.equal(g.morphAttributes.normal!.length, FACE_MORPH_NAMES.length);
      assert.equal(g.morphTargetsRelative, true);
      const pos = g.attributes.position!.array as Float32Array;
      for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]!), 'posición finita');
      for (const m of g.morphAttributes.position!) {
        const a = m.array as Float32Array;
        for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]!), `morph ${m.name} finito`);
      }
      // HP2.2: densidad semirrealista (nariz esculpida); LOD2 sigue ligero para iPhone.
      const budget = [7000, 3600, 1400][lod]!;
      assert.ok(r.triangleCount < budget, `cabeza LOD${lod}: ${r.triangleCount} tris (< ${budget})`);
      // La caja no se infla con la suma de morphs (antes +6 cm): coronilla ≈ media altura de la cabeza.
      const box = g.boundingBox!;
      assert.ok(box.max.y < pr.headH * 0.5 + 0.02, `top ${box.max.y.toFixed(3)} vs headH/2 ${(pr.headH * 0.5).toFixed(3)}`);
      // La boca vive en la parte baja del rostro y el labio tiene grosor real.
      assert.ok(r.mouth.center.y < 0 && r.mouth.lipThickness > 0.004);
      assert.equal(r.mouth.jawMaxRad, FACE_JAW_MAX_RAD);
    });
  }
});

describe('HP2.1 — solver facial (expresión + visema + coarticulación)', () => {
  it('MBP cierra los labios aunque la emoción abra la boca (alegría intensa)', () => {
    const open = solveFaceRig({ expressions: { alegria: 1, risa: 0.6 } });
    const mbp = solveFaceRig({ expressions: { alegria: 1, risa: 0.6 }, viseme: { id: 'MBP', strength: 1 } });
    assert.ok(open.jaw > 0.1, `la risa abre la mandíbula (${open.jaw})`);
    assert.ok(mbp.jaw < 0.06, `bilabial cerrada (${mbp.jaw})`);
    assert.ok(mbp.morph.press > 0.6, `labios presionados (${mbp.morph.press})`);
    assert.ok(mbp.morph.smileL > 0.2, 'la sonrisa se conserva al cerrar');
  });

  it('O/U redondean y compiten con la sonrisa; F/V muerde el labio inferior', () => {
    const smile = solveFaceRig({ expressions: { alegria: 0.8 } });
    const smileU = solveFaceRig({ expressions: { alegria: 0.8 }, viseme: { id: 'U', strength: 1 } });
    assert.ok(smileU.morph.pucker > 0.6, `U redondea (${smileU.morph.pucker})`);
    assert.ok(smileU.morph.smileL < smile.morph.smileL, 'el redondeo reduce la sonrisa');
    const fv = solveFaceRig({ expressions: {}, viseme: { id: 'FV', strength: 1 } });
    assert.ok(fv.morph.lowerLipTuck > 0.6, `F/V tuck (${fv.morph.lowerLipTuck})`);
  });

  it('valores acotados (0..1) y sin NaN para todas las expresiones y visemas', () => {
    const ids = ['neutral', 'alegria', 'tristeza', 'enojo', 'sorpresa', 'miedo', 'verguenza', 'risa', 'sonrisa_leve', 'nerviosismo', 'afecto', 'incomodidad', 'escucha'] as const;
    const vis = ['silencio', 'A', 'E', 'I', 'O', 'U', 'MBP', 'FV', 'L', 'S', 'TDN', 'R', 'SH'] as const;
    for (const e of ids) {
      for (const v of vis) {
        const o = solveFaceRig({ expressions: { [e]: 1 }, viseme: { id: v, strength: 1 } });
        assert.ok(o.jaw >= 0 && o.jaw <= 1, `${e}/${v} jaw ${o.jaw}`);
        for (const [k, w] of Object.entries(o.morph)) {
          assert.ok(Number.isFinite(w) && w >= -1e-6 && w <= 1 + 1e-6, `${e}/${v} ${k}=${w}`);
        }
        assert.ok(Number.isFinite(o.eyeOpenL) && Number.isFinite(o.browLiftL));
      }
    }
  });

  it('vergüenza produce sonrisa asimétrica; tristeza baja comisuras', () => {
    const v = solveFaceRig({ expressions: { verguenza: 1 } });
    assert.ok(Math.abs(v.morph.smileL - v.morph.smileR) > 0.05, 'asimetría');
    const t = solveFaceRig({ expressions: { tristeza: 1 } });
    assert.ok(t.morph.frownL > 0.2 && t.morph.frownR > 0.2, 'comisuras abajo');
  });
});

describe('HP2.1 — párpados como esferoides (la esclerótica nunca los atraviesa)', () => {
  it('ningún vértice de la esclerótica cubierto por el párpado queda fuera de él (giro + mirada)', () => {
    const rig = buildStylizedHumanRig(createElenaProfile(), { lod: 0 });
    rig.root.updateMatrixWorld(true);
    const sclera = rig.root.getObjectByName('EyeSclera') as THREE.Mesh;
    const lid = rig.root.getObjectByName('EyeUpperLid') as THREE.Mesh;
    const lower = rig.root.getObjectByName('EyeLowerLid') as THREE.Mesh;
    const gaze = sclera.parent!;
    const lidGeo = lid.geometry as THREE.SphereGeometry;
    const lowGeo = lower.geometry as THREE.SphereGeometry;
    const rLid = lidGeo.parameters.radius;
    const rLow = lowGeo.parameters.radius;
    const thetaEnd = lidGeo.parameters.thetaStart + lidGeo.parameters.thetaLength;
    const thetaLowStart = lowGeo.parameters.thetaStart;
    const sp = sclera.geometry.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    let worst = 0;
    for (const yaw of [-0.42, 0, 0.42]) {
      for (const pitch of [-0.3, 0, 0.3]) {
        gaze.rotation.set(pitch, yaw, 0);
        for (let k = 0; k <= 6; k++) {
          lid.rotation.x = THREE.MathUtils.lerp(0.08, UPPER_LID_OPEN_RAD, k / 6);
          lower.rotation.x = THREE.MathUtils.lerp(0.04, LOWER_LID_OPEN_RAD, k / 6);
          rig.root.updateMatrixWorld(true);
          const toLid = new THREE.Matrix4().copy(lid.matrixWorld).invert().multiply(sclera.matrixWorld);
          const toLow = new THREE.Matrix4().copy(lower.matrixWorld).invert().multiply(sclera.matrixWorld);
          for (let i = 0; i < sp.count; i++) {
            v.fromBufferAttribute(sp, i).applyMatrix4(toLid);
            const th = Math.acos(THREE.MathUtils.clamp(v.y / v.length(), -1, 1));
            if (th < thetaEnd - 0.02) worst = Math.max(worst, v.length() / rLid);
            v.fromBufferAttribute(sp, i).applyMatrix4(toLow);
            const th2 = Math.acos(THREE.MathUtils.clamp(v.y / v.length(), -1, 1));
            if (th2 > thetaLowStart + 0.02) worst = Math.max(worst, v.length() / rLow);
          }
        }
      }
    }
    rig.dispose();
    assert.ok(worst < 1, `la esclerótica atraviesa un párpado (radio relativo máx ${worst.toFixed(3)})`);
  });
});

describe('HP2.1 — línea de nacimiento del cabello (frente y cejas legibles)', () => {
  for (const name of ['daniel', 'elena', 'pedro'] as const) {
    it(`${name}: el pelo no tapa las cejas (raycast frontal)`, () => {
      const rig = buildStylizedHumanRig(PROFILES[name](), { lod: 0 });
      rig.root.updateMatrixWorld(true);
      const head = rig.root.getObjectByName('HeadFaceMesh')!;
      const frame = head.parent!;
      const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert();
      const meshes: THREE.Mesh[] = [];
      let browTop = -Infinity;
      const browXs: number[] = [];
      frame.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        meshes.push(m);
        if (m.name === 'FaceBrow') {
          const b = new THREE.Box3().setFromObject(m).applyMatrix4(inv);
          browTop = Math.max(browTop, b.max.y);
          browXs.push((b.min.x + b.max.x) / 2);
        }
      });
      assert.equal(browXs.length, 2, 'dos cejas');
      const rc = new THREE.Raycaster();
      const dir = new THREE.Vector3(0, 0, -1).transformDirection(frame.matrixWorld);
      for (const x of [0, ...browXs]) {
        let hairline = NaN;
        let sawHair = false;
        for (let y = 0.3; y >= -0.05; y -= 0.002) {
          rc.set(new THREE.Vector3(x, y, 1).applyMatrix4(frame.matrixWorld), dir);
          const hit = rc.intersectObjects(meshes, false)[0];
          const isHair = !!hit && hit.object.userData.humanRegion === 'hair';
          if (isHair) sawHair = true;
          else if (sawHair) {
            hairline = y;
            break;
          }
        }
        assert.ok(Number.isFinite(hairline), `${name} x=${x.toFixed(3)}: se encontró la línea del pelo`);
        assert.ok(hairline > browTop + 0.012, `${name} x=${x.toFixed(3)}: línea ${hairline.toFixed(3)} vs ceja ${browTop.toFixed(3)}`);
      }
      rig.dispose();
    });
  }
});

describe('HP2.1 — actuación facial procedural determinista', () => {
  it('parpadeo natural: determinista, irregular, cierre rápido / apertura lenta', () => {
    assert.equal(evaluateNaturalBlink(12.345, 7), evaluateNaturalBlink(12.345, 7));
    let blinks = 0;
    let prev = 0;
    const onsets: number[] = [];
    for (let t = 0; t < 60; t += 1 / 120) {
      const w = evaluateNaturalBlink(t, 3.3);
      assert.ok(w >= 0 && w <= 1);
      if (w > 0.5 && prev <= 0.5) {
        blinks++;
        onsets.push(t);
      }
      prev = w;
    }
    assert.ok(blinks >= 12 && blinks <= 32, `parpadeos por minuto: ${blinks}`);
    const gaps = onsets.slice(1).map((t, i) => t - onsets[i]!);
    const spread = Math.max(...gaps) - Math.min(...gaps);
    assert.ok(spread > 1.0, `intervalos irregulares (rango ${spread.toFixed(2)} s)`);
  });

  it('sacadas acotadas por la amplitud y asentimientos pequeños', () => {
    for (let t = 0; t < 20; t += 0.037) {
      const s = evaluateSaccades(t, 5, 1.6);
      assert.ok(Math.abs(s.yawDeg) <= 1.6 + 1e-9 && Math.abs(s.pitchDeg) <= 1.6 * 1.4);
      const n = evaluateListeningNods(t, 5, 1);
      assert.ok(n >= 0 && n < 0.1);
    }
  });

  it('coarticulación: anticipa el siguiente visema y la suma de pesos no excede la intensidad', () => {
    const cues = [
      { viseme: 'O' as const, startSec: 0, endSec: 0.2 },
      { viseme: 'MBP' as const, startSec: 0.2, endSec: 0.3 },
    ];
    const mid = blendVisemeCues(cues, 0.1);
    assert.deepEqual(mid.map((c) => c.id), ['O']);
    const late = blendVisemeCues(cues, 0.18);
    assert.ok(late.some((c) => c.id === 'MBP' && c.weight > 0.05), 'anticipación labial de la bilabial');
    for (const t of [0.01, 0.1, 0.17, 0.199, 0.21, 0.29]) {
      const sum = blendVisemeCues(cues, t).reduce((a, c) => a + c.weight, 0);
      assert.ok(sum <= 1 + 1e-9, `suma ${sum} en t=${t}`);
    }
    assert.deepEqual(blendVisemeCues(cues, 1.0), []);
  });
});
