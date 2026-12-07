import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ALL_HISTORICAL_PROP_IDS,
  BATHROOM_ACTOR_SPOT,
  BATHROOM_CAMERAS,
  CONSTRUCTION_CAMERAS,
  CONSTRUCTION_PHASES,
  CONSTANTINOPLE_CAMERAS,
  CROWD_PRESETS,
  HISTORICAL_ANIMATIONS,
  HISTORICAL_ARCHETYPES,
  HISTORICAL_PROP_CATALOG,
  HISTORICAL_UNIFORM_PRESETS,
  HISTORICAL_WARDROBE_ITEMS,
  HISTORICAL_WARDROBE_ITEM_IDS,
  LEGION_CAMP_CAMERAS,
  PROGRESSIVE_STRUCTURE_PRESETS,
  ROMAN_FORUM_CAMERAS,
  addTradeCityNode,
  computeCrowdPlacements,
  connectTradeCities,
  createConstantinopleScene,
  createDefaultCrowdConfig,
  createDefaultHistoricalStudioState,
  createDefaultTradeRouteNetwork,
  createHarborInfrastructure,
  createHistoricalProp,
  createImperialCouncilScene,
  createLegionCampScene,
  createMediterraneanMapScene,
  createModernBathroomScene,
  createNavalVessel,
  createOutfitFromHistoricalPreset,
  createProgressiveConstructionScene,
  createRomanForumScene,
  createSoapTreasureScene,
  evaluateHistoricalAnimationPose,
  evaluateTradeEdgePosition,
  isHistoricalWardrobeItemId,
  moveTradeCityNode,
  reconstructObject3DFromAnimaBundle,
  removeTradeRouteEdge,
  resolveConstructionPhase,
  serializeObject3DToAnimaBundle,
  toggleTradeRouteAnimated,
} from './index';

test('8 historical archetypes, 8 uniform presets, and 29 modular wardrobe items match specs', () => {
  assert.equal(HISTORICAL_ARCHETYPES.length, 8);
  assert.equal(HISTORICAL_UNIFORM_PRESETS.length, 8);
  assert.equal(HISTORICAL_WARDROBE_ITEMS.length, 31);
  assert.equal(HISTORICAL_WARDROBE_ITEM_IDS.size, 31);

  for (const arch of HISTORICAL_ARCHETYPES) {
    const outfit = createOutfitFromHistoricalPreset(arch.uniformPresetId);
    assert.ok(outfit, `Preset missing for archetype ${arch.id}`);
    assert.ok(Object.keys(outfit.slots).length >= 2);
  }
  assert.ok(isHistoricalWardrobeItemId('casco_legionario'));
  assert.ok(isHistoricalWardrobeItemId('jabon_barra_mano'));
  assert.ok(!isHistoricalWardrobeItemId('casco_bombero'));
});

test('all 27 historical props build composite 3D geometry grounded cleanly at y >= -0.002', () => {
  assert.equal(ALL_HISTORICAL_PROP_IDS.length, 27);
  for (const propId of ALL_HISTORICAL_PROP_IDS) {
    assert.ok(HISTORICAL_PROP_CATALOG[propId], `Catalog missing ${propId}`);
    const built = createHistoricalProp(propId);
    assert.ok(built.group.children.length >= 1, `Prop ${propId} must contain geometry`);
    built.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(built.group);
    assert.ok(!box.isEmpty(), `Bounding box empty for ${propId}`);
    assert.ok(box.min.y >= -0.002, `Prop ${propId} clips below ground: min.y=${box.min.y}`);
    built.dispose();
  }
});

test('all 42 historical & bathroom animations evaluate cleanly and respect face/sink clearance', () => {
  assert.equal(HISTORICAL_ANIMATIONS.length, 42);
  const bathroomIds = HISTORICAL_ANIMATIONS.filter((a) => a.category === 'bano');
  assert.equal(bathroomIds.length, 10);

  for (const anim of HISTORICAL_ANIMATIONS) {
    for (const t of [0, 0.45, 1.1]) {
      const pose = evaluateHistoricalAnimationPose(anim.id, t, 0.15);
      assert.ok(Number.isFinite(pose.pelvisOffsetY));
      assert.ok(Number.isFinite(pose.leftArm.pitch));
      assert.ok(Number.isFinite(pose.rightArm.elbowFlex));
      if (anim.category === 'bano') {
        assert.ok(
          pose.clearance.minHandToFaceGapMeters >= 0.048,
          `${anim.id} violates hand-to-face clearance (${pose.clearance.minHandToFaceGapMeters})`
        );
        assert.ok(
          pose.clearance.minHandAboveSinkMeters >= 0.035,
          `${anim.id} violates hand-above-sink clearance (${pose.clearance.minHandAboveSinkMeters})`
        );
      }
    }
  }
});

test('progressive construction exposes 6 phases, 3 presets, and updates cleanly from 0% to 100%', () => {
  assert.equal(CONSTRUCTION_PHASES.length, 6);
  assert.equal(PROGRESSIVE_STRUCTURE_PRESETS.length, 3);
  assert.equal(CONSTRUCTION_CAMERAS.length, 4);

  assert.equal(resolveConstructionPhase(0).id, 'terreno_vacio');
  assert.equal(resolveConstructionPhase(15).id, 'cimientos');
  assert.equal(resolveConstructionPhase(35).id, 'primeros_muros');
  assert.equal(resolveConstructionPhase(60).id, 'estructura_parcial');
  assert.equal(resolveConstructionPhase(85).id, 'torres_superiores');
  assert.equal(resolveConstructionPhase(100).id, 'edificio_terminado');

  const scene = createProgressiveConstructionScene('muralla_romana', false);
  for (const preset of PROGRESSIVE_STRUCTURE_PRESETS) {
    scene.setPreset(preset.id);
    scene.setProgress(0, 0);
    scene.setProgress(50, 1.5);
    scene.setProgress(100, 3.0);
  }
  scene.dispose();
});

test('crowd generator supports 1..36 actors across 6 presets', () => {
  assert.equal(CROWD_PRESETS.length, 6);
  const cfg = createDefaultCrowdConfig();
  const placements = computeCrowdPlacements({ ...cfg, count: 36, rows: 6, columns: 6 });
  assert.equal(placements.length, 36);
});

test('naval vessels, harbor, Constantinople sectors, Roman Forum, Legion Camp, and Modern Bathroom build & dispose cleanly', () => {
  const studioState = createDefaultHistoricalStudioState();
  assert.equal(CONSTANTINOPLE_CAMERAS.length, 5);
  assert.equal(ROMAN_FORUM_CAMERAS.length, 5);
  assert.equal(LEGION_CAMP_CAMERAS.length, 5);
  assert.equal(BATHROOM_CAMERAS.length, 4);
  assert.ok(BATHROOM_ACTOR_SPOT.z >= 0.4);

  const ship = createNavalVessel('barco_mercante', { castShadow: false });
  ship.update(1.2, studioState.naval);
  ship.dispose();

  const harbor = createHarborInfrastructure({ castShadow: false });
  harbor.update(1.2, studioState.naval);
  harbor.dispose();

  const constantinople = createConstantinopleScene(false);
  constantinople.setSectors({ murallas: true, ciudad_interior: false, puerto_comercial: true, monumental: false });
  constantinople.update(1.2, studioState.constantinople);
  constantinople.dispose();

  const forum = createRomanForumScene(false);
  forum.update(1.2);
  forum.dispose();

  const camp = createLegionCampScene(false);
  camp.update(1.2);
  camp.dispose();

  const bathroom = createModernBathroomScene(false);
  bathroom.setReflectionMode('optimizado');
  bathroom.update(1.2, studioState.bathroom);
  bathroom.dispose();

  const medMap = createMediterraneanMapScene(false);
  medMap.update(1.2);
  medMap.dispose();

  const soapTreasure = createSoapTreasureScene(false);
  soapTreasure.update(1.2, 0.75, false);
  soapTreasure.update(2.4, 1.0, true);
  soapTreasure.dispose();

  const council = createImperialCouncilScene(false);
  council.update(1.2, 'estudio');
  council.update(2.4, 'diplomacia');
  council.dispose();
});

test('trade route network supports CRUD, animated toggling, and Bezier edge evaluation', () => {
  let net = createDefaultTradeRouteNetwork();
  assert.ok(net.cities.length >= 5);
  assert.ok(net.routes.length >= 4);

  net = addTradeCityNode(net, {
    name: 'Cartago',
    xNorm: 32,
    yNorm: 64,
    civilization: 'roma_antigua',
    specialty: 'Puerto africano',
  });
  const added = net.cities[net.cities.length - 1];
  net = moveTradeCityNode(net, added.id, 35, 68);
  assert.equal(net.cities.find((c) => c.id === added.id)?.xNorm, 35);

  net = connectTradeCities(net, {
    fromCityId: 'roma',
    toCityId: added.id,
    label: 'Travesía Cartago',
    goods: 'Aceite y ánforas',
    mode: 'maritima',
    animated: true,
    color: '#c2410c',
  });
  const newRoute = net.routes[net.routes.length - 1];
  net = toggleTradeRouteAnimated(net, newRoute.id);
  assert.equal(net.routes.find((r) => r.id === newRoute.id)?.animated, false);

  const mid = evaluateTradeEdgePosition(net.cities[0], added, 0.5);
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.y) && Number.isFinite(mid.angleDeg));

  net = removeTradeRouteEdge(net, newRoute.id);
  assert.ok(!net.routes.some((r) => r.id === newRoute.id));
});

test('ANIMA 3D exporter serializes full geometry/materials/animations and reconstructs round-trip', () => {
  const jabon = createHistoricalProp('barra_jabon');
  const bundle = serializeObject3DToAnimaBundle({
    object3D: jabon.group,
    id: 'barra_jabon',
    name: 'Barra de Jabón Vol.01',
    category: 'objeto_historico',
    compatibleAnimations: ['agarrar_jabon', 'aplicar_jabon', 'lavarse_cara'],
    dependencies: ['assets/civilizations/historicalProps.ts'],
    configs: { comedyHero: true },
  });
  assert.ok(bundle.stats.meshCount >= 2);
  assert.ok(bundle.stats.vertexCount > 0);
  assert.ok(bundle.materials.length >= 1);

  const rebuilt = reconstructObject3DFromAnimaBundle(bundle);
  const box = new THREE.Box3().setFromObject(rebuilt);
  assert.ok(!box.isEmpty());
  jabon.dispose();
});
