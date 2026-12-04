import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { after, test } from 'node:test';
import { closeAll, openPage } from './browser.ts';

after(closeAll);

const entries = readdirSync('src/content/journal').filter(file => file.endsWith('.md')).length;

test('the journal lists every entry, newest first', async () => {
  const page = await openPage('/journal/');
  const dates = await page.locator('time').evaluateAll(times => times.map(t => t.getAttribute('datetime')!));
  assert.equal(dates.length, entries);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('an entry opens from the home page and shows its own date', { skip: !entries }, async () => {
  const page = await openPage('/');
  const link = page.locator('#journal .rows a').first();
  const title = await link.innerText();
  await link.click();
  await page.waitForURL('**/journal/*/');
  assert.equal(await page.locator('h1').innerText(), title);
  const time = page.locator('time');
  const [year, month, day] = (await time.getAttribute('datetime'))!.split('-').map(Number);
  const written = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date(year, month - 1, day));
  assert.equal(await time.innerText(), written);
});

test('unknown addresses offer a way home', async () => {
  const page = await openPage('/nope/');
  assert.equal(await page.locator('main a[href="/"]').count(), 1);
});

for (const path of ['/journal/', '/404']) {
  test(`${path} has no sideways scrolling at 320px`, async () => {
    const page = await openPage(path, { width: 320 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  });
}

for (const width of [320, 390, 768, 1440]) {
  test(`the date never runs into the title at ${width}px`, async () => {
    const page = await openPage('/journal/', { width });
    const gaps = await page.locator('.rows li').evaluateAll(rows => rows.map(row => {
      const title = row.querySelector('a')!.getBoundingClientRect(), date = row.querySelector('time')!.getBoundingClientRect();
      return Math.max(date.left - title.right, date.top - title.bottom + 12);
    }));
    assert.equal(gaps.length, entries);
    assert.ok(gaps.every(gap => gap >= 11), String(gaps));
  });
}
