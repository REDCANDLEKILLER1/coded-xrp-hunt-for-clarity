import { open14 } from './common14.mjs'; import fs from 'fs';
const { browser, page } = await open14({ w: 1280, h: 800, url: 'http://localhost:5173/' });
await page.waitForTimeout(2500); await page.getByText('BEGIN DEFENSE').click();
for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); const b = page.getByRole('button', { name: 'SKIP', exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play')) break; }
await page.evaluate(async () => { const g = window.__game; window.__GD = await import('/src/game/content/GroundDefense.ts'); setInterval(() => { g.playerHitClock = Math.max(g.playerHitClock, 1); g.drones = []; g.hostileShots = []; }, 100); });
const relay = (hpSet) => page.evaluate((hpSet) => { const g = window.__game; g.hazards = g.hazards.filter(h => h.hazardKey !== 'clarity_beacon'); g.player.hp = hpSet; const GD = window.__GD; const key = 'shield_relay'; g.hazards.push({ x: 300, y: 200, w: 38, h: 38, vx: 0, vy: 0, hp: 1, hazardKey: key, side: 1, fireClock: 0, ground: GD.groundDefense(key, 'gx' + Math.random()) }); const h = g.hazards.at(-1); const before = g.beaconCooldown; g.damageGround(h, 999); const beacons = g.hazards.filter(x => x.hazardKey === 'clarity_beacon').length; return { mode: g.mode, paused: g.paused, act: g.missionDirector.currentAct?.key, activeMission: !!g.missionDirector.activeMission, hpSet, maxHp: g.playerDef().hp, cdBefore: +before.toFixed(1), cdAfter: +g.beaconCooldown.toFixed(1), beacons }; }, hpSet);
const out = [];
out.push({ step: 'campaign: relay kill at hp 2/3', ...(await relay(2)) });
// pickup right away: put the player on the beacon
out.push({ step: 'campaign: fly through the beacon at hp 1', ...(await page.evaluate(() => new Promise(res => { const g = window.__game; const b = g.hazards.find(h => h.hazardKey === 'clarity_beacon'); if (!b) return res({ none: true }); g.player.hp = 1; const hp0 = g.player.hp; const t = setInterval(() => { g.player.x = b.x; g.player.y = b.y; }, 16); setTimeout(() => { clearInterval(t); res({ hp0, hp1: g.player.hp, beaconLeft: g.hazards.includes(b), runClock: +g.runClock.toFixed(1) }); }, 600); }))) });
const rc0 = await page.evaluate(() => window.__game.runClock);
await page.waitForTimeout(95000);
out.push({ step: 'campaign: cooldown after 95 s real play', ...(await page.evaluate((rc0) => { const g = window.__game; return { cd: +g.beaconCooldown.toFixed(1), runClockAdvanced: +(g.runClock - rc0).toFixed(1), mode: g.mode, paused: g.paused }; }, rc0)) });
out.push({ step: 'campaign: relay kill at hp 2/3 after 95 s', ...(await relay(2)) });
// arcade comparison
await page.goto('http://localhost:5173/?flight'); await page.waitForFunction(() => window.__game, null, { timeout: 30000 }).catch(() => {});
fs.writeFileSync('/workspace/pw/logs14/beacon-ration2.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
await browser.close();
