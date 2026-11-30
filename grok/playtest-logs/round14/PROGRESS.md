# Round 9-14 (b1f2d82) progress — resumed worker 3 (Nov 30 2026, ~14:15 CST)
## Already gathered (from previous workers, read-only reuse)
- manifest-check.json: 95/95 clips 200 + decode ok.
- Campaign A2 (invuln cruise, full campaign): boarding reached at 2444.8 s game time. Acts: OA 0-192.6, Fog 192.6-474.6, RegBehemoth 474.6-573.0 (fight 485.5-571.8 = 86 s), Ledger City 573-1214.9, Clarity Destroyer 1214.9-1294.9 (fight 1225.9-1293.9 = 68 s), Defense Grid 1294.9-1918.6, Gary Fog 1918.6-2035.3 (fight 1930-2034 = 104 s), Final Assault 2035-2365, Warship 2365-2444.8 (~80 s). 6 FREEZE events = all at act transitions/grade cards (check). errors 0.
- Campaign N (natural damage, cruise bot): 4 deaths in 1000 s (fog x2, ledger x2); hits 4.2/min, hull lost 0.72/min, shield 51. Fog belt took 520 s with 2 restarts.
- NLC (natural from ledger city test checkpoint): death -> restart went to orbital_approach (test checkpoint artifact?). two beacons 1.3 s apart at t=58.9/60.3 (authored group 5 + relay?).
- LC (invuln from ledger city): LC act 545 s.
- Beam: drone60 melt 0.32-0.68 s; guardian FIXHP150 no-wingman: beam 13.2/13.3 s vs LIQUIDITY BEAM IV r4 19.4/18.6 s, LB I r0 >190 s (25 hp left). Paper: beam boss DPS 13.2 vs LB IV r4 26.4 -> beam FASTER in practice = ordering violated (finding). No bolts while beam (maxPlayerBolts 0).
- beacon-ration.json: full hull no beacon; 67% -> beacon + cd 90; immediate second blocked; cd stayed 90 after 10 s (game paused in harness? re-test).
## Analysis done by worker 3 (14:30 CST)
- Item1: A2 wall 2444.8 s (40.7 min) launch->boarding, game clock ~= wall (clk 2418). Per act (wall s): OA 192.6, Fog 282.0, Behemoth 98.4, Ledger 641.9, Destroyer 80.0, DefGrid 623.7, Gary 116.7, FinalAssault 329.9, Warship 79.6. All 22 new r9 groups landed (list in an14 output); only stall RELAY CROSSFIRE 40.1 s (A2) vs 23.0 s (LC). Ledger city pre-group dead air 47.1 s in A2 (14.6 s in N).
- Item2 (A2 invuln+wingman): Behemoth fight 86.3 s, Destroyer 67.9 s, Gary 104.3 s, Warship act 79.6 s. N natural Behemoth 74.8 s.
- Item3: launch 10.4 game-s: desk 10.75 wall (0.968), desk t4 0.901, t6 0.863, phone t4 0.881, phone t6 0.827. Not 1/3.
- Item4: VoiceDirector single channel, new line stop()s current -> aggregate 1378 staged: 727 heard full, 605 cut, 46 AbortError (silent). Stage test: 25 staged, 7 heard full, 3 AbortError silent (wingman-8b66b05387 launch line, wingman-c4b1a7ea42 'Going hunting', wingman-81d0e08ae5 'Off the wing'). 23 clips never staged in any run incl all 6 strafeReturn. 0 canvas texts matching voiced lines; 0 audio non-200.
- Item5: 12 break-aways in 4753 s = 1.5/10 min. ROOT CAUSE: EVADE_UNTIL 0.55 repair cap == STRAFE_MIN_HULL 0.55 (strict >) -> after first damage he never strafes again until a new wingman. Return line gated by sayClock>=6 but pickLine reset at entry 4.5 s earlier -> 0 return lines ever. Break-away line staged ~4.9 s after entry (after strafe ended).
- Item6: as above + HUD label shows 'LASER PULSE I'.
- Mobile: notice (x102-289,y823-841) still under the hamburger button (x118-162,y806-838) on title + in-game (screenshot confirms). legend vs planet1 clear. prodbuild 2x 404 console errors (unidentified).
- gates running (logs14/gates).
- gates: tsc 0, build 0, npm test x3 exit 0 (33 s each). validator 400/400 pass, 0 fails.
- beacon-ration2.json (worker3): CAMPAIGN beaconCooldown never ticks (updateHazards only runs on non-mission branch; campaign uses moveHazards). After 95 s real play (runClock +94.4) cd still 90, second relay kill at 67% -> 0 beacons. Pickup works hp 1->2.
