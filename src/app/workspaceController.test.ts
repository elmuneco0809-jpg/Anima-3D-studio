/**
 * INF3.0 #22 — Controlador de workspaces: regresiones de #1 (cambio de área desmontaba y cancelaba),
 * #2 (desmontar cancelaba), #9/#10 (exclusión incompleta entre producciones y estudios de audio).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_WORKSPACE_STATE,
  initialAreaForWorkspace,
  STUDIO_WORKSPACE_IDS,
  closeWorkspace,
  isWorkspaceMounted,
  openWorkspace,
  planWorkspaceSwitch,
  releaseFinishedExports,
  selectAreaWorkspace,
  setWorkspaceActive,
  workspaceStateFromFlags,
  type StudioWorkspaceId,
} from './workspaceController';

const exporting = (...ids: StudioWorkspaceId[]) => (id: StudioWorkspaceId) => ids.includes(id);
const none = exporting();

test('INF3.0 #10: abrir cualquier workspace cierra TODOS los demás (exclusión total)', () => {
  for (const a of STUDIO_WORKSPACE_IDS) {
    for (const b of STUDIO_WORKSPACE_IDS) {
      const s = openWorkspace(openWorkspace(EMPTY_WORKSPACE_STATE, a, none), b, none);
      assert.equal(s.active, b);
      assert.deepEqual(s.retained, []);
      for (const id of STUDIO_WORKSPACE_IDS) assert.equal(isWorkspaceMounted(s, id), id === b, `${a}→${b}: ${id}`);
    }
  }
});

test('INF3.0 #1: cambiar de área RETIENE el workspace que exporta (montado, oculto) y cierra el que no', () => {
  const s0 = openWorkspace(EMPTY_WORKSPACE_STATE, 'saltoMirador', none);
  for (const area of ['inicio', 'recursos', 'taller', 'exportar'] as const) {
    const exp = selectAreaWorkspace(s0, area, exporting('saltoMirador'));
    assert.equal(exp.active, null);
    assert.deepEqual(exp.retained, ['saltoMirador']);
    assert.equal(isWorkspaceMounted(exp, 'saltoMirador'), true, `sigue montado en ${area}`);
    const idle = selectAreaWorkspace(s0, area, none);
    assert.equal(isWorkspaceMounted(idle, 'saltoMirador'), false);
  }
  // Misma área: no cambia nada
  assert.equal(selectAreaWorkspace(s0, 'estudio', none), s0);
  // Estudios de audio se cierran al salir de Taller
  const a = openWorkspace(EMPTY_WORKSPACE_STATE, 'voiceStudio', none);
  assert.equal(selectAreaWorkspace(a, 'estudio', none).active, null);
});

test('INF3.0 #2: cerrar («Volver») u abrir otro workspace no desmonta al que exporta; se libera al terminar', () => {
  let s = openWorkspace(EMPTY_WORKSPACE_STATE, 'frecuencia404', none);
  s = closeWorkspace(s, 'frecuencia404', exporting('frecuencia404'));
  assert.deepEqual(s, { active: null, retained: ['frecuencia404'] });
  s = openWorkspace(s, 'filmoteca', exporting('frecuencia404'));
  assert.deepEqual(s, { active: 'filmoteca', retained: ['frecuencia404'] });
  // Volver a abrirlo: pasa de retenido a visible sin remontar (misma ranura)
  s = openWorkspace(s, 'frecuencia404', exporting('frecuencia404'));
  assert.deepEqual(s, { active: 'frecuencia404', retained: [] });
  // Shims de compatibilidad (setXActive)
  s = setWorkspaceActive(s, 'frecuencia404', false, exporting('frecuencia404'));
  assert.deepEqual(s.retained, ['frecuencia404']);
  // Termina la exportación → se libera (desmonta)
  assert.deepEqual(releaseFinishedExports(s, exporting('frecuencia404')), s);
  assert.deepEqual(releaseFinishedExports(s, none), { active: null, retained: [] });
  // Un workspace que no exporta video (Filmoteca) nunca queda retenido
  const f = closeWorkspace(openWorkspace(EMPTY_WORKSPACE_STATE, 'filmoteca', none), 'filmoteca', exporting('filmoteca'));
  assert.deepEqual(f.retained, []);
});

test('INF3.0: confirmación antes de abrir otro workspace durante una exportación; cancelar solo si remonta', () => {
  const s = { active: null, retained: ['ultimoTren'] } as const;
  assert.deepEqual(planWorkspaceSwitch(EMPTY_WORKSPACE_STATE, 'saltoMirador', none), { kind: 'proceed' });
  const bg = planWorkspaceSwitch(s, 'saltoMirador', exporting('ultimoTren'));
  assert.equal(bg.kind, 'confirm_background');
  if (bg.kind === 'confirm_background') assert.match(bg.message, /sigue exportando/);
  // Revelar el propio workspace que exporta no pide nada
  assert.deepEqual(planWorkspaceSwitch(s, 'ultimoTren', exporting('ultimoTren')), { kind: 'proceed' });
  // Otra variante de F404 mientras F404 exporta → solo con cancelación confirmada
  const f = { active: 'frecuencia404', retained: [] } as const;
  const c = planWorkspaceSwitch(f, 'frecuencia404', exporting('frecuencia404'), { remountsTarget: true });
  assert.equal(c.kind, 'confirm_cancel');
  if (c.kind === 'confirm_cancel') assert.match(c.message, /CANCELARÍA/);
});

test('INF3.0: estado inicial desde URL respeta la prioridad de render histórica', () => {
  assert.deepEqual(workspaceStateFromFlags({}), { active: null, retained: [] });
  assert.equal(workspaceStateFromFlags({ planetStudio: true, ultimoTren: true }).active, 'ultimoTren');
  assert.equal(workspaceStateFromFlags({ filmoteca: true, saltoMirador: true }).active, 'filmoteca');
});

test('SECTION_EXPORT_OWNERS: cada dueño de sección navega a una sección y área existentes', async () => {
  const { SECTION_EXPORT_OWNERS } = await import('./workspaceController');
  const { LEGACY_SECTION_MAP, getAreaForSection } = await import('./navigation');
  for (const [owner, section] of Object.entries(SECTION_EXPORT_OWNERS)) {
    assert.ok(LEGACY_SECTION_MAP[section], `${owner} → sección ${section} existe`);
    assert.equal(getAreaForSection(section), 'estudio', `${owner} vive en Estudio`);
  }
  // Los dueños de sección no chocan con los workspaces pesados
  const { STUDIO_WORKSPACE_IDS } = await import('./workspaceController');
  for (const owner of Object.keys(SECTION_EXPORT_OWNERS)) assert.ok(!(STUDIO_WORKSPACE_IDS as readonly string[]).includes(owner));
});

test('initialAreaForWorkspace: enlace directo a Filmoteca abre Estudio; area= explícita manda; sin workspace → null', () => {
  const film = workspaceStateFromFlags({ filmoteca: true });
  assert.equal(initialAreaForWorkspace(film, null), 'estudio');
  assert.equal(initialAreaForWorkspace(workspaceStateFromFlags({ voiceStudio: true }), null), 'taller');
  assert.equal(initialAreaForWorkspace(film, 'exportar'), 'exportar');
  assert.equal(initialAreaForWorkspace(EMPTY_WORKSPACE_STATE, null), null);
});
