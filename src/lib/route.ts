export interface Frame { right: number; corner: number; lineWidth: number }
export interface Point { x: number; y: number }
export type Stop =
  /** The line hangs from here, straight above the side of the first disc. */
  | { kind: 'start'; y: number }
  | { kind: 'disc'; cx: number; cy: number; r: number }
  /** Run straight down to here before curving anywhere. */
  | { kind: 'down'; y: number }
  /** Be on the right-hand track by here. */
  | { kind: 'track'; y: number }
  | { kind: 'at'; cx: number; y: number; r: number; stem: number };
/** After `at` px of line, `y` is the lowest point reached so far. */
export interface Reach { at: number; y: number }
export type Piece =
  | { kind: 'path'; d: string; start: Point; end: Point; reach: Reach[] }
  | { kind: 'disc'; cx: number; cy: number; r: number; mirrored: boolean }
  | { kind: 'at'; outline: string; spine: string; start: Point; reach: Reach[] };

const fix = (v: number): number => Math.round(v * 100) / 100;

/** Walks one pen down the page through every stop. Between stops it always heads straight down. */
export function buildRoute(stops: Stop[], frame: Frame): Piece[] {
  const pieces: Piece[] = [];
  let x = 0, y = 0, d = '';
  let start: Point = { x, y };
  let reach: Reach[] = [];

  const begin = (atX: number, atY: number): void => {
    x = atX; y = atY; start = { x, y }; reach = [];
    d = `M${fix(x)} ${fix(y)}`;
  };
  const went = (length: number): void => { reach.push({ at: (reach.at(-1)?.at ?? 0) + length, y }); };
  const finish = (): void => {
    if (reach.length) pieces.push({ kind: 'path', d, start, end: { x, y }, reach });
  };
  const down = (to: number): void => {
    if (to <= y) return;
    const length = to - y;
    y = to;
    d = `${d.replace(/V[-\d.]+$/, '')}V${fix(y)}`; // one long stretch, because a seam between two would show
    went(length);
  };
  /** Down to `toY` while moving over to `toX`, leaving and arriving vertically. */
  const swerve = (toX: number, toY: number): void => {
    if (Math.abs(toX - x) > 0.5) {
      const sixth = (toY - y) / 6, from: Point = { x, y: y + sixth }, to: Point = { x: toX, y: toY - sixth };
      const handle = (to.y - from.y) * 0.62;
      down(from.y);
      d += `C${fix(x)} ${fix(from.y + handle)} ${fix(toX)} ${fix(to.y - handle)} ${fix(toX)} ${fix(to.y)}`;
      ({ x, y } = to);
      went(curveLength(from, { x: from.x, y: from.y + handle }, { x: toX, y: to.y - handle }, to));
    }
    down(toY);
  };

  stops.forEach((stop, i) => {
    switch (stop.kind) {
      case 'start': {
        const next = stops[i + 1];
        begin(next?.kind === 'disc' ? next.cx - next.r : frame.right, stop.y);
        break;
      }
      case 'disc': {
        const left = stop.cx - stop.r, right = stop.cx + stop.r;
        const mirrored = Math.abs(x - right) < Math.abs(x - left);
        swerve(mirrored ? right : left, stop.cy);
        finish();
        pieces.push({ kind: 'disc', cx: stop.cx, cy: stop.cy, r: stop.r, mirrored });
        begin(mirrored ? left : right, stop.cy);
        break;
      }
      case 'down': down(stop.y); break;
      case 'track': swerve(frame.right, stop.y); break;
      case 'at': {
        const { corner } = frame;
        down(stop.y - corner);
        x -= corner; y = stop.y;
        d += `A${corner} ${corner} 0 0 1 ${fix(x)} ${fix(y)}`;
        went((Math.PI / 2) * corner);
        finish();
        pieces.push(at(stop, { x, y }, frame.lineWidth));
      }
    }
  });
  if (stops.length && stops.at(-1)?.kind !== 'at') finish();
  return pieces;
}

/** Runs left along the bottom, then around the ring, back up the hook, and once around the inner circle, getting thicker. */
function at({ cx, y: bottom, r, stem }: Extract<Stop, { kind: 'at' }>, start: Point, lineWidth: number): Piece {
  const length = start.x - cx, cy = bottom - r, inner = 0.42 * r, hook = (r - inner) / 2;
  const circle = (centre: number, radius: number, a: number, b: number): Point[] => {
    const n = Math.max(8, Math.ceil((Math.abs(b - a) * radius) / 3));
    return Array.from({ length: n }, (_, i) => {
      const angle = a + ((b - a) * (i + 1)) / n;
      return { x: centre + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    });
  };
  const n = Math.max(2, Math.ceil(length / 8));
  const spine = [
    ...Array.from({ length: n + 1 }, (_, i) => ({ x: start.x - (length * i) / n, y: bottom })),
    ...circle(cx, r, Math.PI / 2, 2 * Math.PI),
    ...circle(cx + inner + hook, hook, 0, Math.PI),
    ...circle(cx, inner, 0, -2 * Math.PI),
  ];
  let travelled = 0;
  const widths = spine.map((p, i) => {
    if (i) travelled += Math.hypot(p.x - spine[i - 1].x, p.y - spine[i - 1].y);
    const t = Math.min(1, Math.max(0, (travelled - 0.35 * length) / (0.75 * length)));
    return lineWidth + (stem - lineWidth) * t * t * (3 - 2 * t);
  });
  return { kind: 'at', outline: `${polyline(outline(spine, widths))}Z`, spine: polyline(spine), start, reach: [{ at: travelled, y: bottom }] };
}

function curveLength(p: Point, a: Point, b: Point, q: Point): number {
  let length = 0, before = p;
  for (let i = 1; i <= 16; i++) {
    const t = i / 16, s = 1 - t;
    const mix = (k: 'x' | 'y'): number => s ** 3 * p[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t ** 3 * q[k];
    const next = { x: mix('x'), y: mix('y') };
    length += Math.hypot(next.x - before.x, next.y - before.y);
    before = next;
  }
  return length;
}

const polyline = (points: Point[]): string => points.map((p, i) => `${i ? 'L' : 'M'}${fix(p.x)} ${fix(p.y)}`).join('');

/** The filled shape of a line whose width changes along the way. */
function outline(spine: Point[], widths: number[]): Point[] {
  const side = (sign: number): Point[] => spine.map((p, i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, k = (sign * widths[i]) / 2 / (Math.hypot(dx, dy) || 1);
    return { x: p.x - dy * k, y: p.y + dx * k };
  });
  return [...side(1), ...side(-1).reverse()];
}
