// Usage: node tap.mjs <url> <y4m> <outPrefix> <seconds>
import { chromium } from 'playwright-core';
const [url, y4m, out, secs = '20'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${y4m}`,'--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const logs = [];
page.on('console', (m) => { if (!/Console Ninja|DevTools|HMR/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
await page.getByRole('button', { name: 'Start' }).click();
const t0 = Date.now(); const tapped = new Set(); const shots = new Set();
while (Date.now() - t0 < Number(secs) * 1000) {
  const info = await page.evaluate(async () => {
    const ar = window.__ar; const v = ar?.getVisible(); if (!v) return null;
    const pos = v.root.getWorldPosition(v.root.position.clone());
    // project the model's world-space centre to the screen
    const box = { min: null };
    const p = pos.clone(); p.project(ar.camera);
    const r = ar.host.getBoundingClientRect();
    return { idx: v.entry.targetIndex, name: v.entry.name, x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top,
      rotZ: v.root.rotation.z, running: [...v.actions.entries()].filter(([, a]) => a.isRunning()).map(([n]) => n) };
  });
  if (info && !shots.has(info.idx)) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}-target${info.idx}.png` }); shots.add(info.idx);
    console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s tracking target ${info.idx} (${info.name}) at screen ${info.x.toFixed(0)},${info.y.toFixed(0)} running=${info.running}`);
  } else if (info && !tapped.has(info.idx)) {
    // tap slightly above the anchor centre (the models stand up from the page)
    await page.mouse.click(info.x, info.y - 40);
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => { const v = window.__ar.getVisible(); return v && { rotZ: v.root.rotation.z, spinning: v.spin.active, running: [...v.actions.entries()].filter(([, a]) => a.isRunning()).map(([n]) => n) }; });
    console.log(`  tap on target ${info.idx}: before rotZ=${info.rotZ.toFixed(2)} running=${info.running} -> after`, JSON.stringify(after));
    await page.screenshot({ path: `${out}-target${info.idx}-tap.png` });
    tapped.add(info.idx);
  }
  await page.waitForTimeout(150);
}
console.log('CONSOLE\n' + logs.slice(0, 20).join('\n'));
await browser.close();
