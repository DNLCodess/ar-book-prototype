// Browser-level checks for the final-review fixes. Usage: node review-fixes.mjs <url> <y4m>
import { chromium } from 'playwright-core';
const [url, y4m] = process.argv.slice(2);
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`, '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
const results = [];
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
const status = (page) => page.evaluate(() => document.querySelector('[data-status]')?.getAttribute('data-status') ?? 'tracking');

async function open({ dpr = 1, deny = false, delayModels = 0 } = {}) {
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...base, deny ? '--deny-permission-prompts' : '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (delayModels) await page.route('**/*.glb', async (r) => { await new Promise((s) => setTimeout(s, delayModels)); await r.continue(); });
  await page.goto(url + '/?debug=1');
  await page.getByRole('button', { name: 'Start' }).click();
  return { browser, page, errors };
}
const waitStatus = (page, want, ms = 15000) => page.waitForFunction((w) => (document.querySelector('[data-status]')?.getAttribute('data-status') ?? 'tracking') === w, want, { timeout: ms }).then(() => true, () => false);

// 1. Pixel ratio is capped at 2
{
  const { browser, page } = await open({ dpr: 3 });
  await waitStatus(page, 'scanning');
  const w = await page.evaluate(() => document.querySelector('canvas').width);
  check('pixel ratio capped at 2 on a DPR-3 screen', w <= 390 * 2, `canvas backing width ${w}`);
  await browser.close();
}
// 2. WebGL context loss -> interrupted + Retry
{
  const { browser, page } = await open();
  await waitStatus(page, 'scanning');
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
  const ok = await waitStatus(page, 'interrupted', 4000);
  check('WebGL context loss shows interrupted + Retry', ok && (await page.getByRole('button', { name: 'Retry' }).count()) === 1, `status ${await status(page)}`);
  await browser.close();
}
// 3. Camera ended while backgrounded -> interrupted on return
{
  const { browser, page } = await open();
  await waitStatus(page, 'scanning');
  await page.evaluate(() => {
    document.querySelector('video').srcObject.getTracks().forEach((t) => t.stop());
    const set = (v) => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    set('hidden'); document.dispatchEvent(new Event('visibilitychange'));
    set('visible'); document.dispatchEvent(new Event('visibilitychange'));
  });
  const ok = await waitStatus(page, 'interrupted', 4000);
  check('camera ended in background shows interrupted on return', ok, `status ${await status(page)}`);
  await browser.close();
}
// 4. Rotation restarts AR with a fresh instance, still one camera
{
  const { browser, page } = await open();
  await waitStatus(page, 'scanning');
  await page.evaluate(() => (window.__first = window.__ar.mindar));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(500);
  await waitStatus(page, 'scanning', 15000);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ fresh: window.__ar.mindar !== window.__first, videos: document.querySelectorAll('video').length, canvases: document.querySelectorAll('canvas').length }));
  check('rotation restarts AR (fresh instance, 1 video, 1 canvas)', r.fresh && r.videos === 1 && r.canvases === 1, JSON.stringify(r));
  await browser.close();
}
// 5. Denied camera then window resize: no leaked-listener crashes
{
  const { browser, page, errors } = await open({ deny: true });
  await waitStatus(page, 'camera-error');
  await page.setViewportSize({ width: 400, height: 800 });
  await page.waitForTimeout(500);
  check('no errors from leaked resize listeners after a failed start', errors.length === 0, errors.slice(0, 2).join(' | '));
  await browser.close();
}
// 6. Page found before its model loads still gets status, sound and (after load) tap
{
  const { browser, page } = await open({ delayModels: 6000 });
  const tracked = await waitStatus(page, 'tracking', 12000);
  const early = await page.evaluate(() => ({ models: window.__ar.pages.size, playing: [...window.__ar.audio.values()].some((a) => !a.paused) }));
  check('found before model loaded: tracking status + sound', tracked && early.models === 0 && early.playing, JSON.stringify(early));
  await browser.close();
}
console.log(results.join('\n'));
