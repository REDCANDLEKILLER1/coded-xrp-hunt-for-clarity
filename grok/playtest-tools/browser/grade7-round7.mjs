import { open } from './common.mjs';
import fs from 'fs';
const [,, W='390', H='844'] = process.argv; const out = `/workspace/pw/out7-grade-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:5173';
const res = [];
const note = (k, v) => { res.push({ k, v }); console.log(k, JSON.stringify(v)); };
// ---- campaign act grades
{
  const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600, url: BASE + '/' });
  await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) { await b.first().click(); await page.waitForTimeout(500); } }
  await page.evaluate(() => { const g = window.__game; window.__T0 = performance.now(); window.__t = () => +((performance.now() - window.__T0) / 1000).toFixed(2); setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30); });
  await page.waitForTimeout(8000);
  const snap = async n => page.screenshot({ path: `${out}/${n}.png` });
  const cases = [
    ['S', { kills: 40, hits: 0, bestMult: 9, wingmanLost: false }],
    ['A', { kills: 30, hits: 3, bestMult: 2, wingmanLost: false }],
    ['B', { kills: 20, hits: 6, bestMult: 2, wingmanLost: false }],
    ['C', { kills: 10, hits: 8, bestMult: 2, wingmanLost: true }],
  ];
  for (const [want, stats] of cases) {
    const pre = await page.evaluate((s) => { const g = window.__game; g.actStats = { ...s }; const act0 = g.missionDirector.currentAct?.key; g.completeMissionFlightAct(); return { act0, card: !!g.actGrade, grade: g.actGrade?.grade, mode: g.mode }; }, stats);
    await page.waitForTimeout(400); await snap(`act-grade-${want}`);
    note(`grade ${want} staged`, { ...pre, wanted: want, ok: pre.grade === want });
    // double completion while card is up must be ignored
    const dbl = await page.evaluate(() => { const g = window.__game; const c0 = g.actGrade; g.completeMissionFlightAct(); return { same: g.actGrade === c0 }; });
    note(`grade ${want} double-complete ignored`, dbl);
    if (want === 'S' || want === 'B') {
      // TAP dismissal immediately-ish
      const t0 = Date.now(); const vp = page.viewportSize(); await page.mouse.click(vp.width / 2, vp.height * 0.7);
      await page.waitForTimeout(300);
      const post = await page.evaluate(() => { const g = window.__game; return { card: !!g.actGrade, act: g.missionDirector.currentAct?.key, mode: g.mode, drones: g.drones.length }; });
      note(`grade ${want} after tap`, { ...post, actBefore: pre.act0, advanced: post.act !== pre.act0 });
    } else {
      // auto advance: measure
      const t0 = Date.now(); let gone = null; for (let i = 0; i < 80; i++) { const c = await page.evaluate(() => !!window.__game.actGrade); if (!c) { gone = (Date.now() - t0) / 1000; break; } await page.waitForTimeout(100); }
      const post = await page.evaluate(() => { const g = window.__game; return { card: !!g.actGrade, act: g.missionDirector.currentAct?.key, mode: g.mode }; });
      note(`grade ${want} auto-advance`, { seconds: gone, ...post, actBefore: pre.act0, advanced: post.act !== pre.act0 });
    }
    // after-advance liveness: world runs, player controllable
    await page.waitForTimeout(6000);
    const live = await page.evaluate(() => { const g = window.__game; return { mode: g.mode, act: g.missionDirector.currentAct?.key, drones: g.drones.length, score: g.score, brief: document.querySelectorAll('button').length }; });
    note(`liveness after ${want}`, live);
    for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) { note('modal button after advance', name); await b.first().click(); await page.waitForTimeout(500); } }
  }
  // pause during card
  const p = await page.evaluate(() => { const g = window.__game; g.actStats = { kills: 1, hits: 0, bestMult: 1, wingmanLost: false }; g.completeMissionFlightAct(); const had = !!g.actGrade; g.setPaused(true); return { had }; });
  await page.waitForTimeout(3800); const p2 = await page.evaluate(() => { const g = window.__game; const r = { cardStillUp: !!g.actGrade, paused: g.paused }; g.setPaused(false); return r; });
  note('pause during card (3.8s)', { ...p, ...p2 });
  await page.waitForTimeout(3800); note('after unpause', await page.evaluate(() => ({ card: !!window.__game.actGrade, mode: window.__game.mode })));
  // rapid taps right at show (accidental dismiss window)
  await page.evaluate(() => { const g = window.__game; g.actStats = { kills: 1, hits: 0, bestMult: 1, wingmanLost: false }; g.completeMissionFlightAct(); });
  const vp = page.viewportSize(); await page.mouse.click(vp.width / 2, vp.height * 0.7); await page.waitForTimeout(100);
  note('tap 0-100ms after card shows', await page.evaluate(() => ({ card: !!window.__game.actGrade })));
  note('console warn/err', consoleMsgs.filter(m => ['warning', 'error', 'pageerror'].includes(m.type)).map(m => m.text.slice(0, 150)));
  await browser.close();
}
// ---- arcade run grade on game over
{
  const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => { const g = window.__game; g.actStats.kills = 31; g.actStats.bestMult = 5; g.actStats.hits = 2; g.player.hp = 0; });
  await page.waitForTimeout(4000);
  const m = await page.evaluate(() => { const g = window.__game; return { mode: g.mode, rg: g.runGrade }; });
  note('arcade game over', m);
  await page.screenshot({ path: `${out}/arcade-run-grade.png` });
  await browser.close();
}
fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
