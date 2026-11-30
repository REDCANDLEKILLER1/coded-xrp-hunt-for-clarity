import { open14 } from './common14.mjs'; import fs from 'fs';
const OUT = '/workspace/pw/out14-mobile'; fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE || 'http://localhost:5173';
const { browser, page, consoleMsgs } = await open14({ w: 390, h: 844, mobile: true, dpr: 3, url: base + '/', hook: process.env.HOOK !== '0' });
await page.waitForTimeout(2500);
const rects = () => page.evaluate(() => { const q = (sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return { sel, text: (e.textContent || '').trim().slice(0, 30), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' }; }); return { notice: q('.definitive-preview-notice'), legend: q('.map-legend'), planets: q('.planet-node'), buttons: q('button').filter(b => b.vis), vp: [innerWidth, innerHeight] }; });
const ov = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const res = { vp: await page.evaluate(() => [innerWidth, innerHeight, screen.orientation?.type]) };
await page.screenshot({ path: `${OUT}/r14-phone-title.png` });
let r = await rects(); res.title = r;
const hasBegin = await page.getByText('BEGIN DEFENSE').count();
res.beginCount = hasBegin;
res.title_notice_vs_buttons = r.notice.filter(n => n.vis).flatMap(n => r.buttons.filter(b => ov(n, b)).map(b => b.text));
res.title_legend_vs_planets = r.legend.filter(n => n.vis).flatMap(n => r.planets.filter(b => b.vis && ov(n, b)).map(b => b.text));
if (hasBegin) { await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/r14-phone-after-begin.png` }); res.afterBegin = await rects(); res.after_notice_vs_buttons = res.afterBegin.notice.filter(n => n.vis).flatMap(n => res.afterBegin.buttons.filter(b => ov(n, b)).map(b => b.text)); }
for (let i = 0; i < 40; i++) { await page.waitForTimeout(200); for (const nm of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name: nm, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); } if (process.env.HOOK !== '0' && await page.evaluate(() => window.__game.launchClock === 0)) break; }
await page.waitForTimeout(3000); await page.screenshot({ path: `${OUT}/r14-phone-ingame.png` }); res.ingame = await rects();
res.ingame_notice_vs_buttons = res.ingame.notice.filter(n => n.vis).flatMap(n => res.ingame.buttons.filter(b => ov(n, b)).map(b => b.text));
res.console = consoleMsgs.filter(m => !['log', 'debug'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 200));
fs.writeFileSync(`/workspace/pw/logs14/mobile-${process.env.TAG || 'local'}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ vp: res.vp, begin: hasBegin, t_nb: res.title_notice_vs_buttons, t_lp: res.title_legend_vs_planets, a_nb: res.after_notice_vs_buttons, g_nb: res.ingame_notice_vs_buttons, notice: res.ingame.notice, console: res.console }));
await browser.close();
