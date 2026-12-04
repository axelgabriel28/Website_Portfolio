import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRoute, type Piece, type Point, type Stop } from './route.ts';

const frame = { right: 1416, corner: 48, lineWidth: 1.5 };

/** The home page at 1440px with any number of projects. */
function home(projects: number): Stop[] {
  return [
    { kind: 'start', y: 0 },
    { kind: 'disc', cx: 720, cy: 366, r: 270 },
    { kind: 'down', y: 900 },
    ...Array.from({ length: projects }, (_, i): Stop => ({ kind: 'disc', cx: 1296, cy: 1264 + i * 328, r: 120 })),
    { kind: 'track', y: 1600 + projects * 328 },
    { kind: 'at', cx: 300, y: 4400, r: 63, stem: 8 },
  ];
}

/** Every point and control point named in a path made of absolute M, V, L, A and C commands. */
function points(d: string): Point[] {
  const found: Point[] = [];
  let x = 0, y = 0;
  for (const [, command, rest] of d.matchAll(/([MVLAC])([^MVLAC]*)/g)) {
    const n = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    assert.ok(n.every(Number.isFinite), d);
    if (command === 'V') [y] = n;
    else if (command === 'A') [x, y] = n.slice(5);
    else if (command === 'C') { found.push({ x: n[0], y: n[1] }, { x: n[2], y: n[3] }); [x, y] = n.slice(4); }
    else [x, y] = n;
    found.push({ x, y });
  }
  return found;
}

const close = (a: Point, b: Point) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.02, `${JSON.stringify(a)} is not at ${JSON.stringify(b)}`);

function assertUnbroken(pieces: Piece[]): void {
  let pen: Point | undefined;
  for (const p of pieces) {
    const side = p.kind === 'disc' ? (p.mirrored ? 1 : -1) : 0;
    const start = p.kind === 'disc' ? { x: p.cx + side * p.r, y: p.cy } : p.start;
    if (pen) close(start, pen);
    if (p.kind === 'disc') pen = { x: p.cx - side * p.r, y: p.cy };
    if (p.kind === 'path') {
      const all = points(p.d);
      close(all[0], p.start);
      close(all.at(-1)!, p.end);
      pen = p.end;
    }
    if (p.kind === 'at') close(points(p.spine)[0], p.start);
  }
}

for (const count of [0, 1, 2, 3, 4, 5]) test(`stays unbroken and reaches the @ from the right with ${count} projects`, () => {
  const pieces = buildRoute(home(count), frame), at = pieces.at(-1)!;
  assertUnbroken(pieces);
  assert.equal(pieces.filter(p => p.kind === 'disc').length, count + 1);
  assert.ok(at.kind === 'at' && at.start.x === frame.right - frame.corner && at.start.y === 4400);
});

test('hangs straight down onto the left side of the portrait', () => {
  const [thread, portrait] = buildRoute(home(3), frame);
  assert.ok(thread.kind === 'path' && portrait.kind === 'disc');
  assert.deepEqual([thread.start, thread.end], [{ x: 450, y: 0 }, { x: 450, y: 366 }]);
  assert.equal(portrait.mirrored, false);
});

test('runs straight past the words in the first screen before it curves', () => {
  const path = buildRoute(home(3), frame)[2];
  assert.ok(path.kind === 'path');
  assert.ok(points(path.d).every(p => p.y > 900 || p.x === 990));
});

test('weaves down a column of discs, entering each on the nearer side', () => {
  const discs = buildRoute(home(4), frame).filter(p => p.kind === 'disc');
  assert.deepEqual(discs.map(d => d.mirrored), [false, false, true, false, true]);
});

test('on a phone, discs that touch the right track hang from a straight line', () => {
  const pieces = buildRoute([
    { kind: 'start', y: 60 }, { kind: 'disc', cx: 195, cy: 260, r: 183 }, { kind: 'down', y: 700 },
    { kind: 'disc', cx: 322, cy: 900, r: 56 }, { kind: 'track', y: 1100 }, { kind: 'at', cx: 90, y: 2000, r: 18, stem: 2.4 },
  ], { right: 378, corner: 24, lineWidth: 1.5 });
  assertUnbroken(pieces);
  const path = pieces[2];
  assert.ok(path.kind === 'path' && points(path.d).every(p => p.x === 378));
});

test('reports how far down the line gets along its length', () => {
  for (const p of buildRoute(home(3), frame)) {
    if (p.kind === 'disc') continue;
    p.reach.forEach((r, i) => assert.ok(!i || (r.at >= p.reach[i - 1].at && r.y >= p.reach[i - 1].y)));
    const lowest = Math.max(...points(p.kind === 'at' ? p.spine : p.d).map(q => q.y));
    assert.ok(Math.abs(p.reach.at(-1)!.y - lowest) < 0.02);
  }
  const thread = buildRoute(home(3), frame)[0];
  assert.ok(thread.kind === 'path' && thread.reach.at(-1)!.at === 366);
});

test('the line thickens into the @', () => {
  const at = buildRoute(home(3), frame).at(-1)!;
  assert.ok(at.kind === 'at');
  const ys = points(at.outline).map(q => q.y);
  assert.ok(Math.abs(Math.min(...ys) - (4400 - 126 - 4)) < 0.2, 'full width at the top');
  assert.ok(Math.max(...ys) > 4403 && Math.max(...ys) < 4404.1, 'nearly full width at the bottom');
});

test('no stops gives no pieces', () => assert.deepEqual(buildRoute([], frame), []));
