import { open } from './common.mjs';
const rck = process.argv[2] === 'on'; const N = +(process.argv[3] || 6);
const { browser, page } = await open();
const out = [];
for (let i = 0; i < N; i++) {
  const r = await page.evaluate((rck) => new Promise(res => {
    const g = window.__game; g.wingmanEnabled = rck; g.reset(); g.player.x = g.w / 2; g.player.y = g.playerLane().bottom - 40;
    const t0 = performance.now(); const hs = new WeakSet(); let firstShot = null, graceShots = 0, lineT = null, hits = []; let lastHp = g.player.hp; const x0 = g.player.x;
    const iv = setInterval(() => {
      const t = (performance.now() - t0) / 1000; g.player.x = x0;
      for (const s of g.hostileShots) if (!hs.has(s)) { hs.add(s); if (firstShot === null) firstShot = +g.runClock.toFixed(2); if (g.runClock < 18) graceShots++; }
      if (lineT === null && g.dialogue.some(e => /Guns are live/.test(e.text))) lineT = +g.runClock.toFixed(2);
      if (g.player.hp < lastHp) { hits.push(+g.runClock.toFixed(1)); lastHp = g.player.hp; }
      if (g.mode !== 'play' || t > 70) { clearInterval(iv); res({ runClockAtDeath: +g.runClock.toFixed(1), wall: +t.toFixed(1), mode: g.mode, score: g.score, firstHostileShotAtRunClock: firstShot, graceShots, gunsLiveLineAtRunClock: lineT, hits, wave: g.wave }); }
    }, 50);
  }), rck);
  out.push(r);
}
console.log(JSON.stringify({ rck, runs: out }));
await browser.close();
