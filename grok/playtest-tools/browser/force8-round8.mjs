import { open } from './common.mjs';
import fs from 'fs';
const [,, W='1280', H='800', pathArg='flight'] = process.argv; const out = `/workspace/pw/out8-force-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
await page.evaluate(() => { const g = window.__game; const T0 = performance.now(); window.__now = () => (performance.now() - T0) / 1000;
  window.__bolts = []; const seenB = new WeakSet(); const pollB = () => { for (const b of g.bolts) if (!seenB.has(b)) { seenB.add(b); window.__bolts.push({ t: window.__now(), wm: !!b.fromWingman, vx: b.vx }); } requestAnimationFrame(pollB); }; requestAnimationFrame(pollB);
  window.__series = []; setInterval(() => window.__series.push({ t: +window.__now().toFixed(2), clock: +g.chainPayoffClock.toFixed(2), flash: +g.payoffFlash.toFixed(2), mult: g.chain.mult, count: g.chain.count }), 50);
  setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30); });
await page.waitForTimeout(3000);
const snap = async n => { await page.screenshot({ path: `${out}/${n}.png` }); };
const kill = () => page.evaluate(() => { const g = window.__game; g.chainKillScore(100); return { mult: g.chain.mult, count: g.chain.count, t: window.__now() }; });
const T = {};
// climb 1
let r; let shotFlash = false;
for (let k = 0; k < 60; k++) { r = await kill(); if (r.count >= 27 && !T.reach1) { T.reach1 = r.t; await page.waitForTimeout(120); await snap('payoff-flash-x10'); } if (T.reach1) break; await page.waitForTimeout(220); }
// keep killing at x10 for 8 s every 250ms (must NOT refresh)
const hold0 = Date.now(); let shotMid = false;
while (Date.now() - hold0 < 8000) { await kill(); await page.waitForTimeout(250); if (!shotMid && Date.now() - hold0 > 2500) { shotMid = true; await snap('payoff-active-2s5'); } }
// let chain break
await page.waitForTimeout(3500); await snap('after-break-1');
T.breakMult = (await page.evaluate(() => window.__game.chain.mult));
// climb 2 (re-arm)
await page.waitForTimeout(1500);
for (let k = 0; k < 60; k++) { r = await kill(); if (r.count >= 27 && !T.reach2) { T.reach2 = r.t; await page.waitForTimeout(120); await snap('payoff-rearm-x10'); } if (T.reach2) break; await page.waitForTimeout(220); }
await page.waitForTimeout(6500);
const series = await page.evaluate(() => window.__series), bolts = await page.evaluate(() => window.__bolts);
// volley sizes of player bolts in time windows
const pb = bolts.filter(b => !b.wm); const vols = []; for (const b of pb) { const last = vols[vols.length - 1]; if (last && b.t - last.t < 0.012) last.n++; else vols.push({ t: b.t, n: 1 }); }
const inPay = (v) => series.some(s => s.clock > 0 && Math.abs(s.t - v.t) < 0.06);
const stat = (arr) => arr.length ? { n: arr.length, mean: +(arr.reduce((a, v) => a + v.n, 0) / arr.length).toFixed(2), min: Math.min(...arr.map(v => v.n)), max: Math.max(...arr.map(v => v.n)) } : null;
// payoff windows from series
const wins = []; let cur = null; for (const s of series) { if (s.clock > 0 && !cur) cur = { start: s.t }; if (s.clock <= 0 && cur) { cur.end = s.t; cur.dur = +(cur.end - cur.start).toFixed(2); wins.push(cur); cur = null; } }
// re-fire detection: clock increased while >0
const refresh = []; for (let i = 1; i < series.length; i++) if (series[i].clock > series[i - 1].clock + 0.01 && series[i - 1].clock > 0) refresh.push(series[i].t);
const res = { T, windows: wins, refreshesWhileActive: refresh, volleysInPayoff: stat(vols.filter(inPay)), volleysOutside: stat(vols.filter(v => !inPay(v))), maxClock: Math.max(...series.map(s => s.clock)), flashMax: Math.max(...series.map(s => s.flash)) };
console.log(JSON.stringify(res)); fs.writeFileSync(`${out}/result.json`, JSON.stringify({ res, series }, null, 0));
console.log('console warn/err', consoleMsgs.filter(m => ['warning','error','pageerror'].includes(m.type)).length);
await browser.close();
