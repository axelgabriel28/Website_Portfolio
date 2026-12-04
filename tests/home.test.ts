import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeAll, openPage } from './browser.ts';

after(closeAll);

test('all content is readable without JavaScript', async () => {
  const page = await openPage('/', { js: false });
  const name = await page.title();
  assert.equal(name, 'Axel Gabriel');
  assert.deepEqual(await page.locator('h1, h2').allInnerTexts(),
    ['is', 'made', 'comes from', 'likes', 'won', 'wrote', 'is at'].map(verb => `${name} ${verb}`));
  assert.equal(await page.locator('figure img:visible').count(), 4);
  const email = page.locator('a[href^="mailto:"]');
  assert.equal(`mailto:${await email.innerText()}`, await email.getAttribute('href'));
});

for (const width of [320, 390, 768, 900, 1440]) {
  test(`no sideways scrolling at ${width}px`, async () => {
    const page = await openPage('/', { width });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  });
}

test('a long email fits at 320px and breaks only after the @', async () => {
  const page = await openPage('/', { width: 320 });
  const result = await page.evaluate(() => {
    const a = document.querySelector<HTMLElement>('a[href^="mailto:"]')!;
    const user = a.querySelector('[data-user]')!, host = a.querySelector('[data-host]')!;
    user.textContent = 'maria.fernandez-villanueva';
    host.textContent = 'example.com';
    a.style.setProperty('--chars', String(user.textContent.length + host.textContent.length + 1));
    return {
      fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      userRows: user.getClientRects().length,
      hostRows: host.getClientRects().length,
    };
  });
  assert.deepEqual(result, { fits: true, userRows: 1, hostRows: 1 });
});

test('keyboard users meet the skip link first and links are easy to hit', async () => {
  const page = await openPage('/', { width: 390 });
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  const heights = await page.locator('nav a, main a').evaluateAll(links => links.map(a => a.getBoundingClientRect().height));
  assert.ok(heights.length > 10 && heights.every(h => h >= 44), String(heights));
});
