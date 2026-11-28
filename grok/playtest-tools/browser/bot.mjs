import { open } from './common.mjs';
import fs from 'fs';
const [,, scenario='cruise', seconds='240', W='1280', H='800'] = process.argv;
const outDir = `/workspace/pw/out-${scenario}-${W}x${H}`; fs.mkdirSync(outDir, { recursive: true });
const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
await page.evaluate(({ scenario }) => {
  const g = window.__game; const T0 = performance.now(); const now = () => +((performance.now() - T0) / 1000).toFixed(2);
  const L = window.__log = { events: [], samples: [], dialogue: [], shots: [], cfg: { scenario } };
  const ev = (type, data = {}) => { const e = { t: now(), type, wave: g.wave, score: g.score, mode: g.mode, hp: g.player.hp, ...data }; L.events.push(e); if (data.shot) L.shots.push(e); };
  window.__ev = ev;
  let held = new Set();
  const key = (k, down) => { if (down === held.has(k)) return; down ? held.add(k) : held.delete(k); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code: k })); };
  const seen = new WeakSet(); let whales = 0; let lastStrat = null, lastMode = null, lastWm = 'none', bossOn = false, lastWave = g.wave;
  const live = new Map(); let lastSig = '', sameSince = performance.now(), frozenReported = false, invulnOff = false;
  L.state = { whales: 0 };
  window.__invulnOff = () => { invulnOff = true; ev('invuln_off'); };
  const tick = () => {
    try {
      const t = now();
      // --- test-only cheats (page-side injection, not a branch change) ---
      if (g.mode === 'play' && !invulnOff) {
        if (scenario === 'hurt') { g.player.hp = 1; }
        g.playerHitClock = Math.max(g.playerHitClock, 0.05);
      }
      // --- logging ---
      if (g.mode !== lastMode) { ev('mode', { to: g.mode, from: lastMode, shot: ['results', 'victory'].includes(g.mode) }); lastMode = g.mode; }
      if (g.wave !== lastWave) { ev('wave', { from: lastWave, to: g.wave }); lastWave = g.wave; }
      const strat = g.rckDirector.strategy; if (strat !== lastStrat) { ev('strategy', { to: strat, decisions: g.rckDirector.decisions }); lastStrat = strat; }
      const wm = g.wingman ? g.wingman.mode : (g.wingmanDown ? 'ejected' : 'none');
      if (wm !== lastWm) { ev('wingman', { to: wm, whp: g.wingman?.body.hp, shot: wm === 'ejected' || wm === 'evade' }); lastWm = wm; }
      const b = !!(g.boss && g.boss.state === 'fight'); if (b !== bossOn) { ev(b ? 'boss_start' : 'boss_end', { boss: g.boss?.bossKey, shot: true }); bossOn = b; }
      for (const d of g.drones) if (!seen.has(d)) { seen.add(d); if (d.enemyKey === 'whale_scout') { whales++; L.state.whales = whales; ev('whale', { n: whales, shot: whales <= 2 }); } }
      const cur = new Set();
      for (const e of g.dialogue) { const id = e.speaker + '|' + e.text; cur.add(id); if (!live.has(id)) { live.set(id, t); ev('line', { speaker: e.speaker, text: e.text, lines: g.dialogue.length, shot: g.dialogue.length > 1 }); } }
      for (const [id, start] of live) if (!cur.has(id)) { live.delete(id); const [speaker, text] = id.split('|'); L.dialogue.push({ start, end: t, dur: +(t - start).toFixed(2), speaker, text, wave: g.wave }); }
      if (g.upgradeOffer.length && !L.offerAt) { L.offerAt = t; ev('levelup', { offer: [...g.upgradeOffer] }); }
      if (!g.upgradeOffer.length) L.offerAt = null;
      // freeze detection: playing, not paused, no offer, no launch; world hash unchanged for 2 s
      const sig = g.drones.map(d => d.x.toFixed(1) + d.y.toFixed(1)).join() + g.hostileShots.length + g.score + g.bolts.map(b => b.y.toFixed(0)).join();
      if (sig !== lastSig) { lastSig = sig; sameSince = performance.now(); frozenReported = false; }
      else if (g.mode === 'play' && !g.paused && !g.upgradeOffer.length && performance.now() - sameSince > 2000 && !frozenReported) { frozenReported = true; ev('FREEZE', { launch: g.launchClock, boss: g.boss?.state, shot: true }); }
      if (Math.floor(t * 2) !== L._s) { L._s = Math.floor(t * 2); L.samples.push({ t, wave: g.wave, score: g.score, mode: g.mode, hp: g.player.hp, strat, wm, whp: g.wingman?.body.hp, wx: g.wingman ? Math.round(g.wingman.body.x - g.player.x) : null, wy: g.wingman ? Math.round(g.wingman.body.y - g.player.y) : null, drones: g.drones.length, shots: g.hostileShots.length, boss: g.boss?.state ?? null, cadence: g.directorCadence, lvl: g.xpLevel }); }
      // --- pilot ---
      if (g.mode === 'play' && !g.upgradeOffer.length) {
        const p = g.player; const lane = g.playerLane();
        let tx, ty = lane.bottom - 40;
        if (scenario === 'camp') { tx = g.w * 0.3; }
        else {
          const tgt = g.boss && g.boss.state === 'fight' ? g.boss : g.drones.reduce((lo, d) => (lo === null || d.y > lo.y ? d : lo), null);
          tx = tgt ? tgt.x : g.w / 2;
          // dodge: score candidate x positions by danger
          let best = tx, bestScore = Infinity;
          for (let dx = -240; dx <= 240; dx += 24) {
            const cx = Math.max(30, Math.min(g.w - 30, p.x + dx)); let danger = Math.abs(cx - tx) * 0.02 + Math.abs(dx) * 0.005;
            for (const s of g.hostileShots) { for (let k = 0; k <= 6; k++) { const tt = k * 0.12; const sx = s.x + (s.vx || 0) * tt, sy = s.y + (s.vy || 0) * tt; if (Math.abs(sx - cx) < 34 && Math.abs(sy - ty) < 40) danger += 10 - k; } }
            for (const d of g.drones) if (Math.abs(d.x - cx) < 46 && d.y > ty - 260 && d.y < ty + 30) danger += 6;
            if (danger < bestScore) { bestScore = danger; best = cx; }
          }
          tx = best;
          const near = g.hostileShots.filter(s => Math.hypot(s.x - p.x, s.y - p.y) < 90).length;
          if (near >= 3 && g.bombs > 0 && Math.random() < 0.05) { key('b', true); key('b', false); ev('bomb'); }
          if (g.special >= 100 && g.drones.length >= 4) { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' })); }
        }
        key('ArrowLeft', tx < p.x - 8); key('ArrowRight', tx > p.x + 8);
        key('ArrowUp', ty < p.y - 8); key('ArrowDown', ty > p.y + 8);
      } else { for (const k of [...held]) key(k, false); }
    } catch (err) { (window.__log.errors ||= []).push(String(err.stack || err)); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, { scenario });
const T = +seconds * 1000, start = Date.now(); let shotN = 0, nextEvent = 0; let restartedAt = null; let resultsSeen = 0;
const snap = async (name) => { const f = `${outDir}/${String(++shotN).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: f }); return f; };
await snap('start');
let invulnOffDone = false;
while (Date.now() - start < T) {
  await page.waitForTimeout(200);
  const st = await page.evaluate((from) => { const g = window.__game; const L = window.__log; const offer = g.upgradeOffer.length && g.upgradeArmClock <= 0 ? (() => { const c = g.upgradeCards()[0]; const r = g.canvas.getBoundingClientRect(); return { x: r.left + (c.rect.x + c.rect.w / 2) * r.width / g.w, y: r.top + (c.rect.y + c.rect.h / 2) * r.height / g.h, kind: c.kind }; })() : null; return { mode: g.mode, offer, newEvents: L.events.slice(from), n: L.events.length }; }, nextEvent);
  nextEvent = st.n;
  for (const e of st.newEvents) if (e.shot) await snap(`${e.type}${e.to ? '-' + e.to : ''}-w${e.wave}`);
  if (st.offer) { await page.mouse.click(st.offer.x, st.offer.y); await page.evaluate((k) => window.__ev('picked', { kind: k }), st.offer.kind); }
  // camp scenario: drop invulnerability at 60% of the run to test death/game over/restart
  if (!invulnOffDone && Date.now() - start > T * 0.6 && scenario === 'camp') { invulnOffDone = true; await page.evaluate(() => window.__invulnOff()); }
  if (st.mode === 'results' || st.mode === 'victory') {
    resultsSeen++;
    if (resultsSeen === 10) { await snap('results'); await page.keyboard.press('Enter'); restartedAt = Date.now(); await page.evaluate(() => window.__ev('restart_pressed')); }
  } else resultsSeen = 0;
}
await snap('end');
const log = await page.evaluate(() => window.__log);
log.console = consoleMsgs;
fs.writeFileSync(`${outDir}/log.json`, JSON.stringify(log, null, 1));
console.log('done', scenario, 'events', log.events.length, 'errors', (log.errors || []).length, 'console', consoleMsgs.filter(m => m.type !== 'log' && m.type !== 'debug').length);
await browser.close();
