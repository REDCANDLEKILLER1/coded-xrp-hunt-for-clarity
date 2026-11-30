import fs from 'fs';
let s = fs.readFileSync('bot8.mjs', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('MISSING: ' + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("import { open } from './common.mjs';", "import { open14 } from './common14.mjs';");
rep("const outDir = `/workspace/pw/out8-${process.env.CAMPAIGN==='1'?'campaign-':''}${scenario}-${W}x${H}`;", "const outDir = `/workspace/pw/out14-${process.env.TAG||''}${process.env.CAMPAIGN==='1'?'campaign-':''}${scenario}-${W}x${H}`;");
rep("await open({ w: +W, h: +H, mobile: +W < 600, url:", "await open14({ throttle: +(process.env.THROTTLE||0), w: +W, h: +H, mobile: +W < 600, url:");
rep("const { browser, page, consoleMsgs }", "const { browser, page, consoleMsgs, net }");
// real gesture for voice
rep("if (process.env.CAMPAIGN==='1') { await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500); }",
 "if (process.env.CAMPAIGN==='1') { await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500); } else { await page.keyboard.press('Shift'); }");
// natural mode: no invuln
rep("g.playerHitClock = Math.max(g.playerHitClock, 0.05);", "if (!window.__natural) g.playerHitClock = Math.max(g.playerHitClock, 0.05);");
rep("window.__ev = ev;", `window.__ev = ev; window.__natural = ${'${process.env.NATURAL}'==='1'};`.replace("${'${process.env.NATURAL}'==='1'}", "__NAT__"));
// instrumentation block
rep("  let held = new Set();", `
  // ---- round-14 instrumentation ----
  L.hits = []; L.kills14 = []; L.beacons = []; L.groups = []; L.strafe = [];
  const origDP = g.damagePlayer.bind(g);
  g.damagePlayer = (dmg, x, y) => { const hp0 = g.player.hp, sh0 = g.shield, ic0 = g.playerHitClock; const r = origDP(dmg, x, y); L.hits.push({ t: now(), dmg, hp0, hp1: g.player.hp, sh0, sh1: g.shield, ic0, act: g.missionDirector.currentAct?.key ?? null }); return r; };
  const origRK = g.registerKill.bind(g);
  g.registerKill = (d) => { const r = origRK(d); L.kills14.push({ t: now(), k: d.enemyKey || d.hazardKey, wm: !!d.lastHitByWingman, mode: g.wingman ? g.wingman.mode : null, filler: !!d.filler }); return r; };
  const bseen = new WeakSet(); let lastGroup = null; let lastWmMode = null;
  window.__poll14 = () => {
    const t = now();
    for (const h of g.hazards) if (h.hazardKey === 'clarity_beacon' && !bseen.has(h)) { bseen.add(h); L.beacons.push({ t, ev: 'spawn', hp: g.player.hp, max: g.playerDef().hp, x: Math.round(h.x), y: Math.round(h.y) }); h.__bt = t; }
    for (const h of bseen.has ? [] : []) {}
    const gl = g.earthEncounterDirector?.currentGroupLabel ?? null; const key = (g.missionDirector.currentAct?.key ?? '') + '|' + gl + '|' + g.earthEncounterDirector?.currentGroupNumber;
    if (key !== lastGroup) { lastGroup = key; L.groups.push({ t, act: g.missionDirector.currentAct?.key ?? null, label: gl, n: g.earthEncounterDirector?.currentGroupNumber ?? null, auth: g.drones.filter(d => !d.filler).length, haz: g.hazards.length, rc: +g.runClock.toFixed(1), clock: +g.clock.toFixed(1) }); }
    const m = g.wingman ? g.wingman.mode : 'none';
    if (m !== lastWmMode) { L.strafe.push({ t, from: lastWmMode, to: m, kills: L.kills14.length, whp: g.wingman?.body.hp }); lastWmMode = m; }
  };
  window.__beaconWatch = new Set();
  let held = new Set();`);
rep("const t = now(); window.__poll();", "const t = now(); window.__poll(); window.__poll14();");
// pickup of beacon: detect beacon in hazards list that disappears with player near
rep("const cur = new Set();", `{ const bs = g.hazards.filter(h => h.hazardKey === 'clarity_beacon'); for (const h of bs) window.__beaconWatch.add(h); for (const h of [...window.__beaconWatch]) if (!bs.includes(h)) { window.__beaconWatch.delete(h); const near = Math.hypot(h.x - g.player.x, h.y - g.player.y) < 80; L.beacons.push({ t, ev: near ? 'pickup' : 'gone', hp: g.player.hp, y: Math.round(h.y), px: Math.round(g.player.x), hx: Math.round(h.x) }); } }
      const cur = new Set();`);
// samples extras
rep("haz: g.hazards.length }); }", "haz: g.hazards.length, gl: g.earthEncounterDirector?.currentGroupLabel ?? null, clk: +g.clock.toFixed(2), sh: g.shield, wh: g.warship?.state ?? null }); }");
// warship targeting
rep("const tgt = g.boss && g.boss.state === 'fight' ? g.boss : g.drones.reduce", "let wsx = null; if (g.warship && g.warship.state === 'fight') { try { const sys = g.warshipDirector.targetableSystems; if (sys && sys.length) { const r = g.warshipSystemBox(sys[0]); wsx = r.x + r.w / 2; } } catch (e) {} }\n          const tgt = wsx !== null ? { x: wsx, y: 0 } : g.boss && g.boss.state === 'fight' ? g.boss : g.drones.reduce");
fs.writeFileSync('bot14.mjs', s.replace('__NAT__', "(process.env.NATURAL==='1')"));
