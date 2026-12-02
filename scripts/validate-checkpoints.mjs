// Save points, and the word "level".
//
// Two pieces of playtest feedback, one cause each.
//
// "Somebody said they went to level four" -- on a level called Level 1. The
// HUD read `LV 4`, which is the XP rank, and players read it as a stage
// number. Two meanings of one word, one of them wrong.
//
// "It needs more save points" -- Level 1 runs about half an hour behind four
// checkpoints, so a death at Gary Fog cost Ledger City and the whole Defense
// Grid, and a death on the warship's defense deck cost all six interior rooms
// plus the boarding run.

import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

const game = readFileSync('src/game/core/Game2A.ts', 'utf8');
const onfoot = readFileSync('src/game/onfoot/OnFootGame.ts', 'utf8');
const main = readFileSync('src/main.ts', 'utf8');

// ---- the rank is not a level -------------------------------------------
const hud = game.split('private hud(): void {')[1]?.split('\n  }\n')[0] ?? '';
check(hud.length > 0, 'could not find the HUD');
check(/RANK \$\{this\.xpLevel\}/.test(hud), 'the XP readout should say RANK, not LV');
check(
  !/`LV \$\{/.test(hud),
  'the HUD must not label the XP rank "LV" -- players read it as the stage number',
);

// ---- the interior remembers how far you got ----------------------------
const progress = readFileSync('src/game/content/CampaignProgress.ts', 'utf8');
check(/interiorRoom\?: number;/.test(progress), 'the checkpoint snapshot needs an interior room');
check(
  /interiorRoom: clamp\(safeCount\(snapshot\.interiorRoom, 0\)/.test(progress),
  'interiorRoom comes from local storage and must be bounded like every other saved field',
);
// Optional, so saves written before this change still parse.
check(
  /interiorRoom\?:/.test(progress),
  'interiorRoom must be optional or every existing save is rejected',
);

check(
  /coded:onfoot-room/.test(onfoot),
  'clearing a room should announce itself, or nothing can record it',
);
const advance = onfoot.split('private advanceRoom(): void {')[1]?.split('\n  }\n')[0] ?? '';
check(/room: this\.roomIndex \+ 1/.test(advance), 'the room event should report the room being entered');

check(/coded:onfoot-room/.test(main), 'nothing listens for the room event');
check(/interiorRoom: room/.test(main), 'the room must be written into the stored checkpoint');
// Preserve the legacy section checkpoint while the definitive route banks the
// selected fighter and enters real recovery/boarding before capital departure.
check(
  /savedInteriorRoom\(\)/.test(main),
  'the saved interior room must still be honoured wherever the interior is entered',
);
check(
  /enterWarship\(definitiveSave,entry\)/.test(main.slice(main.indexOf("'coded:boarding-complete'"), main.indexOf("'coded:space-complete'")))&&/showChapter/.test(main.slice(main.indexOf("'coded:boarding-complete'"), main.indexOf("'coded:space-complete'"))),
  'actual aperture entry must bank the fighter and hand off to the saved 3D chapter',
);
check(
  !/onFoot\.show\(/.test(main.slice(main.indexOf("'coded:boarding-complete'"), main.indexOf("'coded:space-complete'"))),
  'the definitive entry must not accidentally start the legacy side-view interior',
);

// Resuming has to be bounded to real rooms even if a save says otherwise.
const reset = onfoot.split('private resetRun(')[1]?.split('\n  }\n')[0] ?? '';
check(
  /clamp\(Math\.floor\(startRoom\), 0, REGULATORY_INTERIOR_ROOMS\.length - 1\)/.test(reset),
  'the opening room must be clamped to the rooms that exist',
);

// ---- behavioural: a saved room survives a round trip -------------------
const bundle = await build({
  entryPoints: ['src/game/content/CampaignProgress.ts'],
  bundle: true,
  format: 'esm',
  write: false,
  logLevel: 'silent',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const base = {
  planetKey: 'ledger_prime',
  missionKey: 'earth_ledger_prime',
  checkpointKey: 'earth.boarding_lock',
  checkpointLabel: 'BOARDING LOCK',
  resumeActKey: 'boarding',
  shipKey: 'player',
  weaponTier: 1,
  bombs: 2,
  score: 900,
  savedAt: Date.now(),
};

const saved = mod.recordMissionCheckpoint(mod.EMPTY_PROGRESS, { ...base, interiorRoom: 4 });
const reloaded = mod.parseCampaignProgress(JSON.stringify(saved));
check(
  mod.missionCheckpointFor(reloaded, 'ledger_prime')?.interiorRoom === 4,
  'the interior room did not survive being saved and reloaded',
);

// A save from before this feature must still load, and simply start at 0.
const legacy = mod.recordMissionCheckpoint(mod.EMPTY_PROGRESS, base);
const legacyBack = mod.missionCheckpointFor(mod.parseCampaignProgress(JSON.stringify(legacy)), 'ledger_prime');
check(!!legacyBack, 'a checkpoint with no interiorRoom must still parse');
check(legacyBack?.interiorRoom === 0, `a save with no room should resume at 0, got ${legacyBack?.interiorRoom}`);

// A hand-edited save naming room 900 must not be believed.
const absurd = mod.parseCampaignProgress(JSON.stringify(
  mod.recordMissionCheckpoint(mod.EMPTY_PROGRESS, { ...base, interiorRoom: 900 }),
));
const clamped = mod.missionCheckpointFor(absurd, 'ledger_prime')?.interiorRoom ?? 0;
check(clamped <= 16, `an edited save asked for room ${clamped}; it should be bounded`);

// ---- round 22: death must not restart the run ---------------------------
// Three holes Michael hit from the pilot's seat: the campaign slot wiped
// itself on every reload (checkpoints lived in memory only), the first
// act had no checkpoint until something else banked it, and a long act
// replayed whole when a death came near its end. Plus the ask that came
// with them: the save as a downloadable file, for playing on two devices.
import { readFileSync as readMore } from 'node:fs';
const encounters = readMore('src/game/content/EarthFlightEncounters.ts', 'utf8');
const saveFile = readMore('src/game/definitive/SaveFile.ts', 'utf8');
const gameMenu = readMore('src/game/ui/GameMenu.ts', 'utf8');

check(/resumeGroup\?: number;/.test(progress), 'the checkpoint snapshot needs a mid-act resume group');
check(
  /resumeGroup: clamp\(safeCount\(snapshot\.resumeGroup, 0\), 0, 512\)/.test(progress),
  'resumeGroup comes from storage and must be bounded like every other saved field',
);
check(/startAtGroup\(actKey: string, groupIndex: number\)/.test(encounters), 'the encounter director must be able to resume mid-act');
check(/maybeBankMidActCheckpoint/.test(game), 'flight acts must bank a midpoint checkpoint');
check(/MIDPOINT/.test(game), 'the midpoint bank must announce itself like the act-start banks do');
const resetBody = game.slice(game.indexOf('private reset('), game.indexOf('private reset(') + 14000);
check(/startAtGroup\(/.test(resetBody), 'resume must start the act at the checkpoint group, not group zero');
check(/recordCheckpointForCurrentAct\(\)/.test(resetBody), 'a fresh run must bank its opening checkpoint inside reset, or first-act deaths have no CONTINUE');

check(/new CampaignSave\(previewStorage, saveSlot\)/.test(main), 'the campaign slot must persist on the device; a memory-only save restarts the run on every reload');
check(/saveSlot\.startsWith\('test:'\)/.test(main), 'only the section-review slots may keep the fresh-run behaviour');
check(/PROGRESS SAVED ON THIS DEVICE/.test(main), 'the notice must stop telling the player reloads start fresh');

check(/SAVE_FILE_KIND = 'coded-xrp-save'/.test(saveFile), 'the save file needs its kind tag');
check(/parseDefinitiveSave/.test(saveFile), 'an imported save file must pass the same hardened parser as local storage');
check(/Export Save File/.test(gameMenu) && /Import Save File/.test(gameMenu), 'the game menu must offer the save file both ways');

// Behavioural: the resume group survives the same round trip.
const midSaved = mod.recordMissionCheckpoint(mod.EMPTY_PROGRESS, { ...base, resumeGroup: 7 });
const midBack = mod.missionCheckpointFor(mod.parseCampaignProgress(JSON.stringify(midSaved)), 'ledger_prime');
check(midBack?.resumeGroup === 7, `the resume group did not survive saving and reloading, got ${midBack?.resumeGroup}`);
check(legacyBack?.resumeGroup === 0, `a save with no resume group should resume at group 0, got ${legacyBack?.resumeGroup}`);
const absurdGroup = mod.missionCheckpointFor(
  mod.parseCampaignProgress(JSON.stringify(mod.recordMissionCheckpoint(mod.EMPTY_PROGRESS, { ...base, resumeGroup: 900 }))),
  'ledger_prime',
)?.resumeGroup ?? 0;
check(absurdGroup <= 512, `an edited save asked for group ${absurdGroup}; it should be bounded`);

// ---- round 23: no stray line art over the city ---------------------------
// The scrolling side conduits in drawGroundInfrastructure painted
// bracket lines with square nodes down both screen edges of Ledger
// City and the outpost; on a phone they read as stray drawings
// floating over the streets (Michael's play shots). The district
// restoration state still tracks — it is just not painted.
const infraBody = game.slice(game.indexOf('private drawGroundInfrastructure'), game.indexOf('private drawGroundInfrastructure') + 2600);
check(!/groundTravel%160/.test(infraBody), 'the side conduit lines are back in drawGroundInfrastructure — round 23 removed them');
check(!/w\*\.08/.test(infraBody), 'the side conduit lines are back in drawGroundInfrastructure — round 23 removed them');
check(/knockWeaponDown\(\)/.test(game), 'a hull hit must cost one notch of gun (round 23) — knockWeaponDown is not wired');

if (failures.length > 0) {
  console.error('checkpoints validation FAILED:');
  for (const line of failures) console.error(`  - ${line}`);
  process.exit(1);
}
console.log('checkpoints: OK — every act resumable, interior rooms remembered, rank is not a level.');
