import { openD, STATUS } from './commonD.mjs'; import fs from 'fs';
const TAG = process.env.TAG || 'tour2'; const OUT = `/workspace/pwdeck/out-${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const MOBILE = process.env.MOBILE === '1';
const W = +(process.env.W || (MOBILE ? 844 : 1280)), H = +(process.env.H || (MOBILE ? 390 : 800));
const URL = 'http://127.0.0.1:5191' + (process.env.QUERY || '/?review=walkthrough');
const { browser, page, consoleMsgs, net } = await openD({ w: W, h: H, mobile: MOBILE, url: URL, throttle: +(process.env.THROTTLE || 0), hookGame: false });
const log = { url: URL, vp: [W, H], mobile: MOBILE, throttle: +(process.env.THROTTLE || 0), legs: [], rides: [], events: [] };
const save = () => fs.writeFileSync(`${OUT}/tour.json`, JSON.stringify(log, null, 1));
const t0 = Date.now();
await page.waitForFunction(() => window.__boarding, null, { timeout: 120000 }).catch(() => {});
log.loadMs = Date.now() - t0;
await page.evaluate(() => { const F = window.__fps = { frames: [] }; const tick = (t) => { F.frames.push(t); if (F.frames.length > 400) F.frames.shift(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
const fps = () => page.evaluate(() => { const f = window.__fps.frames; if (f.length < 5) return null; const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]); d.sort((a, b) => a - b); return { fps: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p95ms: +d[Math.floor(d.length * .95)].toFixed(1), maxms: +d.at(-1).toFixed(1) }; });
let n = 0;
const snap = async (name) => { n++; const f = `${String(n).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: `${OUT}/${f}`, timeout: 60000 }).catch(() => {}); log.events.push({ shot: f }); save(); };
const st = async () => { const s = await page.evaluate(STATUS); const e = await page.evaluate(() => { const p = document.querySelector('.boarding-elevator'); const btns = p ? [...p.querySelectorAll('button')].map(b => ({ t: b.textContent.trim(), vis: !p.hidden && b.offsetParent !== null })) : null; const dlg = document.querySelector('.boarding-dialogue'); return { elevator: btns, dlg: dlg && !dlg.hidden ? dlg.innerText.replace(/\s+/g, ' ').slice(0, 300) : null }; }); return { ...s, ...e }; };
const held = new Set();
const setKey = async (k, on) => { if (on && !held.has(k)) { held.add(k); await page.keyboard.down(k); } if (!on && held.has(k)) { held.delete(k); await page.keyboard.up(k); } };
async function walkTo(tx, tz, label, maxMs = 90000, viaX = null) {
  const start = Date.now(); const path = [];
  while (Date.now() - start < maxMs) {
    const s = await st();
    const [x, , z] = s.hero;
    // route: if viaX given and far in z from target, go to (viaX, z-target?) simple: waypoint on spine
    let gx = tx, gz = tz;
    if (viaX !== null && Math.abs(x - viaX) > 0.6 && Math.abs(z - tz) > 0.6) gx = viaX;
    const dx = gx - x, dz = gz - z;
    const near = Math.hypot(tx - x, tz - z) < 0.8;
    path.push([+x.toFixed(1), +z.toFixed(1), s.deck, s.vesselRoom]);
    if (near) break;
    await setKey('KeyW', dz > 0.4); await setKey('KeyS', dz < -0.4);
    await setKey('KeyD', dx > 0.4); await setKey('KeyA', dx < -0.4);
    await page.waitForTimeout(150);
  }
  for (const k of [...held]) await setKey(k, false);
  const s = await st();
  const leg = { label, target: [tx, tz], end: s.hero, deck: s.deck, vesselRoom: s.vesselRoom, secs: +((Date.now() - start) / 1000).toFixed(1), reached: Math.hypot(tx - s.hero[0], tz - s.hero[2]) < 1.5, fps: await fps(), elevator: s.elevator, ui: s.ui, hud: (s.dom.match(/DECK \d · [^·]+· FREE ROAM \/ NO COMBAT|\d\d · [^·]+· FREE ROAM \/ NO COMBAT/) || [''])[0], path: path.filter((_, i) => i % 8 === 0) };
  log.legs.push(leg); save(); console.log(JSON.stringify([label, leg.end, leg.deck, leg.vesselRoom, leg.secs, leg.reached, leg.fps?.fps, JSON.stringify(leg.elevator), leg.hud]));
  return leg;
}
async function ride(deck, label) {
  const b = page.getByRole('button', { name: new RegExp(`elevator to deck ${deck + 1}`, 'i') });
  const vis = await b.isVisible().catch(() => false);
  const before = await st();
  if (vis) { const r = await page.evaluate((d) => { const p = document.querySelector('.boarding-elevator'); const btn = p && [...p.querySelectorAll('button')].find(x => x.textContent.trim() === `DECK ${d + 1}`); if (!btn) return 'no-btn'; btn.click(); return 'clicked'; }, deck); log.events.push({ rideDom: r }); await page.waitForTimeout(2500); }
  const after = await st();
  log.rides.push({ label, visible: vis, before: { deck: before.deck, room: before.vesselRoom, hero: before.hero }, after: { deck: after.deck, room: after.vesselRoom, hero: after.hero, elevator: after.elevator, hud: after.dom.slice(0, 200) } });
  save(); console.log('RIDE', label, 'visible', vis, 'deck', before.deck, '->', after.deck, after.vesselRoom, JSON.stringify(after.hero));
}
await page.waitForTimeout(3000);
log.arrival = await st(); log.fpsIdle = await fps(); await snap('arrival-hangar');
await walkTo(0, -25, 'hangar-spine-north'); await snap('hangar-north-door');
await walkTo(0, -14, 'security'); await snap('security');
await walkTo(0, 0, 'atrium'); await snap('atrium');
await walkTo(0, 27, 'core'); await snap('core');
await walkTo(0, 40, 'elevator-lobby-d1'); await snap('elevator-lobby-d1');
await ride(1, 'ride-to-deck2'); await snap('deck2-lobby');
await walkTo(0, 27, 'd2-rck-core'); await snap('d2-rck-core');
await walkTo(0, 0, 'd2-atrium'); await snap('d2-atrium');
await walkTo(-18, 0, 'd2-medbay', 60000, 0); await snap('d2-medbay');
await walkTo(0, 0, 'd2-back-atrium', 60000, 0);
await walkTo(0, 40, 'd2-back-lobby'); await snap('d2-lobby-return');
await ride(2, 'ride-to-deck3'); await snap('deck3-lobby');
await walkTo(0, 15, 'd3-bridge'); await snap('d3-bridge');
await walkTo(0, 40, 'd3-back-lobby');
// deck map pages
const mb = page.getByRole('button', { name: 'DECK MAP', exact: true });
if (await mb.isVisible().catch(() => false)) { await mb.click(); await page.waitForTimeout(1500); await snap('deck-map');
  for (const d of ['DECK 2', 'DECK 1']) { const t = page.getByRole('button', { name: d, exact: true }); if (await t.count() && await t.first().isVisible().catch(() => false)) { await t.first().click().catch(() => {}); await page.waitForTimeout(1200); await snap('map-' + d.replace(' ', '')); } }
  const c = page.getByRole('button', { name: /CLOSE/ }); if (await c.count()) await c.first().click().catch(() => {});
}
log.end = await st();
log.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 250));
log.net = net; save();
await browser.close();
