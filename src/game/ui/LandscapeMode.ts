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
 * The card also carries the fullscreen button: fullscreen and orientation
 * lock both need transient user activation -- rotating a phone is not a
 * gesture -- so on Android the tap can lock landscape outright. iOS Safari
 * exposes neither element fullscreen nor screen.orientation.lock, so there
 * the card simply waits for the rotation. A device with rotation lock on
 * stays gated until the player unlocks it; that is the point of the gate.
 *
 * Desktop is untouched: no card, no chip behaviour change.
 */
export class LandscapeMode {
  private readonly nudge: HTMLButtonElement;
  private readonly gate: HTMLDivElement;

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
    sub.textContent = 'CODED: XRP is played in landscape.';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'landscape-gate-go';
    go.textContent = 'GO FULLSCREEN';
    go.addEventListener('click', () => void this.goFullscreen());
    this.gate.append(phone, title, sub, go);
    document.body.appendChild(this.gate);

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

  /**
   * Called straight from a click so the transient user activation is still
   * live. Deliberately not latched: a refused or exited fullscreen must leave
   * the player able to try again.
   */
  private async goFullscreen(): Promise<void> {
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
