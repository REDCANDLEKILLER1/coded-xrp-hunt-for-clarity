import { open14 } from './common14.mjs'; import fs from 'fs';
const [,, label='desk', W='1280', H='800', throttle='0', dpr='1'] = process.argv;
const base = process.env.BASE || 'http://localhost:5173';
const t0 = Date.now();
const { browser, page, consoleMsgs } = await open14({ w: +W, h: +H, mobile: +W < 600, throttle: +throttle, dpr: +dpr, url: base + '/', hook: process.env.HOOK !== '0' });
const loadMs = Date.now() - t0;
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const g = window.__game; const R = window.__rec = { frames: [], click: null };
  let last = null; const T0 = performance.now();
  const f = () => { const t = performance.now(); R.frames.push([+(t - T0).toFixed(1), +g.clock.toFixed(3), +g.launchClock.toFixed(3), g.mode, g.paused ? 1 : 0]); requestAnimationFrame(f); };
  requestAnimationFrame(f); window.__T0 = T0;
});
const clickAt = await page.evaluate(() => performance.now() - window.__T0);
await page.getByText('BEGIN DEFENSE').click();
const shots = [];
const t1 = Date.now();
let phase = 0;
for (let i = 0; i < 400; i++) {
  await page.waitForTimeout(150);
  for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) { await b.first().click({ timeout: 1000 }).catch(() => {}); await page.evaluate((n) => (window.__rec.dom ||= []).push([performance.now() - window.__T0, n]), name); break; } }
  const s = await page.evaluate(() => { const g = window.__game; return [g.launchClock, g.mode]; });
  if (s[0] > 0 && phase === 0) { phase = 1; await page.screenshot({ path: `/workspace/pw/out14-open-${label}-launch-start.png` }); }
  if (phase === 1 && s[0] > 0 && s[0] < 5.3 && phase !== 2) { phase = 2; await page.screenshot({ path: `/workspace/pw/out14-open-${label}-launch-mid.png` }); }
  if (phase >= 1 && s[0] === 0) { await page.waitForTimeout(1500); await page.screenshot({ path: `/workspace/pw/out14-open-${label}-launch-end.png` }); break; }
}
const rec = await page.evaluate(() => window.__rec);
const fr = rec.frames; let a = fr.findIndex(f => f[2] > 0), b = a >= 0 ? fr.findIndex((f, i) => i > a && f[2] === 0) : -1;
const out = { label, W, H, throttle, dpr, base, loadMs, clickAtMs: clickAt };
if (a >= 0 && b >= 0) {
  const wall = (fr[b][0] - fr[a][0]) / 1000; const gameLaunch = fr[a][2] - fr[b][2];
  // game clock only advances in non-armory-active; use launchClock decrease as game time
  const frames = b - a; const gaps = []; for (let i = a + 1; i <= b; i++) gaps.push(fr[i][0] - fr[i - 1][0]);
  gaps.sort((x, y) => x - y);
  Object.assign(out, { launchStartAtMs: fr[a][0], launchStartLaunchClock: fr[a][2], wallSec: +wall.toFixed(2), gameSecConsumed: +gameLaunch.toFixed(2), ratio: +(gameLaunch / wall).toFixed(3), frames, avgFps: +(frames / wall).toFixed(1), medianFrameMs: +gaps[Math.floor(gaps.length / 2)].toFixed(1), p95FrameMs: +gaps[Math.floor(gaps.length * .95)].toFixed(1), maxFrameMs: +gaps.at(-1).toFixed(1), msFromBeginClickToLaunchStart: +(fr[a][0] - clickAt).toFixed(0) });
  // game-clock vs wall over the 10s AFTER launch
} else out.error = 'launch not observed';
out.dom = rec.dom || [];
out.console = consoleMsgs.filter(m => !['log', 'debug'].includes(m.type)).map(m => m.type + ': ' + m.text.slice(0, 160));
console.log(JSON.stringify(out));
fs.mkdirSync('/workspace/pw/logs14', { recursive: true }); fs.writeFileSync(`/workspace/pw/logs14/open-${label}.json`, JSON.stringify({ out, frames: rec.frames.slice(0, 4000) }));
await browser.close();
