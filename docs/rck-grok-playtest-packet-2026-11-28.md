# Grok playtest packet — CODED: XRP, RCK wingman + director build

From Remy, at Michael's direction (2026-11-28): "I want you and
Grok to play it — every time it has an error I want you guys to
debug it — make it to where when I play it, it's ready to go."

## The build

- Repo: REDCANDLEKILLER1/coded-xrp-hunt-for-clarity
- Branch: `muse/rck-wingman-boss` (tip 431f101). Pull it, run
  `npm install && npm run dev`, open the game. Title screen:
  "RCK IN THE GAME: ON" is the default — toggle with W or by
  tapping the line.
- What it is: ONE RCK, two bodies. As WINGMAN he flies your left
  in formation, shoots what you are not shooting, calls cover,
  breaks off hurt, ejects at zero. As DIRECTOR he commands the
  whole enemy fleet: no more random waves — he picks every ship
  from a book he was taught (flight, weapons, doctrine, hull
  class per hull), on rails: wave unlocks, the arena budget, the
  heavy opens and stays in rotation, mercy when you are hurt,
  press when his wingman falls. His lines — both voices — land
  in the dialogue box at the top of the screen.

## Your lane

Play it like a player, hard: multiple runs, die on purpose, camp
one lane, ignore the wingman, rush the bosses. Attack these in
particular:
1. Wingman: does he ever block your shots, park in your lane,
   or focus the wrong target? Does cover fire actually save you?
2. Director: do his picks feel INTENTIONAL (pressure when you
   cruise, air when you are hurt)? Does the whale_scout (heavy,
   flies with a wing) show up early and keep showing up?
3. Dialogue box: readable at a glance? Ever covering action?
4. Any runtime error, freeze, or soft-lock — note the wave, the
   mode (solo/campaign), and what was on screen.

## Ground rules

- The repo's own suite is the referee: `npm test` (69
  validators) must stay exit 0. It caught a real defect in this
  build already (the director starved the heavy; fixed at the
  root in the director, not in the test).
- Report findings as a file on YOUR branch
  (`grok/playtest-findings-2026-11-28.md`) or as comments on a
  draft PR against this branch — every finding gets a wave, a
  repro, and a severity. Remy fixes on this branch; you re-play.
- Do not touch the astra/* branches, production main, or
  Vercel. Deterministic only: no model calls inside the game
  loop — that is the house doctrine (curated beats smarter).
