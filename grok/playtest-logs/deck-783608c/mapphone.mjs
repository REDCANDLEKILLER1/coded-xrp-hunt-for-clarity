import { openD, STATUS } from './commonD.mjs'; import fs from 'fs';
const TAG = process.env.TAG || 'map-phone'; const OUT = `/workspace/pwdeck/out-${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const MOBILE = process.env.MOBILE === '1';
const W = +(process.env.W || (MOBILE ? 844 : 1280)), H = +(process.env.H || (MOBILE ? 390 : 800));
const { browser, page, consoleMsgs, net } = await openD({ w: W, h: H, mobile: MOBILE, url: 'http://127.0.0.1:5191/?review=walkthrough', throttle: +(process.env.THROTTLE || 0), hookGame: false });
const log = { vp: [W, H], mobile: MOBILE, throttle: +(process.env.THROTTLE || 0), steps: [] };
const t0 = Date.now();
await page.waitForFunction(() => window.__boarding, null, { timeout: 120000 }).catch(() => {});
log.loadMs = Date.now() - t0;
await page.evaluate(() => { const F = window.__fps = { frames: [] }; const tick = (t) => { F.frames.push(t); if (F.frames.length > 400) F.frames.shift(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
const fps = () => page.evaluate(() => { const f = window.__fps.frames; if (f.length < 5) return null; const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]); d.sort((a, b) => a - b); return { fps: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p95ms: +d[Math.floor(d.length * .95)].toFixed(1), maxms: +d.at(-1).toFixed(1) }; });
let n = 0;
const snap = async (name) => { n++; const f = `${String(n).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: `${OUT}/${f}`, timeout: 90000 }).catch(() => {}); return f; };
await page.waitForTimeout(4000);
log.arrival = { ...(await page.evaluate(STATUS)), fps: await fps(), shot: await snap('arrival') };
// move a bit: drag on floor (touch or mouse)
if (MOBILE) { const c = await page.context().newCDPSession(page); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: W * 0.5, y: H * 0.55 }] }); await page.waitForTimeout(300); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: W * 0.5, y: H * 0.3 }] }); await page.waitForTimeout(4000); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
else { await page.mouse.move(W * 0.5, H * 0.55); await page.mouse.down(); await page.mouse.move(W * 0.5, H * 0.3, { steps: 5 }); await page.waitForTimeout(4000); await page.mouse.up(); }
await page.waitForTimeout(800);
log.afterDrag = { ...(await page.evaluate(STATUS)), fps: await fps(), shot: await snap('after-floor-drag') };
// deck map
const mb = page.getByRole('button', { name: 'DECK MAP', exact: true });
log.mapBtn = await mb.isVisible().catch(() => false);
if (log.mapBtn) { await mb.click(); await page.waitForTimeout(1500); }
log.map1 = { shot: await snap('deck-map-d1'), dom: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 700)) };
for (const d of ['DECK 2', 'DECK 3']) {
  const t = page.getByRole('button', { name: d, exact: true });
  const c = await t.count(); let ok = false;
  for (let i = 0; i < c; i++) if (await t.nth(i).isVisible().catch(() => false)) { await t.nth(i).click().catch(() => {}); ok = true; break; }
  await page.waitForTimeout(1500);
  log['map_' + d.replace(' ', '')] = { clicked: ok, shot: await snap('deck-map-' + d.toLowerCase().replace(' ', '')), dom: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 700)) };
}
const cl = page.getByRole('button', { name: /CLOSE/ }); if (await cl.count()) await cl.first().click().catch(() => {});
await page.waitForTimeout(1000);
// STAR MAP exit
const sm = page.locator('#return-map');
log.starMapVisible = await sm.isVisible().catch(() => false);
if (log.starMapVisible) { await sm.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(3000); }
log.afterStarMap = { dom: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400)), shot: await snap('after-star-map') };
log.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 250));
log.net = net;
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify({ loadMs: log.loadMs, arrival: [log.arrival.hero, log.arrival.fps], afterDrag: [log.afterDrag.hero, log.afterDrag.fps], mapBtn: log.mapBtn, starMap: log.starMapVisible, after: log.afterStarMap.dom.slice(0, 200), net: log.net }, null, 0));
await browser.close();
