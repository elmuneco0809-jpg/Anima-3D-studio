/**
 * Filmoteca 2.0 (INF3.0) — las fichas con descriptor leen título/revisión/motores/reparto del descriptor, y el
 * estado de exportación sale de los trabajos reales del gestor.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FILMOTECA_CATALOG, filmotecaExportStatus, resolveFilmotecaEntry } from './filmotecaCatalog';
import { PRODUCTION_DESCRIPTORS } from './productionDescriptors';

test('Fichas con descriptor = descriptor (fuente única)', () => {
  for (const d of Object.values(PRODUCTION_DESCRIPTORS)) {
    const e = FILMOTECA_CATALOG.find((x) => x.productionId === d.id);
    assert.ok(e, `ficha para ${d.id}`);
    assert.equal(e!.title, d.title);
    assert.equal(e!.revisionLabel, d.revisionLabel);
    assert.equal(e!.engineBadge, d.engineBadge);
    assert.equal(e!.castLabel, d.cast.map((c) => c.name).join(' · '));
    assert.equal(e!.exportProjectId, d.id, 'los trabajos de exportación usan el id del descriptor');
  }
  assert.throws(() => resolveFilmotecaEntry({ ...FILMOTECA_CATALOG[0]!, title: undefined, productionId: undefined }), /no tiene descriptor/);
});

test('filmotecaExportStatus: trabajo activo y último completado de ESA producción', () => {
  const jobs = [
    { projectId: 'voz_viva', state: 'completed', createdAtMs: 1 },
    { projectId: 'voz_viva', state: 'failed', createdAtMs: 3 },
    { projectId: 'voz_viva', state: 'completed', createdAtMs: 2 },
    { projectId: 'platica_entrada', state: 'running', createdAtMs: 4 },
  ];
  const vv = filmotecaExportStatus({ exportProjectId: 'voz_viva' }, jobs);
  assert.equal(vv.active, null);
  assert.equal(vv.lastCompleted?.createdAtMs, 2);
  assert.equal(filmotecaExportStatus({ exportProjectId: 'platica_entrada' }, jobs).active?.state, 'running');
  assert.deepEqual(filmotecaExportStatus({}, jobs), { active: null, lastCompleted: null });
});
