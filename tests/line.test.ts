import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Page } from 'playwright-core';
import { closeAll, openPage, origin } from './browser.ts';

after(closeAll);

const done = (page: Page, timeout = 5000) => page.waitForSelector('html[data-line-done]', { state: 'attached', timeout });
const settle = (page: Page) => page.waitForTimeout(700); // longer than the pause before the line is measured again

/** Text that the line runs through or that sits on a disc. */
function crossings(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const samples: DOMPoint[] = [];
    for (const path of document.querySelectorAll<SVGPathElement>('[data-line-layer] > path')) {
      const matrix = path.getScreenCTM()!;
      for (let at = 0, length = path.getTotalLength(); at <= length; at += 6) samples.push(path.getPointAtLength(at).matrixTransform(matrix));
    }
    if (samples.length < 20) return ['(the line is missing)'];
    const discs = [...document.querySelectorAll('figure')].map(f => f.getBoundingClientRect());
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const words = node.textContent!.trim();
      if (!words || words === '@' || node.parentElement!.closest('script, style')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (samples.some(p => p.x > r.left + 1 && p.x < r.right - 1 && p.y > r.top + 1 && p.y < r.bottom - 1)) found.add(`line: ${words}`);
        for (const d of discs) {
          const cx = d.x + d.width / 2, cy = d.y + d.height / 2;
          const nearest = Math.hypot(cx - Math.min(r.right, Math.max(r.left, cx)), cy - Math.min(r.bottom, Math.max(r.top, cy)));
          if (nearest < d.width / 2) found.add(`disc: ${words}`);
        }
      }
    }
    return [...found];
  });
}

for (const width of [320, 390, 768, 900, 1440, 1920]) {
  test(`the line never crosses text at ${width}px`, async () => {
    const page = await openPage('/', { width, reducedMotion: true });
    await done(page);
    assert.deepEqual(await crossings(page), []);
  });
}

for (const path of ['/journal/', '/journal/entry-three/', '/404']) {
  test(`the line never crosses text on ${path}`, async () => {
    for (const width of [390, 1440]) {
      const page = await openPage(path, { width, reducedMotion: true });
      await done(page);
      assert.deepEqual(await crossings(page), [], `${width}px`);
    }
  });
}

for (const width of [390, 1440]) {
  test(`it adapts to a long name and to 200% text at ${width}px`, async () => {
    const page = await openPage('/', { width, reducedMotion: true });
    await done(page);
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('[data-name]')) e.textContent = 'Maria Alejandra Fernandez-Villanueva';
    });
    await settle(page);
    assert.equal(await page.locator('[data-name]').first().innerText(), 'Maria Alejandra Fernandez-Villanueva');
    assert.deepEqual(await crossings(page), [], 'long name');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await settle(page);
    assert.deepEqual(await crossings(page), [], '200% text');
  });
}

test('rotating a phone measures the line again', async () => {
  const page = await openPage('/', { width: 390, height: 844, reducedMotion: true });
  await done(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(page);
  assert.deepEqual(await crossings(page), []);
  await done(page);
});

test('jumping to contact shows it drawn without waiting for the sections above', async () => {
  const page = await openPage('/#contact');
  await done(page, 2500);
});

test('the line follows scrolling and never undraws', async () => {
  const page = await openPage('/');
  await page.waitForSelector('html.line-on', { state: 'attached' });
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('html[data-line-done]').count(), 0, 'waits for scrolling');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await done(page);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  assert.equal(await page.locator('html[data-line-done]').count(), 1);
});

test('the portrait winds up on its own and replaces the plain picture', async () => {
  const page = await openPage('/');
  const ink = () => page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 128) dark++;
    return dark / (data.length / 4);
  });
  await page.waitForSelector('html.line-on', { state: 'attached' });
  const before = await ink();
  await page.waitForTimeout(3000);
  const filled = await ink();
  assert.ok(before < 0.05 && filled > 0.15 && filled < 0.7, `${before} then ${filled}`);
  assert.equal(await page.locator('figure img').first().evaluate(i => getComputedStyle(i).opacity), '0');
});

test('turning on reduced motion halfway draws everything at once', async () => {
  const page = await openPage('/');
  await page.waitForSelector('html.line-on', { state: 'attached' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await done(page, 1000);
});

test('a picture that fails to load stays an ordinary image and the line still draws', async () => {
  const page = await openPage('about:blank', { reducedMotion: true });
  await page.route('**/*.webp', route => route.abort());
  await page.goto(`${origin()}/`);
  await done(page);
  assert.equal(await page.locator('figure img').first().evaluate(i => getComputedStyle(i).opacity), '1');
});

test('the line and the black contact section can actually be seen', async () => {
  const page = await openPage('/', { reducedMotion: true });
  await done(page);
  /** Brightness from 0 to 255 of one pixel, taken from a real screenshot. */
  const brightness = async (x: number, y: number): Promise<number> => {
    await page.evaluate(top => scrollTo(0, top), y - 300);
    const offset = await page.evaluate(() => scrollY);
    const shot = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y - offset), width: 1, height: 1 } });
    return page.evaluate(async source => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, 1, 1).data[0];
    }, `data:image/png;base64,${shot.toString('base64')}`);
  };
  const box = (selector: string) => page.locator(selector).first().evaluate(e => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
  });
  const heading = await box('#about h2'), contact = await box('#contact'), at = await box('[data-line=at]'), host = await box('[data-host]');
  assert.ok(await brightness(heading.left + 600, heading.bottom - 2) < 40, 'black line under a heading');
  assert.ok(await brightness(contact.left + 10, contact.top + 100) < 10, 'black contact section');
  const em = (at.right - at.left) / 1.75;
  assert.ok(await brightness(host.right - 20, at.bottom - 0.076 * em) > 200, 'white line under the email');
});
