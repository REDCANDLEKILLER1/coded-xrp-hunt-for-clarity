import { open14 } from './common14.mjs'; import fs from 'fs';
const OUT = '/workspace/pw/out14-stage'; fs.mkdirSync(OUT, { recursive: true });
const { browser, page, consoleMsgs, net } = await open14({ w: 1280, h: 800, url: 'http://localhost:5173/' });
await page.waitForTimeout(2500); await page.getByText('BEGIN DEFENSE').click();
const skip = async (n = 60) => { for (let i = 0; i < n; i++) { await page.waitForTimeout(150); for (const nm of ['SKIP', 'CONTINUE', 'RETURN']) { const b = page.getByRole('button', { name: nm, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); } if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play')) break; } };
await skip();
await page.evaluate(async () => {
  const g = window.__game; window.__GD = await import('/src/game/content/GroundDefense.ts'); window.__BB = await import('/src/game/content/BossBanter.ts');
  window.__inv = true; const tick = () => { if (window.__inv) { g.playerHitClock = Math.max(g.playerHitClock, 0.5); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  window.__checkDom = () => { const t = document.body.innerText; return t; };
});
const res = {};
// ---- medkit ----
await page.evaluate(() => { const g = window.__game; g.drones = []; g.hazards = []; g.hostileShots = []; const GD = window.__GD; const beacon = g.hazardDef('clarity_beacon'); g.hazards.push({ x: g.w / 2 + 120, y: g.h * 0.35, w: beacon.hitbox.w, h: beacon.hitbox.h, hp: 1, vx: 0, vy: 0, hazardKey: beacon.key, side: 1, fireClock: 0, ground: GD.groundDefense(beacon.key, 'g1') }); g.player.x = g.w / 2 - 150; });
await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/r14-medkit-full.png` });
const rect = await page.evaluate(() => { const g = window.__game; const h = g.hazards[0]; const r = g.canvas.getBoundingClientRect(); return { x: r.left + h.x * r.width / g.w, y: r.top + h.y * r.height / g.h }; });
await page.screenshot({ path: `${OUT}/r14-medkit-crop.png`, clip: { x: Math.max(0, rect.x - 90), y: Math.max(0, rect.y - 70), width: 180, height: 150 } });
res.medkit = rect;
// ---- overdrive ring ----
await page.waitForFunction(() => window.__game.wingman, null, { timeout: 60000 }).catch(() => {}); res.wingmanNow = await page.evaluate(() => !!window.__game.wingman);
await page.evaluate(() => { const g = window.__game; g.hazards = []; g.drones = []; const mk = (x, y) => ({ x, y, w: 15, h: 24, vx: 0, vy: 0, hp: 40, enemyKey: 'regulator_drone', age: 0, anchorX: x, phase: 0, direction: 1, fireClock: 99, stance: 'holding', stationX: x, stationY: y, stanceClock: 0, patience: 99, dodgeCooldown: 0, atRest: true, escort: false }); g.drones = [mk(g.w / 2 + 40, 200), mk(g.w / 2 + 120, 240), mk(g.w / 2 + 200, 180)]; g.wingman.strafeCooldown = 0; g.wingman.body.hp = g.wingman.maxHp; });
for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); const m = await page.evaluate(() => window.__game.wingman?.mode); if (m === 'strafe') { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/r14-overdrive-ring.png` }); const wr = await page.evaluate(() => { const g = window.__game; const r = g.canvas.getBoundingClientRect(); const b = g.wingman.body; return { x: r.left + b.x * r.width / g.w, y: r.top + b.y * r.height / g.h }; }); await page.screenshot({ path: `${OUT}/r14-overdrive-ring-crop.png`, clip: { x: Math.max(0, wr.x - 110), y: Math.max(0, wr.y - 110), width: 220, height: 220 } }); res.ring = 'captured'; break; } }
await page.waitForTimeout(6000);
// ---- hurt exchange (quiet sky) ----
await page.evaluate(() => { const g = window.__game; g.drones = []; g.hazards = []; g.hostileShots = []; window.__inv = false; g.playerHurtSayClock = 0; g.player.hp = Math.max(g.player.hp, 5); });
const t0 = await page.evaluate(() => window.__V.now());
await page.evaluate(() => { const g = window.__game; g.playerHitClock = 0; g.damagePlayer(1, g.player.x, g.player.y - 30); window.__inv = true; });
for (let i = 0; i < 6; i++) { await page.waitForTimeout(1500); if (i === 1) await page.screenshot({ path: `${OUT}/r14-hurt-exchange.png` }); }
res.hurtDom = await page.evaluate(() => window.__checkDom().slice(0, 400));
// second variant + wingman-hurt exchange (xrpman first)
await page.evaluate(() => { const g = window.__game; g.playerHurtSayClock = 0; g.playerHitClock = 0; g.damagePlayer(1, g.player.x, g.player.y - 30); });
await page.waitForTimeout(9000);
await page.evaluate(() => { const g = window.__game; g.stageBanterExchange(window.__BB.WINGMAN_HURT_EXCHANGE); });
await page.waitForTimeout(9000);
// ---- boss entrance (behemoth, then gary) ----
async function entrance(act, tag) {
  await page.evaluate((act) => { const g = window.__game; g.deployFromMap('ledger_prime', 'EARTH', { planetKey: 'ledger_prime', missionKey: 'earth_ledger_prime', checkpointKey: 'x', checkpointLabel: 'T', resumeActKey: act, shipKey: g.selectedShipKey, weaponTier: 1, bombs: 3, score: 0, savedAt: Date.now(), xpLevel: 1, barrels: 0 }); }, act);
  await skip(); await page.evaluate(() => { window.__game.launchClock = 0; window.__game.playerHitClock = 9; });
  let shots = 0;
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); const s = await page.evaluate(() => { const g = window.__game; return { boss: g.boss?.state ?? null, n: g.dialogue.length, dom: window.__checkDom() }; }); if (s.n && shots < 3) { shots++; await page.screenshot({ path: `${OUT}/r14-boss-entrance-${tag}-${shots}.png` }); } if (s.boss === 'fight' && i > 14) break; }
  res['dom_' + tag] = await page.evaluate(() => window.__checkDom().slice(0, 300));
}
await entrance('regulatory_behemoth', 'behemoth');
await entrance('gary_fog', 'gary');
res.V = await page.evaluate(() => ({ staged: window.__V.staged, plays: window.__V.plays.map(({ listening, ...r }) => r), texts: window.__V.texts }));
res.net = net; res.console = consoleMsgs.filter(m => !['log', 'debug'].includes(m.type)).map(m => m.type + ':' + m.text.slice(0, 200));
fs.writeFileSync('/workspace/pw/logs14/stage-log.json', JSON.stringify({ V: res.V, net, medkit: res.medkit, ring: res.ring, hurtDom: res.hurtDom, dom_behemoth: res.dom_behemoth, dom_gary: res.dom_gary, console: res.console }, null, 1));
console.log(JSON.stringify({ medkit: res.medkit, ring: res.ring, console: res.console, staged: res.V.staged.length, plays: res.V.plays.length }));
await browser.close();
