/**
 * HBD 4.1 — UI por categorías: helpers compartidos de edad/sexo/tipo y protección de menores.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHumanProfileFromBaseMesh } from './humanPresets';
import {
  agePresetOf,
  applyAgePreset,
  applyBodySex,
  applyHumanBodyType,
  bodySexOf,
  bodyTypesFor,
  FEMALE_BODY_TYPES,
  MALE_BODY_TYPES,
} from './humanBodyPresets';
import { defaultBodyShape, enableBodyComposition, resolveBodyShapeBase } from './humanBodyShape';
import { BODY_CATEGORIES } from './HumanBodyCategoryEditor';

test('HBD 4.1 UI por categorías', async (t) => {
  await t.test('seis categorías en orden', () => {
    assert.deepEqual(
      BODY_CATEGORIES.map((c) => c.id),
      ['edad', 'tipo', 'proporciones', 'composicion', 'forma', 'fisica'],
    );
  });

  await t.test('tipos por sexo y edad: adultos todos; menores solo complexión', () => {
    assert.equal(bodyTypesFor('f', 'adulto').length, FEMALE_BODY_TYPES.length);
    assert.equal(bodyTypesFor('m', 'adulto_joven').length, MALE_BODY_TYPES.length);
    for (const sex of ['f', 'm'] as const) {
      for (const age of ['nino', 'adolescente'] as const) {
        const list = bodyTypesFor(sex, age);
        assert.ok(list.length >= 4, `${sex}/${age}: ${list.length} tipos`);
        assert.ok(list.every((ty) => ty.heightM === undefined && !ty.age && ty.sex === sex));
        assert.ok(!list.some((ty) => /curvy|curvas|musculos|obes/.test(ty.id)), `${sex}/${age}: sin tipos adultos`);
      }
    }
  });

  await t.test('cambiar sexo conserva edad, estatura relativa y composición; los rasgos de sexo vuelven al defecto', () => {
    let p = createHumanProfileFromBaseMesh('mujer_adulta', 'mujer_adulta');
    p = { ...p, body: { ...p.body, heightMeters: 1.74 } };
    p = { ...p, body: { ...p.body, shape: { ...enableBodyComposition(p), weightKg: 82, bodyFatPercent: 31, bust: 0.8 } } };
    const m = applyBodySex(p, 'm');
    assert.equal(bodySexOf(m), 'm');
    assert.equal(agePresetOf(m), 'adulto');
    assert.ok(m.body.heightMeters > 1.74, 'más alto en proporción (malla masculina)');
    assert.equal(m.body.shape?.weightKg, 82);
    assert.equal(m.body.shape?.bodyFatPercent, 31);
    assert.ok((m.body.shape?.bust ?? 1) < 0.05, 'sin busto femenino');
    assert.equal(m.face, p.face, 'conserva el rostro');
    const back = applyBodySex(m, 'f');
    assert.equal(bodySexOf(back), 'f');
    assert.ok(Math.abs(back.body.heightMeters - 1.74) < 0.015, `vuelve a ${back.body.heightMeters}`);
    // niño → niña sigue siendo menor
    const kid = applyBodySex(createHumanProfileFromBaseMesh('nino', 'nino'), 'f');
    assert.equal(agePresetOf(kid), 'nino');
  });

  await t.test('menores: un tipo adulto aplicado por API no da busto, curvas ni estatura adultas', () => {
    const kid = applyAgePreset(createHumanProfileFromBaseMesh('mujer_adulta', 'mujer_adulta'), 'nino');
    const h = kid.body.heightMeters;
    const out = applyHumanBodyType(kid, 'mujer_baja_curvy');
    const def = defaultBodyShape({ ...out, body: { ...out.body, shape: undefined } });
    const s = resolveBodyShapeBase(out);
    assert.ok(s.bust <= def.bust + 1e-9 && s.glutes <= def.glutes + 1e-9, `busto ${s.bust} glúteos ${s.glutes}`);
    assert.equal(out.body.heightMeters, h, 'sin estatura del tipo');
    const mesh = createHumanProfileFromBaseMesh(out.body.baseMesh, out.body.baseMesh).body;
    assert.ok(Math.abs(out.body.hipWidth - mesh.hipWidth) < 1e-9, 'proporciones de su malla');
    // y un perfil guardado con busto adulto en un adolescente queda acotado por su edad
    const teen = createHumanProfileFromBaseMesh('adolescente_f', 'adolescente_f');
    const forced = { ...teen, body: { ...teen.body, shape: { ...defaultBodyShape(teen), bust: 0.95, glutes: 0.95 } } };
    const r = resolveBodyShapeBase(forced);
    const d = defaultBodyShape(teen);
    assert.ok(r.bust <= d.bust + 1e-9 && r.glutes <= d.glutes + 1e-9);
  });
});
