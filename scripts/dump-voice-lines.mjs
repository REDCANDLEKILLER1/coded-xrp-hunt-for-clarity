// Temp dump: collect every stageable dialogue line for the voice
// generator (scripts/generate-voice-lines.py reads /tmp/voice-lines.json).
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const load = async (path) => {
  const result = await build({ entryPoints: [path], bundle: true, write: false, format: 'esm', logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
};

const banter = await load('src/game/content/BossBanter.ts');
const pilot = await load('src/game/core/WingmanPilot.ts');
const director = await load('src/game/core/RckDirector.ts');

const lines = [];
const add = (speaker, text) => { if (text) lines.push({ speaker, text }); };

for (const exchange of Object.values(banter.BOSS_BANTER ?? {})) {
  for (const stage of Object.values(exchange)) {
    if (Array.isArray(stage)) for (const line of stage) add(line.speaker, line.text);
  }
}
for (const exchange of Object.values(banter.BOSS_BANTER_ALT ?? {})) {
  for (const stage of Object.values(exchange)) {
    if (Array.isArray(stage)) for (const line of stage) add(line.speaker, line.text);
  }
}
for (const aside of Object.values(banter.BOSS_ASIDES ?? {})) for (const line of aside) add(line.speaker, line.text);
for (const pool of Object.values(banter.CHAIN_CALLOUTS ?? {})) for (const line of pool) add(line.speaker, line.text);
for (const line of banter.CHAIN_BREAK_GLOATS ?? []) add(line.speaker, line.text);
for (const line of banter.OPENING_EXCHANGE ?? []) add(line.speaker, line.text);
for (const exchange of banter.PLAYER_HURT_EXCHANGES ?? []) for (const line of exchange) add(line.speaker, line.text);
for (const exchange of banter.WINGMAN_HURT_EXCHANGES ?? []) for (const line of exchange) add(line.speaker, line.text);
if (banter.WINGMAN_HURT_EXCHANGE) for (const line of banter.WINGMAN_HURT_EXCHANGE) add(line.speaker, line.text);

for (const pool of Object.values(pilot.WINGMAN_LINES ?? {})) {
  if (Array.isArray(pool)) for (const text of pool) add('wingman', text);
}
add('wingman', pilot.WINGMAN_REINFORCE_LINE);
add('wingman', pilot.WINGMAN_REINFORCE_ARRIVE_LINE);
add('wingman', pilot.WINGMAN_STRAFE_LINE);
add('wingman', pilot.WINGMAN_STRAFE_RETURN_LINE);

for (const text of director.DIRECTOR_VOICE_LINES ?? []) add('boss', text);

// Inline one-offs staged in Game2A (round 13 list).
for (const text of [
  'There it goes. Momentum is a loan, pilot.',
  "He's getting cocky. End it.",
  'x10. Nobody holds that. Nobody.',
]) add('boss', text);
for (const text of [
  'Guns are live — keep moving!',
  "x3 — keep it rolling!",
  "x5 — now you're flying!",
]) add('wingman', text);

const seen = new Set();
const unique = lines.filter((l) => { const k = `${l.speaker}|${l.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
writeFileSync('/tmp/voice-lines.json', JSON.stringify(unique, null, 1));
console.log(`dumped ${unique.length} lines`);
