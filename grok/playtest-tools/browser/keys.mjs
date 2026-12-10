import { open } from './common.mjs';
const { browser, page, consoleMsgs } = await open();
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const g = window.__game; return { mode: g.mode, x: Math.round(g.player.x), y: Math.round(g.player.y), launch: g.launchClock, active: document.activeElement?.tagName, enabled: g.input.enabled, keys:[...g.input.keys] }; });
console.log('start', await st());
for (const key of ['KeyA','ArrowLeft','KeyD','ArrowRight','ArrowUp']) {
  const a = await st(); await page.keyboard.down(key); await page.waitForTimeout(500); const mid = await st(); await page.keyboard.up(key); await page.waitForTimeout(100);
  console.log(key, 'x', a.x, '->', mid.x, 'y', a.y, '->', mid.y, 'keys held', mid.keys, 'enabled', mid.enabled, 'active', mid.active, 'showAssets', await page.evaluate(()=>window.__game.showAssets));
}
// without focus: click elsewhere? test after canvas click
await page.mouse.click(640, 400); await page.waitForTimeout(200);
const a = await st(); await page.keyboard.down('KeyA'); await page.waitForTimeout(500); const b = await st(); await page.keyboard.up('KeyA');
console.log('after click KeyA x', a.x, '->', b.x);
console.log(consoleMsgs.filter(m=>m.type!=='log' && m.type!=='debug'));
await browser.close();
