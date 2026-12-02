export class Loop {
  private frameId = 0;
  private previousTime = 0;
  private running = false;

  /**
   * One tick never sees more than this much time, so physics stays stable.
   * The frame loop used to DISCARD any real time beyond it: on a cold phone
   * at 10 fps each frame advanced the game 0.033s while 0.1s of real time
   * passed, so the game clock crawled at a third of real speed and the
   * designed 10.4s launch reveal stretched to a minute of "frozen" picture
   * under playing music (Michael's playtest, 2026-11-29). Now the elapsed
   * time is consumed in MAX_STEP-sized ticks — each tick sees exactly the
   * dt range it always has — up to MAX_STEPS per frame. Below ~10 fps the
   * game still slows down rather than spiralling, just far less.
   */
  private static readonly MAX_STEP = 0.033;
  private static readonly MAX_STEPS = 3;

  constructor(private readonly tick: (dt: number) => void) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.previousTime = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private readonly frame = (time: number): void => {
    if (!this.running) return;
    let remaining = Math.min(
      (time - this.previousTime) / 1000,
      Loop.MAX_STEP * Loop.MAX_STEPS,
    );
    this.previousTime = time;
    while (remaining > 0) {
      const step = Math.min(remaining, Loop.MAX_STEP);
      this.tick(step);
      remaining -= step;
    }
    this.frameId = requestAnimationFrame(this.frame);
  };
}
