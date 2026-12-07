import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATURE_ATTACHMENT_META,
  CREATURE_BEHAVIOR_META,
  CREATURE_CATALOG,
  CREATURE_CONFIG_FORMAT,
  CREATURE_FUNCTIONAL_DEMOS,
  CREATURE_MATERIAL_META,
  CREATURE_STAGE_META,
  CREATURE_TEMPLATE_META,
  CREATURE_VFX_META,
  buildCreatureDescriptor,
  checkTransformationCompatibility,
  createCreatureRig,
  createDefaultCreatureConfig,
  createZombifiedCreatureFromHuman,
  evaluateCreatureBehaviorAtTime,
  evaluateCreaturePoseAtTime,
  evaluateCreatureRigDiagnostics,
  evaluateTransformationAtTime,
  listZombifiableHumans,
  parseCreatureConfigJson,
  serializeCreatureConfig,
  type CreatureAnimationId,
  type CreatureTemplateId,
} from './index';

test('catalog ships all 25 distinct creature species with unique IDs and silhouettes', () => {
  assert.equal(CREATURE_CATALOG.length, 25);
  const ids = new Set(CREATURE_CATALOG.map((c) => c.id));
  assert.equal(ids.size, 25);
  assert.equal(CREATURE_TEMPLATE_META.length, 6);
  assert.equal(CREATURE_ATTACHMENT_META.length, 14);
  assert.equal(CREATURE_MATERIAL_META.length, 11);
  assert.equal(CREATURE_VFX_META.length, 8);
  assert.equal(CREATURE_STAGE_META.length, 4);
  assert.equal(CREATURE_BEHAVIOR_META.length, 11); // 10 behaviors + static origin
  assert.equal(CREATURE_FUNCTIONAL_DEMOS.length, 8);
});

test('all 6 anatomical templates build connected rigs with zero detached anchors', () => {
  const templates: CreatureTemplateId[] = [
    'bipedo_humanoide',
    'cuadrupedo',
    'hexapodo',
    'serpentino',
    'alado',
    'flotante',
  ];
  for (const tpl of templates) {
    const cfg = createDefaultCreatureConfig('zombi_clasico', { template: tpl });
    cfg.anatomy.tailLength = tpl === 'serpentino' ? 1.4 : 0.6;
    const handle = createCreatureRig(cfg);
    const diag = evaluateCreatureRigDiagnostics(handle.rig);
    assert.equal(diag.template, tpl);
    assert.equal(diag.allAnchorsConnectedToRoot, true, `Anchors disconnected on ${tpl}`);
    assert.equal(diag.anchorCount, 8);
    if (tpl === 'hexapodo') {
      assert.equal(diag.limbCount, 6);
    } else if (tpl === 'alado') {
      assert.equal(diag.hasWings, true);
    } else if (tpl === 'serpentino') {
      assert.ok(diag.tailSegmentCount >= 8);
    }
    handle.dispose();
  }
});

test('zombification preserves original human identity non-destructively across all 3 stages', () => {
  const humans = listZombifiableHumans();
  const daniel = humans.find((h) => h.id === 'daniel');
  assert.ok(daniel, 'Daniel must be available for zombification');

  const stage1 = createZombifiedCreatureFromHuman(daniel, 1);
  const stage3 = createZombifiedCreatureFromHuman(daniel, 3);

  assert.notEqual(stage1.id, 'daniel');
  assert.notEqual(stage3.id, 'daniel');
  assert.equal(stage1.zombification.enabled, true);
  assert.equal(stage1.zombification.sourceSnapshot?.sourceId, 'daniel');
  assert.equal(stage1.zombification.sourceSnapshot?.shirtColor, daniel.snapshot.shirtColor);
  assert.equal(stage1.anatomy.heightMeters, daniel.snapshot.heightMeters);
  assert.ok(stage3.zombification.intensity > stage1.zombification.intensity);
  assert.ok(stage3.zombification.hunch > stage1.zombification.hunch);
});

test('TransformationEngine smoothly interpolates human->infected and flags cross-template limitations', () => {
  const demo1 = CREATURE_FUNCTIONAL_DEMOS[0].buildConfig();
  demo1.transformation.autoPlay = false;
  demo1.transformation.progress = 0;
  const s0 = evaluateTransformationAtTime(demo1, 0);
  demo1.transformation.progress = 0.5;
  const sMid = evaluateTransformationAtTime(demo1, 0);
  demo1.transformation.progress = 1;
  const s1 = evaluateTransformationAtTime(demo1, 0);

  assert.equal(s0.t, 0);
  assert.ok(sMid.t > 0.4 && sMid.t < 0.6);
  assert.equal(s1.t, 1);
  assert.ok(s1.hunchDelta > s0.hunchDelta);
  assert.ok(s1.eyeGlowBoost > s0.eyeGlowBoost);

  const sameCompat = checkTransformationCompatibility('bipedo_humanoide', 'bipedo_humanoide');
  assert.equal(sameCompat.directInterpolation, true);
  assert.equal(sameCompat.limitationNote, null);

  const crossCompat = checkTransformationCompatibility('bipedo_humanoide', 'cuadrupedo');
  assert.equal(crossCompat.directInterpolation, false);
  assert.equal(crossCompat.transitionMode, 'velo_espectral');
  assert.ok(crossCompat.limitationNote && crossCompat.limitationNote.length > 10);
});

test('animations and behaviors are deterministic and frame-rate-independent at any timestamp', () => {
  const cfg = createDefaultCreatureConfig('esqueleto_humano');
  const anims: CreatureAnimationId[] = [
    'tambalear',
    'desmontarse',
    'reconstruirse',
    'materializarse',
    'rugir',
    'extremidades_independientes',
  ];
  for (const anim of anims) {
    const pA = evaluateCreaturePoseAtTime(cfg, anim, 2.35);
    const pB = evaluateCreaturePoseAtTime(cfg, anim, 2.35);
    assert.deepEqual(pA, pB, `Pose for ${anim} must be deterministic`);
  }

  cfg.behavior.mode = 'seguir_trayectoria';
  cfg.behavior.manualControl = true;
  cfg.behavior.manualProgress = 0.42;
  const b1 = evaluateCreatureBehaviorAtTime(cfg.behavior, 0.1, cfg.anatomy.heightMeters);
  const b2 = evaluateCreatureBehaviorAtTime(cfg.behavior, 99.9, cfg.anatomy.heightMeters);
  assert.deepEqual(b1, b2, 'Manual cinematic control must produce identical pose regardless of elapsed clock');
});

test('versioned JSON export/import round-trips CreatureConfig + CreatureAnimationConfig and builds Cast descriptor', () => {
  const demo8 = CREATURE_FUNCTIONAL_DEMOS[7].buildConfig();
  const json = serializeCreatureConfig(demo8);
  const parsed = parseCreatureConfigJson(json);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.config.format, CREATURE_CONFIG_FORMAT);
  assert.equal(parsed.config.name, demo8.name);
  assert.equal(parsed.config.template, 'alado');
  assert.equal(parsed.config.attachments.length, demo8.attachments.length);
  assert.equal(parsed.config.animation.animationId, demo8.animation.animationId);

  const desc = buildCreatureDescriptor(parsed.config);
  assert.equal(desc.kind, 'creature');
  assert.equal(desc.id, parsed.config.id);
  assert.ok(desc.supportedAnimations.length >= 4);
});
