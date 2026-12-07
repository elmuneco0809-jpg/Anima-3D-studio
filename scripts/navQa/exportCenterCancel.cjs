/**
 * INF3.0 #24 — Centro de Exportación: indicador global, trabajo activo visible en Exportar y cancelación con
 * confirmación (motivo registrado). Uso: vite preview :4173 → node scripts/navQa/exportCenterCancel.cjs
 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errs = [];
  const dialogs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await p.goto('http://localhost:4173/?production=voz_viva&time=0', { waitUntil: 'load' });
  await p.evaluate(() => localStorage.removeItem('pedro_export_jobs_v1'));
  await p.waitForTimeout(3000);
  await p.getByRole('button', { name: 'Exportar', exact: true }).last().click();
  await p.waitForTimeout(300);
  await p.getByTestId('f404-export-video-btn').click();
  await p.waitForTimeout(5000);
  const indicatorInStudio = await p.getByTestId('active-export-indicator').isVisible().catch(() => false);
  await p.getByTestId('nav-area-exportar').click();
  await p.waitForTimeout(1500);
  const panelText = await p.getByTestId('export-job-active').first().innerText().catch(() => '(sin trabajo activo)');
  console.log('indicador visible en Estudio:', indicatorInStudio);
  console.log('trabajo activo en Exportar:\n' + panelText.split('\n').slice(0, 6).join(' | '));
  await p.getByTestId('export-job-cancel').first().click();
  let job = null;
  for (let k = 0; k < 60; k++) {
    await p.waitForTimeout(500);
    job = await p.evaluate(() => JSON.parse(localStorage.getItem('pedro_export_jobs_v1') || '{"jobs":[]}').jobs[0]);
    if (job && job.state !== 'running') break;
  }
  console.log('confirmación mostrada:', dialogs[dialogs.length - 1]);
  console.log('estado tras cancelar:', job?.state, '| motivo:', job?.cancelReason, '| mensaje:', job?.message);
  await p.waitForTimeout(800);
  const slotLeft = await p.evaluate(() => !!document.querySelector('[data-workspace-slot="frecuencia404"]'));
  console.log('ranura liberada tras cancelar:', !slotLeft);
  console.log(errs.slice(0, 3).join('\n') || 'sin errores de página');
  await b.close();
  process.exit(job?.state === 'cancelled' && /Centro/.test(job?.cancelReason || '') && !slotLeft ? 0 : 1);
})();
