/** Position in the picture from 0 to 1, result from 0 (black) to 1 (white). */
export type Tone = (u: number, v: number) => number;
export interface SpiralSpec { r: number; gap: number; lineWidth: number; mirrored: boolean }
/** Points relative to the centre, with y pointing down, and the line's width at each. */
export interface Spiral { x: Float32Array; y: Float32Array; width: Float32Array }

const STEP = 2.2;

export function discGap(r: number): number {
  return Math.min(5.6, Math.max(3.6, r / 60));
}

/**
 * One line that enters a circle at its side, winds in to the centre, and winds back out to the other side.
 * It is two spiral arms, half a turn apart, that meet in the middle.
 */
export function buildSpiral({ r, gap, lineWidth, mirrored }: SpiralSpec, tone: Tone): Spiral {
  const turns = Math.max(1, Math.round(r / gap / 2));
  const tMax = turns * 2 * Math.PI, a = r / tMax;
  const length = (a * tMax ** 2) / 2;
  const half = Math.ceil(length / STEP); // points on one arm, not counting the centre
  const n = 2 * half + 1;
  const x = new Float32Array(n), y = new Float32Array(n), width = new Float32Array(n);
  const flip = mirrored ? -1 : 1;

  for (let i = 0; i <= half; i++) {
    const s = Math.min(i * STEP, length), t = i === half ? tMax : Math.sqrt((2 * s) / a);
    const px = flip * a * t * Math.cos(t), py = a * t * Math.sin(t);
    x[half + i] = px; y[half + i] = py;
    x[half - i] = -px; y[half - i] = -py;
  }
  for (let i = 0; i < n; i++) {
    const picture = gap * (0.11 + 0.8 * (1 - tone((x[i] / r + 1) / 2, (y[i] / r + 1) / 2)));
    const blend = Math.min(1, (Math.min(i, n - 1 - i) * STEP) / (r / 2));
    width[i] = lineWidth + (picture - lineWidth) * blend;
  }
  return { x, y, width };
}
