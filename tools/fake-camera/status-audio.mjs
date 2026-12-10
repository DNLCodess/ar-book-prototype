import { chromium } from 'playwright-core';
const [url, y4m, out] = process.argv.slice(2);
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const args = ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`, '--enable-unsafe-swiftshader'];
// 1) Normal run
{
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...args, '--use-fake-ui-for-media-stream'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url + '?debug=1');
  await page.getByRole('button', { name: 'Start' }).click();
  const t0 = Date.now(); let last = ''; const seen = [];
  let checkedTracking = false, checkedLost = false;
  while (Date.now() - t0 < 14000) {
    const st = await page.evaluate(() => {
      const b = document.querySelector('[data-status]');
      const ar = window.__ar; const playing = ar ? [...ar.audio.entries()].filter(([, a]) => !a.paused).map(([k]) => k) : [];
      return { banner: b ? b.textContent : '(none)', playing, debug: document.querySelector('[data-debug]')?.textContent ?? '' };
    });
    const key = st.banner + ' playing=' + st.playing;
    if (key !== last) { seen.push(`${((Date.now() - t0) / 1000).toFixed(1)}s banner="${st.banner}" playing=[${st.playing}] debug="${st.debug.replace('\n', ' ')}"`); last = key; }
    if (st.banner === '(none)' && st.playing.length && !checkedTracking) {
      checkedTracking = true;
      await page.screenshot({ path: `${out}-tracking.png` });
      // simulate the tab being hidden
      const paused = await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        const r = [...window.__ar.audio.values()].every((a) => a.paused);
        delete document.visibilityState;
        return r;
      });
      seen.push(`   visibility hidden -> all audio paused: ${paused}`);
    }
    if (st.banner.startsWith('Page lost') && !checkedLost) { checkedLost = true; await page.screenshot({ path: `${out}-lost.png` }); }
    await page.waitForTimeout(100);
  }
  console.log('NORMAL RUN\n' + seen.join('\n') + '\npageerrors: ' + (errs.join(' | ') || 'none'));
  await browser.close();
}
// 2) Camera denied
{
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...args, '--deny-permission-prompts'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForSelector('[data-status="camera-error"]', { timeout: 15000 });
  console.log('DENIED -> ' + await page.textContent('[data-status]'));
  await page.screenshot({ path: `${out}-denied.png` });
  await ctx.grantPermissions(['camera']);
  await page.getByRole('button', { name: 'Retry' }).click(); // reloads the page
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => document.querySelector('[data-status]')?.getAttribute('data-status') !== 'camera-error', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(3000);
  console.log('AFTER GRANT + RETRY -> ' + (await page.evaluate(() => document.querySelector('[data-status]')?.getAttribute('data-status') ?? '(no banner = tracking)')) + ', videos=' + await page.evaluate(() => document.querySelectorAll('video').length));
  await browser.close();
}
