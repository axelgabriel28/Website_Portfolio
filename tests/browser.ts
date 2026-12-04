import { preview } from 'astro';
import { chromium, type Browser, type Page } from 'playwright-core';

// Not Astro's default port: a dev server may be using 4321, and tests must see the production build.
const port = 4399;
let server: Awaited<ReturnType<typeof preview>> | undefined;
let browser: Browser | undefined;

interface Options { width?: number; height?: number; js?: boolean; reducedMotion?: boolean }

export async function openPage(path: string, { width = 1440, height = 900, js = true, reducedMotion = false }: Options = {}): Promise<Page> {
  server ??= await preview({ logLevel: 'error', server: { port } });
  browser ??= await chromium.launch({ channel: 'chrome', ignoreDefaultArgs: ['--hide-scrollbars'] });
  const context = await browser.newContext({
    viewport: { width, height },
    javaScriptEnabled: js,
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  await page.goto(new URL(path, origin()).href);
  return page;
}

/** Address of the production build under test. */
export function origin(): string {
  if (!server) throw new Error('Call openPage first');
  return `http://localhost:${server.port}`;
}

export async function closeAll(): Promise<void> {
  await browser?.close();
  await server?.stop();
}
