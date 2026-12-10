import { chromium } from 'playwright-core';
// Round-14 harness: audio/caption instrumentation installed BEFORE the game loads.
export const INIT = () => {
  const T0 = performance.now(); const now = () => +((performance.now() - T0) / 1000).toFixed(3);
  const V = window.__V = { staged: [], plays: [], errs: [], texts: {}, pauses: 0, T0, now: () => now() };
  window.addEventListener('coded:voice-line', (e) => { V.staged.push({ t: now(), speaker: e.detail?.speaker, text: e.detail?.text }); }, true);
  const origPlay = HTMLMediaElement.prototype.play, origPause = HTMLMediaElement.prototype.pause;
  const recOf = (el) => el.__rec;
  HTMLMediaElement.prototype.play = function () {
    const rec = this.__rec ||= { id: V.plays.length, src: this.currentSrc || this.src, t0: now(), dur: null, end: null, cur: null, how: null, played: 0 };
    if (!rec.listening) {
      rec.listening = true; V.plays.push(rec);
      this.addEventListener('loadedmetadata', () => { rec.dur = this.duration; });
      this.addEventListener('playing', () => { if (rec.tp === undefined) rec.tp = now(); });
      this.addEventListener('ended', () => { rec.end = now(); rec.cur = this.currentTime; rec.how = 'ended'; });
      this.addEventListener('error', () => { rec.end = now(); rec.how = 'error:' + (this.error && this.error.code); });
    }
    const p = origPlay.apply(this, arguments);
    if (p && p.catch) p.catch((err) => { rec.how = 'reject:' + (err && err.name); rec.end = now(); });
    return p;
  };
  HTMLMediaElement.prototype.pause = function () {
    const rec = recOf(this);
    if (rec && rec.end === null) { rec.cur = this.currentTime; rec.dur = Number.isFinite(this.duration) ? this.duration : rec.dur; rec.end = now(); rec.how = 'cut'; }
    return origPause.apply(this, arguments);
  };
  const seenT = V.texts;
  for (const fn of ['fillText', 'strokeText']) {
    const o = CanvasRenderingContext2D.prototype[fn];
    CanvasRenderingContext2D.prototype[fn] = function (text) { if (typeof text === 'string' && text.length >= 12) { const k = text; const r = seenT[k] ||= { n: 0, first: now() }; r.n++; r.last = now(); } return o.apply(this, arguments); };
  }
};
export async function open14({ w = 1280, h = 800, mobile = false, url = 'http://localhost:5173/?flight', throttle = 0, hook = true, dpr = 1 } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const consoleMsgs = []; const net = [];
  page.on('console', m => consoleMsgs.push({ t: Date.now(), type: m.type(), text: m.text() }));
  page.on('pageerror', e => consoleMsgs.push({ t: Date.now(), type: 'pageerror', text: String(e.stack || e) }));
  page.on('response', r => { const u = r.url(); if (u.includes('/assets/audio/')) net.push({ url: u.replace(/^https?:\/\/[^/]+/, ''), status: r.status() }); });
  page.on('requestfailed', r => { if (r.url().includes('/assets/audio/')) net.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ''), status: 'FAILED', err: r.failure()?.errorText }); });
  await page.addInitScript(INIT);
  if (throttle > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  if (hook) await page.route('**/src/main.ts*', async route => {
    const resp = await route.fetch(); let body = await resp.text();
    body = body.replace(/const game = new Game2A\(canvas\);/, 'const game = new Game2A(canvas); window.__game = game;');
    await route.fulfill({ response: resp, body });
  });
  await page.goto(url);
  if (hook) await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  return { browser, page, consoleMsgs, net, ctx };
}
