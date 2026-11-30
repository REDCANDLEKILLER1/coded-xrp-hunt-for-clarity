import { open14 } from './common14.mjs'; import fs from 'fs';
const OUT = '/workspace/pw/out14-beam'; fs.mkdirSync(OUT, { recursive: true });
const { browser, page, consoleMsgs } = await open14({ w: 1280, h: 800, url: 'http://localhost:5173/' });
await page.waitForTimeout(2500); await page.getByText('BEGIN DEFENSE').click();
for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); const b = page.getByRole('button', { name: 'SKIP', exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play')) break; }
await page.keyboard.press('Shift');
await page.evaluate(async () => {
  const g = window.__game; const W = await import('/src/game/content/FighterWeapons.ts'); window.__W = W;
  window.__equip = (family, level, rapid) => { const a = g.fighterArmory; const fam = W.FIGHTER_FAMILIES.indexOf(family); const r = a.save.update(d => { d.fighterUpgrades = { weapon_rank: level, weapon_family: fam, rapid_fire: rapid, weapon_level: level }; d.fighterWeaponPoints = W.EARTH_WEAPON_THRESHOLDS[level - 1]; }); g.fighterReady = true; for (const b of document.querySelectorAll('.fighter-armory-panel button')) if (/^(CONTINUE|RETURN)$/.test(b.textContent)) b.click(); return { ok: r.ok, err: r.error ?? r.reason ?? null, state: a.state, weapon: a.weapon.label, laserPulse: a.weapon.laserPulse, dmg: a.weapon.damage, rate: a.weapon.fireRate, shots: a.weapon.shots.length }; };
  const R = window.__R = { inv: true, pin: null, bossT: null };
  const tick = () => { if (R.inv) g.playerHitClock = Math.max(g.playerHitClock, 0.5); g.player.hp = Math.max(g.player.hp, 5); if (R.pin) { const p = R.pin; p.o.x = g.player.x + (p.dx || 0); p.o.y = g.player.y - p.dy; } if (R.followBoss && g.boss) { g.player.x = g.boss.x; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const res = { tests: [] };
// clear field helper
const clear = () => page.evaluate(() => { const g = window.__game; g.drones = []; g.hazards = []; g.hostileShots = []; g.bolts = []; window.__R.pin = null; g.missionDirector.clear?.call; });
// ---------- Test A: solid beam, no bolts ----------
res.equipBeam = await page.evaluate(() => window.__equip('pulse', 5, 4));
await page.evaluate(() => { const g = window.__game; g.upgradeOffer = []; g.drones = []; g.hazards = []; g.hostileShots = []; });
await page.waitForTimeout(500);
const boltTest = await page.evaluate(() => new Promise(res => { const g = window.__game; let maxBolts = 0, beamFrames = 0, frames = 0; const t0 = performance.now(); const f = () => { g.drones = g.drones.filter(d => d.__t); g.hostileShots = []; maxBolts = Math.max(maxBolts, g.bolts.length); frames++; if (g.pulseBeam) beamFrames++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res({ maxBolts, beamFrames, frames, beamWeapon: !!g.pulseBeamWeapon() }); }; requestAnimationFrame(f); }));
res.noBolts = boltTest;
await page.screenshot({ path: `${OUT}/r14-beam-empty-column.png` });
// ---------- Test B: 60HP centered drone melt ----------
const mk = (hp) => `(() => { const g = window.__game; const x = g.player.x, y = g.player.y - 260; return { x, y, w: 15, h: 24, vx: 0, vy: 0, hp: ${hp}, enemyKey: 'regulator_drone', age: 0, anchorX: x, phase: 0, direction: 1, fireClock: 99, stance: 'holding', stationX: x, stationY: y, stanceClock: 0, patience: 99, dodgeCooldown: 0, atRest: true, escort: false, __t: 1 }; })()`;
async function melt(label, family, level, rapid, hp = 60) {
  const eq = await page.evaluate(([f, l, r]) => window.__equip(f, l, r), [family, level, rapid]);
  await page.waitForTimeout(400);
  const r = await page.evaluate(([code]) => new Promise(res => { const g = window.__game; g.bolts = []; g.hostileShots = []; g.player.x = g.w / 2; const d = eval(code); g.drones = [d]; window.__R.pin = { o: d, dy: 260 }; const t0 = performance.now(), c0 = g.runClock; let snap = false; const f = () => { if (!snap && performance.now() - t0 > 150) { snap = true; } if (d.hp <= 0 || performance.now() - t0 > 20000) { window.__R.pin = null; res({ dead: d.hp <= 0, wall: +((performance.now() - t0) / 1000).toFixed(3), game: +(g.runClock - c0).toFixed(3) }); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }), [mk(hp)]);
  res.tests.push({ test: 'drone' + hp, label, family, level, rapid, weapon: eq.weapon, laserPulse: eq.laserPulse, ...r }); console.log(JSON.stringify(res.tests.at(-1)));
}
// screenshot beam on a target
await page.evaluate(([f, l, r]) => window.__equip(f, l, r), ['pulse', 5, 4]); await page.waitForTimeout(300);
await page.evaluate((code) => { const g = window.__game; g.player.x = g.w / 2; const d = eval(code); d.hp = 9999; d.__t = 1; g.drones = [d]; window.__R.pin = { o: d, dy: 260 }; }, mk(9999)); await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/r14-beam-on-target.png` });
await page.evaluate(() => { const g = window.__game; window.__R.pin = null; g.drones = []; });
for (let k = 0; k < 3; k++) await melt('PULSE LANCE I rapid4 (beam)', 'pulse', 5, 4, 60);
for (let k = 0; k < 2; k++) await melt('LIQUIDITY BEAM IV rapid4 (laser pulse bolts)', 'bb', 4, 4, 60);
await melt('LIQUIDITY BEAM I rapid0 (starter)', 'bb', 1, 0, 60);
await melt('LIQUIDITY BEAM I rapid4', 'bb', 1, 4, 60);
await melt('PULSE LANCE I rapid4 (beam) 200hp', 'pulse', 5, 4, 200);
await melt('LIQUIDITY BEAM IV rapid4 200hp', 'bb', 4, 4, 200);
await melt('LIQUIDITY BEAM I rapid4 200hp', 'bb', 1, 4, 200);
fs.writeFileSync('/workspace/pw/logs14/beam-melt.json', JSON.stringify(res, null, 1));
fs.writeFileSync('/workspace/pw/logs14/beam-console.json', JSON.stringify(consoleMsgs.filter(m => !['log', 'debug', 'info'].includes(m.type)), null, 1));
console.log(JSON.stringify(res.equipBeam), JSON.stringify(res.noBolts));
await browser.close();
