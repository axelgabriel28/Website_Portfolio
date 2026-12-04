// Saves full-page screenshots to tests/shots/. Run `npm run test:site` first so dist/ is current.
import { closeAll, openPage } from './browser.ts';

for (const [name, path] of [['home', '/'], ['journal', '/journal/'], ['entry', '/journal/entry-one/'], ['404', '/404']]) {
  for (const width of [1440, 768, 390]) {
    const page = await openPage(path, { width, reducedMotion: true });
    // A window as tall as the page, because fullPage hides the scrollbar and shifts the layout under the line.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width, height: height + 40 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `tests/shots/${name}-${width}.png` });
  }
}
await closeAll();
