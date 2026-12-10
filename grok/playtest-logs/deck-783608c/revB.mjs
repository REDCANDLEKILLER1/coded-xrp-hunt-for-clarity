import { openD, STATUS } from './commonD.mjs'; import fs from 'fs';
const Q = process.env.Q || '/?review=boarding';
const OUT = '/workspace/pwdeck/out-revB' + (process.env.SFX || ''); fs.mkdirSync(OUT, { recursive: true });
const { browser, page, consoleMsgs, net } = await openD({ url: 'http://127.0.0.1:5191' + Q, hookGame: false });
await page.route('**/SceneController.ts*', async route => { const r = await route.fetch(); let b = await r.text();
  b = b.replace(/this\.lastError = error instanceof Error \? error\.message : ["']Scene could not be loaded["'];/g, "(window.__sceneErrors = window.__sceneErrors || []).push(String(error && (error.stack || error.message) || error).slice(0, 900)); this.lastError = error instanceof Error ? error.message : 'Scene could not be loaded';");
  await route.fulfill({ response: r, body: b }); });
await page.reload();
const t0 = Date.now();
let s;
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(2000);
  s = await page.evaluate(() => ({ errs: window.__sceneErrors || [], dom: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400), deckUi: [...document.querySelectorAll('.boarding-ui button')].filter(b => b.offsetParent !== null).map(b => b.textContent.trim()) })).catch(e => ({ e: String(e) }));
  if (s.errs?.length || s.deckUi?.length || /could not load/.test(s.dom || '')) break;
}
console.log(Q, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(s, null, 1));
await page.screenshot({ path: `${OUT}/shot.png`, timeout: 60000 }).catch(() => {});
console.log('CONSOLE', JSON.stringify(consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 200))).slice(0, 1500));
await browser.close();
