import { buildSpiral, discGap, type Spiral, type Tone } from '../lib/spiral.ts';

export interface DiscView {
  /** Sizes the disc and hides the plain picture behind it. Anything already drawn is drawn again. */
  layout(r: number, mirrored: boolean): void;
  /** Winds the disc up, then resolves. */
  play(): Promise<void>;
  finish(): void;
}

/** About 1.5px, rounded to whole pixels of the screen. Chrome paints other widths unevenly. */
export const lineWidth = (): number => Math.max(1, Math.round(1.5 * devicePixelRatio)) / devicePixelRatio;
const playMs = (r: number): number => Math.min(1200, Math.max(350, 4.5 * r)); // small pictures should not keep anyone waiting
const EDGE = 2; // the canvas reaches this far past the disc, so the outermost turn is not cut off
const SAMPLES = 256;

/** Returns null when the picture or the canvas fails, which leaves the ordinary picture on the page. */
export async function createDisc(figure: HTMLElement): Promise<DiscView | null> {
  const image = figure.querySelector('img'), canvas = figure.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!image || !canvas || !context) return null;
  let tone: Tone;
  try {
    await image.decode();
    tone = readTone(image);
  } catch {
    return null;
  }

  let spiral: Spiral | undefined;
  let drawn = 0; // points on the canvas so far
  let radius = 0;
  let playing: Promise<void> | undefined;

  function drawTo(end: number): void {
    if (!spiral || !context || end <= drawn) return;
    const { x, y, width } = spiral, from = Math.max(0, drawn - 2); // overlap hides the seam between frames
    const side = (i: number, sign: number): [number, number] => {
      const a = Math.max(0, i - 1), b = Math.min(x.length - 1, i + 1);
      const dx = x[b] - x[a], dy = y[b] - y[a], k = (sign * width[i]) / 2 / (Math.hypot(dx, dy) || 1);
      // Both ends reach 1px into the plain line, so no gap shows where they meet.
      const reach = i === 0 ? -1 : i === x.length - 1 ? 1 : 0;
      return [x[i] - dy * k, y[i] + dx * k + reach];
    };
    context.beginPath();
    for (let i = from; i < end; i++) context.lineTo(...side(i, 1));
    for (let i = end - 1; i >= from; i--) context.lineTo(...side(i, -1));
    context.fill();
    drawn = end;
  }

  return {
    layout(r, mirrored) {
      const progress = spiral ? drawn / spiral.x.length : 0;
      radius = r;
      spiral = buildSpiral({ r, gap: discGap(r), lineWidth: lineWidth(), mirrored }, tone);
      const scale = Math.min(2, devicePixelRatio), size = 2 * (r + EDGE);
      canvas.width = canvas.height = Math.round(size * scale);
      context.setTransform(scale, 0, 0, scale, (size / 2) * scale, (size / 2) * scale);
      figure.dataset.canvas = '';
      drawn = 0;
      drawTo(Math.round(progress * spiral.x.length));
    },
    play() {
      return playing ??= new Promise(resolve => {
        const start = performance.now();
        const frame = (now: number): void => {
          const t = Math.min(1, Math.max(0, now - start) / playMs(radius)), n = spiral?.x.length ?? 0;
          drawTo(Math.round((1 - (1 - t) ** 3) * n));
          if (t < 1 && drawn < n) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
    },
    finish() {
      if (spiral) drawTo(spiral.x.length);
    },
  };
}

/** Reads brightness from the middle square of the picture, on white. */
function readTone(image: HTMLImageElement): Tone {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLES;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas');
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SAMPLES, SAMPLES);
  context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, SAMPLES, SAMPLES);
  const { data } = context.getImageData(0, 0, SAMPLES, SAMPLES);
  const light = new Float32Array(SAMPLES * SAMPLES);
  for (let i = 0; i < light.length; i++) {
    light[i] = (0.2126 * data[4 * i] + 0.7152 * data[4 * i + 1] + 0.0722 * data[4 * i + 2]) / 255;
  }
  // Dark or flat photos would otherwise turn into an even disc. The darkest and lightest 2% are ignored.
  const sorted = light.toSorted(), low = sorted[Math.floor(light.length * 0.02)], range = sorted[Math.floor(light.length * 0.98)] - low;
  if (range > 0.06) for (let i = 0; i < light.length; i++) light[i] = Math.min(1, Math.max(0, (light[i] - low) / range));
  const clamp = (v: number): number => Math.min(SAMPLES - 1.001, Math.max(0, v * SAMPLES - 0.5));
  return (u, v) => {
    const px = clamp(u), py = clamp(v), x = Math.floor(px), y = Math.floor(py), fx = px - x, fy = py - y, i = y * SAMPLES + x;
    return (light[i] * (1 - fx) + light[i + 1] * fx) * (1 - fy) + (light[i + SAMPLES] * (1 - fx) + light[i + SAMPLES + 1] * fx) * fy;
  };
}
