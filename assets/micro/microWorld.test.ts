import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMA_MICRO_EXCHANGE_SCHEMA_VERSION,
  DEFAULT_ANTHILL_CONFIG,
  DEFAULT_GARDEN_CONFIG,
  MACRO_CAMERA_PRESETS,
  MACRO_LIGHTING_PRESETS,
  MACRO_SOUNDS,
  MICRO_DEMOS,
  MICRO_EMOTIONS,
  MICRO_INTERACTIONS,
  MICRO_PARTICLE_META,
  MICRO_PERFORMANCE_PROFILES,
  MICRO_SCENARIOS,
  MICRO_SURVIVAL_ACTIONS,
  SCALE_COMPARISON_PRESET_IDS,
  SCALE_PRESETS,
  buildMicroAnimaExchangePackage,
  buildMicroEmotionFacialState,
  buildMicroEnvironment,
  buildScaleComparisonPreset,
  computeRenderScaleContext,
  computeScalePhysicsReport,
  convertFromMeters,
  convertToMeters,
  createMicroSilkWebSystem,
  createMicroWaterSystem,
  evaluateComparativeFallPosition,
  evaluateMicroSurvivalPose,
  formatPhysicalDimension,
  interpolateScaleLog,
  metersToRenderUnits,
} from './index';
import { SUBTITLE_PRESETS, getSubtitlePreset } from '../../src/subtitles';

test('Multiscale World Engine converts m/cm/mm/um accurately and preserves WebGL precision down to 50 um', () => {
  assert.equal(SCALE_PRESETS.length, 8);
  assert.equal(convertFromMeters(0.005, 'mm'), 5);
  assert.equal(convertFromMeters(0.00005, 'um'), 50);
  assert.ok(Math.abs(convertToMeters(30, 'cm') - 0.3) < 1e-9);
  assert.equal(formatPhysicalDimension(1.75), '1.75 m');
  assert.equal(formatPhysicalDimension(0.005), '5.0 mm');
  assert.equal(formatPhysicalDimension(0.00005), '50 µm');

  // Logarithmic scale interpolation midpoint between 1 m and 0.01 m must be 0.1 m
  const logMid = interpolateScaleLog(1.0, 0.01, 0.5);
  assert.ok(Math.abs(logMid - 0.1) < 1e-6);

  // World-rescaling precision check at 5 mm and 50 um
  const ctx5mm = computeRenderScaleContext(0.005);
  assert.equal(ctx5mm.worldUnitsPerMeter, 350);
  assert.ok(ctx5mm.cameraNear >= 0.02 && ctx5mm.cameraFar >= 150);
  assert.ok(Math.abs(metersToRenderUnits(0.005, ctx5mm) - 1.75) < 1e-6);

  const ctx50um = computeRenderScaleContext(0.00005);
  assert.equal(ctx50um.microscopicParticlesVisible, true);
  assert.ok(ctx50um.shadowFrustumHalfSize > 5);
});

test('Scale Comparison preserves true species dimensions from Arthropod Catalog', () => {
  assert.equal(SCALE_COMPARISON_PRESET_IDS.length, 6);
  const danielVsAnt = buildScaleComparisonPreset('daniel_vs_hormiga', 0.005);
  assert.equal(danielVsAnt.left.heightMeters, 0.005);
  assert.ok(danielVsAnt.right.lengthMeters > 0.005, 'Worker ant length (~14 mm) must exceed 5 mm Daniel');

  const danielVsCoin = buildScaleComparisonPreset('daniel_vs_moneda', 0.005);
  assert.equal(danielVsCoin.right.heightMeters, 0.024);
});

test('Scale Physics formulas compute Square-Cube, Drag & Bond Number with honest disclaimers', () => {
  const report5mm = computeScalePhysicsReport(0.005, 2.0);
  assert.equal(report5mm.squareCube.fidelity, 'calculated_formula');
  assert.ok(Math.abs(report5mm.reductionFactor - 350) < 0.01);
  assert.ok(Math.abs(report5mm.squareCube.surfaceToVolumeMultiplier - 350) < 0.01);

  // Bond number at 5 mm must be < 1 (surface tension dominates locally)
  assert.equal(report5mm.adhesionAndSurfaceTension.surfaceTensionDominates, true);
  assert.ok(report5mm.adhesionAndSurfaceTension.bondNumber < 1);

  // 5 mm terminal velocity must be substantially lower than 1.75 m human terminal velocity
  assert.ok(report5mm.airResistance.scaledTerminalVelocityMs < report5mm.airResistance.normalTerminalVelocityMs * 0.15);
  assert.ok(report5mm.airResistance.honestDisclaimer.includes('no garantiza'));
  assert.ok(report5mm.relativeStrength.honestDisclaimer.includes('No implica capacidades sobrehumanas'));

  // Comparative fall positions at t = 0.5s: normal human has fallen further than 5 mm Daniel
  const normalAtHalfSec = evaluateComparativeFallPosition(0.5, 2.0, report5mm.airResistance.normalTerminalVelocityMs);
  const microAtHalfSec = evaluateComparativeFallPosition(0.5, 2.0, report5mm.airResistance.scaledTerminalVelocityMs);
  assert.ok(microAtHalfSec.altitudeMeters > normalAtHalfSec.altitudeMeters);
});

test('All 6 Demos A–F, 7 Scenarios, 24 Survival Actions, 8 Emotions, 14 Cameras, 8 Lights, 12 Particles, and 13 Sounds are complete', () => {
  assert.equal(MICRO_DEMOS.length, 6);
  assert.equal(MICRO_SCENARIOS.length, 7);
  assert.equal(MICRO_SURVIVAL_ACTIONS.length, 24);
  assert.equal(MICRO_EMOTIONS.length, 8);
  assert.equal(MICRO_INTERACTIONS.length, 9);
  assert.equal(MACRO_CAMERA_PRESETS.length, 14);
  assert.equal(MACRO_LIGHTING_PRESETS.length, 8);
  assert.equal(Object.keys(MICRO_PARTICLE_META).length, 12);
  assert.equal(MACRO_SOUNDS.length, 13);
  assert.equal(Object.keys(MICRO_PERFORMANCE_PROFILES).length, 4);

  // Verify every survival action + emotion evaluates deterministically without NaNs
  for (const act of MICRO_SURVIVAL_ACTIONS) {
    const pose = evaluateMicroSurvivalPose(act.id, 'asombro', 1.25, 0.15, 0.2, -0.1);
    assert.equal(Number.isNaN(pose.spinePitch), false);
    assert.equal(Number.isNaN(pose.headYaw), false);
  }
  for (const emo of MICRO_EMOTIONS) {
    const face = buildMicroEmotionFacialState(emo.id, 1.0);
    assert.equal(Number.isNaN(face.eyeOpenL), false);
    assert.equal(Number.isNaN(face.jawOpen), false);
  }

  // Verify honest biological vs cinematic audio separation (no fake insect roars)
  const hasBiological = MACRO_SOUNDS.some((s) => s.classification === 'biological_real');
  const hasStylized = MACRO_SOUNDS.some((s) => s.classification === 'cinematic_stylized');
  assert.equal(hasBiological, true);
  assert.equal(hasStylized, true);
});

test('All 7 Macro Environments build cleanly, provide finite terrain heightfields, and dispose without errors', () => {
  for (const sc of MICRO_SCENARIOS) {
    const env = buildMicroEnvironment(sc.id, 'mobile_preview', DEFAULT_GARDEN_CONFIG, DEFAULT_ANTHILL_CONFIG);
    const h0 = env.getTerrainHeight(0, 0);
    const h1 = env.getTerrainHeight(2.5, -1.8);
    const n0 = env.getSurfaceNormal(0, 0);
    assert.equal(Number.isFinite(h0), true, `${sc.id} height(0,0) finite`);
    assert.equal(Number.isFinite(h1), true, `${sc.id} height(2.5,-1.8) finite`);
    assert.ok(n0.y > 0.2, `${sc.id} normal points upward`);
    env.update(1.5, 0.8);
    env.dispose();
  }

  // Verify water droplet & silk cobweb builders work cleanly and include biological spider note
  const water = createMicroWaterSystem({
    mode: 'surface_tension_edu',
    dropletRadiusUnits: 1.0,
    surfaceTensionIntensity: 1.0,
    contactIndentation: 0.5,
    showEducationalVectors: true,
    isSoftwareGl: true,
  });
  water.update(1.0, 0.6, true);
  water.dispose();

  const silk = createMicroSilkWebSystem('orb_weaver');
  assert.ok(silk.speciesNote.includes('no todas las arañas'));
  silk.update(1.0, 0.8);
  silk.dispose();
});

test('ANIMA 3D Studio exchange package and MICRO SCIENCE subtitle preset are coherent', () => {
  const pkg = buildMicroAnimaExchangePackage({
    activeDemoId: 'demo_c_gota',
    scenario: 'jardin_macro',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'jardin_post_lluvia',
    camera: 'entre_gotas',
    danielAction: 'rodear_gota',
    danielEmotion: 'curiosidad',
    showElena: false,
    arthropodSpecies: 'hormiga',
    interaction: 'daniel_observes_ant',
    particleKind: 'gotas_diminutas',
    particleDensity: 1.0,
    waterMode: 'surface_tension_edu',
    silkWebMode: 'none',
    showScaleComparison: false,
    comparisonPreset: 'daniel_vs_gota',
    showPhysicsOverlay: true,
    performanceProfile: 'balanced',
    gardenConfig: DEFAULT_GARDEN_CONFIG,
    anthillConfig: DEFAULT_ANTHILL_CONFIG,
    currentTimeSec: 2.5,
  });

  assert.equal(pkg.schemaVersion, ANIMA_MICRO_EXCHANGE_SCHEMA_VERSION);
  assert.equal(pkg.canonicalUnit, 'meter');
  assert.equal(pkg.physicalScale.characterHeightMeters, 0.005);
  assert.equal(pkg.compatibility.outlineDefault, false);
  assert.equal(pkg.subtitleStudioIntegration.recommendedPresetId, 'micro_science');
  assert.equal(pkg.includedDemos.length, 6);

  // Confirm MICRO SCIENCE preset is installed in ANIMA Subtitle Studio
  assert.ok(SUBTITLE_PRESETS.some((p) => p.id === 'micro_science'));
  const microSub = getSubtitlePreset('micro_science');
  assert.equal(microSub.name, 'MICRO SCIENCE');
  assert.equal(microSub.style.activeWordColor, '#FACC15');
});
