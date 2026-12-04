import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeAll, openPage, origin } from './browser.ts';

after(closeAll);

test('the home page is under 300 KB on first load', async () => {
  const page = await openPage('about:blank');
  const sizes = new Map<string, number>();
  const bodies: Promise<void>[] = [];
  page.on('response', response => {
    bodies.push(response.body().then(body => { sizes.set(new URL(response.url()).pathname, body.length); }, () => {}));
  });
  await page.goto(`${origin()}/`, { waitUntil: 'networkidle' });
  await Promise.all(bodies);
  const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  for (const kind of [/^\/$/, /\.css$/, /\.js$/, /\.woff2$/, /\.webp$/]) {
    assert.ok([...sizes.keys()].some(path => kind.test(path)), `${kind} is missing from ${[...sizes.keys()]}`);
  }
  assert.ok(total < 300 * 1024, `${total} bytes: ${JSON.stringify([...sizes])}`);
  console.log(`${Math.round(total / 1024)} KB in ${sizes.size} files`);
});

test('the page never freezes for long while loading', async () => {
  const page = await openPage('about:blank');
  await page.addInitScript(() => {
    const tasks: number[] = [];
    Object.assign(window, { tasks });
    new PerformanceObserver(list => { for (const e of list.getEntries()) tasks.push(Math.round(e.duration)); })
      .observe({ type: 'longtask', buffered: true });
  });
  await page.goto(`${origin()}/`);
  await page.waitForTimeout(2500);
  const tasks = await page.evaluate(() => (window as unknown as { tasks: number[] }).tasks);
  assert.ok(tasks.every(ms => ms < 200), `blocked for ${tasks} ms`);
});
