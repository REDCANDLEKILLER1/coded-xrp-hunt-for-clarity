import { open14 } from '../pw/common14.mjs';
import { HOOKS18 } from './hooks18.mjs';
import fs from 'fs';
const [,, scenario='cruise', seconds='240', W='1280', H='800'] = process.argv;
const outDir = `/workspace/pw18/out18-${process.env.TAG||''}${process.env.CAMPAIGN==='1'?'campaign-':''}${scenario}-${W}x${H}`; fs.mkdirSync(outDir, { recursive: true });
const { browser, page, consoleMsgs, net } = await open14({ throttle: +(process.env.THROTTLE||0), w: +W, h: +H, mobile: +W < 600, url: process.env.CAMPAIGN==='1' ? (process.env.BASE||'http://localhost:5173')+'/' : (process.env.BASE||'http://localhost:5173')+'/?flight' });
if (process.env.CAMPAIGN==='1') { await page.waitForTimeout(3000); await page.getByText('BEGIN DEFENSE').click(); await page.waitForTimeout(1500); } else { await page.keyboard.press('Shift'); }
await page.evaluate(({ scenario }) => {
  const g = window.__game; const T0 = performance.now(); const now = () => +((performance.now() - T0) / 1000).toFixed(2);
  const L = window.__log = { events: [], samples: [], dialogue: [], shots: [], cfg: { scenario } };
  const ev = (type, data = {}) => { const e = { t: now(), type, wave: g.wave, score: g.score, mode: g.mode, hp: g.player.hp, ...data }; L.events.push(e); if (data.shot) L.shots.push(e); };
  window.__ev = ev; window.__natural = false;

  // ---- round-4 instrumentation ----
  L.kills = []; L.requests = []; L.breaks = []; L.wmBolts = { burst: 0, normal: 0 }; L.bursts = [];
  const origCK = g.chainKillScore.bind(g);
  g.chainKillScore = (base) => { const before = g.chain.mult; const r = origCK(base); const prev = L.kills.at(-1); L.kills.push({ t: now(), mult: g.chain.mult, count: g.chain.count, base, paid: r, wave: g.wave, gap: prev ? +(now() - prev.t).toFixed(2) : null, burst: !!(g.wingman && g.wingman.burst > 0) }); if (g.chain.mult > before && [3,5,8,10].includes(g.chain.mult)) ev('milestone', { mult: g.chain.mult, shot: true }); return r; };
  const origSD = g.setDialogue.bind(g);
  g.setDialogue = (speaker, text, pr = 0) => { const cur = g.dialogue.find(e => e.speaker === speaker); const q0 = g.dialogueQueue[speaker].length; const r0 = { t: now(), speaker, text, pr, curText: cur?.text ?? null, curAge: cur ? +cur.age.toFixed(2) : null, deferred: !!(cur && cur.text !== text && cur.age < 2.2), q0 }; L.requests.push(r0); const ret = origSD(speaker, text, pr); r0.q1 = g.dialogueQueue[speaker].length; r0.shedSuspect = r0.deferred && r0.q1 <= r0.q0; if (/There it goes/.test(text)) ev('gloat', { shot: true }); return ret; };
  const origUW2 = g.updateWingman.bind(g);
  g.updateWingman = (d) => { const b = g.bolts.length; const burstOn = !!(g.wingman && g.wingman.burst > 0); origUW2(d); const n = Math.max(0, g.bolts.length - b); if (g.wingman || n) L.wmBolts[burstOn ? 'burst' : 'normal'] += n; };
  let prevCount = 0, prevBest = 0, burstOn = false, burstStart = 0, firstHostile = null; const hs = new WeakSet(); let graceHostile = 0;
  window.__poll = () => {
    const t = now();
    if (g.chain.count === 0 && prevCount >= 3) L.breaks.push({ t, count: prevCount, mult: prevBest }); // approximated; real loss tracked by lines
    prevCount = g.chain.count; prevBest = g.chain.mult;
    const bo = !!(g.wingman && g.wingman.burst > 0); if (bo && !burstOn) { burstStart = t; } if (!bo && burstOn) L.bursts.push({ start: burstStart, end: t }); burstOn = bo;
    for (const s of g.hostileShots) if (!hs.has(s)) { hs.add(s); if (firstHostile === null) { firstHostile = t; ev('first_hostile_shot', { runClock: +g.runClock.toFixed(2) }); } if (g.wave === 1 && g.runClock < 18) graceHostile++; }
    L.graceHostile = graceHostile;
  };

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
  let held = new Set();
  const key = (k, down) => { if (down === held.has(k)) return; down ? held.add(k) : held.delete(k); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code: k })); };
  const seen = new WeakSet(); let whales = 0; let lastStrat = null, lastMode = null, lastWm = 'none', bossOn = false, lastWave = g.wave;
  const live = new Map(); let lastSig = '', sameSince = performance.now(), frozenReported = false, invulnOff = false;
  L.state = { whales: 0 };
  window.__invulnOff = () => { invulnOff = true; ev('invuln_off'); };
  const tick = () => {
    try {
      const t = now(); window.__poll(); window.__poll14();
      // --- test-only cheats (page-side injection, not a branch change) ---
      if (g.mode === 'play' && !invulnOff) {
        if (scenario === 'hurt') { g.player.hp = 1; }
        if (!window.__natural) g.playerHitClock = Math.max(g.playerHitClock, 0.05);
      }
      // --- logging ---
      if (g.mode !== lastMode) { ev('mode', { to: g.mode, from: lastMode, shot: ['results', 'victory'].includes(g.mode) }); lastMode = g.mode; }
      { const ag = g.actGrade; if (ag && !window.__gOn) { window.__gOn = true; window.__gT0 = t; window.__gN = (window.__gN || 0) + 1; ev('grade_show', { grade: ag.grade, kills: ag.kills, bestMult: ag.bestMult, hits: ag.hits, lived: ag.wingmanLived, n: window.__gN, act: g.missionDirector.currentAct?.key ?? null, boss: !!g.boss, shot: true }); }
      if (ag && window.__gOn && window.__gN % 2 === 1 && t - window.__gT0 > 0.8) window.__wantTap = true;
      if (!ag && window.__gOn) { window.__gOn = false; ev('grade_hide', { dur: +(t - window.__gT0).toFixed(2), how: window.__gTapped ? 'tap' : 'auto', n: window.__gN, act: g.missionDirector.currentAct?.key ?? null }); window.__gTapped = false; window.__wantTap = false; }
      if (g.runGrade && !window.__rgOn) { window.__rgOn = true; ev('run_grade', { grade: g.runGrade.grade, kills: g.runGrade.kills, bestMult: g.runGrade.bestMult, hits: g.runGrade.hits, lived: g.runGrade.wingmanLived, shot: true }); } if (!g.runGrade) window.__rgOn = false;
      const pc = g.chainPayoffClock; if (pc > 0 && !window.__payOn) { window.__payOn = true; window.__payT0 = t; ev('payoff_start', { clock: +pc.toFixed(2), mult: g.chain.mult, shot: true }); } if (pc <= 0 && window.__payOn) { window.__payOn = false; ev('payoff_end', { dur: +(t - window.__payT0).toFixed(2) }); } }
      { const a = g.missionDirector.currentAct?.key ?? null; if (a !== window.__lastAct) { ev('act', { act: a, idx: g.missionDirector.currentActIndex, fill: g.drones.filter(d=>d.filler).length, auth: g.drones.filter(d=>!d.filler).length }); window.__lastAct = a; if (a === 'boarding' || a === 'earth_defended') window.__done = window.__done || t; } const fl = g.drones.filter(d => d.filler && d.stance === 'fleeing').length; if (fl > 0 && !window.__recalled) { window.__recalled = true; ev('recall', { act: a, fleeing: fl, total: g.drones.filter(d=>d.filler).length }); } if (fl === 0 && window.__recalled && g.drones.filter(d=>d.filler).length === 0) window.__recalled = false; }
      if (g.wave !== lastWave) { ev('wave', { from: lastWave, to: g.wave }); lastWave = g.wave; }
      const strat = g.rckDirector.strategy; if (strat !== lastStrat) { ev('strategy', { to: strat, decisions: g.rckDirector.decisions }); lastStrat = strat; }
      const wm = g.wingman ? g.wingman.mode : (g.wingmanDown ? 'ejected' : 'none');
      if (wm !== lastWm) { ev('wingman', { to: wm, whp: g.wingman?.body.hp, shot: wm === 'ejected' || wm === 'evade' }); lastWm = wm; }
      const b = !!(g.boss && g.boss.state === 'fight'); if (b !== bossOn) { ev(b ? 'boss_start' : 'boss_end', { boss: g.boss?.bossKey, shot: true }); bossOn = b; }
      for (const d of g.drones) if (!seen.has(d)) { seen.add(d); (L.spawns ||= []).push({ t, f: !!d.filler, k: d.enemyKey, boss: !!g.boss });  if (d.enemyKey === 'whale_scout') { whales++; L.state.whales = whales; ev('whale', { n: whales, shot: whales <= 2 }); } }
      { const bs = g.hazards.filter(h => h.hazardKey === 'clarity_beacon'); for (const h of bs) window.__beaconWatch.add(h); for (const h of [...window.__beaconWatch]) if (!bs.includes(h)) { window.__beaconWatch.delete(h); const near = Math.hypot(h.x - g.player.x, h.y - g.player.y) < 80; L.beacons.push({ t, ev: near ? 'pickup' : 'gone', hp: g.player.hp, y: Math.round(h.y), px: Math.round(g.player.x), hx: Math.round(h.x) }); } }
      const cur = new Set();
      for (const e of g.dialogue) { const id = e.speaker + '|' + e.text; cur.add(id); if (!live.has(id)) { live.set(id, t); ev('line', { speaker: e.speaker, text: e.text, lines: g.dialogue.length, shot: g.dialogue.length > 1 }); } }
      for (const [id, start] of live) if (!cur.has(id)) { live.delete(id); const [speaker, text] = id.split('|'); L.dialogue.push({ start, end: t, dur: +(t - start).toFixed(2), speaker, text, wave: g.wave }); }
      if (g.upgradeOffer.length && !L.offerAt) { L.offerAt = t; ev('levelup', { offer: [...g.upgradeOffer] }); }
      if (!g.upgradeOffer.length) L.offerAt = null;
      // freeze detection: playing, not paused, no offer, no launch; world hash unchanged for 2 s
      const sig = g.drones.map(d => d.x.toFixed(1) + d.y.toFixed(1)).join() + g.hostileShots.length + g.score + g.bolts.map(b => b.y.toFixed(0)).join();
      if (sig !== lastSig) { lastSig = sig; sameSince = performance.now(); frozenReported = false; }
      else if (g.mode === 'play' && !g.paused && !g.upgradeOffer.length && performance.now() - sameSince > 2000 && !frozenReported) { frozenReported = true; ev('FREEZE', { launch: g.launchClock, boss: g.boss?.state, shot: true }); }
      if (Math.floor(t * 2) !== L._s) { L._s = Math.floor(t * 2); L.samples.push({ t, wave: g.wave, score: g.score, base: g.baseScore, mode: g.mode, hp: g.player.hp, strat, wm, whp: g.wingman?.body.hp, wx: g.wingman ? Math.round(g.wingman.body.x - g.player.x) : null, wy: g.wingman ? Math.round(g.wingman.body.y - g.player.y) : null, drones: g.drones.length, shots: g.hostileShots.length, boss: g.boss?.state ?? null, cadence: g.directorCadence, lvl: g.xpLevel, chain: g.chain.mult, cc: g.chain.count, rc: +g.runClock.toFixed(1), wbur: g.wingman ? +g.wingman.burst.toFixed(1) : null, act: g.missionDirector.currentAct?.key ?? null, dec: g.rckDirector.decisions, fill: g.drones.filter(d => d.filler).length, flee: g.drones.filter(d => d.filler && d.stance === 'fleeing').length, auth: g.drones.filter(d => !d.filler).length, load: (() => { try { return g.arenaLoad(); } catch { return null; } })(), cap: (() => { try { return g.arenaEnemyCap(); } catch { return null; } })(), grp: g.earthEncounterDirector?.currentGroupNumber ?? null, mission: !!g.missionDirector.activeMission, haz: g.hazards.length, gl: g.earthEncounterDirector?.currentGroupLabel ?? null, clk: +g.clock.toFixed(2), sh: g.shield, wh: g.warship?.state ?? null }); }
      // --- pilot ---
      if (g.mode === 'play' && !g.upgradeOffer.length) {
        const p = g.player; const lane = g.playerLane();
        let tx, ty = lane.bottom - 40;
        if (scenario === 'camp') { tx = g.w * 0.3; }
        else {
          let wsx = null; if (g.warship && g.warship.state === 'fight') { try { const sys = g.warshipDirector.targetableSystems; if (sys && sys.length) { const r = g.warshipSystemBox(sys[0]); wsx = r.x + r.w / 2; } } catch (e) {} }
          const tgt = wsx !== null ? { x: wsx, y: 0 } : g.boss && g.boss.state === 'fight' ? g.boss : g.drones.reduce((lo, d) => (lo === null || d.y > lo.y ? d : lo), null);
          tx = tgt ? tgt.x : g.w / 2;
          // dodge: score candidate x positions by danger
          let best = tx, bestScore = Infinity;
          for (let dx = -240; dx <= 240; dx += 24) {
            const cx = Math.max(30, Math.min(g.w - 30, p.x + dx)); let danger = Math.abs(cx - tx) * 0.02 + Math.abs(dx) * 0.005;
            for (const s of g.hostileShots) { for (let k = 0; k <= 6; k++) { const tt = k * 0.12; const sx = s.x + (s.vx || 0) * tt, sy = s.y + (s.vy || 0) * tt; if (Math.abs(sx - cx) < 34 && Math.abs(sy - ty) < 40) danger += 10 - k; } }
            for (const d of g.drones) if (Math.abs(d.x - cx) < 46 && d.y > ty - 260 && d.y < ty + 30) danger += 6;
            if (danger < bestScore) { bestScore = danger; best = cx; }
          }
          tx = best;
          const near = g.hostileShots.filter(s => Math.hypot(s.x - p.x, s.y - p.y) < 90).length;
          if (near >= 3 && g.bombs > 0 && Math.random() < 0.05) { key('b', true); key('b', false); ev('bomb'); }
          if (g.special >= 100 && g.drones.length >= 4) { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' })); }
        }
        key('ArrowLeft', tx < p.x - 8); key('ArrowRight', tx > p.x + 8);
        key('ArrowUp', ty < p.y - 8); key('ArrowDown', ty > p.y + 8);
      } else { for (const k of [...held]) key(k, false); }
    } catch (err) { (window.__log.errors ||= []).push(String(err.stack || err)); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, { scenario });
await page.evaluate((n)=>{window.__natural=n}, process.env.NATURAL==='1');
await page.evaluate(HOOKS18); if (process.env.SCENESHOTS==='1') await page.evaluate(() => { window.__SCENESHOTS = true; }); await page.evaluate(() => { window.__log.r18 = window.__r18; });
const HUNG = []; let hungHandled = false;
const ev2 = (fn, arg) => Promise.race([page.evaluate(fn, arg), new Promise((_, rej) => setTimeout(() => rej(new Error('HUNG')), 20000))]);
async function onHung(where) {
  if (hungHandled) return; hungHandled = true;
  const rec = { where, wall: new Date().toString(), frames: null };
  try { const c = await page.context().newCDPSession(page); await c.send('Debugger.enable'); const p = new Promise(r => c.once('Debugger.paused', r)); await c.send('Debugger.pause'); const ev = await Promise.race([p, new Promise(r => setTimeout(() => r(null), 8000))]); rec.frames = ev ? ev.callFrames.slice(0, 12).map(f => `${f.functionName || '(anon)'} ${f.url.replace(/^https?:\/\/[^/]+/, '')}:${f.location.lineNumber + 1}`) : 'pause-timeout (renderer not interruptible)'; await c.send('Debugger.resume').catch(() => {}); } catch (e) { rec.err = String(e); }
  try { await Promise.race([page.screenshot({ path: `${outDir}/HUNG.png` }), new Promise((_, r) => setTimeout(() => r(new Error('shot timeout')), 10000))]); } catch (e) { rec.shot = String(e); }
  fs.writeFileSync(`${outDir}/hung.json`, JSON.stringify(rec, null, 1)); console.log('HUNG', JSON.stringify(rec));
}
let lastDump = 0;
if (process.env.START_ACT) { await page.evaluate((act) => { const g = window.__game; g.deployFromMap('ledger_prime', 'EARTH', { planetKey: 'ledger_prime', missionKey: 'earth_ledger_prime', checkpointKey: 'x', checkpointLabel: 'TEST', resumeActKey: act, shipKey: g.selectedShipKey, weaponTier: 1, bombs: 3, score: 0, savedAt: Date.now(), xpLevel: +(window.__xp || 1), barrels: 0 }); }, process.env.START_ACT); }
const T = +seconds * 1000, start = Date.now(); let shotN = 0, nextEvent = 0; let restartedAt = null; let resultsSeen = 0;
const snap = async (name) => { const f = `${outDir}/${String(++shotN).padStart(2, '0')}-${name}.png`; await Promise.race([page.screenshot({ path: f }), new Promise((_, r) => setTimeout(() => r(new Error('HUNG')), 20000))]); return f; };
await snap('start');
let invulnOffDone = false;
while (Date.now() - start < T) {
  await page.waitForTimeout(200);
  try {
  if (process.env.STOP_AT_BOSS_END==='1' && await ev2((sa) => { const E = window.__log.events.filter(e => e.type === 'act'); const i = E.findIndex(e => e.act === sa); return i >= 0 && E.slice(i + 1).some(e => e.act !== sa); }, process.env.START_ACT)) { await page.waitForTimeout(3000); break; }
  if (process.env.STOP_AT_BOARD==='1' && await ev2(() => window.__done && (performance.now()/1000) > 0)) { await page.waitForTimeout(8000); break; }
  if (process.env.CAMPAIGN==='1') { for (const name of ['SKIP','CONTINUE']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count() && await b.first().isVisible().catch(()=>false)) { await b.first().click({ timeout: 1000 }).catch(()=>{}); await ev2((n) => window.__ev('dom_click', { n }), name); break; } } }
  if (await ev2(() => !!window.__wantTap && !window.__game.talkScene)) { await ev2(() => { window.__wantTap = false; window.__gTapped = true; }); const vp = page.viewportSize(); await page.mouse.click(vp.width / 2, vp.height * 0.7); }
  const st = await ev2((from) => { const g = window.__game; const L = window.__log; const offer = g.upgradeOffer.length && g.upgradeArmClock <= 0 ? (() => { const c = g.upgradeCards()[0]; const r = g.canvas.getBoundingClientRect(); return { x: r.left + (c.rect.x + c.rect.w / 2) * r.width / g.w, y: r.top + (c.rect.y + c.rect.h / 2) * r.height / g.h, kind: c.kind }; })() : null; return { mode: g.mode, offer, newEvents: L.events.slice(from), n: L.events.length }; }, nextEvent);
  nextEvent = st.n;
  for (const e of st.newEvents) if (e.shot) await snap(`${e.type}${e.to ? '-' + e.to : ''}-w${e.wave}`);
  if (st.offer) { await page.mouse.click(st.offer.x, st.offer.y); await ev2((k) => window.__ev('picked', { kind: k }), st.offer.kind); }
  // camp scenario: drop invulnerability at 60% of the run to test death/game over/restart
  if (!invulnOffDone && Date.now() - start > T * 0.6 && scenario === 'camp') { invulnOffDone = true; await ev2(() => window.__invulnOff()); }
  if (st.mode === 'results' || st.mode === 'victory') {
    resultsSeen++;
    if (resultsSeen === 10) { await snap('results'); await page.keyboard.press('Enter'); restartedAt = Date.now(); await ev2(() => window.__ev('restart_pressed')); }
  } else resultsSeen = 0;
  if (Date.now() - lastDump > 30000) { lastDump = Date.now(); const lg = await ev2(() => ({ ...window.__log, journal: window.__codedLineJournal, Vp: { plays: window.__V.plays.map(({listening, ...r}) => r), staged: window.__V.staged } })); fs.writeFileSync(`${outDir}/log.partial.json`, JSON.stringify({ at: new Date().toString(), ...lg })); }
  } catch (e) { if (String(e).includes('HUNG')) { await onHung('loop'); break; } else { console.log('loop err', String(e).slice(0, 200)); } }
}
await snap('end').catch(() => {});
let log; try { log = await ev2(() => ({ ...window.__log, journal: window.__codedLineJournal, Vp: { plays: window.__V.plays.map(({listening, ...r}) => r), staged: window.__V.staged } })); } catch (e) { log = JSON.parse(fs.readFileSync(`${outDir}/log.partial.json`, 'utf8')); log.hungFinal = true; }
log.console = consoleMsgs; log.net = net; log.V = await ev2(() => { const V = window.__V; return { staged: V.staged, plays: V.plays.map(({listening, ...r}) => r), texts: V.texts }; }).catch(() => null);
fs.writeFileSync(`${outDir}/log.json`, JSON.stringify(log, null, 1));
console.log('done', scenario, 'events', log.events.length, 'errors', (log.errors || []).length, 'console', consoleMsgs.filter(m => m.type !== 'log' && m.type !== 'debug').length);
await browser.close();
