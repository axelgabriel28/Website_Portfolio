import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeAll, openPage } from './browser.ts';

after(closeAll);

test('all content is readable without JavaScript', async () => {
  const page = await openPage('/', { js: false });
  const name = await page.title();
  assert.ok(name.trim());
  assert.equal(await page.locator('h1').innerText(), name);
  // Screen readers hear the whole sentence. Everyone else sees only the verb.
  const headings = await page.locator('h2').allTextContents();
  const inOrder = ['made', 'comes from', 'likes', 'won', 'wrote', 'is at'].map(verb => `${name} ${verb}`);
  assert.deepEqual(headings, inOrder.filter(h => headings.includes(h)), 'empty sections are left out, the rest keep their order');
  assert.ok(headings.includes(`${name} comes from`) && headings.includes(`${name} is at`));
  assert.equal(await page.locator('figure img:visible').count(), 1 + await page.locator('.projects li').count());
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

for (const width of [390, 768]) {
  test(`the name and the summary share a left edge at ${width}px`, async () => {
    const page = await openPage('/', { width });
    const [name, summary] = await page.locator('h1, .summary').evaluateAll(all => all.map(e => e.getBoundingClientRect().left));
    assert.ok(Math.abs(name - summary) < 4, `${name} and ${summary}`);
  });
}

for (const [width, height] of [[844, 390], [667, 375], [820, 600], [1366, 650]]) {
  test(`the portrait and the name fit on the first screen at ${width}x${height}`, async () => {
    const page = await openPage('/', { width, height });
    const bottoms = await page.evaluate(() => ['h1', '.summary', 'figure'].map(s => Math.round(document.querySelector(s)!.getBoundingClientRect().bottom)));
    assert.ok(bottoms.every(b => b > 0 && b <= height), String(bottoms));
  });
}

for (const width of [390, 600, 900, 1024, 1440]) {
  test(`a long award detail never crushes the award's name at ${width}px`, async () => {
    const page = await openPage('/', { width });
    const title = await page.evaluate(() => {
      const list = document.createElement('ol');
      list.className = 'rows';
      list.innerHTML = '<li><h3>Best undergraduate thesis</h3><p>College of Informatics and Computing Sciences, Some State University, 2026</p></li>';
      document.querySelector('#about > div')!.append(list);
      const { width, height } = list.querySelector('h3')!.getBoundingClientRect();
      return { width, height };
    });
    assert.ok(title.width >= 170 && title.height <= 100, JSON.stringify(title));
  });
}

for (const [name, media] of [['printing', { media: 'print' }], ['high contrast', { forcedColors: 'active' }]] as const) {
  test(`${name} shows the plain pictures and the typed @`, async () => {
    const page = await openPage('/', { reducedMotion: true });
    await page.waitForSelector('html[data-line-done]', { state: 'attached' });
    await page.emulateMedia({ ...media, reducedMotion: 'reduce' });
    const seen = await page.evaluate(() => ({
      pictures: [...document.querySelectorAll('figure img')].map(e => getComputedStyle(e).opacity),
      canvases: [...document.querySelectorAll('canvas')].map(e => getComputedStyle(e).display),
      line: getComputedStyle(document.querySelector('[data-line-layer]')!).display,
      at: getComputedStyle(document.querySelector('[data-line=at]')!).color,
    }));
    assert.ok(seen.pictures.every(o => o === '1') && seen.canvases.every(d => d === 'none') && seen.line === 'none', JSON.stringify(seen));
    assert.ok(!/rgba\(.*, 0\)|transparent/.test(seen.at), seen.at);
  });
}

test('keyboard users meet the skip link first and links are easy to hit', async () => {
  const page = await openPage('/', { width: 390 });
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  const heights = await page.locator('nav a, main a').evaluateAll(links => links.map(a => a.getBoundingClientRect().height));
  assert.ok(heights.length > 5 && heights.every(h => h >= 44), String(heights));
});
