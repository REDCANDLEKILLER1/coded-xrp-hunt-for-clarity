import { debugLog } from '../core/DebugLog';

const VOICE_MANIFEST_URL = '/assets/audio/voice-manifest.json';

/**
 * Banter voice playback (round 10, 2026-11-29, Michael's ask).
 *
 * Game2A dispatches `coded:voice-line` whenever a dialogue line
 * takes the stage. Lines that were pre-generated (the boss-fight
 * banter set in BossBanter.ts, rendered by
 * scripts/generate-voice-lines.py) play here; any other line is
 * text-only and this stays silent. One voice at a time — a new
 * line cuts the one still speaking, exactly like the strip.
 *
 * The wingman's clips carry their CB-radio treatment in the file
 * itself (bandpass + squelch), so playback is plain. While a
 * voice plays, the music ducks (MusicDirector.setDucked) and
 * comes back up when the line ends.
 *
 * Same platform rules as the music: nothing sounds before the
 * player's first gesture, the manifest is fetched lazily, and a
 * missing manifest or clip is a silent no-op, never an error.
 */
export class VoiceDirector {
  private lines: Record<string, string> | null = null;
  private element: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;
  private pending: { speaker: string; text: string } | null = null;

  constructor(private readonly setMusicDucked: (ducked: boolean) => void) {
    window.addEventListener('coded:voice-line', this.onLine as EventListener);
    for (const type of ['pointerdown', 'keydown', 'touchstart']) {
      document.addEventListener(type, this.onGesture, { capture: true, passive: true });
    }
    void this.loadManifest();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }

  private readonly onGesture = (): void => {
    if (this.unlocked) return;
    this.unlocked = true;
    const pending = this.pending;
    this.pending = null;
    if (pending) this.play(pending.speaker, pending.text);
  };

  private readonly onLine = (event: CustomEvent<{ speaker: string; text: string }>): void => {
    const { speaker, text } = event.detail ?? {};
    if (typeof speaker === 'string' && typeof text === 'string') this.play(speaker, text);
  };

  private async loadManifest(): Promise<void> {
    try {
      const response = await fetch(VOICE_MANIFEST_URL);
      if (!response.ok) return;
      const data = (await response.json()) as { lines?: Record<string, string> };
      if (data && typeof data.lines === 'object') this.lines = data.lines;
    } catch {
      debugLog.log('audio', 'voice manifest unavailable', {});
    }
  }

  private play(speaker: string, text: string): void {
    if (this.muted) return;
    const src = this.lines?.[`${speaker}|${text}`];
    if (!src) return; // text-only line — most of them, by design
    if (!this.unlocked) {
      this.pending = { speaker, text };
      return;
    }
    this.stop();
    const element = new Audio(`/assets/audio/${src}`);
    element.preload = 'auto';
    element.volume = 1;
    this.element = element;
    const release = (): void => {
      if (this.element === element) this.element = null;
      this.setMusicDucked(false);
    };
    element.addEventListener('ended', release);
    element.addEventListener('error', release);
    this.setMusicDucked(true);
    void element.play().catch(() => release());
  }

  private stop(): void {
    if (!this.element) return;
    const element = this.element;
    this.element = null;
    try {
      element.pause();
      element.removeAttribute('src');
    } catch {
      // Already gone; nothing to clean up.
    }
    this.setMusicDucked(false);
  }
}
