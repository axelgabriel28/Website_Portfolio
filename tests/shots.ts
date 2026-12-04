// Saves full-page screenshots to tests/shots/. Run `npm run test:site` first so dist/ is current.
import { closeAll, openPage } from './browser.ts';

const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['/'];
for (const path of pages) {
  for (const width of [1440, 768, 390]) {
    const page = await openPage(path, { width, reducedMotion: true });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `tests/shots/${path.replaceAll('/', '_')}${width}.png`, fullPage: true });
  }
}
await closeAll();
