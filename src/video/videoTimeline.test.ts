import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIDEO_PROJECT_FORMAT,
  VIDEO_PROJECT_SCHEMA_VERSION,
  VIDEO_STAGES,
  VIDEO_TEMPLATES,
  createDefaultVideoProject,
  createFeaturedShort15sProject,
  createHistoricalComedy9x16Project,
  createStarterSequence,
  createTemplateSequence,
  evaluateTimelineAtTime,
  getTotalTimelineDuration,
  isAnatomyVideoStage,
  parseVideoProjectJson,
  serializeVideoProject,
  validateVideoProject,
  type VideoStageId,
} from './videoTimeline';
import {
  computeDeconflictedLabelLayout,
  createDefaultShotOverlay,
  wrapCaptionText,
} from './videoCompositor';
import {
  ARCHIVO_INSOLITO_SOUNDTRACK_DURATION_SEC,
  generateArchivoInsolitoSoundtrack,
} from './proceduralSoundtrack';

test('all 21 studio stages are registered with valid default cameras and starter sequences', () => {
  const expectedStages: VideoStageId[] = [
    'pedro',
    'personajes',
    'creador',
    'casa',
    'ultimo_tren',
    'constantinopla',
    'foro_romano',
    'campamento_legiones',
    'construccion_historica',
    'bano_moderno',
    'puerto_comercial',
    'mapa_mediterraneo',
    'tesoro_jabon',
    'consejo_imperial',
    'animales',
    'vuelo',
    'criaturas',
    'anatomia_humana',
    'anatomia_veterinaria',
    'anatomia_comparada',
    'objetos',
  ];

  assert.equal(VIDEO_STAGES.length, expectedStages.length);
  for (const stage of expectedStages) {
    const seq = createStarterSequence(stage);
    assert.ok(seq.length >= 2, `stage ${stage} should produce >= 2 starter shots`);
    assert.equal(seq[0].stage, stage);
    assert.equal(seq[0].overlay.showAnatomyLabels, isAnatomyVideoStage(stage));
  }
});

test('all 7 production templates mix studio modules and evaluate deterministically across transitions', () => {
  assert.equal(VIDEO_TEMPLATES.length, 7);

  for (const tpl of VIDEO_TEMPLATES) {
    const shots = createTemplateSequence(tpl.id);
    assert.ok(shots.length >= 4, `template ${tpl.id} should contain >= 4 shots`);
    const uniqueStages = new Set(shots.map((s) => s.stage));
    const minStages = tpl.id === 'corto_tren_15s' ? 2 : 3;
    assert.ok(
      uniqueStages.size >= minStages,
      `template ${tpl.id} should mix >= ${minStages} distinct stages`
    );

    const project = {
      ...createDefaultVideoProject(),
      shots,
    };

    // Sample beginning, middle, and end of timeline
    const frameStart = evaluateTimelineAtTime(project, 0);
    assert.equal(frameStart.shotIndex, 0);
    assert.equal(frameStart.stage, shots[0].stage);
    assert.equal(frameStart.fadeToBlackAlpha, 0);

    const midTime = shots[0].durationSec + 0.5;
    const frameSecond = evaluateTimelineAtTime(project, midTime);
    assert.equal(frameSecond.shotIndex, 1);
    assert.equal(frameSecond.stage, shots[1].stage);

    // Check fade boundary when outgoing shot has transition === 'fundido'
    if (shots[0].transition === 'fundido') {
      const fadeSample = evaluateTimelineAtTime(project, shots[0].durationSec - 0.05);
      assert.ok(fadeSample.fadeToBlackAlpha > 0.5, 'outgoing fundido shot should fade toward black');
    }
  }
});

test('schema v1 projects migrate cleanly to v2 preserving cameras and copying project stage to every shot', () => {
  const legacyV1 = {
    format: VIDEO_PROJECT_FORMAT,
    schemaVersion: 1,
    stage: 'ultimo_tren',
    aspectRatio: '9:16',
    resolution: '1080p',
    showSafeGrid: true,
    shots: [
      {
        id: 'legacy-1',
        label: 'Plano legado',
        durationSec: 4,
        startCamera: { position: [10, 4, 10], target: [0, 1.8, -1], fov: 44 },
        endCamera: { position: [8, 3, 8], target: [0, 1.8, -1], fov: 42 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'duda',
        companionAction: 'look',
      },
    ],
    audio: {
      includeAudio: true,
      syncLipSync: true,
      audioOffsetSec: 0.5,
      volume: 0.85,
    },
  };

  const result = validateVideoProject(legacyV1);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.project.schemaVersion, VIDEO_PROJECT_SCHEMA_VERSION);
  assert.equal(result.project.shots[0].stage, 'ultimo_tren');
  assert.equal(result.project.shots[0].overlay.style, 'documental');
  assert.equal(result.project.shots[0].overlay.showAnatomyLabels, false);

  // Round-trip v2 serialization
  const roundTripped = parseVideoProjectJson(serializeVideoProject(result.project));
  assert.equal(roundTripped.ok, true);
});

test('v2 multi-stage JSON round-trip preserves stageContext and custom overlays', () => {
  const base = createDefaultVideoProject();
  base.shots = createTemplateSequence('anatomia_veterinaria');
  const raw = serializeVideoProject(base);
  const parsed = parseVideoProjectJson(raw);

  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.project.shots[0].stage, 'anatomia_humana');
  assert.equal(parsed.project.shots[0].stageContext?.anatomyDemoId, 'corazon_circulacion');
  assert.equal(parsed.project.shots[1].stage, 'anatomia_veterinaria');
  assert.equal(parsed.project.shots[1].stageContext?.vetDemoId, 'perro_esqueleto_caminando');
  assert.equal(parsed.project.shots[3].stage, 'anatomia_comparada');
  assert.equal(parsed.project.shots[3].stageContext?.comparativePresetId, 'perro_gallina_resp');
  assert.equal(parsed.project.shots[3].overlay.showAnatomyLabels, true);
  assert.ok(parsed.project.shots[3].overlay.title.length > 0);
});

test('videoCompositor wraps subtitles cleanly and deconflicts overlapping anatomy labels inside safe bands', () => {
  const wrapped = wrapCaptionText(
    'Las aves ventilan sus pulmones rígidos mediante flujo continuo de sacos aéreos craneales y caudales.',
    42,
    2
  );
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[0].length <= 42);
  assert.ok(wrapped[1].endsWith('…'));

  const placed = computeDeconflictedLabelLayout(
    [
      { text: 'Corazón', xNorm: 0.5, yNorm: 0.5, isSelected: true },
      { text: 'Pulmones', xNorm: 0.51, yNorm: 0.5, isSelected: false },
      { text: 'Estómago', xNorm: 0.5, yNorm: 0.51, isSelected: false },
      { text: 'Fuera de plano', xNorm: 1.4, yNorm: 0.5 },
    ],
    1280,
    720,
    true,
    true
  );

  assert.equal(placed.length, 3, 'out-of-frame label should be skipped');
  // Ensure vertical clearance from top title band and bottom subtitle band
  for (const p of placed) {
    assert.ok(p.yPx >= Math.round(720 * 0.17) - 1, 'label should stay below top title band');
    assert.ok(p.yPx <= Math.round(720 * 0.77) + 1, 'label should stay above bottom subtitle band');
  }
  // Ensure overlapping labels were separated
  assert.notEqual(placed[0].yPx, placed[1].yPx);

  const defOv = createDefaultShotOverlay({ title: '  Test  ', style: 'cinematico' });
  assert.equal(defOv.style, 'cinematico');
  assert.equal(defOv.showAnatomyLabels, true);
});

test('featured 15-second vertical Archivo Insólito short has exact 15.0s duration, 9:16 aspect, and preserves creatureSpecies in JSON', () => {
  const shortProject = createFeaturedShort15sProject();
  assert.equal(shortProject.aspectRatio, '9:16');
  assert.equal(shortProject.shots.length, 5);
  assert.equal(shortProject.audio.includeAudio, true);
  assert.equal(shortProject.audio.syncLipSync, false);

  const total = getTotalTimelineDuration(shortProject.shots);
  assert.ok(Math.abs(total - 15.0) < 1e-6, `expected 15.0s total duration, got ${total}`);

  assert.equal(shortProject.shots[2].stage, 'criaturas');
  assert.equal(shortProject.shots[2].stageContext?.creatureSpecies, 'entidad_sombras');
  assert.equal(shortProject.shots[3].stage, 'criaturas');
  assert.equal(shortProject.shots[3].stageContext?.creatureSpecies, 'acechador_bosque');

  const roundTripped = parseVideoProjectJson(serializeVideoProject(shortProject));
  assert.equal(roundTripped.ok, true);
  if (!roundTripped.ok) return;
  assert.equal(roundTripped.project.aspectRatio, '9:16');
  assert.equal(roundTripped.project.shots[2].stageContext?.creatureSpecies, 'entidad_sombras');
  assert.equal(roundTripped.project.shots[3].stageContext?.creatureSpecies, 'acechador_bosque');
  assert.equal(roundTripped.project.audio.syncLipSync, false);
});

test('procedural Archivo Insólito soundtrack synthesizes valid 15.0s RIFF/WAVE audio without clipping or NaN', () => {
  const bundle = generateArchivoInsolitoSoundtrack(22050);
  assert.equal(bundle.sampleRate, 22050);
  assert.ok(
    Math.abs(bundle.durationSec - ARCHIVO_INSOLITO_SOUNDTRACK_DURATION_SEC) < 0.001,
    `expected 15.0s audio, got ${bundle.durationSec}`
  );
  assert.equal(bundle.samples.length, 22050 * 15);

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < bundle.samples.length; i++) {
    const s = bundle.samples[i];
    assert.ok(Number.isFinite(s), `sample ${i} must be finite`);
    const abs = Math.abs(s);
    if (abs > peak) peak = abs;
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / bundle.samples.length);
  assert.ok(peak > 0.25 && peak <= 0.92, `peak should be audible and bounded (got ${peak})`);
  assert.ok(rms > 0.04, `soundtrack RMS should be non-silent (got ${rms})`);
  assert.equal(bundle.samples[bundle.samples.length - 1], 0, 'final sample must end at exact zero');

  // Verify valid RIFF/WAVE PCM header
  const bytes = new Uint8Array(bundle.wavBuffer);
  assert.equal(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]), 'RIFF');
  assert.equal(String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]), 'WAVE');
  assert.equal(bundle.wavBuffer.byteLength, 44 + bundle.samples.length * 2);
});

test('imperio_romano_jabon 9:16 comedy production has 25 shots (32.76s), covers all 9 documentary scenes & survives JSON round-trip', () => {
  const comedy = createHistoricalComedy9x16Project();
  assert.equal(comedy.aspectRatio, '9:16');
  assert.equal(comedy.shots.length, 25);
  assert.ok(Math.abs(getTotalTimelineDuration(comedy.shots) - 32.76) < 0.02);

  const uniqueStages = new Set(comedy.shots.map((s) => s.stage));
  for (const required of [
    'bano_moderno',
    'foro_romano',
    'campamento_legiones',
    'construccion_historica',
    'constantinopla',
    'mapa_mediterraneo',
    'puerto_comercial',
    'tesoro_jabon',
    'consejo_imperial',
  ] as VideoStageId[]) {
    assert.ok(uniqueStages.has(required), `missing required stage ${required}`);
  }

  assert.equal(comedy.shots[0].stageContext?.bathroomDirtyFace, true);
  assert.equal(comedy.shots[17].stage, 'tesoro_jabon');
  assert.equal(comedy.shots[17].stageContext?.soapSpotlightMode, true);
  assert.equal(comedy.shots[19].stageContext?.timelapseCycle, true);
  assert.equal(comedy.shots[20].stageContext?.councilMode, 'diplomacia');
  assert.equal(comedy.shots[24].stageContext?.historicalAction, 'lavarse_cara');
  assert.equal(comedy.shots[24].stageContext?.bathroomFaucetOn, true);

  const roundTripped = parseVideoProjectJson(serializeVideoProject(comedy));
  assert.equal(roundTripped.ok, true);
  if (!roundTripped.ok) return;
  assert.equal(roundTripped.project.shots.length, 25);
  assert.equal(roundTripped.project.shots[19].stageContext?.constructionProgressStart, 12);
  assert.equal(roundTripped.project.shots[19].stageContext?.constructionProgressEnd, 100);
  assert.equal(roundTripped.project.shots[19].stageContext?.timelapseCycle, true);
  assert.equal(roundTripped.project.shots[17].stageContext?.soapSpotlightMode, true);
  assert.equal(roundTripped.project.shots[20].stageContext?.councilMode, 'diplomacia');
  assert.equal(roundTripped.project.shots[24].stageContext?.bathroomFaucetOn, true);
});

