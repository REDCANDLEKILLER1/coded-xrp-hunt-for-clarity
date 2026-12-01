import { open14 } from '../pw/common14.mjs'; import fs from 'fs';
const TAG = process.env.TAG || 'p'; const OUT = `/workspace/pw18/out18-phone-${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE || 'http://127.0.0.1:4181';
const W = +(process.env.W || 844), H = +(process.env.H || 390);
const { browser, page, consoleMsgs, net, ctx } = await open14({ w: W, h: H, mobile: true, dpr: 3, url: base + '/', hook: false, throttle: +(process.env.THROTTLE || 4) });
const OPEN = ['Earth is right there', 'Regulators closed it', 'I did not come this far', 'Did not think so', 'Then we go through Gary', 'Copy that. First contact'];
await page.waitForTimeout(4000);
const t0 = Date.now();
await page.getByText('BEGIN DEFENSE').tap().catch(async () => page.getByText('BEGIN DEFENSE').click());
const res = { vp: [W, H], gestures: [], shots: [] };
let seen = 0; const deadline = Date.now() + (+(process.env.SECS || 120)) * 1000;
const cdp = await ctx.newCDPSession(page);
const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
while (Date.now() < deadline) {
  await page.waitForTimeout(150);
  for (const nm of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name: nm, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().tap().catch(() => {}); }
  const staged = await page.evaluate(() => window.__V.staged.map(s => [s.t, s.speaker, s.text]));
  while (seen < staged.length) {
    const s = staged[seen++]; const oi = OPEN.findIndex(o => s[2].startsWith(o));
    if (oi >= 0) {
      await page.waitForTimeout(600); const f = `${OUT}/r18-phone-${TAG}-opening-${oi + 1}-${s[1]}.png`; await page.screenshot({ path: f }); res.shots.push(f);
      if (process.env.GESTURE === '1' && oi === 1) { // a steering drag mid-line, like moving the ship
        const vt = await page.evaluate(() => window.__V.now()); await touch('touchStart', W * 0.5, H * 0.75); for (let k = 1; k <= 8; k++) { await touch('touchMove', W * 0.5 + k * 12, H * 0.75); await page.waitForTimeout(35); } await touch('touchEnd'); res.gestures.push({ kind: 'drag', line: oi + 1, vt });
      }
      if (process.env.GESTURE === '1' && oi === 3) { // a short touch, like re-gripping the ship
        const vt = await page.evaluate(() => window.__V.now()); await touch('touchStart', W * 0.45, H * 0.7); await page.waitForTimeout(90); await touch('touchEnd'); res.gestures.push({ kind: 'tap', line: oi + 1, vt });
      }
    }
  }
}
res.V = await page.evaluate(() => ({ staged: window.__V.staged, plays: window.__V.plays.map(({ listening, ...r }) => r) }));
res.journal = await page.evaluate(() => window.__codedLineJournal || null);
res.console = consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 200)); res.net = net.filter(n => n.status !== 200 && n.status !== 206);
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(res, null, 1));
const vp = res.V.plays.filter(p => /voice/.test(p.src));
console.log(JSON.stringify({ plays: vp.map(p => [p.src.split('/').pop(), p.t0, p.tp, p.end, p.how, p.cur && +p.cur.toFixed(2), p.dur && +p.dur.toFixed(2)]), gestures: res.gestures, console: res.console, net: res.net }));
await browser.close();
