export interface Frame { left: number; right: number; corner: number; lineWidth: number }
export interface Point { x: number; y: number }
/** x is the left edge. The doodle stands on its rule. */
export interface Doodle { shape: 'loop' | 'coil' | 'hills' | 'rings'; x: number; width: number; height: number }
/** A step rises at x, up to y. */
export interface Step { x: number; y: number }
export type Stop =
  | { kind: 'start'; x: number; y: number }
  | { kind: 'rule'; y: number; doodles?: Doodle[]; steps?: Step[]; onlyFrom?: 'left' }
  | { kind: 'disc'; cx: number; cy: number; r: number }
  | { kind: 'tone'; y: number }
  | { kind: 'at'; cx: number; y: number; r: number; stem: number };
export type Tone = 'ink' | 'paper';
export type Piece =
  | { kind: 'path'; d: string; tone: Tone; start: Point; end: Point }
  | { kind: 'disc'; cx: number; cy: number; r: number; mirrored: boolean }
  | { kind: 'at'; outline: string; spine: string; tone: Tone; start: Point };

const STEP_CORNER = 28;
const DOODLE_SIZE = 170; // the box the doodle numbers below were drawn for
const fix = (v: number): number => Math.round(v * 100) / 100;

/**
 * Walks one pen through every stop, top to bottom. Between stops the pen either heads down, or is still
 * running along a rule and turns down only once it knows where it is going next.
 */
export function buildRoute(stops: Stop[], frame: Frame): Piece[] {
  const pieces: Piece[] = [];
  const middle = (frame.left + frame.right) / 2;
  let tone: Tone = 'ink';
  let d = '';
  let start: Point = { x: 0, y: 0 };
  let x = 0, y = 0;
  let run: -1 | 0 | 1 = 0; // -1 running left, 1 running right, 0 heading down
  let fromStart = false;

  const begin = (): void => { start = { x, y }; d = `M${fix(x)} ${fix(y)}`; };
  const finish = (): void => {
    if (start.x !== x || start.y !== y) pieces.push({ kind: 'path', d, tone, start, end: { x, y } });
    d = '';
  };
  const across = (to: number): void => { x = to; d += `H${fix(x)}`; };
  const down = (to: number): void => { y = to; d += `V${fix(y)}`; };
  const arc = (r: number, clockwise: boolean, toX: number, toY: number): void => {
    x = toX; y = toY;
    d += `A${fix(r)} ${fix(r)} 0 0 ${clockwise ? 1 : 0} ${fix(x)} ${fix(y)}`;
  };
  const track = (direction: -1 | 1): number => (direction === 1 ? frame.right : frame.left);
  const turnDown = (atX: number, corner = frame.corner): void => {
    if (!run) return;
    across(atX - run * corner);
    arc(corner, run === 1, atX, y + corner);
    run = 0;
  };
  const turnAcross = (direction: -1 | 1, toY: number, corner: number): void => {
    down(toY - corner);
    arc(corner, direction === -1, x + direction * corner, toY);
    run = direction;
  };

  function rule(stop: Extract<Stop, { kind: 'rule' }>): void {
    const side = run ? track(run) : x;
    const direction = side > middle ? -1 : 1;
    if (stop.onlyFrom === 'left' && direction === -1) return;
    const steps = (stop.steps ?? []).toSorted((a, b) => a.x - b.x);
    // Coming from the right, the line meets the highest step first and walks down to the rule.
    const arriveY = direction === -1 && steps.length ? steps[steps.length - 1].y : stop.y;
    const drop = arriveY - y;
    const corner = run && drop <= 3 * frame.corner ? drop / 2 : Math.min(frame.corner, drop / 2);
    if (run) turnDown(side, corner);
    turnAcross(direction, arriveY, corner);

    if (direction === 1) for (const step of steps) climb(step.x, step.y);
    else for (let i = steps.length - 1; i >= 0; i--) climb(steps[i].x, i ? steps[i - 1].y : stop.y);
    for (const doodle of (stop.doodles ?? []).toSorted((a, b) => direction * (a.x - b.x))) draw(doodle, direction);
  }

  function climb(atX: number, toY: number): void {
    const rise = y - toY, q = Math.min(STEP_CORNER, Math.abs(rise) / 2);
    if (q < 0.5 || !run) return;
    const up = rise > 0, direction = run;
    across(atX - direction * q);
    arc(q, up === (direction === -1), atX, y + (up ? -q : q));
    down(toY + (up ? q : -q));
    arc(q, up === (direction === 1), atX + direction * q, toY);
  }

  function draw(doodle: Doodle, direction: -1 | 1): void {
    const k = Math.min(1, doodle.width / DOODLE_SIZE, doodle.height / DOODLE_SIZE);
    const inOrder = <T>(leftToRight: T[]): T[] => (direction === 1 ? leftToRight : leftToRight.toReversed());
    const circle = (cx: number, r: number): void => {
      across(doodle.x + cx * k);
      const base = y;
      arc(r * k, direction === -1, x, base - 2 * r * k);
      arc(r * k, direction === -1, x, base);
    };
    if (doodle.shape === 'loop') circle(62, 62);
    if (doodle.shape === 'rings') for (const r of [84, 58, 32]) circle(84, r);
    if (doodle.shape === 'coil') for (const i of inOrder([0, 1, 2, 3, 4])) circle(42 + 21 * i, 42);
    if (doodle.shape === 'hills') {
      for (const { left, height } of inOrder([{ left: 0, height: 100 }, { left: 52, height: 150 }, { left: 104, height: 70 }])) {
        across(doodle.x + (direction === 1 ? left : left + 52) * k);
        const from = x, top = y - height * k;
        const px = (v: number): number => fix(from + direction * v * k);
        d += `C${px(18)} ${fix(y)} ${px(10)} ${fix(top)} ${px(26)} ${fix(top)}C${px(42)} ${fix(top)} ${px(34)} ${fix(y)} ${px(52)} ${fix(y)}`;
        x = from + direction * 52 * k;
      }
    }
  }

  function disc({ cx, cy, r }: Extract<Stop, { kind: 'disc' }>): void {
    const sides = [cx - r, cx + r];
    let enter: number;
    if (fromStart) {
      enter = sides.find(side => side - frame.corner >= x) ?? sides[1];
      turnDown(enter);
    } else {
      if (run) turnDown(track(run));
      enter = Math.abs(x - sides[0]) <= Math.abs(x - sides[1]) ? sides[0] : sides[1];
    }
    if (Math.abs(x - enter) > 0.5) {
      const sixth = (cy - y) / 6, a = y + sixth, b = cy - sixth, handle = (b - a) * 0.62;
      down(a);
      d += `C${fix(x)} ${fix(a + handle)} ${fix(enter)} ${fix(b - handle)} ${fix(enter)} ${fix(b)}`;
      x = enter;
    }
    x = enter;
    down(cy);
    finish();
    const mirrored = enter === sides[1];
    pieces.push({ kind: 'disc', cx, cy, r, mirrored });
    x = mirrored ? sides[0] : sides[1];
    begin();
  }

  function at({ cx, y: bottom, r, stem }: Extract<Stop, { kind: 'at' }>): void {
    if (run) turnDown(track(run));
    turnAcross(-1, bottom, frame.corner);
    finish();
    const from: Point = { x, y }, length = from.x - cx, cy = bottom - r, inner = 0.42 * r, hook = (r - inner) / 2;
    const circle = (centre: number, radius: number, a: number, b: number): Point[] => {
      const n = Math.max(8, Math.ceil((Math.abs(b - a) * radius) / 3));
      return Array.from({ length: n }, (_, i) => {
        const angle = a + ((b - a) * (i + 1)) / n;
        return { x: centre + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
      });
    };
    const runPoints = Math.max(2, Math.ceil(length / 8));
    const spine = [
      ...Array.from({ length: runPoints + 1 }, (_, i) => ({ x: from.x - (length * i) / runPoints, y: bottom })),
      ...circle(cx, r, Math.PI / 2, 2 * Math.PI),
      ...circle(cx + inner + hook, hook, 0, Math.PI),
      ...circle(cx, inner, 0, -2 * Math.PI),
    ];
    let travelled = 0;
    const widths = spine.map((p, i) => {
      if (i) travelled += Math.hypot(p.x - spine[i - 1].x, p.y - spine[i - 1].y);
      const t = Math.min(1, Math.max(0, (travelled - 0.35 * length) / (0.75 * length)));
      return frame.lineWidth + (stem - frame.lineWidth) * t * t * (3 - 2 * t);
    });
    pieces.push({ kind: 'at', outline: `${polyline(outline(spine, widths))}Z`, spine: polyline(spine), tone, start: from });
  }

  stops.forEach((stop, i) => {
    if (stop.kind === 'start') { x = stop.x; y = stop.y; run = 1; begin(); }
    if (stop.kind === 'rule') rule(stop);
    if (stop.kind === 'disc') disc(stop);
    if (stop.kind === 'at') at(stop);
    if (stop.kind === 'tone') {
      if (run) turnDown(track(run));
      down(stop.y);
      finish();
      tone = tone === 'ink' ? 'paper' : 'ink';
      begin();
    }
    fromStart = stop.kind === 'start';
    if (i === stops.length - 1 && stop.kind !== 'at') {
      if (run) across(track(run));
      finish();
    }
  });
  return pieces;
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
