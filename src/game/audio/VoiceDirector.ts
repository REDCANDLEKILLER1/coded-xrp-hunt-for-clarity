import { debugLog } from '../core/DebugLog';

const VOICE_MANIFEST_URL = '/assets/audio/voice-manifest.json';

/** Voice bus gain (round 15 addendum 2, Michael: the voices are
 *  right, they just need to be a little louder). The clips are
 *  loudness-normalized at generation; this bus pushes them a
 *  step further so lines sit clearly on top of SFX and the
 *  (ducked) music. HTMLAudioElement volume caps at 1, so the
 *  push runs through a WebAudio gain stage with a limiter —
 *  where WebAudio is unavailable, playback falls back to the
 *  plain element, exactly as before. */
export const VOICE_GAIN = 1.2;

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
  private voiceBus: { ctx: AudioContext; gain: GainNode } | null = null;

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
    if (this.voiceBus) void this.voiceBus.ctx.resume().catch(() => undefined);
    const pending = this.pending;
    this.pending = null;
    if (pending) this.play(pending.speaker, pending.text);
  };

  /** The voice bus: element → gain → limiter → speakers. Built
   *  lazily on first use; null where WebAudio does not exist, in
   *  which case the caller leaves the element unrouted and it
   *  plays plain, as it always has. */
  private bus(): { ctx: AudioContext; gain: GainNode } | null {
    if (this.voiceBus) return this.voiceBus;
    try {
      const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const gain = ctx.createGain();
      gain.gain.value = VOICE_GAIN;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      gain.connect(limiter);
      limiter.connect(ctx.destination);
      this.voiceBus = { ctx, gain };
      return this.voiceBus;
    } catch {
      return null;
    }
  }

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
    const bus = this.bus();
    if (bus) {
      try {
        if (bus.ctx.state === 'suspended') void bus.ctx.resume().catch(() => undefined);
        bus.ctx.createMediaElementSource(element).connect(bus.gain);
      } catch {
        // Routing failed — the element still plays plain.
      }
    }
    this.element = element;
    const release = (): void => {
      if (this.element === element) this.element = null;
      this.setMusicDucked(false);
      // Talk scenes (round 17) pace themselves off the real
      // end of the line: Game2A listens for this and advances
      // the conversation when the voice actually finishes.
      window.dispatchEvent(new CustomEvent('coded:voice-ended'));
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
