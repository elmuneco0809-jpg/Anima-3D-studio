/**
 * HP2.3 — Biblioteca de peinados «groomed» (fábrica de humanos): todos los estilos se construyen sobre la cabeza
 * esculpida, sin el constructor antiguo de mechones de picos, con los componentes esperados y sin atravesar el torso.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStylizedHumanRig } from './StylizedHumanBuilder';
import { createHumanProfileFromBaseMesh, HUMAN_HAIR_STYLES } from './humanPresets';
import { GROOMED_HAIR_STYLES, isGroomedHairStyle } from './humanGroomBuilder';
import type { HumanHairStyleId } from './humanTypes';

function rigWithHair(style: HumanHairStyleId, base: Parameters<typeof createHumanProfileFromBaseMesh>[0] = 'mujer_joven', lod: 0 | 1 | 2 = 1) {
  const profile = createHumanProfileFromBaseMesh(base);
  profile.hair = { ...profile.hair, style };
  return buildStylizedHumanRig(profile, { lod });
}

function components(rig: ReturnType<typeof buildStylizedHumanRig>): string[] {
  return (rig.hairRig.group.getObjectByName('GroomedHair') ? rig.hairRig.group.userData.groomComponents : []) as string[];
}

describe('HP2.3 biblioteca de peinados', () => {
  it('todos los estilos del catálogo (salvo calvo) los construye la biblioteca groomed', () => {
    for (const s of HUMAN_HAIR_STYLES) {
      if (s.id === 'calvo') continue;
      assert.ok(isGroomedHairStyle(s.id), `${s.id} no está en la biblioteca`);
    }
    assert.ok(GROOMED_HAIR_STYLES.length >= 30);
  });

  it('cada estilo produce cuero cabelludo y sus componentes propios; calvo no produce pelo', () => {
    const expect: Partial<Record<HumanHairStyleId, string>> = {
      largo_lacio: 'hang',
      medio_ondulado: 'hang',
      fleco_corto: 'fringe',
      fleco_largo: 'fringe',
      chongo: 'bun',
      trenza: 'braid',
      doble_trenza: 'braid2',
      coletas: 'ponytail2',
      cola_alta: 'ponytail',
      elena_high_ponytail: 'ponytail',
      corto_clasico: 'clumps',
    };
    for (const [style, comp] of Object.entries(expect)) {
      const rig = rigWithHair(style as HumanHairStyleId);
      const comps = components(rig);
      assert.ok(comps.includes('scalp'), `${style}: sin cuero`);
      assert.ok(comps.includes(comp!), `${style}: falta ${comp} (${comps.join(',')})`);
      rig.dispose?.();
    }
    const bald = rigWithHair('calvo');
    let meshes = 0;
    bald.hairRig.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes++;
    });
    assert.equal(meshes, 0);
  });

  it('el pelo largo cae hasta debajo de los hombros y no atraviesa el torso', () => {
    const rig = rigWithHair('largo_lacio', 'mujer_joven', 1);
    rig.root.updateMatrixWorld(true);
    const hang = rig.hairRig.group.getObjectByName('HairHang') as THREE.Mesh;
    assert.ok(hang, 'sin melena');
    const props = rig.proportions;
    const pos = hang.geometry.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const spine = rig.root.getObjectByName('Spine') ?? rig.root;
    const toSpine = new THREE.Matrix4().copy(spine.matrixWorld).invert().multiply(hang.matrixWorld);
    let minY = Infinity;
    let inside = 0;
    let below = 0;
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toSpine);
      minY = Math.min(minY, v.y);
      // Dentro del pecho (bajo los hombros): elipse de media anchura 0.8·hombros y media profundidad 0.4·pecho.
      if (v.y < props.torsoH * 0.8 && v.y > props.torsoH * 0.3) {
        below++;
        if ((v.x / (props.shoulderHalfW * 0.8)) ** 2 + (v.z / (props.chestD * 0.4)) ** 2 < 1) inside++;
      }
    }
    assert.ok(minY < props.torsoH * 0.75, `la melena no baja de los hombros (minY ${minY.toFixed(3)})`);
    assert.ok(below > 0);
    assert.ok(inside / below < 0.02, `melena dentro del torso: ${inside}/${below}`);
    rig.dispose?.();
  });

  it('los niños reciben el peinado a escala de su cabeza (mechones proporcionales)', () => {
    const kid = rigWithHair('corto_clasico', 'nino', 1);
    const adult = rigWithHair('corto_clasico', 'hombre_joven', 1);
    const box = (r: ReturnType<typeof buildStylizedHumanRig>) => new THREE.Box3().setFromObject(r.hairRig.group).getSize(new THREE.Vector3());
    const kidW = box(kid).x / kid.proportions.headW;
    const adultW = box(adult).x / adult.proportions.headW;
    assert.ok(Math.abs(kidW - adultW) < 0.12, `ancho relativo niño ${kidW.toFixed(3)} vs adulto ${adultW.toFixed(3)}`);
    kid.dispose?.();
    adult.dispose?.();
  });

  it('presupuesto de triángulos por LOD (móvil)', () => {
    for (const style of ['largo_rizado', 'elena_high_ponytail', 'afro'] as HumanHairStyleId[]) {
      const tri = (lod: 0 | 1 | 2) => {
        const r = rigWithHair(style, 'mujer_joven', lod);
        const t = r.hairRig.group.userData.groomTriangles as number;
        r.dispose?.();
        return t;
      };
      const t0 = tri(0);
      const t2 = tri(2);
      assert.ok(t0 < 90000, `${style} LOD0 ${t0}`);
      assert.ok(t2 < t0 * 0.35, `${style} LOD2 ${t2} vs LOD0 ${t0}`);
    }
  });
});
