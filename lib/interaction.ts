export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Convert a screen point to normalized device coordinates (-1..1, y up), as Three.js raycasting expects. */
export function toNDC(clientX: number, clientY: number, rect: RectLike): { x: number; y: number } {
  const x = ((clientX - rect.left) / rect.width) * 2 - 1;
  const y = 1 - ((clientY - rect.top) / rect.height) * 2;
  return { x, y };
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** One full turn around Y, eased, advanced by the render loop's delta time. */
export class SpinTween {
  private elapsed = 0;
  private fromY = 0;
  private running = false;

  constructor(private readonly durationSec = 1) {}

  get active(): boolean {
    return this.running;
  }

  start(fromY: number): void {
    if (this.running) return;
    this.fromY = fromY;
    this.elapsed = 0;
    this.running = true;
  }

  /** Returns the new Y rotation while spinning, or null when idle. */
  update(dt: number): number | null {
    if (!this.running) return null;
    this.elapsed = Math.min(this.elapsed + dt, this.durationSec);
    const t = this.elapsed / this.durationSec;
    if (t >= 1) this.running = false;
    return this.fromY + easeInOutCubic(t) * Math.PI * 2;
  }
}
