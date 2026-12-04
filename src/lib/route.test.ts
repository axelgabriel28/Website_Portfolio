import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRoute, type Doodle, type Piece, type Point, type Stop } from './route.ts';

const frame = { left: 24, right: 1416, corner: 40, lineWidth: 3 };
const doodles: Doodle[] = (['loop', 'coil', 'hills', 'rings'] as const)
  .map((shape, i) => ({ shape, x: 420 + i * 239, width: 170, height: 170 }));
const steps = [0, 1, 2, 3].map(i => ({ x: 340 + i * 262, y: 4420 - 104 * (i + 1) }));
const projects: Stop[] = [
  { kind: 'disc', cx: 314, cy: 1480, r: 290 },
  { kind: 'disc', cx: 1196, cy: 2090, r: 220 },
  { kind: 'disc', cx: 284, cy: 2680, r: 260 },
];

/** The mockup's stops at 1440px, with any number of journal entries and projects. */
function home(entries: number, projectCount = 3): Stop[] {
  return [
    { kind: 'start', x: 64, y: 70 },
    { kind: 'disc', cx: 720, cy: 492, r: 330 },
    { kind: 'rule', y: 1080 },
    ...projects.slice(0, projectCount),
    { kind: 'rule', y: 3140 },
    { kind: 'rule', y: 3680, doodles },
    { kind: 'rule', y: 4420, steps },
    ...(entries ? Array.from({ length: entries + 1 }, (_, i): Stop => ({ kind: 'rule', y: 4860 + i * 112 })) : []),
    { kind: 'tone', y: 5560 },
    { kind: 'rule', y: 5680, onlyFrom: 'left' },
    { kind: 'at', cx: 415, y: 6008, r: 98, stem: 15 },
  ];
}

/** Every point and control point named in a path made of absolute M, H, V, L, A and C commands. */
function points(d: string): Point[] {
  const found: Point[] = [];
  let x = 0, y = 0;
  for (const [, command, rest] of d.matchAll(/([MHVLAC])([^MHVLAC]*)/g)) {
    const n = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    assert.ok(n.every(Number.isFinite), d);
    if (command === 'H') [x] = n;
    else if (command === 'V') [y] = n;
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

test('every piece starts where the previous one ended', () => assertUnbroken(buildRoute(home(3), frame)));

for (const count of [0, 1, 2, 4]) test(`stays unbroken and reaches the @ from the right with ${count} projects`, () => {
  const stops = home(3, Math.min(count, 3));
  if (count === 4) stops.splice(6, 0, { kind: 'disc', cx: 1196, cy: 2960, r: 120 });
  const pieces = buildRoute(stops, frame), at = pieces.at(-1)!;
  assertUnbroken(pieces);
  assert.ok(at.kind === 'at' && at.start.x > 700);
});

test('discs are entered from the nearer side, as in the mockup', () => {
  const discs = buildRoute(home(3), frame).filter(p => p.kind === 'disc');
  assert.deepEqual(discs.map(d => d.mirrored), [false, false, false, true]);
});

test('on a phone the first disc, as wide as the tracks, is entered from the right', () => {
  const pieces = buildRoute([{ kind: 'start', x: 28, y: 100 }, { kind: 'disc', cx: 195, cy: 340, r: 183 }, { kind: 'rule', y: 700 }],
    { left: 12, right: 378, corner: 24, lineWidth: 3 });
  assertUnbroken(pieces);
  assert.ok(pieces[1].kind === 'disc' && pieces[1].mirrored);
});

for (const n of [0, 1, 2, 3]) test(`reaches the @ from the right with ${n} journal entries`, () => {
  const pieces = buildRoute(home(n), frame), at = pieces.at(-1)!;
  assertUnbroken(pieces);
  assert.ok(at.kind === 'at' && at.start.x > 700);
});

for (const from of ['left', 'right'] as const) {
  const before: Stop[] = [{ kind: 'start', x: 64, y: 100 }, ...(from === 'left' ? [{ kind: 'rule', y: 250 } as const] : [])];

  test(`doodles stand on the line when it comes from the ${from}`, () => {
    const [p] = buildRoute([...before, { kind: 'rule', y: 500, doodles }], frame);
    assert.ok(p.kind === 'path');
    const ys = points(p.d).map(q => q.y);
    assert.ok(ys.every(y => y <= 500.01));
    assert.ok(ys.some(y => Math.abs(y - (500 - 2 * 84)) < 0.1), 'the largest ring is full size');
  });

  test(`award steps join up when the line comes from the ${from}`, () => {
    const [p] = buildRoute([...before, { kind: 'rule', y: 4420, steps }], frame);
    assertUnbroken([p]);
    assert.ok(p.kind === 'path');
    assert.equal(p.end.y, from === 'left' ? 4004 : 4420);
    for (const step of steps) assert.ok(points(p.d).some(q => Math.abs(q.x - step.x) < 0.1 && q.y >= step.y));
  });
}

test('reports how far down the line gets along its length', () => {
  const [p] = buildRoute([{ kind: 'start', x: 64, y: 70 }, { kind: 'rule', y: 270 }], frame);
  assert.ok(p.kind === 'path');
  const corner = (Math.PI / 2) * 40, length = 1312 + corner + 120 + corner + 1352;
  assert.ok(Math.abs(p.reach.at(-1)!.at - length) < 0.01);
  assert.deepEqual(p.reach.map(r => r.y), [70, 110, 230, 270, 270]);
});

test('reach never goes back up, even where the line climbs, and ends at the lowest point', () => {
  for (const p of buildRoute(home(3), frame)) {
    if (p.kind === 'disc') continue;
    p.reach.forEach((r, i) => assert.ok(!i || (r.at >= p.reach[i - 1].at && r.y >= p.reach[i - 1].y)));
    const lowest = Math.max(...points(p.kind === 'at' ? p.spine : p.d).map(q => q.y));
    assert.ok(Math.abs(p.reach.at(-1)!.y - lowest) < 0.02);
  }
});

test('the line turns white at the contact section', () => {
  const tones = buildRoute(home(3), frame).flatMap(p => (p.kind === 'disc' ? [] : [p.tone]));
  assert.deepEqual([tones[0], tones.at(-1)], ['ink', 'paper']);
});

test('the line thickens into the @', () => {
  const at = buildRoute(home(3), frame).at(-1)!;
  assert.ok(at.kind === 'at');
  const ys = points(at.outline).map(q => q.y);
  assert.ok(Math.abs(Math.max(...ys) - (6008 + 7.2)) < 0.2, 'nearly full width at the bottom, where the run ends');
  assert.ok(Math.abs(Math.min(...ys) - (6008 - 196 - 7.5)) < 0.2, 'full width at the top');
});

test('a final rule ends flat, without turning down', () => {
  const [p] = buildRoute([{ kind: 'start', x: 64, y: 70 }], frame);
  assert.ok(p.kind === 'path' && p.end.y === 70 && p.end.x === frame.right);
});

test('no stops gives no pieces', () => assert.deepEqual(buildRoute([], frame), []));
