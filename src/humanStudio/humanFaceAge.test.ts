/** HP2.3 — Edad facial (fábrica de humanos): niños, adultos y mayores leen los mismos morfos en cara y cuerpo. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ageBodyRatios, facialAgeFromYears, faceAgeLayout, resolveFacialAge } from './humanFaceAge';
import { createHumanProfileFromBaseMesh } from './humanPresets';

describe('HP2.3 edad facial', () => {
  it('años → morfos: niño pleno, adulto neutro, mayor pleno', () => {
    assert.ok(facialAgeFromYears(6).childness > 0.95);
    assert.equal(facialAgeFromYears(30).childness, 0);
    assert.equal(facialAgeFromYears(30).seniority, 0);
    assert.ok(facialAgeFromYears(75).seniority > 0.99);
    assert.ok(facialAgeFromYears(15).childness > 0 && facialAgeFromYears(15).childness < 0.3);
  });

  it('niño: ojos más bajos, tercio medio corto, sin arco superciliar, ojos mayores', () => {
    const kid = faceAgeLayout({ childness: 1, seniority: 0 });
    const adult = faceAgeLayout({ childness: 0, seniority: 0 });
    assert.ok(kid.eyeLineU < adult.eyeLineU - 0.1);
    assert.ok(kid.subnasalFromEye > adult.subnasalFromEye);
    assert.ok(kid.browRidge < 0.2 && adult.browRidge === 1);
    assert.ok(kid.eyeScale > adult.eyeScale);
  });

  it('los perfiles base resuelven su edad (niño, adolescente, mayor) y la cabeza del niño es proporcionalmente mayor', () => {
    const nino = createHumanProfileFromBaseMesh('nino');
    const adol = createHumanProfileFromBaseMesh('adolescente_f');
    const mayor = createHumanProfileFromBaseMesh('adulto_mayor_m');
    const adulto = createHumanProfileFromBaseMesh('hombre_joven');
    assert.ok(resolveFacialAge(nino).childness > 0.7);
    const a = resolveFacialAge(adol).childness;
    assert.ok(a > 0 && a < 0.4);
    assert.ok(resolveFacialAge(mayor).seniority > 0.5);
    assert.equal(resolveFacialAge(adulto).childness, 0);
    const rk = ageBodyRatios(resolveFacialAge(nino));
    const ra = ageBodyRatios(resolveFacialAge(adulto));
    assert.ok(rk.headRatio > ra.headRatio + 0.015);
    assert.ok(rk.neckLenMul < ra.neckLenMul);
  });
});
