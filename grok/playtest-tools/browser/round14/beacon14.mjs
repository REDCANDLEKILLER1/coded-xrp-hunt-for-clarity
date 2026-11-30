import { open14 } from './common14.mjs'; import fs from 'fs';
const { browser, page } = await open14({ w: 1280, h: 800, url: 'http://localhost:5173/' });
await page.waitForTimeout(2500); await page.getByText('BEGIN DEFENSE').click();
for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); const b = page.getByRole('button', { name: 'SKIP', exact: true }); if (await b.count() && await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => {}); if (await page.evaluate(() => window.__game.launchClock === 0 && window.__game.mode === 'play')) break; }
await page.evaluate(async () => { const g = window.__game; window.__GD = await import('/src/game/content/GroundDefense.ts'); g.playerHitClock = 5; setInterval(() => { g.playerHitClock = Math.max(g.playerHitClock, 1); }, 100); });
const relay = (hpSet) => page.evaluate((hpSet) => { const g = window.__game; g.drones = []; g.hostileShots = []; g.hazards = g.hazards.filter(h => h.hazardKey !== 'clarity_beacon'); g.player.hp = hpSet; const GD = window.__GD; const key = 'shield_relay'; g.hazards.push({ x: 300, y: 200, w: 38, h: 38, vx: 0, vy: 0, hp: 1, hazardKey: key, side: 1, fireClock: 0, ground: GD.groundDefense(key, 'gx' + Math.random()) }); const h = g.hazards.at(-1); const before = g.beaconCooldown; g.damageGround(h, 999); const beacons = g.hazards.filter(x => x.hazardKey === 'clarity_beacon').length; return { hpSet, maxHp: g.playerDef().hp, cdBefore: +before.toFixed(1), cdAfter: +g.beaconCooldown.toFixed(1), beacons }; }, hpSet);
const out = [];
out.push({ step: 'relay kill at FULL hull (3/3)', ...(await relay(3)) });
out.push({ step: 'relay kill at 3/3 hull minus 0 (hp 2 = 67%)', ...(await relay(2)) });
out.push({ step: 'second relay kill immediately, hp 1 (cooldown should block)', ...(await relay(1)) });
await page.waitForTimeout(10000);
out.push({ step: 'cooldown after 10 s real', cd: await page.evaluate(() => +window.__game.beaconCooldown.toFixed(1)) });
// pickup: place player on beacon
const pick = await page.evaluate(() => new Promise(res => { const g = window.__game; const b = g.hazards.find(h => h.hazardKey === 'clarity_beacon'); if (!b) return res({ none: true }); g.player.hp = 1; g.player.x = b.x; g.player.y = b.y; const hp0 = g.player.hp; setTimeout(() => res({ hp0, hp1: g.player.hp, shield: g.shield, banner: g.missionBannerText }), 400); }));
out.push({ step: 'fly through beacon at hp 1', ...pick });
fs.writeFileSync('/workspace/pw/logs14/beacon-ration.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
await browser.close();
