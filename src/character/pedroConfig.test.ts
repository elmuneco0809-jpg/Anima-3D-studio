import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  CAMERA_VIEW_ORDER,
  PEDRO_METRICS,
  PEDRO_PARTS,
  computeHeightNormalizationScale,
  computeOrthoFrustum,
  computePresetPosition,
  computePresetZoom,
} from './pedroConfig';

test('Pedro anatomical metrics match 1.75 m total height and strictly ascend from floor to crown', () => {
  assert.equal(PEDRO_METRICS.totalHeight, 1.75);
  assert.equal(PEDRO_METRICS.floorY, 0.0);
  assert.equal(PEDRO_METRICS.crownY, 1.75);

  const orderedLandmarks = [
    PEDRO_METRICS.floorY,
    PEDRO_METRICS.ankleY,
    PEDRO_METRICS.bootTopY,
    PEDRO_METRICS.kneeY,
    PEDRO_METRICS.crotchY,
    PEDRO_METRICS.hipY,
    PEDRO_METRICS.waistY,
    PEDRO_METRICS.chestCenterY,
    PEDRO_METRICS.shoulderY,
    PEDRO_METRICS.torsoTopY,
    PEDRO_METRICS.chinY,
    PEDRO_METRICS.mouthY,
    PEDRO_METRICS.noseY,
    PEDRO_METRICS.eyeY,
    PEDRO_METRICS.crownY,
  ];

  for (let i = 1; i < orderedLandmarks.length; i++) {
    assert.ok(
      orderedLandmarks[i] > orderedLandmarks[i - 1],
      `Expected landmark index ${i} (${orderedLandmarks[i]}) > previous (${orderedLandmarks[i - 1]})`
    );
  }
});

test('all full-body reference views maintain identical orthographic zoom and framing height', () => {
  const fullBodyViews = ['frente', 'perfil', 'espalda', 'cuerpo'] as const;
  const viewports: Array<[number, number]> = [
    [1440, 900],
    [390, 844],
    [1024, 768],
  ];

  for (const [w, h] of viewports) {
    const zooms = fullBodyViews.map((v) => computePresetZoom(v, w, h));
    for (const z of zooms) {
      assert.equal(z, 1.0);
    }
    const targetYs = fullBodyViews.map((v) => CAMERA_PRESETS[v].target[1]);
    assert.equal(new Set(targetYs).size, 1);
  }
});

test('orthographic frustum contains Pedro full height (1.75 m) and T-pose wingspan (1.72 m) on desktop and iPhone', () => {
  const desktop = computeOrthoFrustum(1440, 900);
  assert.ok(desktop.visibleHeight >= PEDRO_METRICS.totalHeight + 0.3);
  assert.ok(desktop.visibleWidth >= PEDRO_METRICS.wingspan + 0.15);

  const iphone = computeOrthoFrustum(390, 844);
  assert.ok(iphone.visibleHeight >= PEDRO_METRICS.totalHeight + 0.3);
  assert.ok(iphone.visibleWidth >= PEDRO_METRICS.wingspan + 0.15);
});

test('uniform detail preset zooms closer than full-body view and focuses on torso center', () => {
  const desktopZoom = computePresetZoom('uniforme', 1440, 900);
  const iphoneZoom = computePresetZoom('uniforme', 390, 844);

  assert.ok(desktopZoom > 2.0, `Expected desktop uniform zoom > 2.0, got ${desktopZoom}`);
  assert.ok(iphoneZoom > 2.0, `Expected iPhone uniform zoom > 2.0, got ${iphoneZoom}`);

  const targetY = CAMERA_PRESETS.uniforme.target[1];
  assert.ok(targetY > PEDRO_METRICS.waistY && targetY < PEDRO_METRICS.shoulderY);
});

test('front, profile, and back camera positions are orthogonal around Pedro center', () => {
  const front = computePresetPosition('frente');
  const profile = computePresetPosition('perfil');
  const back = computePresetPosition('espalda');

  assert.equal(front[0], 0);
  assert.ok(front[2] > 0);

  assert.ok(profile[0] > 0);
  assert.equal(profile[2], 0);

  assert.equal(back[0], 0);
  assert.ok(back[2] < 0);
  assert.equal(Math.abs(front[2]), Math.abs(back[2]));
  assert.equal(Math.abs(front[2]), Math.abs(profile[0]));
});

test('all 6 main camera views (including Primer plano), 3/4 face angle, and 7 editable character parts are defined', () => {
  assert.deepEqual(CAMERA_VIEW_ORDER, [
    'frente',
    'perfil',
    'espalda',
    'primer_plano',
    'uniforme',
    'cuerpo',
  ]);
  assert.equal(PEDRO_PARTS.length, 7);
  assert.equal(computeHeightNormalizationScale(1.75), 1);
  assert.ok(Math.abs(computeHeightNormalizationScale(1.4) - 1.25) < 1e-6);

  const closeupZoom = computePresetZoom('primer_plano', 1440, 900);
  const uniformZoom = computePresetZoom('uniforme', 1440, 900);
  assert.ok(closeupZoom > uniformZoom, 'Primer plano should frame closer on head & shoulders than uniform detail');
  assert.ok(
    CAMERA_PRESETS.primer_plano.target[1] > PEDRO_METRICS.shoulderY &&
      CAMERA_PRESETS.primer_plano.target[1] < PEDRO_METRICS.eyeY
  );
  assert.ok(CAMERA_PRESETS.primer_plano_34.direction[0] > 0.3 && CAMERA_PRESETS.primer_plano_34.direction[2] > 0.5);
});
