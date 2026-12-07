import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMA_ACTION_LABELS,
  ANIMA_CHARACTERS_CATALOG,
  ANIMA_CHARACTER_ORDER,
  DEFAULT_HOUSE_COMPANION_SPOTS,
  actionAt,
  computeAnimaCharacterCamera,
  ease,
  evaluateBlinkWeight,
  evaluatePocketCheckWeight,
  findAnimaCharacter,
  resolveCharacterAction,
} from './animaCharactersData.ts';
import { canPlaceInHouse, nearestHouseRoom } from '../house/houseLayout.ts';

test('catalog includes all 6 ANIMA characters with valid meter heights and palettes', () => {
  assert.deepEqual(ANIMA_CHARACTER_ORDER, [
    'elena-adult-f',
    'daniel',
    'leo',
    'rosa',
    'gato',
    'perro',
  ]);
  assert.equal(ANIMA_CHARACTERS_CATALOG.length, 6);

  for (const ch of ANIMA_CHARACTERS_CATALOG) {
    assert.ok(ch.heightMeters > 0.5 && ch.heightMeters < 2.0, `${ch.id} height out of range`);
    assert.ok(ch.supportedAnimations.length >= 6, `${ch.id} missing animations`);
    for (const anim of ch.supportedAnimations) {
      assert.ok(ANIMA_ACTION_LABELS[anim], `Missing Spanish label for ${anim}`);
    }
    assert.equal(findAnimaCharacter(ch.id).id, ch.id);
  }

  assert.equal(findAnimaCharacter('elena-adult-f').heightMeters, 1.7);
  assert.equal(findAnimaCharacter('daniel').heightMeters, 1.78);
  assert.equal(findAnimaCharacter('leo').heightMeters, 1.22);
  assert.equal(findAnimaCharacter('rosa').heightMeters, 1.62);
  assert.equal(findAnimaCharacter('gato').kind, 'cat');
  assert.equal(findAnimaCharacter('perro').kind, 'dog');
});

test('resolveCharacterAction falls back to idle when switching between human and pet actions', () => {
  assert.equal(resolveCharacterAction('elena-adult-f', 'wave'), 'wave');
  assert.equal(resolveCharacterAction('gato', 'wave'), 'idle');
  assert.equal(resolveCharacterAction('gato', 'groom'), 'groom');
  assert.equal(resolveCharacterAction('perro', 'groom'), 'idle');
  assert.equal(resolveCharacterAction('perro', 'tail'), 'tail');
});

test('motion helpers ease, blink, pocket-check, and actionAt blend smoothly', () => {
  assert.equal(ease(-1), 0);
  assert.equal(ease(0.5), 0.5);
  assert.equal(ease(2), 1);

  assert.equal(evaluatePocketCheckWeight(0), 0);
  assert.ok(evaluatePocketCheckWeight(0.45) > 0.9);
  assert.equal(evaluatePocketCheckWeight(1.5), 0);

  // Periodic blink peaks near local = 4.04 (time = 2.94 -> (2.94 + 1.1) = 4.04)
  assert.equal(evaluateBlinkWeight(0), 0);
  assert.ok(evaluateBlinkWeight(2.94) > 0.95);

  const cues = [
    { animation: 'idle' as const, start: 0 },
    { animation: 'walk' as const, start: 2 },
  ];
  const before = actionAt(cues, 1);
  assert.equal(before.action, 'idle');
  assert.equal(before.blend, 1);

  const mid = actionAt(cues, 2.225);
  assert.equal(mid.action, 'walk');
  assert.equal(mid.previous, 'idle');
  assert.ok(mid.blend > 0.45 && mid.blend < 0.55);

  const settled = actionAt(cues, 3);
  assert.equal(settled.blend, 1);
});

test('computeAnimaCharacterCamera frames pets closer than adults on desktop and mobile', () => {
  const elenaDesk = computeAnimaCharacterCamera('elena-adult-f', 16 / 9);
  const gatoDesk = computeAnimaCharacterCamera('gato', 16 / 9);
  const elenaMob = computeAnimaCharacterCamera('elena-adult-f', 390 / 844);

  assert.ok(gatoDesk.position[2] < elenaDesk.position[2]);
  assert.ok(gatoDesk.target[1] < elenaDesk.target[1]);
  assert.ok(elenaMob.position[2] > elenaDesk.position[2]);
  for (const val of [...elenaDesk.position, ...gatoDesk.position, ...elenaMob.position]) {
    assert.ok(Number.isFinite(val));
  }
});

test('every default house companion spot is inside its assigned room and collision-free', () => {
  for (const id of ANIMA_CHARACTER_ORDER) {
    const spot = DEFAULT_HOUSE_COMPANION_SPOTS[id];
    const radius = id === 'gato' || id === 'perro' ? 0.22 : 0.28;
    assert.equal(
      nearestHouseRoom({ x: spot.x, z: spot.z }),
      spot.room,
      `${id} spot should fall in ${spot.room}`
    );
    assert.equal(
      canPlaceInHouse({ x: spot.x, z: spot.z }, radius),
      true,
      `${id} spot (${spot.x}, ${spot.z}) collided with wall/furniture`
    );
  }
});
