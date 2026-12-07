/**
 * INF3.0 #25 / A-03 — Subtitle Studio: exportación real con audio del medio, y fallo de audio simulado.
 * Uso (vite preview en :4173):
 *   node scripts/exportQa/subtitleAudio.cjs <normal|fail-audio> <full|segment> <carpetaSalida>
 * fail-audio: AudioContext lanza al construirse → se espera AUDIO_REQUIRED + botón «Exportar sin audio»; se pulsa y
 * el archivo debe salir con aviso honesto «sin audio». normal: el archivo debe conservar el audio.
 */
const { chromium } = require('playwright');
const path = require('path');
const [scenario = 'normal', which = 'segment', outDir = '.'] = process.argv.slice(2);
const jobs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pedro_export_jobs_v1') || '{"jobs":[]}').jobs);

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  if (scenario === 'fail-audio') {
    await ctx.addInitScript(() => {
      const Broken = function () {
        throw new Error('AudioContext no disponible (simulado)');
      };
      window.AudioContext = Broken;
      window.webkitAudioContext = Broken;
    });
  }
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto('http://localhost:4173/?section=subtitulos&subdemo=a', { waitUntil: 'load' });
  await p.evaluate(() => localStorage.removeItem('pedro_export_jobs_v1'));
  await p.waitForTimeout(3500);
  await p.getByRole('button', { name: /^Exportar$/ }).last().click().catch(() => {});
  await p.waitForTimeout(500);
  const out = { scenario, which };
  const t0 = Date.now();
  const btn = which === 'full' ? p.getByTestId('export-subtitled-video-btn') : p.getByRole('button', { name: /Exportar segmento/ });
  await btn.first().click();

  if (scenario === 'fail-audio') {
    const silentBtn = p.getByTestId('subtitle-export-without-audio');
    await silentBtn.waitFor({ timeout: 60000 }).catch(() => {});
    out.blockedError = (await p.locator('p.text-rose-200').first().textContent().catch(() => null))?.slice(0, 220) ?? null;
    out.firstJob = (await jobs(p))[0] && (({ state, error }) => ({ state, code: error?.code }))((await jobs(p))[0]);
    out.silentButtonShown = (await silentBtn.count()) > 0;
    if (!out.silentButtonShown) {
      console.log(JSON.stringify({ ...out, pageErrors: errs.slice(0, 5) }));
      await b.close();
      process.exit(1);
    }
    await silentBtn.click();
  }

  let done = null;
  for (let k = 0; k < 400; k++) {
    await p.waitForTimeout(500);
    const j = (await jobs(p))[0];
    if (j && !['running', 'queued'].includes(j.state) && (scenario !== 'fail-audio' || k > 2)) {
      done = j;
      break;
    }
  }
  out.seconds = +((Date.now() - t0) / 1000).toFixed(1);
  out.job = done && { state: done.state, file: done.fileName, bytes: done.sizeBytes, format: done.formatLabel, hasAudio: done.hasAudio, backend: done.backend, owner: done.ownerId, label: done.productionLabel, error: done.error };
  out.resultText = (await p.locator('p.text-emerald-200').first().textContent().catch(() => null)) ?? null;
  out.audioWarning = (await p.locator('p.text-amber-200').first().textContent().catch(() => null)) ?? null;
  const link = p.locator('a[download]').first();
  if (done?.state === 'completed' && (await link.count())) {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), link.click()]);
    const file = path.resolve(outDir, `subtitle_${scenario}_${which}_${dl.suggestedFilename()}`);
    await dl.saveAs(file);
    out.savedFile = file;
  }
  out.pageErrors = errs.slice(0, 5);
  console.log(JSON.stringify(out));
  await b.close();
  process.exit(done?.state === 'completed' && out.savedFile ? 0 : 1);
})();
