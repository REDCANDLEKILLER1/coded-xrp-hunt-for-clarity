import { chromium } from 'playwright-core';
export async function open({ w=1280, h=800, mobile=false, url='http://localhost:5173/?flight' } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const consoleMsgs = [];
  page.on('console', m => consoleMsgs.push({ t: Date.now(), type: m.type(), text: m.text() }));
  page.on('pageerror', e => consoleMsgs.push({ t: Date.now(), type: 'pageerror', text: String(e.stack || e) }));
  await page.route('**/src/main.ts*', async route => {
    const resp = await route.fetch(); let body = await resp.text();
    body = body.replace(/const game = new Game2A\(canvas\);/, 'const game = new Game2A(canvas); window.__game = game;');
    await route.fulfill({ response: resp, body });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  return { browser, page, consoleMsgs };
}
