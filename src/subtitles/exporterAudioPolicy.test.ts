/**
 * INF3.0 (A-03) — Subtitle Studio: si el audio del medio no se puede conectar, la exportación se detiene con un
 * error recuperable AUDIO_REQUIRED (antes seguía y entregaba un video mudo sin avisar).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBTITLE_EXPORT_OWNER_ID, subtitleAudioRequiredError } from './exporter';
import { UniversalExportError } from '../export/universalExportEngine';

test('subtitleAudioRequiredError: recuperable, código AUDIO_REQUIRED, motivo y salida explícita en el mensaje', () => {
  const err = subtitleAudioRequiredError('el audio del navegador quedó «suspended»');
  assert.ok(err instanceof UniversalExportError);
  assert.equal(err.info.state, 'recoverable_error');
  assert.equal(err.info.code, 'AUDIO_REQUIRED');
  assert.match(err.info.message, /suspended/);
  assert.match(err.info.message, /Exportar sin audio/);
  assert.equal(SUBTITLE_EXPORT_OWNER_ID, 'subtitleStudio');
});
