/**
 * INF3.0 #25 — Exportación REAL en navegador + verificación del archivo descargado.
 * Uso (vite preview en :4173):
 *   node scripts/exportQa/realExport.cjs <production> <highlight|full> <16:9|9:16|1:1> <modo> <carpetaSalida> [acción]
 *   acción opcional: navigate (cambia de área a mitad), reload-cancel (recarga a mitad → «interrumpido»),
 *   cancel-retry (cancela desde el workspace y reintenta), storage-fail (IndexedDB lanza QuotaExceededError: el
 *   archivo debe entregarse igual, marcado «solo en memoria»).
 * Imprime una línea JSON con el trabajo del gestor, el tiempo y la ruta del archivo; ffprobe se ejecuta aparte.
 */
const { chromium } = require('playwright');
const path = require('path');
const [production = 'voz_viva', range = 'highlight', aspect = '16:9', mode = 'rapido', outDir = '.', action = ''] = process.argv.slice(2);
const jobs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pedro_export_jobs_v1') || '{"jobs":[]}').jobs);

async function selectByOption(p, value) {
  const sels = p.locator('aside select');
  for (let i = 0; i < (await sels.count()); i++) {
    const vals = await sels.nth(i).locator('option').evaluateAll((os) => os.map((o) => o.value));
    if (vals.includes(value)) {
      await sels.nth(i).selectOption(value);
      return true;
    }
  }
  return false;
}

async function waitJob(p, predicate, timeoutSec) {
  let js = [];
  for (let k = 0; k < timeoutSec * 2; k++) {
    await p.waitForTimeout(500);
    js = await jobs(p);
    if (js[0] && predicate(js[0])) return js[0];
  }
  return js[0] ?? null;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 760 }, acceptDownloads: true });
  if (action === 'storage-fail') {
    await ctx.addInitScript(() => {
      IDBFactory.prototype.open = function () {
        throw new DOMException('Cuota agotada (simulado)', 'QuotaExceededError');
      };
    });
  }
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(`http://localhost:4173/?production=${production}&time=0`, { waitUntil: 'load' });
  await p.evaluate(() => localStorage.removeItem('pedro_export_jobs_v1'));
  await p.waitForTimeout(3000);
  await p.getByRole('button', { name: 'Exportar', exact: true }).last().click();
  await p.waitForTimeout(400);
  const applied = {
    mode: await selectByOption(p, mode),
    range: await selectByOption(p, range),
    aspect: await selectByOption(p, aspect),
  };
  const t0 = Date.now();
  await p.getByTestId('f404-export-video-btn').click();
  const out = { production, range, aspect, mode, action, applied };

  if (action === 'navigate') {
    await waitJob(p, (j) => j.state === 'running' && j.percent > 5, 300);
    await p.getByTestId('nav-area-inicio').click();
    await p.waitForTimeout(800);
    out.retainedSlot = await p.evaluate(() => document.querySelector('[data-workspace-slot="frecuencia404"]')?.getAttribute('data-retained'));
  } else if (action === 'reload-cancel') {
    const mid = await waitJob(p, (j) => j.state === 'running' && j.percent > 5, 300);
    out.beforeReload = { state: mid?.state, percent: Math.round(mid?.percent ?? 0) };
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(2500);
    const after = (await jobs(p))[0];
    out.afterReload = { state: after?.state, message: after?.message };
    out.seconds = +((Date.now() - t0) / 1000).toFixed(1);
    out.pageErrors = errs.slice(0, 5);
    console.log(JSON.stringify(out));
    await b.close();
    process.exit(after?.state === 'interrupted' ? 0 : 1);
  } else if (action === 'cancel-retry') {
    await waitJob(p, (j) => j.state === 'running' && j.percent > 3, 300);
    // Botón «Cancelar» del propio workspace (el render en curso)
    await p.getByRole('button', { name: /Cancelar/ }).first().click();
    const c = await waitJob(p, (j) => j.state !== 'running' && j.state !== 'queued', 60);
    out.cancelled = { state: c?.state, cancelReason: c?.cancelReason };
    await p.waitForTimeout(800);
    await p.getByTestId('f404-export-video-btn').click();
  }

  const done = await waitJob(p, (j) => !['running', 'queued'].includes(j.state), 1500);
  out.seconds = +((Date.now() - t0) / 1000).toFixed(1);
  out.job = done && {
    state: done.state,
    file: done.fileName,
    bytes: done.sizeBytes,
    format: done.formatLabel,
    backend: done.backend,
    hasAudio: done.hasAudio,
    resolution: done.resolution,
    fps: done.fps,
    range: [done.rangeStartSec, done.rangeEndSec],
    frames: `${done.renderedFrames}/${done.totalFrames}`,
    error: done.error,
    persistedInIndexedDb: done.persistedInIndexedDb,
    storageWarning: done.storageWarning,
  };
  if (done?.state === 'completed') {
    if (action === 'navigate') {
      await p.getByTestId('nav-area-estudio').click().catch(() => {});
      await p.waitForTimeout(500);
    }
    const panel = p.getByTestId('universal-export-result-panel');
    const btn = panel.getByRole('button', { name: /Descargar/ }).first();
    if (await btn.count()) {
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), btn.click()]);
      const file = path.resolve(outDir, `${production}_${range}_${aspect.replace(':', 'x')}_${mode}${action ? '_' + action : ''}_${dl.suggestedFilename()}`);
      await dl.saveAs(file);
      out.savedFile = file;
    } else {
      out.savedFile = null;
      out.note = 'Panel de resultado no visible tras la exportación';
    }
  }
  out.pageErrors = errs.slice(0, 5);
  console.log(JSON.stringify(out));
  await b.close();
  process.exit(done?.state === 'completed' && out.savedFile ? 0 : 1);
})();
