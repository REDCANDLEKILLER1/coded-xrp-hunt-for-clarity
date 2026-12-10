import { openD, STATUS } from './commonD.mjs'; import fs from 'fs';
const TAG = process.env.TAG || 'elev'; const OUT = `/workspace/pwdeck/out-${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const MOBILE = process.env.MOBILE === '1';
const W = +(process.env.W || (MOBILE ? 844 : 1280)), H = +(process.env.H || (MOBILE ? 390 : 800));
const { browser, page, consoleMsgs, net } = await openD({ w: W, h: H, mobile: MOBILE, url: 'http://127.0.0.1:5191/?review=walkthrough', throttle: +(process.env.THROTTLE || 0), hookGame: false });
const log = { vp: [W, H], mobile: MOBILE, throttle: +(process.env.THROTTLE || 0), steps: [] };
await page.waitForFunction(() => window.__boarding, null, { timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const F = window.__fps = { frames: [] }; const tick = (t) => { F.frames.push(t); if (F.frames.length > 300) F.frames.shift(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); window.__voice = []; for (const ev of ['coded:voice-started', 'coded:voice-ended', 'coded:voice-line']) window.addEventListener(ev, e => window.__voice.push([+(performance.now() / 1000).toFixed(1), ev, JSON.stringify(e.detail || {}).slice(0, 100)])); });
const fps = () => page.evaluate(() => { const f = window.__fps.frames; if (f.length < 5) return null; const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]); d.sort((a, b) => a - b); return { fps: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p95ms: +d[Math.floor(d.length * .95)].toFixed(1), maxms: +d.at(-1).toFixed(1) }; });
let n = 0;
const snap = async (name) => { n++; const f = `${String(n).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: `${OUT}/${f}`, timeout: 90000 }).catch(() => {}); return f; };
const st = async () => ({ ...(await page.evaluate(STATUS)), fps: await fps(), elev: await page.evaluate(() => { const p = document.querySelector('.boarding-elevator'); return p ? { hidden: p.hidden, btns: [...p.querySelectorAll('button')].map(b => b.textContent.trim()) } : null; }) });
const step = async (name, extra = {}) => { const s = await st(); const shot = await snap(name); log.steps.push({ name, deck: s.deck, vesselRoom: s.vesselRoom, room: s.room, hero: s.hero, elev: s.elev, fps: s.fps, hud: (s.dom.match(/(\d\d · [^·]+|DECK \d · [^·]+)·\s*FREE ROAM/) || [''])[0], shot, ...extra }); fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1)); console.log(name, 'deck', s.deck, s.vesselRoom, JSON.stringify(s.hero), 'fps', s.fps?.fps, JSON.stringify(s.elev)); };
await page.waitForTimeout(3000);
await step('arrival');
// place hero in deck-1 elevator lobby (probe shortcut: position set directly, then walk a step so room logic runs)
await page.evaluate(() => { const b = window.__boarding; b.hero.position.set(0, 0, 40); });
await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
await page.keyboard.down('KeyS'); await page.waitForTimeout(1500); await page.keyboard.up('KeyS');
await step('placed-in-lobby-d1');
const ride = async (d) => { const r = await page.evaluate((d) => { const p = document.querySelector('.boarding-elevator'); const btn = p && [...p.querySelectorAll('button')].find(x => x.textContent.trim() === `DECK ${d + 1}`); if (!btn) return 'no-btn'; const cs = getComputedStyle(p); btn.click(); return `clicked hidden=${p.hidden} display=${cs.display}`; }, d); await page.waitForTimeout(3000); return r; };
let r = await ride(1); await step('ride-deck2', { click: r });
// walk south out of deck 2 lobby into core/armory
await page.keyboard.down('KeyS'); await page.waitForTimeout(12000); await page.keyboard.up('KeyS');
await step('deck2-walk-south');
// back to lobby
await page.keyboard.down('KeyW'); await page.waitForTimeout(12000); await page.keyboard.up('KeyW');
await step('deck2-back-lobby');
r = await ride(2); await step('ride-deck3', { click: r });
await page.keyboard.down('KeyS'); await page.waitForTimeout(12000); await page.keyboard.up('KeyS');
await step('deck3-walk-south-bridge');
// deck map tabs via DOM click
await page.evaluate(() => { const b = [...document.querySelectorAll('.boarding-ui button')].find(x => x.textContent.trim() === 'DECK MAP'); b && b.click(); });
await page.waitForTimeout(2000); await step('deck-map');
for (const d of ['DECK 2', 'DECK 1']) {
  const rr = await page.evaluate((d) => { const bs = [...document.querySelectorAll('button')].filter(x => x.textContent.trim() === d && !x.closest('.boarding-elevator')); const b = bs.find(x => x.offsetParent !== null); if (!b) return 'none ' + bs.length; b.click(); return 'clicked ' + b.className; }, d);
  await page.waitForTimeout(1500); await step('map-' + d.replace(' ', ''), { tab: rr });
}
log.voice = await page.evaluate(() => window.__voice);
log.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 250));
log.net = net; fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
console.log('voice', JSON.stringify(log.voice), 'net', JSON.stringify(net));
await browser.close();
