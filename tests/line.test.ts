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
      if (!words || words === '@' || node.parentElement!.closest('script, style, .sr')) continue;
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

for (const width of [390, 900, 1440]) {
  test(`long project texts never reach the line at ${width}px`, async () => {
    const page = await openPage('/', { width, reducedMotion: true });
    await done(page);
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('.projects h3 a')) e.firstChild!.textContent = 'A much longer project name than the placeholder ';
      for (const e of document.querySelectorAll('.projects p')) e.textContent = 'A description that keeps going well past one line, because real projects need a little more room to explain themselves.';
    });
    await settle(page);
    assert.deepEqual(await crossings(page), []);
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

test('the line can actually be seen', async () => {
  const page = await openPage('/', { reducedMotion: true });
  await done(page);
  /** Darkest value, from 0 to 255, in a small square of a real screenshot. */
  const darkest = async (x: number, y: number): Promise<number> => {
    await page.evaluate(top => scrollTo(0, top), y - 300);
    const offset = await page.evaluate(() => scrollY);
    const shot = await page.screenshot({ clip: { x: Math.round(x) - 3, y: Math.round(y - offset) - 3, width: 6, height: 6 } });
    return page.evaluate(async source => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d')!;
      context.drawImage(image, 0, 0);
      return Math.min(...context.getImageData(0, 0, 6, 6).data.filter((_, i) => i % 4 === 0));
    }, `data:image/png;base64,${shot.toString('base64')}`);
  };
  const box = (selector: string) => page.locator(selector).first().evaluate(e => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
  });
  const portrait = await box('figure'), at = await box('[data-line=at]'), host = await box('[data-host]');
  assert.ok(await darkest(portrait.left, 40) < 90, 'thread above the portrait');
  assert.ok(await darkest(portrait.left - 60, 40) > 230, 'empty page beside it');
  const em = (at.right - at.left) / 1.75;
  assert.ok(await darkest(host.right - 20, at.bottom - 0.076 * em) < 90, 'line under the email');
});

test('the whole first screen fits on a laptop', async () => {
  const page = await openPage('/', { width: 1366, height: 650 });
  const bottoms = await page.evaluate(() => ['h1', '.summary', 'figure'].map(s => document.querySelector(s)!.getBoundingClientRect().bottom));
  assert.ok(bottoms.every(b => b > 0 && b <= 650), String(bottoms));
});

test('the line has one even weight on an ordinary screen', async () => {
  const page = await openPage('/', { width: 390, height: 3400, reducedMotion: true });
  await done(page);
  const y = await page.evaluate(() => Math.ceil(document.querySelector('figure')!.getBoundingClientRect().bottom) + 4);
  const end = await page.evaluate(() => Math.floor(document.querySelector('.projects figure')!.getBoundingClientRect().top) - 4);
  const right = await page.evaluate(() => document.body.clientWidth - 12);
  const shot = await page.screenshot({ clip: { x: right - 4, y, width: 8, height: end - y } });
  const rows = await page.evaluate(async source => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return [...new Set(Array.from({ length: image.height }, (_, row) => context.getImageData(0, row, 8, 1).data.filter((_, i) => i % 4 === 0).join(' ')))];
  }, `data:image/png;base64,${shot.toString('base64')}`);
  assert.equal(rows.length, 1, rows.join('\n'));
  assert.ok(rows[0].split(' ').some(v => Number(v) < 30), rows[0]);
});

test('each heading sits on the same baseline as what it introduces', async () => {
  const page = await openPage('/', { reducedMotion: true });
  const gaps = await page.evaluate(() => {
    /** Where the last visible words in an element stand, from their box and the font's depth below the baseline. */
    const baseline = (e: Element): number => {
      const text = [...e.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()).at(-1)!;
      const range = document.createRange(), context = document.createElement('canvas').getContext('2d')!;
      range.selectNodeContents(text);
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(e);
      context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      return range.getClientRects()[0].bottom - context.measureText('x').fontBoundingBoxDescent;
    };
    return [...document.querySelectorAll('.split')].map(s => {
      const first = s.querySelector('h3 a') ?? s.querySelector('h3') ?? s.querySelector('.large span, .large li')!;
      return Math.round(baseline(s.querySelector('h2')!) - baseline(first));
    });
  });
  assert.equal(gaps.length, 5);
  assert.ok(gaps.every(gap => Math.abs(gap) <= 1), String(gaps));
});
