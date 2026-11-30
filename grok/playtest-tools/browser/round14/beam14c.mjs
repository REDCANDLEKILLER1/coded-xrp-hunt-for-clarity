import { open14 } from './common14.mjs'; import fs from 'fs';
const OUT = '/workspace/pw/out14-beam'; fs.mkdirSync(OUT, { recursive: true });
const { browser, page, consoleMsgs } = await open14({ w: 1280, h: 800, url: 'http://localhost:5173/' });
await page.waitForTimeout(2500); await page.getByText('BEGIN DEFENSE').click();
for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); const b = page.getByRole('button', { name: 'SKIP', exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play')) break; }
await page.keyboard.press('Shift');
await page.evaluate(async () => {
  const g = window.__game; const W = await import('/src/game/content/FighterWeapons.ts');
  window.__equip = (family, level, rapid) => { const a = g.fighterArmory; const fam = W.FIGHTER_FAMILIES.indexOf(family); const r = a.save.update(d => { d.fighterUpgrades = { weapon_rank: level, weapon_family: fam, rapid_fire: rapid, weapon_level: level }; d.fighterWeaponPoints = W.EARTH_WEAPON_THRESHOLDS[level - 1]; }); g.fighterReady = true; for (const b of document.querySelectorAll('.fighter-armory-panel button')) if (/^(CONTINUE|RETURN)$/.test(b.textContent)) b.click(); return { ok: r.ok, weapon: a.weapon.label, dmg: a.weapon.damage, rate: a.weapon.fireRate, shots: a.weapon.shots.length, laser: a.weapon.laserPulse }; };
  const R = window.__R = { follow: false };
  const tick = () => { g.playerHitClock = Math.max(g.playerHitClock, 0.5); g.player.hp = Math.max(g.player.hp, 5); if (R.follow && g.boss) g.player.x = g.boss.x; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const res = {};
// player-bolt count with the beam equipped
res.eq = await page.evaluate(() => window.__equip('pulse', 5, 4));
await page.evaluate(() => { const g = window.__game; g.drones = []; g.hazards = []; g.hostileShots = []; g.bolts = []; g.wingmanEnabled; });
await page.waitForTimeout(400);
res.beamBolts = await page.evaluate(() => new Promise(res => { const g = window.__game; let maxP = 0, maxW = 0, n = 0, beam = 0; const t0 = performance.now(); const f = () => { g.hostileShots = []; g.drones = []; const p = g.bolts.filter(b => !b.fromWingman).length; maxP = Math.max(maxP, p); maxW = Math.max(maxW, g.bolts.filter(b => b.fromWingman).length); n++; if (g.pulseBeam) beam++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res({ maxPlayerBolts: maxP, maxWingmanBolts: maxW, frames: n, beamFrames: beam }); }; requestAnimationFrame(f); }));
console.log(JSON.stringify(res));
await page.screenshot({ path: `${OUT}/r14-beam-empty-column.png` });
// beam on a 9999hp target
await page.evaluate(() => { const g = window.__game; const x = g.player.x, y = g.player.y - 260; const d = { x, y, w: 30, h: 40, vx: 0, vy: 0, hp: 9999, enemyKey: 'regulator_drone', age: 0, anchorX: x, phase: 0, direction: 1, fireClock: 99, stance: 'holding', stationX: x, stationY: y, stanceClock: 0, patience: 99, dodgeCooldown: 0, atRest: true, escort: false }; g.drones = [d]; const pin = () => { if (g.drones[0] === d) { d.x = g.player.x; d.y = g.player.y - 260; requestAnimationFrame(pin); } }; requestAnimationFrame(pin); });
await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/r14-beam-on-target.png` });
await page.evaluate(() => { window.__game.drones = []; });
// ------------- guardian fights -------------
async function guardian(label, f, l, r, act = 'regulatory_behemoth') {
  await page.evaluate(([act]) => { const g = window.__game; window.__R.follow = false; g.deployFromMap('ledger_prime', 'EARTH', { planetKey: 'ledger_prime', missionKey: 'earth_ledger_prime', checkpointKey: 'x', checkpointLabel: 'TEST', resumeActKey: act, shipKey: g.selectedShipKey, weaponTier: 1, bombs: 3, score: 0, savedAt: Date.now(), xpLevel: 1, barrels: 0 }); }, [act]);
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(200); for (const n of ['SKIP', 'CONTINUE']) { const b = page.getByRole('button', { name: n, exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); } if (await page.evaluate(() => window.__game.mode === 'play')) break; }
  await page.evaluate(() => { window.__game.launchClock = 0; });
  const eq = await page.evaluate(([f, l, r]) => window.__equip(f, l, r), [f, l, r]);
  await page.waitForTimeout(300);
  const out = await page.evaluate(([act]) => new Promise(res => { const g = window.__game; window.__R.follow = true; const t0 = performance.now(); let fightAt = null, fightRun = null, intro = null, maxHp = null, lastBoss = null; const f = () => { if (g.boss) lastBoss = g.boss; if (g.boss && intro === null) intro = performance.now(); if (g.boss && g.boss.state === 'fight' && fightAt === null) { fightAt = performance.now(); fightRun = g.runClock; maxHp = g.boss.maxHp; } g.hostileShots = g.hostileShots.filter(() => false); const done = fightAt !== null && !g.boss; if (done || performance.now() - t0 > 200000) { window.__R.follow = false; res({ act, maxHp, fightWall: fightAt ? +((performance.now() - fightAt) / 1000).toFixed(1) : null, fightGame: fightRun !== null ? +(g.runClock - fightRun).toFixed(1) : null, introWall: intro && fightAt ? +((fightAt - intro) / 1000).toFixed(1) : null, done, hpLeft: g.boss?.hp ?? 0, key: lastBoss?.bossKey, curAct: g.missionDirector.currentAct?.key }); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }), [act]);
  const row = { label, weapon: eq.weapon, ...out }; console.log(JSON.stringify(row)); (res.g ||= []).push(row);
}
await guardian('LIQUIDITY BEAM I rapid0', 'bb', 1, 0);
await guardian('LIQUIDITY BEAM I rapid4', 'bb', 1, 4);
await guardian('LIQUIDITY BEAM IV rapid4', 'bb', 4, 4);
await guardian('PULSE LANCE I rapid4 (beam)', 'pulse', 5, 4);
await guardian('LIQUIDITY BEAM I rapid4 #2', 'bb', 1, 4);
await guardian('PULSE LANCE I rapid4 (beam) #2', 'pulse', 5, 4);
fs.writeFileSync('/workspace/pw/logs14/beam-guardian.json', JSON.stringify(res, null, 1));
fs.writeFileSync('/workspace/pw/logs14/beam-console2.json', JSON.stringify(consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)), null, 1));
await browser.close();
