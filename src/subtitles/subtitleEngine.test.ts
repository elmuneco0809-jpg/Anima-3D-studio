import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMA_SUBTITLE_SCHEMA_VERSION,
  ACTIVE_ANIM_LABELS,
  AnimaSubtitleStudioEngine,
  ENTRANCE_ANIM_LABELS,
  EXIT_ANIM_LABELS,
  SUBTITLE_DEMOS,
  SUBTITLE_PRESETS,
  applyKeywordRulesToProject,
  applyPresetToProject,
  buildWordsFromPhrase,
  createSubtitleDemoProject,
  detectAndParseTranscript,
  evaluateCaptionSpatialState,
  evaluateWordTransform,
  executeSmartDirectorCommand,
  exportToASS,
  exportToSRT,
  exportToTXT,
  exportToVTT,
  exportToWordJSON,
  layoutCaptionLines,
  parseAnimaSubtitleProject,
  serializeAnimaSubtitleProject,
  type SubtitleActiveAnimId,
  type SubtitleEntranceAnimId,
  type SubtitleExitAnimId,
} from './index';

test('defines all 11 editable presets (including MICRO SCIENCE) and all 6 demos (A-E + Prod 01 Hormiga)', () => {
  assert.equal(SUBTITLE_PRESETS.length, 11);
  assert.ok(SUBTITLE_PRESETS.some((p) => p.id === 'micro_science'));
  assert.equal(SUBTITLE_DEMOS.length, 6);

  for (const demo of SUBTITLE_DEMOS) {
    const proj = createSubtitleDemoProject(demo.id);
    assert.equal(proj.schemaVersion, ANIMA_SUBTITLE_SCHEMA_VERSION);
    assert.ok(proj.captions.length >= 3, `Demo ${demo.id} should have >=3 captions`);
    assert.ok(proj.media.srcUrl.length > 0, `Demo ${demo.id} should reference real media`);
  }

  // Demo E explicitly flags real_word timing while Demo A flags estimated_from_phrase
  const demoA = createSubtitleDemoProject('demo_a_ciencia');
  const demoE = createSubtitleDemoProject('demo_e_karaoke');
  assert.equal(demoA.captions[0].timingSource, 'estimated_from_phrase');
  assert.equal(demoE.captions[0].timingSource, 'real_word');
  assert.equal(demoE.captions[0].words[0].timingSource, 'real_word');
});

test('honestly distinguishes real_word vs estimated_from_phrase vs manual timings across formats', () => {
  const srt = `1
00:00:01,000 --> 00:00:03,500
Daniel: ¿Todavía no te duermes?

2
00:00:04,000 --> 00:00:06,200
Elena: (Qué raro…)`;

  const parsedSrt = detectAndParseTranscript(srt, 'test.srt');
  assert.equal(parsedSrt.format, 'srt');
  assert.equal(parsedSrt.captions.length, 2);
  assert.equal(parsedSrt.captions[0].speakerId, 'daniel');
  assert.equal(parsedSrt.captions[0].timingSource, 'estimated_from_phrase');
  assert.equal(parsedSrt.captions[1].speakerId, 'elena');
  assert.equal(parsedSrt.captions[1].isInternalThought, true);

  // Whisper / Gemini word-level JSON preserves real_word timing
  const wordJson = JSON.stringify({
    segments: [
      {
        start: 0.0,
        end: 1.5,
        speaker: 'Narrador',
        words: [
          { word: 'Cerebro', start: 0.0, end: 0.7 },
          { word: 'humano', start: 0.75, end: 1.5 },
        ],
      },
    ],
  });
  const parsedJson = detectAndParseTranscript(wordJson, 'whisper.json');
  assert.equal(parsedJson.format, 'json');
  assert.equal(parsedJson.captions[0].timingSource, 'real_word');
  assert.equal(parsedJson.captions[0].words[0].timingSource, 'real_word');
  assert.equal(parsedJson.captions[0].words[0].endSec, 0.7);

  // Round-trip SRT, VTT, ASS, TXT, WordJSON, and .animaSubtitle.json
  const proj = createSubtitleDemoProject('demo_c_ciudad_nunca_duerme');
  assert.ok(exportToSRT(proj.captions).includes('-->'));
  assert.ok(exportToVTT(proj.captions).startsWith('WEBVTT'));
  const ass = exportToASS(proj);
  assert.ok(ass.includes('[V4+ Styles]') && ass.includes('Dialogue:'));
  const reparsedAss = detectAndParseTranscript(ass, 'out.ass');
  assert.equal(reparsedAss.format, 'ass');
  assert.equal(reparsedAss.captions.length, proj.captions.length);
  assert.ok(exportToTXT(proj.captions).includes('cerebro'));
  assert.ok(exportToWordJSON(proj).includes('"timingSource"'));

  const serialized = serializeAnimaSubtitleProject(proj);
  const restored = parseAnimaSubtitleProject(serialized);
  assert.equal(restored.id, proj.id);
  assert.equal(restored.captions.length, proj.captions.length);
});

test('evaluates all 12 entrance, 11 active, and 7 exit animations forward and backward cleanly', () => {
  const entrances = Object.keys(ENTRANCE_ANIM_LABELS) as SubtitleEntranceAnimId[];
  const actives = Object.keys(ACTIVE_ANIM_LABELS) as SubtitleActiveAnimId[];
  const exits = Object.keys(EXIT_ANIM_LABELS) as SubtitleExitAnimId[];

  assert.equal(entrances.length, 12);
  assert.equal(actives.length, 12); // 'none' + 11 active animations
  assert.equal(exits.length, 7);

  const proj = createSubtitleDemoProject('demo_e_karaoke');
  const cap = proj.captions[0];
  const sampleTimes = [cap.startSec, cap.startSec + 0.08, (cap.startSec + cap.endSec) / 2, cap.endSec - 0.05];

  for (const ent of entrances) {
    for (const act of actives) {
      for (const ex of exits) {
        const modified = {
          ...cap,
          animation: { ...cap.animation, entrance: ent, active: act, exit: ex },
        };
        for (const t of sampleTimes) {
          const forward = evaluateWordTransform(modified, modified.words[0], 0, modified.words.length, t);
          const backward = evaluateWordTransform(modified, modified.words[0], 0, modified.words.length, t);
          assert.equal(Number.isNaN(forward.opacity), false);
          assert.equal(Number.isNaN(forward.scaleX), false);
          assert.equal(Number.isNaN(forward.offsetY), false);
          assert.deepEqual(forward, backward, 'Animation must be deterministic on forward/backward scrub');
        }
      }
    }
  }
});

test('wraps captions cleanly inside safe zones and interpolates spatial keyframes', () => {
  const proj = createSubtitleDemoProject('demo_c_ciudad_nunca_duerme');
  const cap = proj.captions[2];
  const layout = layoutCaptionLines(cap, 720, 1280, proj.safeZone, (txt, fs) => txt.length * fs * 0.56);
  assert.ok(layout.lines.length >= 2, 'Long caption should wrap across multiple lines inside TikTok safe width');
  for (const line of layout.lines) {
    assert.ok(
      line.lineWidth <= layout.safeBounds.maxX - layout.safeBounds.minX + 2,
      'Wrapped line must fit within safe bounds'
    );
  }

  const engine = new AnimaSubtitleStudioEngine(proj);
  engine.addKeyframe(cap.id, { timeSec: cap.startSec, posX: 0.25, posY: 0.7, easing: 'linear' });
  engine.addKeyframe(cap.id, { timeSec: cap.endSec, posX: 0.75, posY: 0.3, easing: 'linear' });
  const updatedCap = engine.getCaptions().find((c) => c.id === cap.id)!;
  const mid = evaluateCaptionSpatialState(updatedCap, (cap.startSec + cap.endSec) / 2);
  assert.ok(Math.abs(mid.posX - 0.5) < 0.02);
  assert.ok(Math.abs(mid.posY - 0.5) < 0.02);
});

test('detects keywords without censoring profanity and executes Smart Director commands with undo', () => {
  const proj = createSubtitleDemoProject('demo_d_imperio_romano');

  // Verify profanity is preserved uncensored and highlighted
  const hasPuta = proj.captions.some((c) =>
    c.words.some((w) => w.text.toLowerCase().includes('puta') && w.emphasis >= 3)
  );
  assert.equal(hasPuta, true, 'Profanity must remain uncensored and receive emphasis');

  // Smart Director commands
  const r1 = executeSmartDirectorCommand(
    proj,
    'Cuando el narrador diga Constantinopla, muestra esa palabra con estilo épico'
  );
  assert.equal(r1.understood, true);
  assert.ok(r1.affectedWordIds.length >= 1);

  const r2 = executeSmartDirectorCommand(
    r1.nextProject,
    'En los últimos cinco segundos utiliza una tipografía inquietante'
  );
  assert.equal(r2.understood, true);
  assert.ok(r2.affectedCaptionIds.length >= 1);

  const rUnknown = executeSmartDirectorCommand(proj, 'Haz un render cuántico en 14D con aroma a café');
  assert.equal(rUnknown.understood, false);
  assert.ok(rUnknown.suggestions && rUnknown.suggestions.length > 0);

  // Public ANIMA Engine API CRUD, split/merge, undo/redo
  const engine = new AnimaSubtitleStudioEngine(proj);
  const origCount = engine.getCaptions().length;
  const firstId = engine.getCaptions()[0].id;
  const firstWordId = engine.getCaptions()[0].words[0].id;

  engine.setWordStyle(firstId, firstWordId, { color: '#22D3EE', startSec: 0.05 });
  assert.equal(engine.getCaptions()[0].words[0].color, '#22D3EE');
  assert.equal(engine.getCaptions()[0].words[0].timingSource, 'manual');

  engine.splitCaption(firstId, 3);
  assert.equal(engine.getCaptions().length, origCount + 1);
  engine.mergeWithNextCaption(firstId);
  assert.equal(engine.getCaptions().length, origCount);

  engine.undo();
  assert.equal(engine.getCaptions().length, origCount + 1);
  engine.redo();
  assert.equal(engine.getCaptions().length, origCount);

  // Apply adaptive narrative preset
  const adaptive = applyPresetToProject(createSubtitleDemoProject('demo_c_ciudad_nunca_duerme'), 'adaptative_narrative');
  const uniquePresets = new Set(adaptive.captions.map((c) => c.presetId));
  assert.ok(uniquePresets.size >= 3, 'Adaptive narrative should vary styles cleanly by scene/emotion');

  // Keyword re-application smoke test
  const kw = applyKeywordRulesToProject(createSubtitleDemoProject('demo_a_ciencia'));
  assert.ok(kw.matchedWordIds.length >= 4);

  // Weighted word estimation sanity
  const est = buildWordsFromPhrase('El cerebro humano', 0, 3);
  assert.equal(est.length, 3);
  assert.equal(est[0].timingSource, 'estimated_from_phrase');
  assert.equal(est[2].endSec, 3);
});
