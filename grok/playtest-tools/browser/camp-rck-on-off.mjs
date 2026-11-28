import { open } from './common.mjs';
const res = {};
for (const rck of [true, false]) {
  res[rck] = [];
  const { browser, page } = await open();
  for (let i = 0; i < 4; i++) {
    await page.evaluate((rck) => { const g = window.__game; g.wingmanEnabled = rck; g.reset(); g.player.x = g.w * 0.3; window.__t0 = performance.now(); }, rck);
    const t = await page.evaluate(() => new Promise(res => { const iv = setInterval(() => { const g = window.__game; g.player.x = g.w * 0.3; if (g.mode !== 'play' || performance.now() - window.__t0 > 45000) { clearInterval(iv); res({ s: +((performance.now() - window.__t0) / 1000).toFixed(1), mode: g.mode, score: g.score, wave: g.wave }); } }, 50); }));
    res[rck].push(t);
  }
  await browser.close();
}
console.log(JSON.stringify(res));
