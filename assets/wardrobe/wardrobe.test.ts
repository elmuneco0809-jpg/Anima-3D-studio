import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
  createCharacterConfigFromTemplate,
  createCharacterFromConfig,
  validateCharacterConfig,
  type AnimaActionId,
  type BodyTemplateId,
} from '../characters';
import {
  GARMENT_CONDITIONS,
  GARMENT_MATERIALS,
  OUTFIT_CONFIG_FORMAT,
  OUTFIT_CONFIG_SCHEMA_VERSION,
  PROFESSION_UNIFORMS,
  WARDROBE_CATALOG,
  WARDROBE_SLOTS,
  characterConfigToOutfitConfig,
  cloneOutfitConfig,
  createEmptyOutfitConfig,
  createOutfitFromUniformPreset,
  createWardrobeRigController,
  findUniformPreset,
  findWardrobeItem,
  generateRandomOutfit,
  getWardrobeItemsForSlot,
  loadPedroOutfit,
  loadSavedOutfits,
  parseOutfitConfigJson,
  pruneUnusedCustomLogos,
  savePedroOutfit,
  saveSavedOutfits,
  serializeOutfitConfig,
  validateOutfitConfig,
  type WardrobeStorageLike,
} from './index';
import { PEDRO_WARDROBE_PROPORTIONS } from '../../src/components/PedroModel';

function createMemoryStorage(): WardrobeStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function assertFiniteGroupHierarchy(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  let meshCount = 0;
  root.traverse((obj) => {
    assert.ok(Number.isFinite(obj.position.x), `non-finite position.x on ${obj.name}`);
    assert.ok(Number.isFinite(obj.position.y), `non-finite position.y on ${obj.name}`);
    assert.ok(Number.isFinite(obj.position.z), `non-finite position.z on ${obj.name}`);
    assert.ok(Number.isFinite(obj.scale.x), `non-finite scale.x on ${obj.name}`);
    assert.ok(Number.isFinite(obj.scale.y), `non-finite scale.y on ${obj.name}`);
    assert.ok(Number.isFinite(obj.scale.z), `non-finite scale.z on ${obj.name}`);
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
    }
  });
  return meshCount;
}

describe('Phase 3 Wardrobe Catalog & Professional Uniforms', () => {
  it('defines all 10 independent modular wardrobe slots with real items in every slot', () => {
    assert.equal(WARDROBE_SLOTS.length, 10);
    const slotIds = WARDROBE_SLOTS.map((s) => s.id);
    assert.deepEqual(slotIds, [
      'cabeza',
      'rostro',
      'cuello',
      'torso_interior',
      'torso_exterior',
      'manos',
      'cintura',
      'piernas',
      'pies',
      'espalda',
    ]);
    for (const slot of WARDROBE_SLOTS) {
      const items = getWardrobeItemsForSlot(slot.id);
      assert.ok(items.length >= 2, `Slot ${slot.id} should contain multiple modular 3D items`);
    }
  });

  it('includes all 23 professional uniforms across 4 families plus everyday clothing ensembles', () => {
    const requiredProfessions = [
      // Medicina y ciencia (5)
      'medico',
      'enfermero',
      'cirujano',
      'veterinario',
      'cientifico',
      // Seguridad y emergencias (5)
      'policia',
      'bombero',
      'paramedico',
      'militar',
      'guardia_seguridad',
      // Trabajadores (7)
      'albanil',
      'electricista',
      'mecanico',
      'agricultor',
      'tecnico_telecom',
      'conductor',
      'cocinero',
      // Educación y vida cotidiana (6)
      'estudiante',
      'profesor',
      'deportista',
      'oficinista',
      'explorador',
      'excursionista',
    ];
    for (const id of requiredProfessions) {
      const preset = findUniformPreset(id);
      assert.ok(preset, `Missing required professional uniform preset: ${id}`);
      const slotEntries = Object.entries(preset.slots);
      assert.ok(slotEntries.length >= 3, `Preset ${id} should combine multiple modular slots`);
      for (const [slotId, cfg] of slotEntries) {
        const item = findWardrobeItem(cfg.itemId);
        assert.ok(item, `Preset ${id} references unknown item ${cfg.itemId}`);
        assert.equal(item.slot, slotId, `Item ${cfg.itemId} slot mismatch in preset ${id}`);
      }
    }
    assert.ok(
      PROFESSION_UNIFORMS.length >= 29,
      'Catalog should contain 23 professional uniforms + 6 everyday outfits'
    );
  });

  it('includes all 15 required 3D accessories & tools and 7 visual garment conditions', () => {
    const requiredAccessories = [
      'estetoscopio',
      'cubrebocas',
      'guantes_medicos',
      'casco_construccion',
      'casco_bombero',
      'chaleco_reflectante',
      'mochila_escolar',
      'cinturon_herramientas',
      'linterna',
      'radio_portatil',
      'martillo',
      'llave_inglesa',
      'portapapeles',
      'telefono',
      'lentes_proteccion',
    ];
    for (const id of requiredAccessories) {
      assert.ok(findWardrobeItem(id), `Missing required 3D accessory/tool: ${id}`);
    }
    assert.equal(GARMENT_CONDITIONS.length, 7);
    assert.equal(GARMENT_MATERIALS.length, 7);
    assert.ok(WARDROBE_CATALOG.length >= 50);
  });
});

describe('OutfitConfig Schema, Serialization, Portable PNG Logos & Backward Compatibility', () => {
  it('round-trips OutfitConfig JSON with embedded portable PNG logo and rejects malformed inputs', () => {
    const outfit = createOutfitFromUniformPreset('bombero');
    const fakePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    outfit.customLogos['logo_test_1'] = {
      id: 'logo_test_1',
      name: 'Escudo Custom',
      mimeType: 'image/png',
      dataUrl: fakePng,
    };
    if (outfit.slots.torso_exterior) {
      outfit.slots.torso_exterior.logo = {
        logoId: 'custom',
        customLogoId: 'logo_test_1',
        placement: 'pecho_centro',
        scale: 1.15,
      };
    }

    const json = serializeOutfitConfig(outfit);
    const parsed = parseOutfitConfigJson(json);
    assert.equal(parsed.ok, true);
    assert.ok(parsed.outfit);
    assert.equal(parsed.outfit.format, OUTFIT_CONFIG_FORMAT);
    assert.equal(parsed.outfit.schemaVersion, OUTFIT_CONFIG_SCHEMA_VERSION);
    assert.equal(parsed.outfit.slots.torso_exterior?.logo?.customLogoId, 'logo_test_1');
    assert.equal(parsed.outfit.customLogos['logo_test_1']?.dataUrl, fakePng);

    // Unused custom logos get pruned automatically
    const unusedClone = cloneOutfitConfig(parsed.outfit);
    unusedClone.customLogos['orphan_logo'] = {
      id: 'orphan_logo',
      name: 'Orphan',
      mimeType: 'image/png',
      dataUrl: fakePng,
    };
    const pruned = pruneUnusedCustomLogos(unusedClone);
    assert.equal(pruned.customLogos['orphan_logo'], undefined);
    assert.ok(pruned.customLogos['logo_test_1']);

    // Rejects broken JSON & invalid format
    assert.equal(parseOutfitConfigJson('{not-json').ok, false);
    assert.equal(validateOutfitConfig({ format: 'wrong', schemaVersion: 99 }).ok, false);
  });

  it('persists saved outfits and Pedro outfit cleanly via storage interface', () => {
    const storage = createMemoryStorage();
    const medico = createOutfitFromUniformPreset('medico');
    const albanil = createOutfitFromUniformPreset('albanil');

    assert.equal(saveSavedOutfits([medico, albanil], storage), true);
    const loadedList = loadSavedOutfits(storage);
    assert.equal(loadedList.length, 2);
    assert.equal(loadedList[0].professionPresetId, 'medico');
    assert.equal(loadedList[1].professionPresetId, 'albanil');

    assert.equal(savePedroOutfit(medico, storage), true);
    const pedroLoaded = loadPedroOutfit(storage);
    assert.equal(pedroLoaded?.professionPresetId, 'medico');

    assert.equal(savePedroOutfit(null, storage), true);
    assert.equal(loadPedroOutfit(storage), null);
  });

  it('maintains 100% backward compatibility with legacy v1 CharacterConfig lacking outfit', () => {
    const legacy = createCharacterConfigFromTemplate('mujer_adulta');
    delete (legacy as { outfit?: unknown }).outfit;
    const validated = validateCharacterConfig(legacy);
    assert.equal(validated.ok, true);
    assert.equal(validated.config?.outfit, undefined);

    const converted = characterConfigToOutfitConfig(legacy);
    assert.equal(converted.format, OUTFIT_CONFIG_FORMAT);
    assert.ok(Object.keys(converted.slots).length >= 3);
  });
});

describe('3D Wardrobe Rig Mounting, Automatic Body Adaptation, Incremental Updates & Animations', () => {
  const sevenRequiredPresets = [
    { id: 'medico', label: 'Médico con estetoscopio', checkSlot: 'cuello' as const },
    { id: 'cientifico', label: 'Científico con bata', checkSlot: 'torso_exterior' as const },
    { id: 'albanil', label: 'Albañil con casco y herramientas', checkSlot: 'cabeza' as const },
    { id: 'estudiante', label: 'Estudiante con mochila', checkSlot: 'espalda' as const },
    { id: 'explorador', label: 'Explorador con ropa desgastada', checkSlot: 'torso_exterior' as const },
    { id: 'pijama_completo', label: 'Personaje con pijama', checkSlot: 'torso_interior' as const },
    { id: 'bombero', label: 'Bombero con equipamiento completo', checkSlot: 'cabeza' as const },
  ];

  it('mounts all 7 required presets on custom characters across templates and animations (walk, run, sit, wave)', () => {
    const templates: BodyTemplateId[] = [
      'hombre_adulto',
      'mujer_adulta',
      'nino',
      'adulto_mayor',
    ];
    const actions: AnimaActionId[] = ['idle', 'walk', 'run', 'sit', 'wave'];

    for (let i = 0; i < sevenRequiredPresets.length; i++) {
      const presetInfo = sevenRequiredPresets[i];
      const template = templates[i % templates.length];
      const charConfig = createCharacterConfigFromTemplate(template);
      if (i === 0) charConfig.body.heightMeters = 0.92; // extreme short bound
      if (i === 6) {
        charConfig.body.heightMeters = 2.08; // extreme tall bound
        charConfig.body.build = 'robusta';
      }
      const outfit = createOutfitFromUniformPreset(presetInfo.id);
      if (presetInfo.id === 'explorador' && outfit.slots.torso_exterior) {
        outfit.slots.torso_exterior.condition = 'desgastada';
        outfit.slots.torso_exterior.conditionIntensity = 0.75;
      }
      charConfig.outfit = outfit;

      const handle = createCharacterFromConfig(charConfig, { outline: true, action: 'idle' });
      const meshCount = assertFiniteGroupHierarchy(handle.group);
      assert.ok(meshCount > 20, `${presetInfo.label} should mount composite 3D meshes`);

      // Verify feet stay grounded on y ≈ 0 at rest
      const box = new THREE.Box3().setFromObject(handle.group);
      assert.ok(
        box.min.y >= -0.06 && box.min.y <= 0.08,
        `${presetInfo.label} feet grounded check failed: min.y=${box.min.y}`
      );

      // Step through idle, walk, run, sit, wave without NaNs
      for (const act of actions) {
        handle.setAction(act, 0.4, true);
        handle.update(0.85);
        assertFiniteGroupHierarchy(handle.group);
      }

      handle.dispose();
    }
  });

  it('performs incremental per-slot updates without rebuilding the character skeleton and adds 3D tears on condition=rota', () => {
    const charConfig = createCharacterConfigFromTemplate('hombre_adulto');
    charConfig.outfit = createOutfitFromUniformPreset('medico');
    const handle = createCharacterFromConfig(charConfig, { outline: true, action: 'walk' });

    const originalGroupRef = handle.group;
    handle.update(0.5);

    // Swap only torso_exterior condition to 'rota'
    const tornOutfit = cloneOutfitConfig(charConfig.outfit);
    if (tornOutfit.slots.torso_exterior) {
      tornOutfit.slots.torso_exterior.condition = 'rota';
      tornOutfit.slots.torso_exterior.conditionIntensity = 0.9;
    }
    const meshesBefore = assertFiniteGroupHierarchy(handle.group);
    handle.setOutfit?.(tornOutfit);
    const meshesAfter = assertFiniteGroupHierarchy(handle.group);

    assert.equal(handle.group, originalGroupRef, 'Skeleton group must remain identical (no full rebuild)');
    assert.ok(meshesAfter > meshesBefore, 'Rota condition should add 3D tear/fray geometry');

    // Clear outfit cleanly
    handle.setOutfit?.(null);
    assertFiniteGroupHierarchy(handle.group);
    handle.dispose();
  });

  it('equips outfits onto Pedro 1.75m rig anchors (side-x arms & world-height legs) and clears cleanly', () => {
    const root = new THREE.Group();
    const mk = (x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      root.add(g);
      return g;
    };
    const pedroWardrobe = createWardrobeRigController({
      rigKind: 'pedro',
      proportions: PEDRO_WARDROBE_PROPORTIONS,
      anchors: {
        head: mk(0, 1.595, 0),
        pelvis: mk(0, 0.9, 0),
        torso: mk(0, 1.18, 0),
        armL: mk(0.132, 1.355, 0),
        forearmL: mk(0.466, 1.355, 0),
        handL: mk(0.678, 1.355, 0),
        armR: mk(-0.132, 1.355, 0),
        forearmR: mk(-0.466, 1.355, 0),
        handR: mk(-0.678, 1.355, 0),
        upperLegL: mk(0.112, 0.65, 0),
        lowerLegL: mk(0.112, 0.28, 0),
        footL: mk(0.112, 0.052, 0.015),
        upperLegR: mk(-0.112, 0.65, 0),
        lowerLegR: mk(-0.112, 0.28, 0),
        footR: mk(-0.112, 0.052, 0.015),
      },
      initialOutline: false,
      castShadow: true,
      offsets: {
        headY: 0,
        armAxis: 'side-x',
        legMode: 'world-height',
        footBottomY: -0.052,
        handOffsetX: 0.085,
        handOffsetY: -0.01,
      },
    });

    const bombero = createOutfitFromUniformPreset('bombero');
    const coverage = pedroWardrobe.applyOutfit(bombero);
    assert.equal(coverage.coversTorsoOuter, true);
    assert.equal(coverage.coversLegs, true);
    assert.equal(coverage.coversFeet, true);
    assert.ok(assertFiniteGroupHierarchy(root) > 15);

    const randomOutfit = generateRandomOutfit(() => 0.42);
    pedroWardrobe.applyOutfit(randomOutfit);
    assertFiniteGroupHierarchy(root);

    const emptyCov = pedroWardrobe.applyOutfit(null);
    assert.equal(emptyCov.coversTorsoInner, false);
    assert.equal(emptyCov.coversTorsoOuter, false);
    assert.equal(emptyCov.coversLegs, false);
    assert.equal(emptyCov.coversFeet, false);
    assert.equal(assertFiniteGroupHierarchy(root), 0);
    pedroWardrobe.dispose();
  });

  it('createEmptyOutfitConfig produces a valid empty OutfitConfig', () => {
    const empty = createEmptyOutfitConfig('Prueba');
    const checked = validateOutfitConfig(empty);
    assert.equal(checked.ok, true);
    assert.equal(Object.keys(empty.slots).length, 0);
  });
});
