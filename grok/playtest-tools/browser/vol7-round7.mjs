import { open } from './common.mjs';
const BASE='http://localhost:5173';
{ const { browser, page } = await open({ url: BASE + '/?flight' }); await page.waitForTimeout(3000);
  const r = await page.evaluate(() => { const g = window.__game; const out = []; for (const b of [0,1,2,3,4,5,6,8,10]) { g.barrels = b; g.chainPayoffClock = 0; const a = g.currentVolley().length; g.chainPayoffClock = 5; const p = g.currentVolley().length; out.push({ barrels: b, base: a, payoff: p }); } return out; });
  console.log('ARCADE ladder', JSON.stringify(r)); await browser.close(); }
{ const { browser, page } = await open({ url: BASE + '/' }); await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) for (const name of ['SKIP','CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(()=>false)) { await b.first().click(); await page.waitForTimeout(400); } }
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => { const g = window.__game; const res = { fighterReady: g.fighterReady, armory: !!g.campaignArmory }; g.chainPayoffClock = 0; const a = g.currentVolley(); g.chainPayoffClock = 5; const p = g.currentVolley(); res.base = a.map(s => s.offsetX); res.payoff = p.map(s => s.offsetX); g.chainPayoffClock = 0; res.after = g.currentVolley().length; return res; });
  console.log('CAMPAIGN armory', JSON.stringify(r)); await browser.close(); }
