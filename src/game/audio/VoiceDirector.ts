import { assetUrl } from '../core/assetPath';
import { debugLog } from '../core/DebugLog';

const VOICE_MANIFEST_URL = assetUrl('/assets/audio/voice-manifest.json');
/** Clip URL version (2026-12-12): the clip file names are stable keys,
 * so a re-rendered cast would be served stale from phone caches. Bump
 * this whenever the clips are re-rendered and every phone fetches the
 * new voices fresh. v1 ElevenLabs · v2 the American recast · v3 the
 * recast at Michael's faster pace · v4 XRPMan recast as voice 7
 * 'Deep and Rich' (Michael, 2026-12-21: "I want that voice to be
 * XRP Man's voice on the game"). */
const VOICE_CLIP_VERSION = 4;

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

  private readonly onLine = (event: CustomEvent<{ speaker: string; text: string; cut?: boolean }>): void => {
    const { speaker, text, cut } = event.detail ?? {};
    if (typeof speaker === 'string' && typeof text === 'string') this.play(speaker, text, cut === true);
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

  /** Elements cut short by a newer line: their release must
   *  NOT report a "voice ended" — the line did not end, it was
   *  interrupted. Round 19 (Grok's re-play catch): a cut launch
   *  line's release used to fire the global voice-ended event,
   *  and a talk scene took it as its OWN line finishing and
   *  skipped ahead ~1.1s into the boss's aside on every
   *  checkpoint resume. Ends are owned now: the event carries
   *  the line that ended, and cut lines report nothing. */
  private readonly cutElements = new WeakSet<HTMLAudioElement>();
  /** One line deep, latest wins (round 19): in a fight, staged
   *  lines used to cut each other off wholesale — Grok counted
   *  only 328 of 641 plays heard in full. A line that arrives
   *  while another is speaking now waits its turn (briefly —
   *  stale chatter is dropped, not queued forever). Deliberate
   *  cuts (talk-scene advances, priority beats) pass cut=true
   *  and still take the stage at once. */
  private queued: { speaker: string; text: string; at: number } | null = null;

  private play(speaker: string, text: string, cut = false): void {
    if (this.muted) return;
    const src = this.lines?.[`${speaker}|${text}`];
    if (!src) return; // text-only line — most of them, by design
    if (!this.unlocked) {
      this.pending = { speaker, text };
      return;
    }
    if (this.element && !cut) {
      this.queued = { speaker, text, at: performance.now() };
      return;
    }
    if (cut) this.queued = null;
    this.stop();
    const element = new Audio(assetUrl(`/assets/audio/${src}?v=${VOICE_CLIP_VERSION}`));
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
    // Round 24: the game shows the boss's talking head while
    // his clip plays, so it needs the real start, not the
    // staging moment — a queued line announces itself only
    // when it actually takes the stage here.
    window.dispatchEvent(new CustomEvent('coded:voice-started', { detail: { speaker, text } }));
    const release = (): void => {
      if (this.element === element) this.element = null;
      this.setMusicDucked(false);
      if (this.cutElements.has(element)) return; // interrupted, not ended
      // Talk scenes (round 17) pace themselves off the real
      // end of the line: Game2A listens for this and advances
      // the conversation when the voice actually finishes.
      // The event names the line that ended (round 19) — a
      // scene accepts only its own clip's end.
      window.dispatchEvent(new CustomEvent('coded:voice-ended', { detail: { speaker, text } }));
      // The queued line gets its turn if it is still fresh.
      const queued = this.queued;
      this.queued = null;
      if (queued && performance.now() - queued.at <= 4000) this.play(queued.speaker, queued.text);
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
    this.cutElements.add(element);
    try {
      element.pause();
      element.removeAttribute('src');
    } catch {
      // Already gone; nothing to clean up.
    }
    this.setMusicDucked(false);
  }
}
