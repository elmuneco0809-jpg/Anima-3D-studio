import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BRAIN_VISUAL_MODES,
  CITY_EVOLUTION_STATES,
  CITY_SECTORS,
  NARRATIVE_INTERIORS,
  TIME_OF_DAY_PRESETS,
  TRAFFIC_STATES,
  URBAN_ANIMA_EXCHANGE_FORMAT,
  URBAN_CHARACTER_ARCHETYPES,
  URBAN_EXPANSION_VERSION,
  URBAN_PERFORMANCE_PROFILES,
  URBAN_VEHICLES,
  URBAN_WARDROBE_PRESETS,
  UrbanNarrativeStageController,
  buildBrainSleepScienceStage,
  buildModularCityStage,
  buildNarrativeInterior,
  buildUrbanAnimaExchangePackage,
  buildUrbanTrafficSystem,
  createAllCitySectorsEnabled,
  createDefaultHomeControls,
  createDefaultTvBroadcastConfig,
  createDefaultWeatherState,
  createUrbanArchetypeConfig,
  createUrbanWardrobeOutfit,
  evaluateNarrativeClock,
  getCityEvolutionPreset,
  getTimeOfDayPreset,
  getUrbanPerformanceProfile,
} from './index';
import { createCharacterFromConfig } from '../characters/AnimaCharacterBuilder';
import { WARDROBE_CATALOG } from '../wardrobe/wardrobeCatalog';
import {
  createUrbanNarrativeDemoProject,
  evaluateNarrativeTimelineAtTime,
} from '../../src/narrative';

describe('Urban Narrative 3D Assets & Catalog', () => {
  it('defines 5 modular city sectors, 5 non-day-bound evolution states, and 9 granular parameters', () => {
    assert.equal(CITY_SECTORS.length, 5);
    const allEnabled = createAllCitySectorsEnabled();
    for (const sector of CITY_SECTORS) {
      assert.equal(allEnabled[sector.id], true);
    }

    assert.equal(CITY_EVOLUTION_STATES.length, 5);
    for (const preset of CITY_EVOLUTION_STATES) {
      assert.doesNotMatch(preset.label, /Día\s*\d/i);
      const fetched = getCityEvolutionPreset(preset.id);
      assert.equal(fetched.id, preset.id);
      assert.equal(Object.keys(fetched.params).length, 9);
      for (const value of Object.values(fetched.params)) {
        assert.ok(value >= 0 && value <= 1, `Expected normalized param value, got ${value}`);
      }
    }
  });

  it('defines 6 narrative interiors and builds/disposes each on demand cleanly', () => {
    assert.equal(NARRATIVE_INTERIORS.length, 6);
    const homeControls = createDefaultHomeControls();
    assert.equal(homeControls.tvOn, true);
    assert.ok(homeControls.interiorLightLevel > 0);

    for (const meta of NARRATIVE_INTERIORS) {
      const handle = buildNarrativeInterior(meta.id);
      assert.equal(handle.interiorId, meta.id);
      assert.ok(handle.group.children.length > 0, `Interior ${meta.id} should contain 3D geometry`);
      handle.applyHomeControls?.(homeControls);
      handle.applySupermarketStock?.(0.35);
      handle.applySubjectiveIllusion?.(meta.id === 'pasillo_oscuro', 0.1);
      handle.update(1.5);
      handle.dispose();
    }
  });

  it('keeps pasillo_oscuro ambiguous illusion invisible on external objective cameras and visible only on POV', () => {
    const hallway = buildNarrativeInterior('pasillo_oscuro');
    hallway.applySubjectiveIllusion?.(false, 0);
    const figure = hallway.group.getObjectByName('SubjectiveAmbiguousSilhouette');
    assert.ok(figure, 'SubjectiveAmbiguousSilhouette group should exist');
    assert.equal(figure.visible, false, 'Silhouette MUST be hidden on external objective cameras');

    hallway.applySubjectiveIllusion?.(true, 0.08);
    assert.equal(figure.visible, true, 'Silhouette should appear only under active subjective POV perception');
    hallway.dispose();
  });

  it('defines 8 urban wardrobes mapped to real wardrobeCatalog items and 13 archetypes compatible with human rigs', () => {
    assert.equal(URBAN_WARDROBE_PRESETS.length, 8);
    const validItemIds = new Set(WARDROBE_CATALOG.map((i) => i.id));
    for (const preset of URBAN_WARDROBE_PRESETS) {
      const outfit = createUrbanWardrobeOutfit(preset.id);
      for (const slotItem of Object.values(outfit.slots)) {
        if (slotItem?.itemId) {
          assert.ok(
            validItemIds.has(slotItem.itemId),
            `Wardrobe preset ${preset.id} references unknown itemId ${slotItem.itemId}`
          );
        }
      }
    }

    assert.equal(URBAN_CHARACTER_ARCHETYPES.length, 13);
    for (const arch of URBAN_CHARACTER_ARCHETYPES) {
      const cfg = createUrbanArchetypeConfig(arch.id);
      assert.ok(cfg.id.includes(arch.id));
      const handle = createCharacterFromConfig(cfg, { outline: false });
      assert.ok(handle.group.children.length > 0);
      assert.equal(typeof handle.setUrbanPerformance, 'function');
      handle.dispose();
    }
  });

  it('builds 7 urban vehicle classes, 4 traffic states, and updates modular 5-sector city cleanly', () => {
    assert.equal(URBAN_VEHICLES.length, 7);
    assert.equal(TRAFFIC_STATES.length, 4);

    const traffic = buildUrbanTrafficSystem();
    assert.ok(traffic.vehicles.length >= 7);
    for (const state of TRAFFIC_STATES) {
      traffic.setTrafficConfig({
        trafficDensity: 0.75,
        trafficState: state.id,
        abandonedVehicles: state.id === 'detenido' ? 0.9 : 0.1,
        emergencyPresence: 0.6,
        headlightsOn: true,
        maxActiveCount: 14,
      });
      traffic.update(3.2);
    }
    traffic.dispose();

    const city = buildModularCityStage();
    assert.ok(city.group.children.length >= 5);
    const evolution = getCityEvolutionPreset('agotamiento_colectivo').params;
    city.setActiveSectors(createAllCitySectorsEnabled());
    city.applyEnvironment({
      cityParams: evolution,
      trafficState: 'normal',
      timeOfDay: 'noche',
      streetLighting: 0.9,
      maxCrowdCount: 24,
      maxTrafficCount: 12,
    });
    city.update(4.5);

    const onlyFour = createAllCitySectorsEnabled();
    onlyFour.sector_b_centro = false;
    city.setActiveSectors(onlyFour);
    const sectorB = city.group.getObjectByName('City_sector_b_centro');
    assert.ok(sectorB);
    assert.equal(sectorB.visible, false);
    city.dispose();
  });

  it('cleanly separates anatomical brain geometry from toggleable symbolic neuroscience overlays', () => {
    assert.equal(BRAIN_VISUAL_MODES.length, 7);
    const brain = buildBrainSleepScienceStage();
    const anatomy = brain.group.getObjectByName('AnatomicalBrainModel');
    const symbolic = brain.group.getObjectByName('SymbolicConceptualOverlay');
    assert.ok(anatomy, 'Anatomical brain group must exist');
    assert.ok(symbolic, 'Symbolic conceptual overlay group must exist');

    brain.setMode('ciclo_circadiano');
    brain.setSymbolicLayerVisible(false);
    brain.setHeadTransition(0.8);
    brain.update(1.0);
    assert.equal(anatomy.visible, true);
    assert.equal(symbolic.visible, false);

    brain.setMode('redes_sinapsis');
    brain.setSymbolicLayerVisible(true);
    brain.setHeadTransition(0.25);
    brain.update(2.0);
    assert.equal(anatomy.visible, true);
    assert.equal(symbolic.visible, true);
    brain.dispose();
  });

  it('evaluates unified Narrative Clock, 6 time-of-day presets, 4 performance profiles, and ANIMA exchange package', () => {
    assert.equal(TIME_OF_DAY_PRESETS.length, 6);
    assert.equal(getTimeOfDayPreset('madrugada').id, 'madrugada');
    const clockEarly = evaluateNarrativeClock(0.1);
    const clockNight = evaluateNarrativeClock(0.3);
    assert.equal(clockEarly.cityState, 'normalidad');
    assert.equal(clockNight.cityState, 'actividad_nocturna');
    assert.equal(clockNight.timeOfDay, 'madrugada');
    assert.ok(clockNight.recommendedFatiguePct > clockEarly.recommendedFatiguePct);

    assert.equal(URBAN_PERFORMANCE_PROFILES.length, 4);
    const mobile = getUrbanPerformanceProfile('mobile_preview');
    assert.ok(mobile.maxPixelRatio <= 1.5, 'Mobile preview must cap DPR for iPhone 11');

    const tvCfg = createDefaultTvBroadcastConfig();
    assert.equal(tvCfg.alertBanner.includes('FICTICIA'), true);

    const pkg = buildUrbanAnimaExchangePackage();
    assert.equal(pkg.format, URBAN_ANIMA_EXCHANGE_FORMAT);
    assert.equal(pkg.version, URBAN_EXPANSION_VERSION);
    assert.ok(pkg.assets.length >= 30);
    assert.equal(pkg.includedDemoProjects.length, 5);
  });

  it('enforces single active heavy environment in UrbanNarrativeStageController (on-demand load & dispose)', () => {
    const controller = new UrbanNarrativeStageController();
    assert.ok(controller.root instanceof THREE.Group);

    const demoA = createUrbanNarrativeDemoProject('demo_a_tres_madrugada');
    const frameA = evaluateNarrativeTimelineAtTime(demoA, 1.0);
    const evalA = controller.applyFrame(demoA, frameA, 1.0);
    assert.equal(evalA.activeMode, 'interior');
    assert.ok(evalA.activeActorCount >= 2);

    const demoB = createUrbanNarrativeDemoProject('demo_b_ciudad_despierta');
    const frameB = evaluateNarrativeTimelineAtTime(demoB, 1.0);
    const evalB = controller.applyFrame(demoB, frameB, 1.0);
    assert.equal(evalB.activeMode, 'ciudad_exterior');

    // Verify interior was disposed when switching to city
    assert.equal(controller.root.getObjectByName('Interior_vivienda_daniel_elena'), undefined);
    assert.ok(controller.root.getObjectByName('ModularCityStage'));

    controller.dispose();
  });
});
