import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSpiral, discGap } from './spiral.ts';

const spec = { r: 200, gap: 5, lineWidth: 3, mirrored: false };
const near = (a: number, b: number, e = 0.5) => assert.ok(Math.abs(a - b) <= e, `${a} is not near ${b}`);

test('enters on the left and leaves on the right, heading down both times', () => {
  const { x, y } = buildSpiral(spec, () => 1), n = x.length - 1;
  near(x[0], -200); near(y[0], 0); near(x[n], 200); near(y[n], 0);
  assert.ok(y[1] > y[0] && y[n] > y[n - 1]);
});

test('mirrored enters on the right', () => {
  const { x, y } = buildSpiral({ ...spec, mirrored: true }, () => 1), n = x.length - 1;
  near(x[0], 200); near(x[n], -200);
  assert.ok(y[1] > y[0] && y[n] > y[n - 1]);
});

test('is one unbroken line', () => {
  const { x, y } = buildSpiral(spec, () => 1);
  for (let i = 1; i < x.length; i++) assert.ok(Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) < 3);
});

test('dark is thicker than light, turns never touch, and the ends match the plain line', () => {
  const dark = buildSpiral(spec, () => 0).width, light = buildSpiral(spec, () => 1).width, mid = dark.length >> 1;
  near(dark[mid], 4.55, 0.01); near(light[mid], 0.55, 0.01);
  near(dark[0], 3, 0.01); near(light[light.length - 1], 3, 0.01);
  assert.ok(dark.every(w => w < spec.gap));
});

test('reads the picture the right way up, mirrored or not', () => {
  for (const mirrored of [false, true]) {
    const { x, y, width } = buildSpiral({ ...spec, mirrored }, (u, v) => (u < 0.5 && v < 0.5 ? 0 : 1)); // dark top left
    const at = (px: number, py: number) => width[x.findIndex((v, i) => Math.hypot(v - px, y[i] - py) < 4)];
    assert.ok(at(-50, -50) > 4 && at(50, -50) < 1 && at(-50, 50) < 1, `mirrored ${mirrored}`);
  }
});

test('gap stays drawable at every size', () => {
  assert.equal(discGap(148), 3.6);
  assert.equal(discGap(300), 5);
  assert.equal(discGap(900), 5.6);
});
