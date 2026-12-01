// Round 16-18 instrumentation, installed after bot14's hooks (page-side, test-only).
export const HOOKS18 = () => {
  const g = window.__game; const V = window.__V; const L = window.__log; const now = () => V.now();
  const R = window.__r18 = { scenes: [], lines: [], draws: {}, wmEvents: [], bossFirst: [], talkTaps: 0, gradeTapBlocked: 0, phaseLog: [], repairs: [], shieldRegen: [], descent: [] };
  const phase = () => g.earthEntry ? 'earth_entry' : (g.cloudDescent !== null ? 'cloud_descent' : (g.talkScene ? 'talk' : (g.launchClock > 0 ? 'launch' : (g.missionDirector.currentAct?.key ?? g.mode))));
  window.__phase18 = phase;
  // --- talk scenes ---
  let curLine = null;
  const lineStart = (scene) => {
    const line = scene.lines[scene.index];
    curLine = { t0: now(), idx: scene.index, n: scene.lines.length, speaker: line.speaker, text: line.text, bossKey: scene.bossKey, playIdx: V.plays.length, firstDraw: null, drawImgOk: null, drawName: null, phase: phase(), sceneId: R.scenes.length - 1 };
    R.lines.push(curLine);
    if (window.__SCENESHOTS) window.__ev('scene', { shot: true, to: line.speaker + '-' + (scene.bossKey || 'opening') + '-' + scene.index });
  };
  const origOpen = g.openTalkScene.bind(g);
  g.openTalkScene = (lines, bossKey = null) => {
    R.scenes.push({ t0: now(), bossKey, n: lines?.length, first: lines?.[0]?.speaker, firstText: lines?.[0]?.text, phase: phase(), wmInFight: !!g.wingman, prevPlaying: V.plays.filter(p => p.end === null).map(p => p.src) });
    const r = origOpen(lines, bossKey); if (g.talkScene) lineStart(g.talkScene); return r;
  };
  let advanceCause = null;
  const origAdv = g.advanceTalkScene.bind(g);
  g.advanceTalkScene = () => {
    const sc = g.talkScene;
    if (curLine && sc) { curLine.t1 = now(); curLine.clockAtAdv = +sc.clock.toFixed(3); curLine.voiceEndedFlag = g.talkVoiceEnded; curLine.cause = advanceCause || (g.talkVoiceEnded ? 'voice-ended' : 'backstop'); }
    advanceCause = null;
    const r = origAdv();
    if (g.talkScene) lineStart(g.talkScene); else { const s = R.scenes.at(-1); if (s) s.t1 = now(); curLine = null; }
    return r;
  };
  // tap-caused advance detection: wrap consumeTap during scenes
  const origTap = g.input.consumeTap.bind(g.input);
  g.input.consumeTap = () => { const v = origTap(); if (v && g.talkScene) { advanceCause = 'tap'; R.talkTaps++; } return v; };
  const origDraw = g.drawTalkScene.bind(g);
  g.drawTalkScene = () => {
    if (curLine && curLine.firstDraw === null && g.talkScene) {
      curLine.firstDraw = now();
      const sp = curLine.speaker; let img;
      if (sp === 'wingman') img = g.talkAvatars.wingman; else if (sp === 'xrpman') img = g.talkAvatars.xrpman;
      else { const bk = g.talkScene.bossKey; img = bk === 'regulatory_warship' ? g.assets.getImage('bosses', 'regulatory_warship') : (bk ? (() => { const d = g.bossDef(bk); return d ? g.assets.getImage(d.sprite.category, d.sprite.id) : null; })() : null); }
      curLine.drawImgOk = !!(img && img.complete && img.naturalWidth > 0); curLine.imgSrc = img?.src?.replace(/^https?:\/\/[^/]+/, '') ?? null;
    }
    return origDraw();
  };
  // --- wingman presence per frame ---
  const origDW = g.drawWingman.bind(g);
  let drewThisFrame = false;
  g.drawWingman = () => { drewThisFrame = true; return origDW(); };
  const origRender = g.render.bind(g);
  g.render = (...a) => { drewThisFrame = false; const r = origRender(...a); return r; };
  let lastMode = null, lastPh = null;
  const frame = () => {
    try {
      const ph = phase(); const wm = g.wingman ? g.wingman.mode : (g.wingmanDown ? 'down' : 'none');
      if (g.mode === 'play' && g.wingmanEnabled) {
        const d = R.draws[ph] ||= { frames: 0, present: 0, drawn: 0, presentNotDrawn: 0, down: 0 };
        d.frames++; if (wm === 'down' || wm === 'ejected') d.down++; else if (wm !== 'none') { d.present++; if (drewThisFrame) d.drawn++; else d.presentNotDrawn++; }
      }
      if (ph !== lastPh) { R.phaseLog.push({ t: now(), ph, wm, whp: g.wingman?.body.hp ?? null, reinf: +(g.wingmanReinforceClock ?? 0).toFixed(2) }); lastPh = ph; }
      if (wm !== lastMode) { R.wmEvents.push({ t: now(), from: lastMode, to: wm, ph, act: g.missionDirector.currentAct?.key ?? null, whp: g.wingman?.body.hp ?? null, boss: g.boss?.bossKey ?? null, reinf: +(g.wingmanReinforceClock ?? 0).toFixed(2), meter: g.wingman ? +g.wingman.strafeMeter.toFixed(2) : null }); lastMode = wm; }
      if (g.cloudDescent !== null && Math.floor(g.cloudDescent) !== R._dsec) { R._dsec = Math.floor(g.cloudDescent); R.descent.push({ t: now(), s: R._dsec, wm, wx: g.wingman ? Math.round(g.wingman.body.x) : null, wy: g.wingman ? Math.round(g.wingman.body.y) : null, drawn: drewThisFrame, reinf: +(g.wingmanReinforceClock ?? 0).toFixed(2) }); }
    } catch (e) { (R.errs ||= []).push(String(e)); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // --- boss first attack ---
  const origRBS = g.runBossScript.bind(g); const bseen = new WeakSet();
  g.runBossScript = (boss, ph, script, dt) => { if (!bseen.has(boss)) { bseen.add(boss); R.bossFirst.push({ t: now(), boss: boss.bossKey, first: script[boss.attackIndex % script.length], script0: script[0], attackIndex: boss.attackIndex, sinceScene: R.scenes.length ? +(now() - (R.scenes.at(-1).t1 ?? now())).toFixed(2) : null }); } return origRBS(boss, ph, script, dt); };
  // --- kill-streak repair & shield regen ---
  let lastHp = g.player.hp, lastSh = g.shield, lastHitT = 0;
  setInterval(() => { try { const hp = g.player.hp, sh = g.shield; if (hp > lastHp) R.repairs.push({ t: now(), from: lastHp, to: hp, kills: g.kills, act: g.missionDirector.currentAct?.key ?? null, mod25: g.kills % 25 }); if (sh > lastSh) R.shieldRegen.push({ t: now(), from: lastSh, to: sh, clk: +g.clock.toFixed(2), sinceHit: L.hits.length ? +(now() - L.hits.at(-1).t).toFixed(2) : null }); lastHp = hp; lastSh = sh; } catch (e) {} }, 100);
};
