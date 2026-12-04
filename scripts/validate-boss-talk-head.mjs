// Round 24 (Michael's calls, from his play shots):
//
// 1. Explosions are sprite-sheet animations now, not drawn
//    lines. A kill used to be a small spark image plus a spray
//    of green debris streaks — on a phone that read as "little
//    green lines," not an explosion. The sheets live in
//    public/assets/vfx, registered in the manifest and the FX
//    registry, and drawRing plays them (RCK's kills play the
//    green twin).
//
// 2. When the bad guy talks, no dialogue text appears. His
//    head pops up at the top of the screen, animated talking
//    in a loop, for exactly the length of his voice clip —
//    whichever boss is alive. Once he is dead, he is never
//    seen again; the next boss brings his own head.
//
// These are source + asset contracts: the behaviours ride on
// the round-19 voice ownership events, which the audio and
// wingman validators already exercise end to end.

import { readFileSync, existsSync } from 'node:fs';

const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

const game = readFileSync(new URL('../src/game/core/Game2A.ts', import.meta.url), 'utf8');
const voice = readFileSync(new URL('../src/game/audio/VoiceDirector.ts', import.meta.url), 'utf8');
const registry = readFileSync(new URL('../src/game/content/registry.ts', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../public/assets/manifest.json', import.meta.url), 'utf8'));

// ---- the explosion sheets ---------------------------------------------
for (const id of ['explosion', 'explosion_rck']) {
  const entry = manifest.vfx?.[id];
  check(entry?.type === 'spritesheet', `manifest vfx.${id} is not a spritesheet entry`);
  check(entry?.sheet?.frames === 7 && entry?.sheet?.frameWidth === 192 && entry?.sheet?.frameHeight === 192,
    `manifest vfx.${id} sheet must be 7 frames of 192x192 (got ${JSON.stringify(entry?.sheet)})`);
  check(existsSync(new URL(`../public/assets/vfx/${id}.png`, import.meta.url)), `public/assets/vfx/${id}.png is missing`);
  check(registry.includes(`key: '${id}'`), `the FX registry has no ${id} entry`);
}
check(game.includes('const EXPLOSION = FX.explosion;'), 'Game2A does not bind the explosion sheet');
check(game.includes('const EXPLOSION_RCK = FX.explosion_rck;'), 'Game2A does not bind the green explosion sheet');
const drawRingBody = game.slice(game.indexOf('private drawRing('), game.indexOf('private drawDebris('));
check(drawRingBody.includes('EXPLOSION_RCK') && drawRingBody.includes('item.rck'), 'drawRing does not choose the green sheet for RCK bursts');
check(game.includes("this.ring(boss.x, boss.y, { scale: 2.3 })"), 'a boss death no longer raises the big burst');

// ---- the talking head ---------------------------------------------------
check(voice.includes("new CustomEvent('coded:voice-started', { detail: { speaker, text } })"),
  'VoiceDirector never announces a line actually starting — the head would pop on staging, not on speech');
check(game.includes("window.addEventListener('coded:voice-started'"), 'Game2A does not listen for voice starts');
check(game.includes("detail.speaker === 'boss'"), 'the voice-started listener is not scoped to the boss');
check(game.includes('private drawBossTalkHead('), 'drawBossTalkHead is gone');
check(game.includes('private bossTalkFace()'), 'bossTalkFace is gone — the head no longer resolves the current boss');
check(game.includes("this.boss?.bossKey ?? (this.warship?.state === 'fight' ? 'regulatory_warship' : null)") || game.includes('regulatory_warship'), 'the warship has no talking head');

// The head shows a name and a face, never the words.
const headBody = game.slice(game.indexOf('private drawBossTalkHead('), game.indexOf('private drawTalkScene()'));
check(headBody.includes('face.name'), 'the talking head lost its name tag');
check(!headBody.includes('bossTalk.text') && !headBody.includes('line.text'), 'the talking head draws the line text — Michael said the bad guy gets no dialogue on screen');

// Talk scenes: a boss line routes to the head before any panel exists.
const sceneBody = game.slice(game.indexOf('private drawTalkScene()'), game.indexOf('private drawPlayer()'));
const bossBranch = sceneBody.indexOf("line.speaker === 'boss'");
const panelStart = sceneBody.indexOf('const panelH');
check(bossBranch >= 0 && panelStart >= 0 && bossBranch < panelStart, 'drawTalkScene does not route boss lines to the head before the panel');
check(sceneBody.includes('this.drawBossTalkHead(true, scene.talkClock)'), 'the talk scene does not draw the big head for boss lines (on the talk clock)');

// ---- round 25: real faces, and faces move only while the voice plays ---
// Michael: the round-24 head wore the boss's SHIP. A boss with a
// character sheet talks from his FACE (portraits/<key>_face); the
// jaw/bob run on a talk clock that advances only while that line's
// voice clip is actually playing — voice stops, face stops.
const garyFace = manifest.portraits?.gary_fog_face;
check(garyFace?.src === '/assets/portraits/gary_fog_face.png', 'manifest portraits.gary_fog_face missing or wrong src');
check(existsSync(new URL('../public/assets/portraits/gary_fog_face.png', import.meta.url)), 'public/assets/portraits/gary_fog_face.png is missing');
check(registry.includes("face: { category: 'portraits', id: 'gary_fog_face' }"), 'the Gary Fog boss record carries no face ref');
check(game.includes('def.face') && game.includes('def.face.category'), 'bossTalkFace never reads the boss record\u2019s face');
check(game.includes('private drawTalkingFace('), 'drawTalkingFace is gone — no shared talking-face draw');
const talkFaceBody = game.slice(game.indexOf('private drawTalkingFace('), game.indexOf('private drawBossTalkHead('));
check(talkFaceBody.includes('jawSplit') && talkFaceBody.includes('drawImage'), 'drawTalkingFace does not work the jaw');
check(game.includes('private voiceLive'), 'voiceLive is gone — nothing knows whose voice is playing');
check(game.includes('scene.talkClock += dt') && game.includes('this.voiceLive.speaker === line.speaker'), 'the scene talk clock is not gated on the line\u2019s own voice playing');
check(game.includes('this.bossTalkClock += dt'), 'the in-fight boss head is not on its own talk clock');
check(sceneBody.includes('this.drawTalkingFace('), 'the talk-scene panel portrait does not use the talking face — RCK/XRPMan stay still');
const headBody25 = game.slice(game.indexOf('private drawBossTalkHead('), game.indexOf('private drawTalkScene()'));
check(headBody25.includes('face.isFace') && headBody25.includes('this.drawTalkingFace('), 'the boss head does not route real faces through drawTalkingFace');

// ---- round 27: every Earth boss has a face ------------------------------
// Michael played and met only ships in circles: his save was past
// Gary, and the bosses ahead of him had no faces yet. Now every
// boss he can meet talks from a man's face, the warship included
// (she speaks through her captain).
for (const fid of ['regulatory_behemoth_face', 'clarity_destroyer_face', 'regulatory_warship_face']) {
  check(manifest.portraits?.[fid]?.src === `/assets/portraits/${fid}.png`, `manifest portraits.${fid} missing or wrong src`);
  check(existsSync(new URL(`../public/assets/portraits/${fid}.png`, import.meta.url)), `public/assets/portraits/${fid}.png is missing`);
}
check(registry.includes("face: { category: 'portraits', id: 'regulatory_behemoth_face' }"), 'the Behemoth record carries no face ref');
check(registry.includes("face: { category: 'portraits', id: 'clarity_destroyer_face' }"), 'the Clarity Destroyer record carries no face ref');
check(game.includes("getImage('portraits', 'regulatory_warship_face')"), 'the warship never resolves her captain\u2019s face');

// Death retires the head; a fresh run starts clean.
check(game.includes('this.bossTalk = null;'), 'bossTalk is never cleared — a dead boss could keep talking');

if (failures.length) {
  console.error('boss-talk-head: FAIL');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log('boss-talk-head: OK — kills play the explosion sheets, and the boss talks from a head at the top, never from a dialogue box.');
