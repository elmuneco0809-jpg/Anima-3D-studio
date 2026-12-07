/**
 * INF3.0 #7 / #11 — El paquete ANIMA sale con la escena de CADA producción (no la de Frecuencia 404) y las
 * etiquetas vienen del descriptor vigente.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimaProductionBundle } from './animaProductionBundle';
import { PRODUCTION_DESCRIPTORS } from './productionDescriptors';
import { createDefaultFrecuencia404Project, renderFrecuencia404MasterAudio } from './audioStudioDemo/frecuencia404Timeline';
import { createVozVivaProject } from './vozViva/vozVivaProduction';
import { createPlaticaEntradaProject } from './platicaEntrada/platicaEntradaProduction';
import { FILMOTECA_CATALOG } from './filmotecaCatalog';

type Scene = { setId: string; cast: { actorId: string }[]; acts?: unknown[]; shots: { startSec?: number }[]; shotsSource: string; sfxCues: { id: string }[] };

test('INF3.0 #7 ANIMA: cada producción exporta su set, reparto, tomas y efectos', () => {
  const f404p = createDefaultFrecuencia404Project();
  const f404 = buildAnimaProductionBundle(PRODUCTION_DESCRIPTORS.frecuencia_404, f404p, renderFrecuencia404MasterAudio(f404p));
  const f = f404.scene as Scene;
  assert.equal(f.setId, 'observatorio_nocturno_404');
  assert.ok(f.cast.some((c) => c.actorId === 'entidad-01'));
  assert.ok(Array.isArray(f.acts) && f.acts.length > 0);
  assert.equal(f.shotsSource, 'fijas');

  const vvp = createVozVivaProject();
  const vva = renderFrecuencia404MasterAudio(vvp);
  const vv = buildAnimaProductionBundle(PRODUCTION_DESCRIPTORS.voz_viva, vvp, vva).scene as Scene;
  assert.deepEqual(vv.cast.map((c) => c.actorId), ['elena-adult-f', 'daniel'], 'sin ENTIDAD-01');
  assert.equal(vv.acts, undefined, 'sin los actos del cortometraje');
  assert.equal(vv.shots.length, vva.turnTimings.length);
  assert.equal(vv.shotsSource, 'derivadas_del_dialogo');
  if (vvp.sfxCueIds) for (const c of vv.sfxCues) assert.ok(vvp.sfxCueIds.includes(c.id), `efecto ${c.id} declarado`);

  const plp = createPlaticaEntradaProject();
  const pla = renderFrecuencia404MasterAudio(plp);
  const plb = buildAnimaProductionBundle(PRODUCTION_DESCRIPTORS.platica_entrada, plp, pla);
  const pl = plb.scene as Scene;
  assert.equal(pl.setId, 'entrada_calida_la_aurora');
  assert.deepEqual(pl.cast.map((c) => c.actorId), ['elena-adult-f', 'daniel']);
  assert.equal(pl.shotsSource, 'plan_de_produccion');
  assert.ok(pl.shots.length >= 5, `tomas del plan real (${pl.shots.length})`);
  assert.deepEqual(pl.sfxCues.map((c) => c.id), (plp.customSfxCues ?? []).map((c) => c.id));
  assert.equal((plb.production as { revision: string }).revision, 'HP2.2 r2');
});

test('INF3.0 #11 etiquetas: Plática ya no se anuncia como Human Presence 2.1', () => {
  const entry = FILMOTECA_CATALOG.find((e) => e.launchKey === 'platica_entrada');
  assert.ok(entry);
  assert.doesNotMatch(`${entry!.subtitle} ${entry!.engineBadge} ${entry!.revisionLabel}`, /2\.1/);
  assert.doesNotMatch(createPlaticaEntradaProject().title, /2\.1/);
  assert.equal(entry!.revisionLabel, PRODUCTION_DESCRIPTORS.platica_entrada.revisionLabel);
});
