import { openD, STATUS } from './commonD.mjs'; import fs from 'fs';
const TAG = process.env.TAG || 'real3'; const OUT = `/workspace/pwdeck/out-${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const W = +(process.env.W || 1280), H = +(process.env.H || 800); const MOBILE = process.env.MOBILE === '1';
const { browser, page, consoleMsgs, net } = await openD({ w: W, h: H, mobile: MOBILE, url: (process.env.BASE || 'http://127.0.0.1:5191') + '/', throttle: +(process.env.THROTTLE || 0) });
const log = { vp: [W, H], throttle: +(process.env.THROTTLE || 0), timeline: [] };
const T0 = Date.now(); const el = () => +((Date.now() - T0) / 1000).toFixed(1);
const save = () => fs.writeFileSync(`${OUT}/real.json`, JSON.stringify(log, null, 1));
await page.evaluate(() => { window.__voice = []; for (const ev of ['coded:voice-started', 'coded:voice-ended', 'coded:boarding-complete']) window.addEventListener(ev, e => window.__voice.push([+(performance.now() / 1000).toFixed(1), ev, JSON.stringify(e.detail || {}).slice(0, 120)])); });
const phase = () => page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null && b.getClientRects().length).map(b => b.textContent.trim()).filter(Boolean);
  const g = window.__game; const b = window.__boarding;
  return { boarding: !!b, btns: btns.slice(0, 14), mode: g?.mode, ws: g?.warship ? [Math.round(g.warship.x), Math.round(g.warship.y), g.warship.state] : null, p: g ? [Math.round(g.player.x), Math.round(g.player.y)] : null, voice: window.__voice.slice(-4), dom: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400) };
}).catch(e => ({ err: String(e).slice(0, 100) }));
let shotN = 0;
const mark = async (n) => { const s = await phase(); log.timeline.push({ t: el(), n, ...s }); save(); shotN++; await page.screenshot({ path: `${OUT}/${String(shotN).padStart(2, '0')}-${n}.png`, timeout: 60000 }).catch(() => {}); console.log(el(), n, JSON.stringify(s.btns), JSON.stringify(s.ws), JSON.stringify(s.p), s.boarding ? 'DECK' : ''); };
await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
await page.waitForTimeout(2500); await mark('title');
await page.getByText('BEGIN DEFENSE').click({ timeout: 10000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.evaluate(() => { const g = window.__game; g.deployFromMap('ledger_prime', 'EARTH', { planetKey: 'ledger_prime', missionKey: 'earth_ledger_prime', checkpointKey: 'earth.boarding_lock', checkpointLabel: 'BOARDING LOCK', resumeActKey: 'boarding', shipKey: g.selectedShipKey, weaponTier: 1, bombs: 3, score: 0, savedAt: Date.now(), xpLevel: 1, barrels: 0 }); });
await page.waitForTimeout(2500); await mark('boarding-act-start');
const pulse = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
const clickBtn = async (re) => { const bs = page.locator('button'); const n = await bs.count(); for (let i = 0; i < n; i++) { const b = bs.nth(i); const t = (await b.textContent().catch(() => '')).trim(); if (re.test(t) && await b.isVisible().catch(() => false)) { await b.click({ timeout: 3000 }).catch(() => {}); return t; } } return null; };
let stage = 'flight'; const start = Date.now(); let lastMark = 0; let approaches = 0;
while (Date.now() - start < +(process.env.MAXS || 300) * 1000) {
  const s = await phase();
  if (s.boarding) { stage = 'deck'; break; }
  const sk = await clickBtn(/^(SKIP|CONTINUE)$/);
  if (sk) { log.timeline.push({ t: el(), n: 'clicked ' + sk }); }
  if (s.btns.some(x => /BEGIN APPROACH/.test(x))) {
    if (stage !== 'landing') { stage = 'landing'; await mark('landing-cinematic-paused'); }
    const c = await clickBtn(/^BEGIN APPROACH$/); if (c) { log.timeline.push({ t: el(), n: 'clicked BEGIN APPROACH' }); save(); }
    await page.waitForTimeout(1500); continue;
  }
  if (stage === 'landing') { if (Date.now() - lastMark > 8000) { lastMark = Date.now(); await mark('landing-running'); } await page.waitForTimeout(1000); continue; }
  if (s.ws && s.p) {
    const tx = s.ws[0], ty = s.ws[1] + 28; const dx = tx - s.p[0], dy = ty - s.p[1];
    if (Math.abs(dx) > 6) await pulse(dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(600, Math.abs(dx) * 2));
    if (Math.abs(dy) > 6) await pulse(dy > 0 ? 'ArrowDown' : 'ArrowUp', Math.min(500, Math.abs(dy) * 1.5));
    if (Math.abs(dx) <= 6 && Math.abs(dy) <= 6) approaches++;
  }
  if (Date.now() - lastMark > 15000) { lastMark = Date.now(); await mark('flight'); }
  await page.waitForTimeout(150);
}
await page.waitForTimeout(3000);
await mark(stage === 'deck' ? 'deck-entered' : 'timeout-' + stage);
if (stage === 'deck') {
  log.deckArrival = await page.evaluate(STATUS);
  await page.waitForTimeout(3000); await mark('deck-settled');
  log.dialogue = await page.evaluate(() => { const p = document.querySelector('.boarding-dialogue'); return p && !p.hidden ? p.innerText.replace(/\s+/g, ' ') : null; });
  for (let i = 0; i < 8; i++) { const c = await clickBtn(/^(CONTINUE|SKIP)$/); if (!c) break; await page.waitForTimeout(800); }
  await mark('deck-after-dialogue');
  log.deckAfterDialogue = await page.evaluate(STATUS);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(5000); await page.keyboard.up('KeyW');
  await mark('deck-walked-forward');
  log.deckWalked = await page.evaluate(STATUS);
}
log.voice = await page.evaluate(() => window.__voice).catch(() => null);
log.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 250));
log.net = net; save();
console.log(JSON.stringify({ stage, voice: log.voice, dialogue: log.dialogue, deckArrival: log.deckArrival, deckWalked: log.deckWalked, console: log.console, net: log.net }, null, 0).slice(0, 4000));
await browser.close();
