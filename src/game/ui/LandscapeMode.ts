type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'landscape-secondary') => Promise<void>;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
};

/**
 * Landscape is the game. Portrait is a gate. (Michael's order, 2026-11-30.)
 *
 * This file used to carry a portrait gate, then lost it: the game "worked
 * portrait", so the gate became a small fullscreen chip in the corner. In the
 * field that read as a squished, crowded HUD on phones held upright -- the
 * battlefield, the score block and the action pad all fighting over a narrow
 * strip. Michael's call: force landscape, no portrait.
 *
 * So on a phone or tablet held portrait, a full-screen card covers the game
 * and tells the player to turn the phone sideways. The game itself freezes
 * behind it (Game2A reads the `__codedLandscapeGate` window flag every frame
 * and renders without updating), so nothing can shoot the player while the
 * card is up. Rotate to landscape and the card lifts by itself.
 *
 * The card used to be instruction only -- no button -- because entering
 * fullscreen makes Chrome ride its own "to exit full screen, drag from
 * the top..." bar across the bottom of the game, which Michael called
 * out the same day (2026-11-30). That call stood until 2026-12-02, when
 * he played it sideways and got the browser itself turned sideways with
 * it -- address bar, tabs and all eating the battlefield. His order:
 * turning the phone sideways must FORCE fullscreen. So now the tap is
 * the turn: a tap on the gate (or the first tap anywhere on a phone not
 * yet fullscreen) requests fullscreen and locks orientation to
 * landscape, which rotates the screen even before the hand finishes
 * turning. The gate still lifts only in landscape and offers no way
 * past itself; the tap does not skip the turn, it performs it. The
 * corner chip stays as the manual retry.
 *
 * Desktop is untouched: no card, no chip behaviour change.
 */
export class LandscapeMode {
  private readonly nudge: HTMLButtonElement;
  private readonly gate: HTMLDivElement;
  private lastFullscreenTry = 0;

  constructor() {
    this.nudge = document.createElement('button');
    this.nudge.type = 'button';
    this.nudge.className = 'fullscreen-nudge';
    this.nudge.textContent = '⛶';
    this.nudge.setAttribute('aria-label', 'Fullscreen');
    this.nudge.title = 'Fullscreen and lock landscape';
    document.body.appendChild(this.nudge);
    this.nudge.addEventListener('click', () => void this.goFullscreen());

    this.gate = document.createElement('div');
    this.gate.className = 'landscape-gate';
    this.gate.setAttribute('role', 'alertdialog');
    this.gate.setAttribute('aria-label', 'Turn your phone sideways to play');
    const phone = document.createElement('div');
    phone.className = 'landscape-gate-phone';
    const title = document.createElement('div');
    title.className = 'landscape-gate-title';
    title.textContent = 'TURN PHONE SIDEWAYS';
    const sub = document.createElement('div');
    sub.className = 'landscape-gate-sub';
    sub.textContent = 'CODED: XRP is played fullscreen, in landscape.';
    const tap = document.createElement('div');
    tap.className = 'landscape-gate-tap';
    tap.textContent = 'TAP FOR FULLSCREEN';
    this.gate.append(phone, title, sub, tap);
    document.body.appendChild(this.gate);
    // The tap is the turn (Michael, 2026-12-02): fullscreen + landscape
    // lock, straight from the tap's user activation. The gate itself
    // still lifts only once the device is landscape.
    this.gate.addEventListener('click', () => void this.goFullscreen());
    // Already sideways but still windowed -- the browser bar Michael
    // saw -- the first tap anywhere takes the game fullscreen.
    document.addEventListener('pointerdown', this.tapToFullscreen);

    window.addEventListener('resize', this.refresh);
    window.addEventListener('orientationchange', this.refresh);
    screen.orientation?.addEventListener?.('change', this.refresh);
    document.addEventListener('fullscreenchange', this.refresh);
    document.addEventListener('webkitfullscreenchange', this.refresh);
    this.refresh();
  }

  private readonly refresh = (): void => {
    const mobile = isMobileLike();
    const portrait = innerHeight > innerWidth;
    // Landscape gets the phone layout; portrait gets the gate.
    document.documentElement.classList.toggle('mobile-landscape-active', mobile && !portrait);
    document.documentElement.classList.toggle('mobile-portrait-active', mobile && portrait);
    // Offered only while it can still do something.
    this.nudge.classList.toggle('is-visible', mobile && !isFullscreen());
    // The gate: up on any phone/tablet held portrait, gone the moment the
    // device turns. Game2A freezes its updates while the flag is set.
    const gated = mobile && portrait;
    this.gate.classList.toggle('is-visible', gated);
    document.documentElement.classList.toggle('landscape-gate-on', gated);
    (window as unknown as { __codedLandscapeGate?: boolean }).__codedLandscapeGate = gated;
  };

  private readonly tapToFullscreen = (): void => {
    if (!isMobileLike() || isFullscreen()) return;
    void this.goFullscreen();
  };

  /**
   * Called straight from a tap so the transient user activation is still
   * live. Deliberately not latched: a refused or exited fullscreen must leave
   * the player able to try again. The timestamp only spaces out retries --
   * gameplay taps land many times a second, and a browser that just refused
   * (or a phone with no fullscreen API at all) should not be asked again on
   * every one of them.
   */
  private async goFullscreen(): Promise<void> {
    const now = Date.now();
    if (now - this.lastFullscreenTry < 1500) return;
    this.lastFullscreenTry = now;
    try {
      if (!isFullscreen()) {
        const root = document.documentElement as FullscreenElement;
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
        else await root.webkitRequestFullscreen?.();
      }
    } catch {
      // Fullscreen is optional and always has been. Portrait play is the norm.
    }

    try {
      const orientation = screen.orientation as LockableScreenOrientation;
      if (orientation.lock) await orientation.lock('landscape');
    } catch {
      // Some browsers deny orientation lock outside installed/PWA modes.
      // Nothing depends on it: the game plays in whatever orientation it gets.
    }

    this.refresh();
  }
}

function isFullscreen(): boolean {
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

function isMobileLike(): boolean {
  return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1024;
}
