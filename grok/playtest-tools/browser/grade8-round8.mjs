import { open } from './common.mjs';
import fs from 'fs';
const [,, W='390', H='844'] = process.argv; const out = `/workspace/pw/out8-grade-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:5173'; const res = [];
const note = (k, v) => { res.push({ k, v }); console.log(k, JSON.stringify(v)); };
{
  const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600, url: BASE + '/' });
  await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) { await b.first().click(); await page.waitForTimeout(500); } }
  await page.evaluate(() => { const g = window.__game; setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30);
    window.__tapAge = []; window.addEventListener('pointerup', () => { window.__tapAge.push(performance.now() - (window.__t0 || 0)); }, true); });
  await page.waitForTimeout(8000);
  const vp = page.viewportSize();
  for (const delay of [50, 200, 350, 500]) {
    await page.evaluate(() => { const g = window.__game; g.actStats = { kills: 5, hits: 0, bestMult: 2, wingmanLost: false }; window.__t0 = performance.now(); window.__tapAge.length = 0; g.completeMissionFlightAct(); });
    await page.waitForTimeout(delay);
    await page.mouse.click(vp.width / 2, vp.height * 0.7);
    await page.waitForTimeout(100);
    const st = await page.evaluate(() => { const g = window.__game; return { cardUp: !!g.actGrade, age: window.__tapAge.map(v => Math.round(v)), clockLeft: g.actGrade ? +g.actGrade.clock.toFixed(2) : null }; });
    note(`tap @~${delay}ms`, { ...st, dismissed: !st.cardUp });
    if (st.cardUp) { // second tap later must work
      await page.waitForTimeout(500); await page.mouse.click(vp.width / 2, vp.height * 0.7); await page.waitForTimeout(150);
      note(`  follow-up tap @+0.5s after ignored tap`, { cardUp: await page.evaluate(() => !!window.__game.actGrade) });
    }
    await page.waitForTimeout(7000);
    for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) { await b.first().click(); await page.waitForTimeout(400); } }
  }
  // tap flurry spam during first 0.4 s: must neither dismiss early nor wedge
  await page.evaluate(() => { const g = window.__game; g.actStats = { kills: 5, hits: 0, bestMult: 2, wingmanLost: false }; g.completeMissionFlightAct(); });
  for (let i = 0; i < 6; i++) { await page.mouse.click(vp.width / 2, vp.height * 0.7); await page.waitForTimeout(40); }
  const fl = await page.evaluate(() => ({ cardUp: !!window.__game.actGrade, clock: window.__game.actGrade?.clock })); note('6 taps in ~0.3 s', fl);
  await page.waitForTimeout(4000); note('after 4 s', await page.evaluate(() => ({ cardUp: !!window.__game.actGrade, mode: window.__game.mode })));
  for (const name of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click(); }
  // GUARDIAN DOWN card (staged through the same showActGrade the guardian path uses)
  await page.evaluate(() => { const g = window.__game; g.actStats = { kills: 18, hits: 1, bestMult: 4, wingmanLost: false }; g.showActGrade(() => {}, 'GUARDIAN DOWN'); });
  await page.waitForTimeout(600); await page.screenshot({ path: `${out}/guardian-down-card.png` });
  note('guardian card', await page.evaluate(() => ({ title: window.__game.actGrade?.title, grade: window.__game.actGrade?.grade })));
  await page.waitForTimeout(3500);
  note('console warn/err', consoleMsgs.filter(m => ['warning', 'error', 'pageerror'].includes(m.type)).map(m => m.text.slice(0, 150)));
  await browser.close();
}
{
  const { browser, page } = await open({ w: +W, h: +H, mobile: +W < 600 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => { const g = window.__game; g.actStats.kills = 31; g.actStats.bestMult = 5; g.actStats.hits = 2; g.player.hp = 0; });
  await page.waitForTimeout(4000);
  const m = await page.evaluate(() => { const g = window.__game; const b = g.resultsButtons(); return { mode: g.mode, rg: g.runGrade, h: g.h, statsY: g.h * 0.52 + 16, restart: b.primary ?? b, }; });
  note('arcade game over', m);
  await page.screenshot({ path: `${out}/results-run-grade.png` });
  await browser.close();
}
fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
