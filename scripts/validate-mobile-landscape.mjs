// Landscape is forced on phones; the canvas sizes to the visible rect.
//
// History: this file once asserted a portrait gate, then asserted its
// ABSENCE when portrait play was allowed. Field reports settled it -- on a
// phone held upright the HUD crowded and squished (Ryan's iPhone,
// 2026-11-30) -- and Michael ordered: force landscape, no portrait. The
// checks are inverted again: the gate MUST exist and freeze the game behind
// it, the fullscreen offer stays available, and the canvas must size from
// visualViewport so landscape can never squish into a strip again.

import fs from 'node:fs';

const input = fs.readFileSync(new URL('../src/game/core/Input.ts', import.meta.url), 'utf8');
const landscape = fs.readFileSync(new URL('../src/game/ui/LandscapeMode.ts', import.meta.url), 'utf8');
const onFoot = fs.readFileSync(new URL('../src/game/onfoot/OnFootGame.ts', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const game2a = fs.readFileSync(new URL('../src/game/core/Game2A.ts', import.meta.url), 'utf8');
const styles = fs.readFileSync(new URL('../src/landscape.css', import.meta.url), 'utf8');

const fail = (message) => { throw new Error(`mobile-landscape: ${message}`); };

// Tilt steering was removed: it was harder to aim than a finger and competed
// with touch for control. Steering is pointer/keyboard only.
for (const banned of ['deviceorientation', 'TILT_FULL_SCALE', 'calibrateTilt', 'gravityFromOrientation']) {
  if (input.includes(banned)) fail(`tilt steering is back (${banned}); controls are pointer + keyboard only`);
}
if (!/onPointerMove|onPointerDown/.test(input)) fail('pointer steering is missing');

// ---- the portrait gate is REQUIRED (Michael, 2026-11-30) ---------------
for (const required of ['landscape-gate', 'TURN PHONE SIDEWAYS', '__codedLandscapeGate']) {
  if (!landscape.includes(required)) fail(`the portrait gate is missing (${required}); landscape is forced on phones`);
}
if (!/\.landscape-gate\.is-visible/.test(styles)) fail('the gate has no visible state in landscape.css');
if (!/\.landscape-gate\s*\{[^}]*position:\s*fixed/.test(styles)) fail('the gate must cover the screen (position: fixed)');
// The gate has NO escape hatch: no dismiss flag, no continue-anyway path.
// Rotating the phone is the only way past it.
if (/dismissed/.test(landscape)) fail('the gate must not be dismissable; rotation is the only way past');
if (/CONTINUE ANYWAY/.test(landscape)) fail('the gate must not offer a continue-anyway path');
// It only ever gates phones/tablets: desktop and landscape stay ungated.
if (!/mobile && portrait/.test(landscape)) fail('the gate must be scoped to mobile portrait only');
// The game freezes behind the gate: Game2A reads the same flag in frame().
if (!/__codedLandscapeGate/.test(game2a)) fail('Game2A does not honour the gate flag; the game must freeze behind the card');
if (!/landscapeGateHeld\(\)\) \{ this\.render\(\); return; \}/.test(game2a)) fail('frame() must render-and-return while the gate is up');

// Both orientations get a layout class, so the CSS can size for the one it has.
if (!/mobile-landscape-active/.test(landscape)) fail('landscape layout class is missing');
if (!/mobile-portrait-active/.test(landscape)) fail('portrait gets no layout class of its own');

// ---- the canvas sizes to the VISIBLE rect, never the layout viewport ---
// iPhone Safari's innerHeight counts the area under the toolbars; sizing
// from it squished the whole scene into a strip on Ryan's phone.
if (!/visualViewport/.test(game2a)) fail('Game2A does not size from visualViewport; the landscape squish can return');
if (!/vv\?\.width \?\? innerWidth/.test(game2a)) fail('canvas width must come from visualViewport with an innerWidth fallback');

// ---- fullscreen stays available, retryable, and out of the way ---------
for (const token of ["orientation.lock('landscape')", 'requestFullscreen', 'goFullscreen', 'isFullscreen()', 'fullscreenchange', 'isMobileLike()']) {
  if (!landscape.includes(token)) fail(`fullscreen must still be offered — missing ${token}`);
}
// A refused or exited fullscreen has to be retryable.
if (/lockAttempted/.test(landscape)) fail('fullscreen is latched to one attempt; it must be retryable');
// Turning sideways must FORCE fullscreen (Michael, 2026-12-02: the browser
// itself turned sideways, bar and all). The gate tap performs the turn --
// fullscreen + landscape lock from the tap's activation -- and the first
// tap anywhere on a phone not yet fullscreen does the same, so a player
// who rotated first is taken fullscreen by their first touch.
if (!/gate\.addEventListener\('click'/.test(landscape)) fail('the gate tap must force fullscreen; turning sideways windowed is the bug Michael reported');
if (!/TAP FOR FULLSCREEN/.test(landscape)) fail('the gate must tell the player the tap goes fullscreen');
if (!/addEventListener\('pointerdown', this\.tapToFullscreen\)/.test(landscape)) fail('the first tap anywhere must take a windowed phone fullscreen');
if (!/\.landscape-gate-tap/.test(styles)) fail('the gate tap hint has no style in landscape.css');
if (!/\.fullscreen-nudge\.is-visible/.test(styles)) fail('fullscreen offer has no visible state');

// It is a DOM overlay above the canvas HUD, so where it sits matters. It used
// to be a bar pinned to the bottom CENTRE -- across the play area and the
// ship's own lane. Every canvas control lives in a corner: pause and map
// top-right, LOG and sound bottom-left, bomb and pulse bottom-right.
const nudge = /\.fullscreen-nudge\s*\{([^}]*)\}/.exec(styles)?.[1] ?? '';
if (!nudge) fail('fullscreen offer has no rule');
if (/left:\s*50%/.test(nudge)) fail('the fullscreen offer is back across the middle of the play area');
if (!/top:/.test(nudge)) fail('the fullscreen offer should be anchored to the top, clear of the three busy corners');
const size = Number(/width:\s*(\d+)px/.exec(nudge)?.[1]);
if (!(size > 0 && size <= 34)) fail(`the fullscreen offer is ${size}px wide; it should be a chip, not a bar`);

// ---- the on-foot camera still scrolls ----------------------------------
// Portrait sees less of a room at once, which is fine as long as it scrolls.
for (const token of ['worldScale()', 'visibleWorldWidth', 'cameraX', 'cameraY']) {
  if (!onFoot.includes(token)) fail(`missing scrolling on-foot camera token ${token}`);
}
if (!/innerHeight \/ 520/.test(onFoot)) fail('the landscape zoom-out is missing');

// ---- the developer panel is not one stray tap from the play area -------
// "ASSETS 56/56 loaded • missing 0 • errors 0" opened over a portrait game
// because the D button sits in a corner that is inside the battlefield there.
if (!/private readonly diagnostics = hasDiagnosticsFlag\(\);/.test(game2a)) {
  fail('the asset panel must be gated behind a diagnostics flag');
}
if (!/this\.diagnostics && inCircle\(this\.zone\.assets/.test(game2a)) {
  fail('the diagnostics button must not be tappable outside the debug route');
}
if (!/if \(this\.diagnostics\) this\.padButton\(this\.zone\.assets/.test(game2a)) {
  fail('the diagnostics button must not be drawn outside the debug route');
}
if (!/this\.showAssets && this\.diagnostics/.test(game2a)) {
  fail('the diagnostics panel must not open outside the debug route');
}
// A genuine asset failure still has to report itself to everyone.
if (!/this\.reportAssets \|\|/.test(game2a)) fail('a real asset failure must still report itself');

if (!main.includes("import './landscape.css'")) fail('landscape styles are not loaded');
if (!main.includes('new LandscapeMode()')) fail('fullscreen offer is not initialized');

console.log('mobile-landscape: OK — portrait is gated on phones, landscape is forced, canvas sizes to the visual viewport, diagnostics are debug-only.');
