import { open } from './common.mjs';
import fs from 'fs';
const [,, W='390', H='844'] = process.argv; const out = `/workspace/pw/out6-force-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
await page.evaluate(() => { const g = window.__game; window.__lines = []; const T0 = performance.now(); const orig = g.setDialogue.bind(g); g.setDialogue = (s, t, p = 0) => { const cur = g.dialogue.find(e => e.speaker === s); window.__lines.push({ at: +((performance.now()-T0)/1000).toFixed(2), s, text: t, p, cur: cur ? cur.text.slice(0, 22) : null, age: cur ? +cur.age.toFixed(2) : null }); return orig(s, t, p); };
  setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30); });
await page.waitForTimeout(4000);
const snap = async n => { await page.screenshot({ path: `${out}/${n}.png` }); };
const done = new Set(); const res = [];
for (let k = 1; k <= 140; k++) {
  const r = await page.evaluate(() => { const g = window.__game; g.chainKillScore(100); return { mult: g.chain.mult, count: g.chain.count, boss: g.boss?.state ?? null, lines: g.dialogue.length }; });
  res.push(r);
  for (const [tag, cond] of [['x3', r.count === 6], ['x5', r.count === 12], ['x8', r.count === 21], ['x10', r.count === 27], ['boss-intro-chain', r.boss === 'intro' && r.mult >= 2], ['two-lines-chain', r.lines >= 2 && r.mult >= 3]]) {
    if (cond && !done.has(tag)) { done.add(tag); await page.waitForTimeout(450); await snap(`chain-${tag}-x${r.mult}`); }
  }
  await page.waitForTimeout(220);
  if (done.has('x10') && done.has('boss-intro-chain') && k > 40) break;
}
await page.waitForTimeout(3500);
await snap('after-break');
console.log(JSON.stringify({ shots: [...done], lines: await page.evaluate(() => window.__lines) }));
console.log('console warn/err', consoleMsgs.filter(m => ['warning','error','pageerror'].includes(m.type)).length);
await browser.close();
