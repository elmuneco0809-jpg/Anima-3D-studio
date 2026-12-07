import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANIMAL_AGE_STAGES,
  ANIMAL_BEHAVIORS,
  ANIMAL_BREED_PRESETS,
  ANIMAL_COAT_PATTERNS,
  ANIMAL_COAT_TYPES,
  ANIMAL_SPECIES_CATALOG,
  GENERAL_ANIMAL_ANIMATIONS,
  buildAnimalDescriptor,
  clampAnatomyToSpecies,
  computeAnimalCreatorCamera,
  computeAnimalProportions,
  createAnimalCharacterHandleFromConfig,
  createAnimalConfigFromSpecies,
  createAnimalRig,
  duplicateAnimalConfig,
  evaluateBehaviorPose,
  generateRandomAnimalConfig,
  getAnimalStructureKey,
  getBreedsForSpecies,
  getSpecificAnimationsForSpecies,
  getSupportedAnimationsForSpecies,
  isAnimationCompatibleWithSpecies,
  loadCustomAnimals,
  normalizeAnimalConfig,
  parseAnimalConfigJson,
  resolveCompatibleAnimalAnimation,
  saveCustomAnimals,
  serializeAnimalConfig,
  type AnimalConfig,
  type AnimalSpeciesId,
} from './index';
import {
  ANIMA_CHARACTERS_CATALOG,
  createAnimaCharacter,
  findAnimaCharacter,
  getAllAnimaCharacters,
  isBuiltInAnimaCharacter,
  syncCustomCharactersRegistry,
} from '../characters';

describe('Creador de animales — Fase 1: Catálogo, razas y proporciones', () => {
  it('incluye las 15 especies cuadrúpedas organizadas en Domésticos, De granja y Silvestres', () => {
    assert.equal(ANIMAL_SPECIES_CATALOG.length, 15);

    const domesticos = ANIMAL_SPECIES_CATALOG.filter((s) => s.category === 'domesticos').map((s) => s.id);
    const granja = ANIMAL_SPECIES_CATALOG.filter((s) => s.category === 'granja').map((s) => s.id);
    const silvestres = ANIMAL_SPECIES_CATALOG.filter((s) => s.category === 'silvestres').map((s) => s.id);

    assert.deepEqual(domesticos, ['gato', 'perro', 'conejo']);
    assert.deepEqual(granja, ['caballo', 'burro', 'vaca', 'cerdo', 'oveja', 'cabra']);
    assert.deepEqual(silvestres, ['lobo', 'zorro', 'venado', 'oso', 'leon', 'tigre']);
  });

  it('incluye las 8 razas de perro y las 6 razas de gato requeridas con proporciones diferenciadas', () => {
    const dogBreeds = getBreedsForSpecies('perro');
    const catBreeds = getBreedsForSpecies('gato');
    assert.equal(dogBreeds.length, 8);
    assert.equal(catBreeds.length, 6);
    assert.equal(ANIMAL_BREED_PRESETS.length, 14);

    // Chihuahua vs Pastor alemán vs Bulldog must have distinctly different anatomy
    const chihuahua = computeAnimalProportions(
      createAnimalConfigFromSpecies('perro', { breedId: 'perro_chihuahua' })
    );
    const pastor = computeAnimalProportions(
      createAnimalConfigFromSpecies('perro', { breedId: 'perro_pastor_aleman' })
    );
    const bulldog = computeAnimalProportions(
      createAnimalConfigFromSpecies('perro', { breedId: 'perro_bulldog' })
    );
    assert.ok(pastor.totalHeight > chihuahua.totalHeight * 1.9, 'Pastor alemán debe ser mucho más alto que Chihuahua');
    assert.ok(pastor.snoutL > bulldog.snoutL * 2.5, 'Pastor alemán debe tener hocico mucho más largo que Bulldog');
    assert.ok(bulldog.bodyWidth / bulldog.bodyLength > pastor.bodyWidth / pastor.bodyLength, 'Bulldog debe ser más ancho proporcionalmente');

    // Cat breeds: Esfinge sin pelo vs Persa abundante vs Siamés esbelto
    const esfinge = createAnimalConfigFromSpecies('gato', { breedId: 'gato_esfinge' });
    const persa = createAnimalConfigFromSpecies('gato', { breedId: 'gato_persa' });
    assert.equal(esfinge.coat.coatType, 'sin_pelo');
    assert.equal(persa.coat.coatType, 'pelo_abundante');
    assert.ok(computeAnimalProportions(esfinge).earLen > computeAnimalProportions(persa).earLen * 1.3);
  });

  it('modifica proporciones reales según etapa de desarrollo (no solo escala uniforme)', () => {
    assert.equal(ANIMAL_AGE_STAGES.length, 4);
    const cria = computeAnimalProportions(
      createAnimalConfigFromSpecies('caballo', { ageStage: 'cria' })
    );
    const adulto = computeAnimalProportions(
      createAnimalConfigFromSpecies('caballo', { ageStage: 'adulto' })
    );
    const mayor = computeAnimalProportions(
      createAnimalConfigFromSpecies('caballo', { ageStage: 'adulto_mayor' })
    );

    assert.ok(cria.totalHeight < adulto.totalHeight * 0.72);
    // Relative head-to-body ratio must be noticeably larger on cria than adult
    assert.ok(
      cria.headW / cria.bodyLength > adulto.headW / adulto.bodyLength * 1.25,
      'Cría debe tener cabeza proporcionalmente más grande respecto al cuerpo'
    );
    assert.ok(mayor.ageGaitSpeed < adulto.ageGaitSpeed, 'Adulto mayor debe tener ritmo de marcha más pausado');
  });

  it('respeta límites anatómicos por especie y cuenta con 5 pelajes, 8 patrones y 7 comportamientos', () => {
    assert.equal(ANIMAL_COAT_TYPES.length, 5);
    assert.equal(ANIMAL_COAT_PATTERNS.length, 8);
    assert.equal(ANIMAL_BEHAVIORS.length, 7);

    const clamped = clampAnatomyToSpecies('caballo', {
      overallSize: 99,
      build: -5,
      bodyLength: 10,
      torsoWidth: 0.01,
      headSize: 5,
      neckLength: 0.01,
      limbLength: 9,
      pawSize: 0.01,
      snoutLength: 9,
      earSize: 9,
      earOrientation: 'erguidas',
      tailLength: 9,
      tailThickness: 0.01,
      eyeColor: 'invalid-color',
    });
    assert.ok(clamped.overallSize <= 1.28);
    assert.ok(clamped.build >= 0.78);
    assert.match(clamped.eyeColor, /^#[0-9a-f]{6}$/);

    // Naturalistic behaviors differ across rig families
    const catDef = evaluateBehaviorPose('defensivo', 'felido');
    const cowDef = evaluateBehaviorPose('defensivo', 'rumiante');
    assert.ok(catDef.spineArch > cowDef.spineArch, 'Félido defensivo arquea el lomo más que un rumiante');
  });
});

describe('Creador de animales — Animaciones compatibles por especie', () => {
  it('filtra estrictamente animaciones incompatibles entre especies', () => {
    assert.equal(GENERAL_ANIMAL_ANIMATIONS.length, 14);

    // Horse supports galopar/pastar/sacudir_crin/mover_orejas, NEVER ladrar/sentarse/rumiar
    assert.equal(isAnimationCompatibleWithSpecies('caballo', 'galopar'), true);
    assert.equal(isAnimationCompatibleWithSpecies('caballo', 'sacudir_crin'), true);
    assert.equal(isAnimationCompatibleWithSpecies('caballo', 'ladrar'), false);
    assert.equal(isAnimationCompatibleWithSpecies('caballo', 'sentarse'), false);
    assert.equal(resolveCompatibleAnimalAnimation('caballo', 'ladrar'), 'reposo');

    // Dog supports sentarse/ladrar/jadear/excavar/mover_cola, NEVER rumiar/arquear_lomo
    assert.equal(isAnimationCompatibleWithSpecies('perro', 'ladrar'), true);
    assert.equal(isAnimationCompatibleWithSpecies('perro', 'jadear'), true);
    assert.equal(isAnimationCompatibleWithSpecies('perro', 'rumiar'), false);
    assert.equal(isAnimationCompatibleWithSpecies('perro', 'arquear_lomo'), false);

    // Cat supports acicalarse/arquear_lomo/acechar/saltar/mover_cola, NEVER ladrar/pastar
    assert.equal(isAnimationCompatibleWithSpecies('gato', 'arquear_lomo'), true);
    assert.equal(isAnimationCompatibleWithSpecies('gato', 'acechar'), true);
    assert.equal(isAnimationCompatibleWithSpecies('gato', 'ladrar'), false);

    // Cow supports pastar/rumiar, NEVER ladrar/galopar
    assert.equal(isAnimationCompatibleWithSpecies('vaca', 'rumiar'), true);
    assert.equal(isAnimationCompatibleWithSpecies('vaca', 'pastar'), true);
    assert.equal(isAnimationCompatibleWithSpecies('vaca', 'ladrar'), false);

    // Every species has >= 15 supported animations
    for (const sp of ANIMAL_SPECIES_CATALOG) {
      assert.ok(getSpecificAnimationsForSpecies(sp.id).length >= 1);
      assert.ok(getSupportedAnimationsForSpecies(sp.id).length >= 15);
    }
  });
});

describe('Creador de animales — Rigs 3D, grounding y validación de 7 animales obligatorios', () => {
  const REQUIRED_SEVEN: readonly {
    label: string;
    species: AnimalSpeciesId;
    breedId?: string;
    accessories?: Partial<AnimalConfig['accessories']>;
  }[] = [
    { label: 'Gato atigrado', species: 'gato', breedId: 'gato_atigrado', accessories: { collar: true, tag: true } },
    { label: 'Perro pastor alemán', species: 'perro', breedId: 'perro_pastor_aleman', accessories: { harness: true, leash: true } },
    { label: 'Chihuahua', species: 'perro', breedId: 'perro_chihuahua', accessories: { collar: true } },
    { label: 'Caballo adulto', species: 'caballo', accessories: { saddle: true, halter: true, leash: true } },
    { label: 'Vaca', species: 'vaca', accessories: { halter: true } },
    { label: 'Zorro', species: 'zorro' },
    { label: 'Tigre', species: 'tigre' },
  ];

  it('construye los 7 animales obligatorios con articulaciones funcionales y patas apoyadas en el suelo', () => {
    for (const item of REQUIRED_SEVEN) {
      const cfg = createAnimalConfigFromSpecies(item.species, {
        breedId: item.breedId,
        ageStage: 'adulto',
        name: item.label,
      });
      if (item.accessories) {
        cfg.accessories = { ...cfg.accessories, ...item.accessories };
      }

      const rig = createAnimalRig(cfg, { outline: true });
      assert.ok(rig.group.children.length >= 2, `${item.label} debe incluir sombra y rig cuadrúpedo`);
      assert.ok(rig.jointNames.includes('animal_head'));
      assert.ok(rig.jointNames.includes('animal_jaw'));
      assert.ok(rig.jointNames.includes('animal_neck'));
      assert.ok(rig.jointNames.includes('animal_spine'));
      assert.ok(rig.jointNames.includes('animal_ear_l'));
      assert.ok(rig.jointNames.includes('animal_leg_fl'));
      assert.ok(rig.jointNames.includes('animal_tail_0'));

      // Verify standing & animated grounding (paws/hooves never sink below y = 0)
      const supported = getSupportedAnimationsForSpecies(item.species);
      for (const animId of supported.slice(0, 6)) {
        rig.setAnimation(animId, 0, true);
        rig.update(0.65);
        const minFootY = rig.getMinFootBottomY();
        assert.ok(
          minFootY >= -0.002,
          `${item.label} (${animId}) hundió una pata debajo del suelo: ${minFootY}`
        );
      }

      // Verify all 7 behaviors apply smoothly without NaN
      for (const beh of ANIMAL_BEHAVIORS) {
        rig.setBehavior(beh.id);
        rig.update(1.2);
        assert.ok(Number.isFinite(rig.rigGroup.position.y));
      }

      // Verify framing camera for all 4 views
      for (const view of ['frontal', 'lateral', 'posterior', 'superior'] as const) {
        const cam = computeAnimalCreatorCamera(rig.proportions, view, 16 / 9);
        assert.ok(cam.position.every(Number.isFinite));
        assert.ok(cam.maxDistance > cam.minDistance);
      }

      rig.dispose();
    }
  });

  it('construye todas las 15 especies sin errores y actualiza color/patrón sin reconstruir rig', () => {
    for (const sp of ANIMAL_SPECIES_CATALOG) {
      const cfg = createAnimalConfigFromSpecies(sp.id);
      const rig = createAnimalRig(cfg);
      const beforeKey = getAnimalStructureKey(cfg);

      // Change pattern, colors, and eye color — structural signature MUST remain identical
      const recolored: AnimalConfig = {
        ...cfg,
        anatomy: { ...cfg.anatomy, eyeColor: '#4b84a8' },
        coat: {
          ...cfg.coat,
          pattern: 'manchado',
          primaryColor: '#f4efe7',
          secondaryColor: '#242326',
        },
      };
      assert.equal(getAnimalStructureKey(recolored), beforeKey);
      rig.updateAppearance(recolored);
      rig.updateAccessories({
        ...recolored,
        accessories: { ...recolored.accessories, collar: true, saddle: true, halter: true },
      });
      rig.update(0.5);
      assert.ok(rig.getMinFootBottomY() >= -0.002);
      rig.dispose();
    }
  });

  it('serializa/importa JSON, persiste en storage y se integra en Elenco sin alterar gato/perro originales', () => {
    const horse = createAnimalConfigFromSpecies('caballo', { name: 'Relámpago' });
    horse.accessories.saddle = true;
    horse.accessories.halter = true;

    const json = serializeAnimalConfig(horse);
    const parsed = parseAnimalConfigJson(json);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.config.species, 'caballo');
      assert.equal(parsed.config.accessories.saddle, true);
      assert.equal(parsed.config.accessories.halter, true);
    }

    const dup = duplicateAnimalConfig(horse);
    assert.notEqual(dup.id, horse.id);
    assert.match(dup.name, /\(copia\)/);

    const randFox = generateRandomAnimalConfig('zorro');
    assert.equal(randFox.species, 'zorro');

    // Storage round-trip
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    };
    assert.equal(saveCustomAnimals([horse, dup], fakeStorage), true);
    const loaded = loadCustomAnimals(normalizeAnimalConfig, fakeStorage);
    assert.equal(loaded.length, 2);

    // Register in ANIMA character catalog & verify original built-in gato and perro remain untouched
    const desc = buildAnimalDescriptor(horse);
    syncCustomCharactersRegistry([desc]);
    assert.equal(isBuiltInAnimaCharacter('gato'), true);
    assert.equal(isBuiltInAnimaCharacter('perro'), true);
    assert.equal(ANIMA_CHARACTERS_CATALOG.length, 6);
    assert.equal(findAnimaCharacter('gato').isCustom, undefined);
    assert.equal(findAnimaCharacter('perro').isCustom, undefined);
    assert.ok(getAllAnimaCharacters().some((c) => c.id === horse.id));

    // Adapter handle builds and runs ANIMA actions cleanly
    const handle = createAnimaCharacter(horse.id, { action: 'run' });
    handle.update(0.4);
    handle.dispose();

    const directHandle = createAnimalCharacterHandleFromConfig(horse, { action: 'walk' });
    directHandle.setAction('lie', 0.5);
    directHandle.update(0.9);
    directHandle.dispose();

    // Clean registry after test
    syncCustomCharactersRegistry([]);
  });
});
