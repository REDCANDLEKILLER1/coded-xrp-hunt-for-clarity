import { open } from './common.mjs';
import fs from 'fs';
const [,, W='1280', H='800'] = process.argv; const out = `/workspace/pw/out5-force-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
await page.evaluate(() => { const g = window.__game; window.__lines = []; const T0 = performance.now(); const orig = g.setDialogue.bind(g); g.setDialogue = (s, t, p = 0) => { window.__lines.push({ t: +((performance.now()-T0)/1000).toFixed(2), s, t, p }); return orig(s, t, p); };
  setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30); });
await page.waitForTimeout(4000);
const snap = async n => { await page.screenshot({ path: `${out}/${n}.png` }); };
const res = [];
for (let k = 1; k <= 30; k++) {
  const r = await page.evaluate(() => { const g = window.__game; g.chainKillScore(100); return { mult: g.chain.mult, count: g.chain.count }; });
  res.push(r);
  if ([6, 12, 21, 27].includes(r.count)) { await page.waitForTimeout(500); await snap(`chain-count${r.count}-x${r.mult}`); }
  await page.waitForTimeout(250);
}
await page.waitForTimeout(1200);
await snap('chain-x10-decay-bar-draining');
await page.waitForTimeout(4000);
await snap('after-break-gloat');
const lines = await page.evaluate(() => window.__lines);
console.log(JSON.stringify({ lines, final: res.at(-1) }, null, 0));
console.log('console warn/err', consoleMsgs.filter(m => ['warning','error','pageerror'].includes(m.type)).length);
await browser.close();
