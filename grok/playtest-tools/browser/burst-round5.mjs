import { open } from './common.mjs';
const { browser, page } = await open({ w: 1280, h: 800 });
await page.evaluate(() => { const g = window.__game; setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); }, 30); });
await page.waitForFunction(() => window.__game.drones.length >= 3 && window.__game.runClock > 6, null, { timeout: 60000 });
await page.evaluate(() => { const g = window.__game; g.wingman.burst = 3.5; g.player.x = g.w * 0.7; });
for (let i = 0; i < 8; i++) { await page.waitForTimeout(200);
  const c = await page.evaluate(() => { const g = window.__game; const wb = g.bolts.filter(b => Math.abs(b.x - g.wingman.body.x) < 80).length; return { x: g.wingman.body.x, y: g.wingman.body.y, wb, burst: +g.wingman.burst.toFixed(2) }; });
  console.log(i, JSON.stringify(c));
  await page.screenshot({ path: `/workspace/pw/burst-${i}.png` }); }
await browser.close();
