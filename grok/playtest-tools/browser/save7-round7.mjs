import { open } from './common.mjs';
import fs from 'fs';
const [,, W='1280', H='800'] = process.argv; const out = `/workspace/pw/out7-save-${W}x${H}`; fs.mkdirSync(out, { recursive: true });
const { browser, page, consoleMsgs } = await open({ w: +W, h: +H, mobile: +W < 600 });
await page.evaluate(() => { const g = window.__game; const T0 = performance.now(); window.__now = () => +((performance.now() - T0) / 1000).toFixed(2);
  window.__say = []; const os = g.sayWingman.bind(g); g.sayWingman = (t, p = 0) => { window.__say.push({ t: window.__now(), text: t, p }); return os(t, p); };
  const SAVED = ['You watch my back too. Noted — and returned.', 'That one was on me. Thanks, pilot. My turn.', 'Saved by my own wingman. The fleet will hear of this.'];
  window.__isSaved = (x) => SAVED.includes(x);
  setInterval(() => { if (g.mode === 'play') g.playerHitClock = Math.max(g.playerHitClock, 0.05); if (g.upgradeOffer.length) g.applyUpgrade(g.upgradeOffer[0]); if (g.wingman) g.wingman.body.hp = Math.max(g.wingman.body.hp, 3); }, 30);
  window.__stage = (byWingman) => {
    const wm = g.wingman; if (!wm || wm.mode === 'ejected') return { err: 'no wingman' };
    const live = g.drones.filter(d => (d.hp ?? 0) > 0 && d.stance !== 'fleeing'); if (live.length < 2) return { err: 'drones<2' };
    g.wingmanHitClock = 0; const wb = wm.body;
    g.hostileShots.push({ x: wb.x, y: wb.y, w: 10, h: 10, vx: 0, vy: 0, life: 1, damage: 0.05, color: '#ff3355', projectileKey: 'enemy_red_bullet' });
    return { ok: true };
  };
  window.__kill = (byWingman) => {
    const T = g.wingmanThreat; if (!T) return { err: 'no threat tagged' };
    T.hp = 1; T.x = Math.min(Math.max(T.x, 40), g.w - 40);
    const before = { say: window.__say.length, clock: g.saveComboClock, burst: g.wingman.burst, hits: window.__say.length };
    g.bolts.push({ x: T.x, y: T.y, w: 14, h: 14, vx: 0, vy: 0, damage: 5, fromWingman: byWingman, projectileKey: g.currentWeapon().projectileKey, pierce: 0, hitTargets: new Set() });
    return { tagged: true, before };
  };
  window.__state = () => ({ clock: +g.saveComboClock.toFixed(2), burst: +(g.wingman?.burst ?? 0).toFixed(2), threat: !!g.wingmanThreat, says: window.__say.slice(), t: window.__now() });
});
await page.waitForTimeout(6000);
const snap = async n => { await page.screenshot({ path: `${out}/${n}.png` }); };
const log = [];
async function attempt(label, byWingman) {
  for (let k = 0; k < 40; k++) {
    const s = await page.evaluate(() => window.__stage()); if (s.err) { await page.waitForTimeout(500); continue; }
    await page.waitForTimeout(120); // let the hit register
    const pre = await page.evaluate(() => window.__state());
    const kr = await page.evaluate((w) => window.__kill(w), byWingman); if (kr.err) { await page.waitForTimeout(300); continue; }
    await page.waitForTimeout(150);
    const post = await page.evaluate(() => window.__state());
    const newSays = post.says.slice(pre.says.length).filter(x => x.p === 1 || true);
    const saved = newSays.filter(x => ['You watch my back too. Noted — and returned.', 'That one was on me. Thanks, pilot. My turn.', 'Saved by my own wingman. The fleet will hear of this.'].includes(x.text));
    const rec = { label, byWingman, preClock: pre.clock, postClock: post.clock, preBurst: pre.burst, postBurst: post.burst, savedLines: saved.map(x => x.text), t: post.t };
    log.push(rec); console.log(JSON.stringify(rec)); return rec;
  }
  log.push({ label, err: 'could not stage' }); return null;
}
const a = await attempt('S1 player kill of tagged threat', false); if (a?.savedLines?.length) { await page.waitForTimeout(600); await snap('save-line'); }
await page.waitForTimeout(1200);
await attempt('S3a second player save inside 8 s (expect none)', false);
await page.waitForTimeout(1500);
await attempt('S2 WINGMAN kill of the tagged threat (expect none)', true);
// wait out the rate limit
await page.waitForTimeout(8500);
const c = await attempt('S3b player save after 8 s (expect pays)', false);
// negative: wingman kill with clock clear
await page.waitForTimeout(8500);
await attempt('S2b wingman kill, clock clear (expect none)', true);
fs.writeFileSync(`${out}/result.json`, JSON.stringify(log, null, 1));
console.log('console warn/err', consoleMsgs.filter(m => ['warning','error','pageerror'].includes(m.type)).length);
await browser.close();
