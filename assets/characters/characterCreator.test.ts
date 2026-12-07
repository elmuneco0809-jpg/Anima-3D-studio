import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ANIMA_CHARACTER_ORDER,
  HUMAN_ANIMATIONS,
  findAnimaCharacter,
  findAnimaCharacterOrNull,
  getAllAnimaCharacters,
  getCustomCharactersList,
  isBuiltInAnimaCharacter,
  registerCustomCharacter,
  syncCustomCharactersRegistry,
  unregisterCustomCharacter,
  type AnimaActionId,
  type BuiltInAnimaCharacterId,
} from './animaCharactersData';
import {
  CHARACTER_CONFIG_FORMAT,
  CHARACTER_CONFIG_SCHEMA_VERSION,
  BODY_TEMPLATES,
  BODY_BUILDS,
  FACE_SHAPES,
  EYEBROW_SHAPES,
  BEARD_STYLES,
  MUSTACHE_STYLES,
  HAIR_STYLES,
  TORSO_CLOTHING_OPTIONS,
  LEGS_CLOTHING_OPTIONS,
  FOOTWEAR_OPTIONS,
  CREATOR_CAMERA_VIEWS,
  createCharacterConfigFromTemplate,
  createCharacterConfigFromBuiltIn,
  duplicateCharacterConfig,
  computeHumanProportions,
  computeCreatorCameraPose,
  serializeCharacterConfig,
  parseCharacterConfigJson,
  validateCharacterConfig,
  saveCustomCharacters,
  loadCustomCharacters,
  characterConfigToDescriptor,
  type CharacterConfig,
  type StorageLike,
} from './characterConfig';
import {
  createAnimaCharacter,
  createCharacterFromConfig,
  type AnimaCharacterHandle,
} from './AnimaCharacterBuilder';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function assertAllTransformsFinite(root: THREE.Object3D): number {
  let meshCount = 0;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [
      obj.position.x,
      obj.position.y,
      obj.position.z,
      obj.rotation.x,
      obj.rotation.y,
      obj.rotation.z,
      obj.scale.x,
      obj.scale.y,
      obj.scale.z,
    ]) {
      assert.ok(Number.isFinite(v), `Non-finite transform on ${obj.name || obj.type}: ${v}`);
    }
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
    }
  });
  return meshCount;
}

function measureBounds(handle: AnimaCharacterHandle): THREE.Box3 {
  handle.group.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(handle.group);
}

function buildThreeDistinctCharacters(): [CharacterConfig, CharacterConfig, CharacterConfig] {
  const child = createCharacterConfigFromTemplate('nino', {
    id: 'custom-mateo-child',
    name: 'Mateo',
  });
  child.body.heightMeters = 0.98;
  child.body.build = 'delgada';
  child.body.skinColor = '#f1c49d';
  child.face.faceShape = 'redondo';
  child.face.eyeColor = '#2563eb';
  child.hair.style = 'rizado';
  child.hair.color = '#3a2518';
  child.clothing.torsoStyle = 'camiseta';
  child.clothing.torsoColor = '#dc2626';
  child.clothing.legsStyle = 'pantalon_corto';
  child.clothing.legsColor = '#1e3a8a';
  child.clothing.footwearStyle = 'tenis';
  child.clothing.footwearColor = '#f8fafc';

  const tallMan = createCharacterConfigFromTemplate('hombre_adulto', {
    id: 'custom-bruno-tall',
    name: 'Bruno',
  });
  tallMan.body.heightMeters = 2.04;
  tallMan.body.build = 'musculosa';
  tallMan.body.shoulderWidth = 1.22;
  tallMan.body.hipWidth = 1.04;
  tallMan.body.torsoWidth = 1.15;
  tallMan.body.skinColor = '#a56d49';
  tallMan.face.faceShape = 'cuadrado';
  tallMan.face.beardStyle = 'completa';
  tallMan.face.mustacheStyle = 'clasico';
  tallMan.face.facialHairColor = '#18181b';
  tallMan.hair.style = 'corto';
  tallMan.hair.color = '#18181b';
  tallMan.clothing.torsoStyle = 'chaqueta';
  tallMan.clothing.torsoColor = '#1e293b';
  tallMan.clothing.legsStyle = 'mezclilla';
  tallMan.clothing.legsColor = '#334155';
  tallMan.clothing.footwearStyle = 'botas';
  tallMan.clothing.footwearColor = '#451a03';
  tallMan.accessories.cap = true;
  tallMan.accessories.capColor = '#b91c1c';
  tallMan.accessories.watch = true;
  tallMan.accessories.watchColor = '#ca8a04';

  const seniorWoman = createCharacterConfigFromTemplate('adulto_mayor', {
    id: 'custom-carmen-senior',
    name: 'Carmen',
  });
  seniorWoman.body.heightMeters = 1.56;
  seniorWoman.body.build = 'robusta';
  seniorWoman.body.hipWidth = 1.16;
  seniorWoman.body.skinColor = '#d59f79';
  seniorWoman.face.faceShape = 'alargado';
  seniorWoman.face.eyebrowShape = 'arqueada';
  seniorWoman.hair.style = 'mono';
  seniorWoman.hair.color = '#d4d4d8';
  seniorWoman.clothing.torsoStyle = 'blusa';
  seniorWoman.clothing.torsoColor = '#7e22ce';
  seniorWoman.clothing.legsStyle = 'falda';
  seniorWoman.clothing.legsColor = '#374151';
  seniorWoman.clothing.footwearStyle = 'sandalias';
  seniorWoman.clothing.footwearColor = '#92400e';
  seniorWoman.accessories.glasses = true;
  seniorWoman.accessories.glassesColor = '#111827';
  seniorWoman.accessories.scarf = true;
  seniorWoman.accessories.scarfColor = '#e11d48';

  return [child, tallMan, seniorWoman];
}

afterEach(() => {
  syncCustomCharactersRegistry([]);
});

describe('Creador de personajes — Fase 1', () => {
  it('builds 3 visually distinct custom characters grounded at y=0 with real height differences', () => {
    const [child, tallMan, seniorWoman] = buildThreeDistinctCharacters();
    const heights: number[] = [];

    for (const cfg of [child, seniorWoman, tallMan]) {
      const handle = createCharacterFromConfig(cfg);
      const meshCount = assertAllTransformsFinite(handle.group);
      assert.ok(meshCount > 25, `${cfg.name} should have rich modular meshes (got ${meshCount})`);

      const box = measureBounds(handle);
      assert.ok(
        Math.abs(box.min.y) < 0.035,
        `${cfg.name} feet must rest on floor y=0 (got min.y=${box.min.y.toFixed(4)})`
      );
      const measuredHeight = box.max.y - box.min.y;
      heights.push(measuredHeight);

      handle.setOutline(false);
      handle.setOutline(true);
      handle.dispose();
    }

    assert.ok(
      heights[0] < heights[1] && heights[1] < heights[2],
      `Expected monotonic heights (child < senior < tall), got ${heights.map((h) => h.toFixed(2)).join(', ')}`
    );
    assert.ok(
      heights[2] - heights[0] > 0.85,
      'Height span between 0.98m and 2.04m should be substantial'
    );
  });

  it('scales height accurately across the full 0.90m–2.10m range and reflects body builds', () => {
    const testHeights = [0.9, 1.35, 1.75, 2.1];
    const measured: number[] = [];

    for (const h of testHeights) {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto');
      cfg.body.heightMeters = h;
      cfg.hair.style = 'calvo';
      const handle = createCharacterFromConfig(cfg);
      const box = measureBounds(handle);
      assert.ok(Math.abs(box.min.y) < 0.035, `Height ${h}m min.y=${box.min.y}`);
      const actualH = box.max.y - box.min.y;
      assert.ok(
        Math.abs(actualH - h) < 0.09,
        `Expected bald character height near ${h}m, got ${actualH.toFixed(3)}m`
      );
      measured.push(actualH);
      handle.dispose();
    }

    for (let i = 1; i < measured.length; i++) {
      assert.ok(measured[i] > measured[i - 1], 'Heights must increase strictly');
    }

    const widths: Record<string, number> = {};
    for (const b of BODY_BUILDS) {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto');
      cfg.body.build = b.id;
      const p = computeHumanProportions(cfg);
      widths[b.id] = p.chestW;
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }
    assert.ok(widths.delgada < widths.media, 'delgada should be narrower than media');
    assert.ok(widths.robusta > widths.media, 'robusta should be wider than media');
    assert.ok(widths.musculosa > widths.media, 'musculosa should be broader than media');
  });

  it('supports all templates, built-in clones, 9 hairstyles, wardrobe pieces, facial options, and 5 accessories', () => {
    for (const tpl of BODY_TEMPLATES) {
      const cfg = createCharacterConfigFromTemplate(tpl.id);
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }

    for (const builtInId of ['elena-adult-f', 'daniel', 'leo', 'rosa'] as const) {
      const clone = createCharacterConfigFromBuiltIn(builtInId);
      assert.equal(isBuiltInAnimaCharacter(clone.id), false);
      const handle = createCharacterFromConfig(clone);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }

    assert.equal(HAIR_STYLES.length, 9);
    for (const hair of HAIR_STYLES) {
      const cfg = createCharacterConfigFromTemplate('mujer_adulta');
      cfg.hair.style = hair.id;
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }

    assert.equal(TORSO_CLOTHING_OPTIONS.length, 7);
    for (const torso of TORSO_CLOTHING_OPTIONS) {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto');
      cfg.clothing.torsoStyle = torso.id;
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }

    assert.equal(LEGS_CLOTHING_OPTIONS.length, 4);
    for (const legs of LEGS_CLOTHING_OPTIONS) {
      const cfg = createCharacterConfigFromTemplate('mujer_adulta');
      cfg.clothing.legsStyle = legs.id;
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }

    assert.equal(FOOTWEAR_OPTIONS.length, 4);
    for (const shoe of FOOTWEAR_OPTIONS) {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto');
      cfg.clothing.footwearStyle = shoe.id;
      const handle = createCharacterFromConfig(cfg);
      const box = measureBounds(handle);
      assert.ok(Math.abs(box.min.y) < 0.035, `Footwear ${shoe.id} min.y=${box.min.y}`);
      handle.dispose();
    }

    for (const shape of FACE_SHAPES) {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto');
      cfg.face.faceShape = shape.id;
      cfg.face.eyebrowShape = EYEBROW_SHAPES[1].id;
      cfg.face.beardStyle = BEARD_STYLES[2].id;
      cfg.face.mustacheStyle = MUSTACHE_STYLES[1].id;
      cfg.accessories.glasses = true;
      cfg.accessories.hat = true;
      cfg.accessories.scarf = true;
      cfg.accessories.watch = true;
      const handle = createCharacterFromConfig(cfg);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }
  });

  it('runs all human animations cleanly on custom characters of extreme heights without NaN or sinking feet', () => {
    const [child, tallMan] = buildThreeDistinctCharacters();
    assert.ok(HUMAN_ANIMATIONS.length >= 8);
    assert.ok(HUMAN_ANIMATIONS.includes('run'));
    const sampleTimes = [0, 0.35, 0.9, 1.85, 3.1];
    const standingActions = new Set<AnimaActionId>([
      'idle',
      'stand',
      'look',
      'wave',
      'point',
      'pocket-check',
    ]);

    for (const cfg of [child, tallMan]) {
      const handle = createCharacterFromConfig(cfg);
      for (const actionId of HUMAN_ANIMATIONS) {
        handle.setAction(actionId, 0, true);
        for (const t of sampleTimes) {
          handle.update(t);
          assertAllTransformsFinite(handle.group);
          const box = measureBounds(handle);
          assert.ok(
            box.min.y >= -0.06,
            `${cfg.name} action=${actionId} t=${t} sunk below floor (min.y=${box.min.y.toFixed(4)})`
          );
          if (standingActions.has(actionId)) {
            assert.ok(
              Math.abs(box.min.y) < 0.05,
              `${cfg.name} standing action=${actionId} drifted from floor (min.y=${box.min.y.toFixed(4)})`
            );
          }
        }
      }
      handle.dispose();
    }
  });

  it('exports and imports versioned JSON losslessly and rejects invalid JSON payloads', () => {
    const [, tallMan] = buildThreeDistinctCharacters();
    const json = serializeCharacterConfig(tallMan);
    const parsedObj = JSON.parse(json) as Record<string, unknown>;
    assert.equal(parsedObj.format, CHARACTER_CONFIG_FORMAT);
    assert.equal(parsedObj.schemaVersion, CHARACTER_CONFIG_SCHEMA_VERSION);

    const imported = parseCharacterConfigJson(json);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.deepEqual(imported.config, tallMan);
    }

    assert.equal(parseCharacterConfigJson('{not-valid-json').ok, false);
    assert.equal(
      parseCharacterConfigJson(JSON.stringify({ ...parsedObj, format: 'wrong-format' })).ok,
      false
    );
    assert.equal(
      parseCharacterConfigJson(JSON.stringify({ ...parsedObj, schemaVersion: 99 })).ok,
      false
    );

    const outOfRange = structuredClone(tallMan);
    outOfRange.body.heightMeters = 2.8;
    assert.equal(validateCharacterConfig(outOfRange).ok, false);

    const badColor = structuredClone(tallMan);
    badColor.hair.color = 'not-a-hex';
    assert.equal(validateCharacterConfig(badColor).ok, false);

    const badHair = structuredClone(tallMan);
    (badHair.hair as { style: string }).style = 'mohawk_invalido';
    assert.equal(validateCharacterConfig(badHair).ok, false);
  });

  it('persists custom characters via storage and integrates with ANIMA registry without touching originals', () => {
    const storage = createMemoryStorage();
    const trio = buildThreeDistinctCharacters();
    const dup = duplicateCharacterConfig(trio[0]);
    assert.notEqual(dup.id, trio[0].id);

    const savedOk = saveCustomCharacters([...trio, dup], storage);
    assert.equal(savedOk, true);

    const reloaded = loadCustomCharacters(storage);
    assert.equal(reloaded.length, 4);
    assert.deepEqual(reloaded.map((c) => c.id), [...trio.map((c) => c.id), dup.id]);

    syncCustomCharactersRegistry(reloaded.map(characterConfigToDescriptor));
    assert.equal(getCustomCharactersList().length, 4);
    assert.equal(getAllAnimaCharacters().length, ANIMA_CHARACTER_ORDER.length + 4);

    const foundBruno = findAnimaCharacter('custom-bruno-tall');
    assert.equal(foundBruno.id, 'custom-bruno-tall');
    assert.equal(foundBruno.isCustom, true);
    assert.equal(foundBruno.name, 'Bruno');

    const brunoHandle = createAnimaCharacter('custom-bruno-tall');
    assert.equal(brunoHandle.id, 'custom-bruno-tall');
    assertAllTransformsFinite(brunoHandle.group);
    brunoHandle.dispose();

    const malicious = createCharacterConfigFromTemplate('hombre_adulto', {
      id: 'elena-adult-f',
      name: 'Impostora',
    });
    assert.throws(
      () => registerCustomCharacter(characterConfigToDescriptor(malicious)),
      /No se puede sobrescribir/
    );
    assert.equal(unregisterCustomCharacter('elena-adult-f'), false);
    assert.equal(findAnimaCharacter('elena-adult-f').name, 'Elena');
    assert.equal(isBuiltInAnimaCharacter('elena-adult-f'), true);

    assert.equal(unregisterCustomCharacter('custom-bruno-tall'), true);
    assert.equal(findAnimaCharacterOrNull('custom-bruno-tall'), null);

    for (const builtInId of ANIMA_CHARACTER_ORDER as readonly BuiltInAnimaCharacterId[]) {
      const handle = createAnimaCharacter(builtInId);
      assert.equal(handle.id, builtInId);
      handle.setAction('idle', 0, true);
      handle.update(0.5);
      assertAllTransformsFinite(handle.group);
      handle.dispose();
    }
  });

  it('computes valid creator camera poses for all 4 views across heights', () => {
    const [child, tallMan] = buildThreeDistinctCharacters();
    for (const cfg of [child, tallMan]) {
      const poses = new Map(
        CREATOR_CAMERA_VIEWS.map((v) => [v.id, computeCreatorCameraPose(cfg, v.id, 16 / 9)])
      );
      for (const [viewId, pose] of poses.entries()) {
        for (const n of [...pose.position, ...pose.target]) {
          assert.ok(Number.isFinite(n), `Non-finite camera value for ${viewId}`);
        }
      }
      const frontal = poses.get('frontal')!;
      const closeup = poses.get('primer_plano')!;
      assert.ok(
        closeup.position[2] < frontal.position[2],
        'Close-up camera must be closer than frontal full-body camera'
      );
      assert.ok(
        closeup.target[1] > frontal.target[1],
        'Close-up target must aim higher (toward head/face) than frontal target'
      );
    }
  });
});
