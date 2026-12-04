import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeAll, openPage } from './browser.ts';

after(closeAll);

test('the journal lists entries newest first', async () => {
  const page = await openPage('/journal/');
  const dates = await page.locator('time').evaluateAll(times => times.map(t => t.getAttribute('datetime')!));
  assert.equal(dates.length, 3);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('an entry opens from the home page', async () => {
  const page = await openPage('/');
  await page.locator('#journal a').first().click();
  assert.match(page.url(), /\/journal\/entry-three\/$/);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('time').innerText(), '1 March 2026');
});

test('unknown addresses offer a way home', async () => {
  const page = await openPage('/nope/');
  assert.equal(await page.locator('main a[href="/"]').count(), 1);
});

for (const path of ['/journal/', '/journal/entry-three/', '/404']) {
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
    assert.ok(gaps.length === 3 && gaps.every(gap => gap >= 11), String(gaps));
  });
}
