import { chromium } from 'playwright-core';
import { INIT } from '../pw/common14.mjs';
export async function openD({ w = 1280, h = 800, mobile = false, url, throttle = 0, hookGame = true, dpr = 1 } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const consoleMsgs = []; const net = [];
  page.on('console', m => consoleMsgs.push({ t: Date.now(), type: m.type(), text: m.text() }));
  page.on('pageerror', e => consoleMsgs.push({ t: Date.now(), type: 'pageerror', text: String(e.stack || e) }));
  page.on('response', r => { if (r.status() >= 400) net.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ''), status: r.status() }); });
  page.on('requestfailed', r => net.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ''), status: 'FAILED', err: r.failure()?.errorText }));
  await page.addInitScript(INIT);
  if (throttle > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  if (hookGame) await page.route('**/src/main.ts*', async route => {
    const resp = await route.fetch(); let body = await resp.text();
    body = body.replace(/const game = new Game2A\(canvas\);/, 'const game = new Game2A(canvas); window.__game = game;');
    await route.fulfill({ response: resp, body });
  });
  await page.route('**/MeshRuntime.ts*', async route => {
    const resp = await route.fetch(); let body = await resp.text();
    body = body.replace(/scene\s*=\s*new BoardingScene\(/, 'window.__boarding = scene=new BoardingScene(');
    await route.fulfill({ response: resp, body });
  });
  await page.goto(url);
  return { browser, page, consoleMsgs, net, ctx };
}
export const STATUS = () => {
  const b = window.__boarding; if (!b) return { boarding: false };
  const ui = [...document.querySelectorAll('.boarding-ui button, .boarding-dialogue, .boarding-shop, .boarding-elevator')].filter(e => !e.hidden && e.offsetParent !== null).map(e => (e.textContent || '').trim().slice(0, 60));
  const dom = document.body.innerText.replace(/\s+/g, ' ').slice(0, 600);
  return { boarding: true, deck: b.deckIndex, room: b.room, vesselRoom: b.vesselRoomId, hero: [+b.hero.position.x.toFixed(2), +b.hero.position.y.toFixed(2), +b.hero.position.z.toFixed(2)], peaceful: b.peaceful, walkthrough: b.walkthrough, paused: b.paused, dialog: b.dialog?.active ?? null, crewVisible: b.crew?.visible, enemies: b.enemies?.length, ui, dom };
};
