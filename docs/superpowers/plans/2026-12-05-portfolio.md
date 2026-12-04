# Portfolio Site Implementation Plan

> Tasks 1 to 6 are done. After them the look was redesigned (see the Revision in the spec), so the layout numbers, the markup table, and the line's doodles, steps, and ruled rows below describe the first version, commit `c577486`. Task 7, publishing, is still open.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved black-and-white portfolio, where one continuous line draws every section, with placeholder content.

**Architecture:** Astro builds plain, readable HTML that works without scripts. Two pure TypeScript modules calculate the line: `spiral.ts` for the discs and `route.ts` for everything between them. One browser script measures the page, calls those modules, and draws the result into canvases and an SVG overlay as the visitor scrolls.

**Tech Stack:** Astro 7, TypeScript 6, plain CSS, Firebase Hosting. Development only: `@astrojs/check`, `@types/node`, `playwright-core`.

**Spec:** `docs/superpowers/specs/2026-12-05-portfolio-design.md`. Visual reference: `design/portfolio-desktop.png` (1440 px wide).

## Global Constraints

- Node 24. `astro` ^7.4, `typescript` ^6 (not 7), `@astrojs/check` ^0.9, `playwright-core` ^1.65 driving the installed Chrome (`channel: 'chrome'`). No other dependencies.
- Every source, config, and test file is `.ts` or `.astro`. `tsconfig.json` extends `astro/tsconfigs/strict` and sets `erasableSyntaxOnly: true`, so Node can run the tests directly. Relative imports include the `.ts` extension.
- Colours are `#000` and `#fff` only.
- Archivo variable, weights 400 and 600, Latin subset, self-hosted through Astro's built-in `fonts` config (Fontsource provider). Letter spacing `-0.02em`.
- One text size everywhere except the email: `clamp(1.25rem, 0.95rem + 0.9vw, 1.75rem)`, line height 1.3. Journal entry text uses line height 1.5 and a maximum width of 65ch.
- Layout changes at 900 px. Page content is at most 1600 px wide, centred. No sideways scrolling at 320 px.
- Home page is under 300 KB uncompressed on first load.
- Links and buttons have a hit area at least 44 px high. Keyboard focus shows a 3 px outline in the text colour, offset 4 px. A skip link is the first focusable element.
- No `scroll-behavior: smooth`, no scroll capture, no sticky header.
- The owner's name, Axel Gabriel, is real (supplied 2026-12-05). Everything else is placeholder content. Never add the owner's email, projects, or other details unless they supply them. Placeholder links use `https://example.com` and the email is `you@example.com`, because `domain.com` in the mockup belongs to someone.
- Commits are local. Do not push or deploy without the owner's go-ahead. End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Long name** ("Maria Alejandra Fernandez-Villanueva"): headings wrap and the line stays below the last row of text. Tested in Task 5.
2. **Jumping straight to Contact, or reloading halfway down:** everything above and on screen is already drawn, with no wait. Tested in Task 5.
3. **Rotating the phone, resizing, or 200% text:** the line is measured again and never crosses text. Tested in Task 5.
4. **Zero, one, or two journal entries:** with none, the "wrote" section is left out. With any number, the line still reaches the `@` from the right. Tested in Tasks 2 and 4.
5. **Long email** (`maria.fernandez-villanueva@example.com`): fits at 320 px, breaking only after the `@`. Tested in Task 1.

## Files

| File | Responsibility |
|---|---|
| `astro.config.ts`, `tsconfig.json`, `package.json`, `.gitignore` | Project setup |
| `src/data/site.ts` | All content except the journal, with its types |
| `src/content.config.ts`, `src/content/journal/*.md` | Journal schema and entries |
| `src/layouts/Base.astro` | Document head, skip link, navigation, line overlay |
| `src/components/Disc.astro` | One picture plus its canvas |
| `src/components/Entries.astro` | Ruled list of journal entries |
| `src/pages/index.astro`, `journal/index.astro`, `journal/[id].astro`, `404.astro` | Pages |
| `src/styles/global.css` | All styling |
| `src/lib/spiral.ts`, `src/lib/route.ts` | Line geometry, no browser access |
| `src/scripts/disc.ts`, `src/scripts/line.ts` | Drawing, measuring, scrolling |
| `src/lib/*.test.ts`, `tests/*.test.ts`, `tests/browser.ts` | Unit tests, browser tests, browser helper |

### Markup the line script reads

Tasks 1 and 2 write these attributes. Task 5 reads them, in document order.

| Attribute | On | Meaning |
|---|---|---|
| `data-line="start"` | the `h1` on every page | The line begins at the element's bottom left |
| `data-line="rule"` | section headings, journal rows | The line runs across the page at the element's bottom edge |
| `data-line="disc"` | `figure` in `Disc.astro` | The line winds through this circle |
| `data-line="doodle"` with `data-shape` | hobby doodle boxes | Doodle standing on the rule at the element's bottom edge |
| `data-line="step"` | award items | Wide: a step whose edge is the element's left and bottom. Narrow: treated as a rule |
| `data-line="tone"` | contact section | The line turns white at the element's top edge |
| `data-line="cross"` | contact heading | A rule used only when the line arrives on the left |
| `data-line="at"` | `span` around the `@` | The line ends here as the `@` |

---

### Task 1: Project setup and the readable home page

**Files:**
- Create: `package.json`, `tsconfig.json`, `astro.config.ts`, `.gitignore`, `src/data/site.ts`, `src/layouts/Base.astro`, `src/components/Disc.astro`, `src/pages/index.astro`, `src/styles/global.css`, `src/assets/*.png`, `tests/browser.ts`
- Test: `tests/home.test.ts`

**Interfaces:**
- Produces, in `src/data/site.ts`:

```ts
export interface Link { label: string; href: string }
export interface Project { name: string; summary: string; role: string; year: string; href: string; image: ImageMetadata; alt: string }
export interface Hobby { name: string; shape: 'loop' | 'coil' | 'hills' | 'rings' }
export interface Award { name: string; giver: string; year: string }
export interface Site {
  name: string; summary: string; bio: string; origins: string[]; location: string;
  email: string; portrait: ImageMetadata; portraitAlt: string;
  projects: Project[]; hobbies: Hobby[]; awards: Award[]; links: Link[];
}
export const site: Site;
```

- Produces, in `tests/browser.ts`: `openPage(path: string, options?: { width?: number; height?: number; js?: boolean; reducedMotion?: boolean }): Promise<Page>` (defaults 1440, 900, true, false) and `closeAll(): Promise<void>`. It starts `astro preview` once on port 4321 and resolves `path` with `new URL(path, 'http://localhost:4321')`, so `about:blank` also works.
- Produces: `Base.astro` props `{ title: string; description: string }`; `Disc.astro` props `{ image: ImageMetadata; alt: string; class?: string }`.

- [ ] **Step 1: Make the first commit and a branch.** Commit the existing `design/` and `docs/` to `main` as `docs: add approved design and plan`, then `git switch -c build-site`.

- [ ] **Step 2: Set up the project.** Scripts: `dev` = `astro dev`, `build` = `astro check && astro build`, `test` = `node --test "src/**/*.test.ts"`, `test:site` = `astro build && node --test "tests/**/*.test.ts"`. `.gitignore` covers `node_modules`, `dist`, `.astro`, `.firebase`, and `tests/shots`. Copy `design/placeholders/*.png` to `src/assets/`.

- [ ] **Step 3: Write the failing tests** in `tests/home.test.ts`:

```ts
test('all content is readable without JavaScript', async () => {
  const page = await openPage('/', { js: false });
  assert.deepEqual(await page.locator('h1, h2').allInnerTexts(), [
    'Your Name is', 'Your Name made', 'Your Name comes from', 'Your Name likes',
    'Your Name won', 'Your Name is at',
  ]); // Task 2 adds 'Your Name wrote' before the last one
  assert.equal(await page.locator('figure img:visible').count(), 4);
  assert.equal(await page.locator('a[href="mailto:you@example.com"]').innerText(), 'you@example.com');
});

for (const width of [320, 390, 768, 900, 1440]) {
  test(`no sideways scrolling at ${width}px`, async () => {
    const page = await openPage('/', { width });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
}

test('a long email fits at 320px and breaks only after the @', async () => {
  const page = await openPage('/', { width: 320 });
  const rows = await page.evaluate(() => {
    const a = document.querySelector<HTMLElement>('a[href^="mailto:"]')!;
    const [user, host] = ['maria.fernandez-villanueva', 'example.com'];
    a.querySelector('[data-user]')!.textContent = user;
    a.querySelector('[data-host]')!.textContent = host;
    a.style.setProperty('--chars', String(user.length + host.length + 1));
    return { lines: a.innerText.split('\n').length, fits: document.documentElement.scrollWidth <= innerWidth,
      userRows: a.querySelector('[data-user]')!.getClientRects().length };
  });
  assert.ok(rows.fits);
  assert.equal(rows.userRows, 1);
});

test('keyboard users meet the skip link first and links are easy to hit', async () => {
  const page = await openPage('/', { width: 390 });
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  const heights = await page.locator('nav a, main a').evaluateAll(a => a.map(e => e.getBoundingClientRect().height));
  assert.ok(heights.every(h => h >= 44), String(heights));
});
```

- [ ] **Step 4: Run `npm run test:site`.** Expected: FAIL, because the page does not exist.

- [ ] **Step 5: Write `site.ts`** with the mockup's placeholder copy: three projects, hobbies in the order loop, coil, hills, rings, four awards, and links LinkedIn, GitHub, Resume.

- [ ] **Step 6: Build `Base.astro`, `Disc.astro`, and `index.astro`.**
  - Section ids: `work`, `about` (the "comes from" section), `contact`. Navigation: Work `/#work`, About `/#about`, Journal `/journal/`, Contact `/#contact`.
  - Pictures use Astro's `<Image>` at 480 px, WebP, `loading="eager"`, cropped to a circle in a square box with a fixed aspect ratio. The canvas is `aria-hidden`.
  - The email is `<span data-user>`, `<span data-line="at">@</span>`, `<wbr>`, `<span data-host>`, with `white-space: nowrap` on both outer spans. Its size is `clamp(1rem, (100vw - 56px) / (var(--chars) * 0.62), 9.25rem)`, with `--chars` set at build time.
  - Add `<link rel="icon" href="data:,">` so browsers do not request a missing icon.

- [ ] **Step 7: Lay the page out in `global.css`.** At 1440 px, match the mockup's positions: text margin 64, line tracks 24 from each edge, disc radii 330, 290, 220, and 260, headings 18 px above their rule. Between 900 and 1440 px, scale discs and section gaps with the width. Below 900 px use one column: text margin 28, line tracks 12, discs as wide as the tracks, each project's text under its disc, and hobbies and awards as full-width rows like the journal. Until `html` has the class `line-on`, headings have a 3 px bottom border.

- [ ] **Step 8: Run `npm run build` and `npm run test:site`.** Expected: 0 errors, all tests PASS.

- [ ] **Step 9: Commit** as `feat: add readable home page with placeholder content`.

---

### Task 2: Journal and 404

**Files:**
- Create: `src/content.config.ts`, `src/content/journal/entry-one.md`, `entry-two.md`, `entry-three.md`, `src/components/Entries.astro`, `src/pages/journal/index.astro`, `src/pages/journal/[id].astro`, `src/pages/404.astro`
- Modify: `src/pages/index.astro`, `src/styles/global.css`, `tests/home.test.ts`
- Test: `tests/journal.test.ts`

**Interfaces:**
- Consumes: `Base.astro`, `openPage`.
- Produces: collection `journal` with schema `{ title: string; date: Date }`; `Entries.astro` props `{ entries: CollectionEntry<'journal'>[] }`, which renders nothing for an empty list.

- [ ] **Step 1: Write the failing tests** in `tests/journal.test.ts`:

```ts
test('the journal lists entries newest first', async () => {
  const page = await openPage('/journal/');
  const dates = await page.locator('time').evaluateAll(t => t.map(e => e.getAttribute('datetime')!));
  assert.equal(dates.length, 3);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('an entry opens from the home page', async () => {
  const page = await openPage('/');
  await page.locator('#journal a').first().click();
  assert.match(page.url(), /\/journal\/entry-three\/$/);
  assert.equal(await page.locator('h1').count(), 1);
});

test('unknown addresses offer a way home', async () => {
  const page = await openPage('/nope/');
  assert.equal(await page.locator('main a[href="/"]').count(), 1);
});
```

Add `'Your Name wrote'` before `'Your Name is at'` in the Task 1 heading test.

- [ ] **Step 2: Run `npm run test:site`.** Expected: the new tests FAIL.

- [ ] **Step 3: Implement.** Use the `glob` loader from `astro/loaders` and `z` from `astro/zod`. Placeholder dates are 2026-01-01, 2026-02-01, and 2026-03-01, with entry three newest. Show dates as "1 March 2026", formatted in UTC so the day never shifts. The home page shows the three newest entries in a section with id `journal`, which is left out when there are none. Titles wrap, and the date moves under the title below 900 px. The entry page has `data-line="start"` on its title and no other line attributes.

- [ ] **Step 4: Check the empty case.** Move the three entries out of the folder, run `npm run build`, and confirm it succeeds and that `dist/index.html` does not contain `id="journal"`. Move them back.

- [ ] **Step 5: Run `npm run build` and `npm run test:site`.** Expected: all PASS.

- [ ] **Step 6: Commit** as `feat: add journal and 404 page`.

---

### Task 3: Discs drawn by one line

**Files:**
- Create: `src/lib/spiral.ts`, `src/scripts/disc.ts`
- Test: `src/lib/spiral.test.ts`

**Interfaces:**
- Produces, in `src/lib/spiral.ts`:

```ts
export type Tone = (u: number, v: number) => number; // position 0..1, result 0 black to 1 white
export interface SpiralSpec { r: number; gap: number; lineWidth: number; mirrored: boolean }
export interface Spiral { x: Float32Array; y: Float32Array; width: Float32Array } // centre is 0,0; y points down
export function discGap(r: number): number; // r / 60, kept between 3.6 and 5.6
export function buildSpiral(spec: SpiralSpec, tone: Tone): Spiral;
```

- Produces, in `src/scripts/disc.ts`:

```ts
export interface DiscView { layout(r: number, mirrored: boolean): void; play(): Promise<void>; finish(): void }
export function createDisc(figure: HTMLElement): Promise<DiscView | null>; // null when the picture or canvas fails
```

- [ ] **Step 1: Write the failing tests** in `src/lib/spiral.test.ts`:

```ts
const spec = { r: 200, gap: 5, lineWidth: 3, mirrored: false };
const near = (a: number, b: number, e = 0.5) => assert.ok(Math.abs(a - b) <= e, `${a} is not near ${b}`);

test('enters on the left and leaves on the right, heading down both times', () => {
  const { x, y } = buildSpiral(spec, () => 1), n = x.length - 1;
  near(x[0], -200); near(y[0], 0); near(x[n], 200); near(y[n], 0);
  assert.ok(y[1] > y[0] && y[n] > y[n - 1]);
});
test('mirrored enters on the right', () => {
  const { x } = buildSpiral({ ...spec, mirrored: true }, () => 1);
  near(x[0], 200); near(x[x.length - 1], -200);
});
test('is one unbroken line', () => {
  const { x, y } = buildSpiral(spec, () => 1);
  for (let i = 1; i < x.length; i++) assert.ok(Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) < 3);
});
test('dark is thicker than light, turns never touch, and the ends match the plain line', () => {
  const dark = buildSpiral(spec, () => 0).width, light = buildSpiral(spec, () => 1).width, mid = dark.length >> 1;
  near(dark[mid], 4.55, 0.01); near(light[mid], 0.55, 0.01);
  near(dark[0], 3, 0.01); near(light[light.length - 1], 3, 0.01);
  assert.ok(dark.every(w => w < spec.gap));
});
test('gap stays drawable at every size', () => {
  assert.equal(discGap(148), 3.6); assert.equal(discGap(300), 5); assert.equal(discGap(900), 5.6);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, module not found.

- [ ] **Step 3: Implement `buildSpiral`.** Two spiral arms, half a turn apart, meet at the centre:

```
a = gap / π;  tMax = round(r / a / 2π) · 2π;  a = r / tMax
for arc length s = 0, 2.2, 4.4 … up to a·tMax²/2:  t = √(2s / a);  arm(s) = (a·t·cos t, a·t·sin t)
points = −arm, reversed, then arm without its first point; then add the exact end point (r, 0) and start point (−r, 0)
mirrored: negate x
width = gap · (0.11 + 0.80 · (1 − tone)), blended linearly to lineWidth over the first and last r/2 of length
```

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Implement `disc.ts`.** Wait for `img.decode()`, read brightness from a 256 px offscreen canvas, and draw with at most 2 device pixels per CSS pixel. `play()` runs 1200 ms, easing out, and each frame fills only the newly reached stretch as one shape. `finish()` draws the whole disc at once. `layout()` after drawing repaints the finished disc. Hide the `<img>` with `opacity: 0`, never `display: none`, so its description stays available, and only once `createDisc` has succeeded.

- [ ] **Step 6: Run `npm run build`.** Expected: 0 errors.

- [ ] **Step 7: Commit** as `feat: draw pictures as a single winding line`.

---

### Task 4: The route between sections

**Files:**
- Create: `src/lib/route.ts`
- Test: `src/lib/route.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Frame { left: number; right: number; corner: number; lineWidth: number }
export interface Doodle { shape: 'loop' | 'coil' | 'hills' | 'rings'; x: number; width: number; height: number } // x is the left edge
export type Stop =
  | { kind: 'start'; x: number; y: number }
  | { kind: 'rule'; y: number; doodles?: Doodle[]; steps?: { x: number; y: number }[]; onlyFrom?: 'left' }
  | { kind: 'disc'; cx: number; cy: number; r: number }
  | { kind: 'tone'; y: number }
  | { kind: 'at'; cx: number; y: number; r: number; stem: number }; // y is the bottom of the @
export interface Point { x: number; y: number }
export type Piece =
  | { kind: 'path'; d: string; tone: 'ink' | 'paper'; start: Point; end: Point }
  | { kind: 'disc'; cx: number; cy: number; r: number; mirrored: boolean }
  | { kind: 'at'; outline: string; spine: string; tone: 'ink' | 'paper'; start: Point };
export function buildRoute(stops: Stop[], frame: Frame): Piece[];
```

- [ ] **Step 1: Write the failing tests** in `src/lib/route.test.ts`. `home(entries)` is a helper in the test file that returns the mockup's stops at 1440 px with that many journal rows.

```ts
const frame = { left: 24, right: 1416, corner: 40, lineWidth: 3 };

test('every piece starts where the previous one ended', () => {
  const pieces = buildRoute(home(3), frame);
  let pen: Point | null = null;
  for (const p of pieces) {
    const side = p.kind === 'disc' ? (p.mirrored ? 1 : -1) : 0;
    const start = p.kind === 'disc' ? { x: p.cx + side * p.r, y: p.cy } : p.start;
    if (pen) assert.deepEqual(start, pen);
    if (p.kind === 'disc') pen = { x: p.cx - side * p.r, y: p.cy };
    else if (p.kind === 'path') pen = p.end;
  }
});
test('discs are entered from the nearer side, as in the mockup', () => {
  const discs = buildRoute(home(3), frame).filter(p => p.kind === 'disc');
  assert.deepEqual(discs.map(d => d.mirrored), [false, false, false, true]);
});
for (const n of [0, 1, 2, 3]) test(`reaches the @ from the right with ${n} journal entries`, () => {
  const at = buildRoute(home(n), frame).at(-1)!;
  assert.ok(at.kind === 'at' && at.start.x > 700);
});
for (const from of ['left', 'right'] as const) test(`doodles stand above the line when it comes from the ${from}`, () => {
  const y = 500, path = ruleWithAllDoodles(from, y); // helper: the path piece for one rule with all four shapes
  assert.ok(ys(path.d).every(v => v <= y + 0.01)); // helper: every absolute y on that rule
});
test('the line turns white at the contact section', () => {
  const tones = buildRoute(home(3), frame).flatMap(p => p.kind === 'disc' ? [] : [p.tone]);
  assert.deepEqual([tones[0], tones.at(-1)], ['ink', 'paper']);
});
test('a final rule ends flat, without turning down', () => {
  const [p] = buildRoute([{ kind: 'start', x: 64, y: 70 }], frame);
  assert.ok(p.kind === 'path' && p.end.y === 70 && p.end.x === frame.right);
});
test('no stops gives no pieces', () => assert.deepEqual(buildRoute([], frame), []));
```

- [ ] **Step 2: Run `npm test`.** Expected: the new tests FAIL.

- [ ] **Step 3: Implement `buildRoute`** as a pen that walks the stops, using absolute SVG commands only:
  - **Start:** the pen is at `x, y`, heading right.
  - **Rule:** drop to `y - corner`, turn toward the far track, run across, and turn down there if another stop follows. When two rules are at most 3 corners apart, both turns use half the distance, giving the journal's round ends. Skip the rule if `onlyFrom` is set and the pen is on the other side.
  - **Disc:** enter from the side nearer the pen, heading down, and leave from the other. From a start, run right and turn down at the near side. If the pen is not already above that side, go down a sixth of the way, follow an S-curve whose handles are 62% of its height, and finish straight.
  - **Steps:** rise at each `x` to each `y`, with corners of 28 or half the rise, whichever is smaller.
  - **Doodles,** drawn in travel order and scaled by `min(1, width / 170, height / 170)`. Loop: one circle, radius 62. Coil: five circles, radius 42, each 21 further on. Hills: heights 70, 150, 100, each 52 wide. Rings: radii 84, 58, 32 sharing one base point. Draw each circle as two half arcs, turning so that it rises above the line in either direction.
  - **Tone:** end the path at `y` and start a new one in the other colour.
  - **At:** come from the right track along `y`. The spine runs to `cx`, then follows circle `r` clockwise from bottom to right, a half circle back up to radius `0.42 r`, and once around that inner circle. Width grows smoothly from `lineWidth` to `stem` between 35% and 110% of the run. `outline` is the filled shape and `spine` is its centre line.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit** as `feat: calculate the line's route between sections`.

---

### Task 5: Draw the line on the page

**Files:**
- Create: `src/scripts/line.ts`
- Modify: `src/layouts/Base.astro` (overlay `<svg data-line-layer aria-hidden="true">` and the script), `src/styles/global.css`
- Test: `tests/line.test.ts`

**Interfaces:**
- Consumes: `createDisc`, `DiscView`, `discGap`, `buildRoute`, `Stop`, `Piece`, and the markup table above.
- Produces: `startLine(): Promise<void>`. It sets `line-on` on `<html>` after the first successful drawing, and `data-line-done` once everything is drawn.

- [ ] **Step 1: Write the failing tests** in `tests/line.test.ts`. `crossings(page)` is a helper in the test file: it samples every path in `[data-line-layer]` every 6 px with `getPointAtLength`, and returns the text of any text node whose client rectangles, shrunk by 1 px, contain a sample. The `@` itself is excluded.

```ts
for (const width of [320, 390, 768, 900, 1440, 1920]) {
  test(`the line never crosses text at ${width}px`, async () => {
    const page = await openPage('/', { width, reducedMotion: true });
    await page.waitForSelector('html[data-line-done]');
    assert.deepEqual(await crossings(page), []);
  });
}
for (const width of [390, 1440]) {
  test(`it adapts to a long name and 200% text at ${width}px`, async () => {
    const page = await openPage('/', { width, reducedMotion: true });
    await page.waitForSelector('html[data-line-done]');
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('[data-name]')) e.textContent = 'Maria Alejandra Fernandez-Villanueva';
    });
    await page.waitForTimeout(600);
    assert.deepEqual(await crossings(page), []);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForTimeout(600);
    assert.deepEqual(await crossings(page), []);
  });
}
test('rotating a phone measures the line again', async () => {
  const page = await openPage('/', { width: 390, height: 844, reducedMotion: true });
  await page.waitForSelector('html[data-line-done]');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  assert.deepEqual(await crossings(page), []);
});
test('jumping to contact shows it drawn without waiting for the sections above', async () => {
  const page = await openPage('/#contact');
  await page.waitForSelector('html[data-line-done]', { timeout: 2500 });
});
test('the line follows scrolling and never undraws', async () => {
  const page = await openPage('/');
  await page.waitForSelector('html.line-on');
  assert.equal(await page.locator('html[data-line-done]').count(), 0);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForSelector('html[data-line-done]', { timeout: 4000 });
  await page.evaluate(() => scrollTo(0, 0));
  assert.equal(await page.locator('html[data-line-done]').count(), 1);
});
test('a picture that fails to load stays an ordinary image and the line still draws', async () => {
  const page = await openPage('about:blank');
  await page.route('**/*.webp', route => route.abort());
  await page.goto('http://localhost:4321/');
  await page.waitForSelector('html.line-on');
});
```

Wrap the name in `<span data-name>` inside each heading so that the long-name test can change it.

- [ ] **Step 2: Run `npm run test:site`.** Expected: the new tests FAIL.

- [ ] **Step 3: Measure and build.** Wait for `document.fonts.ready` and the discs, turn the marked elements into `Stop[]` in page coordinates, attach doodles and steps to the rule they belong to, and call `buildRoute`. Tracks are 24 px from the content edge at 900 px and up and 12 px below; corners are 40 and 24. A `ResizeObserver` on `body` rebuilds after 150 ms of quiet. A rebuild keeps everything already drawn.

- [ ] **Step 4: Draw with scrolling.** Reveal paths with `stroke-dashoffset`, and reveal the `@` through a mask stroked along its spine.
  - The pen's target is 75% of the way down the screen. Horizontal runs share one height, so sample each path every 16 px, keep the running maximum of `y`, and aim for the last sample at or above the pen.
  - Each frame moves 12% of the remaining distance, scaled for the display's frame rate. Run frames only while something is moving.
  - A disc plays when the line reaches it, and the line continues once the disc finishes. Anything entirely above the screen is finished at once.
  - At the bottom of the page the target is the end of the line. Progress never goes backwards.
  - With `prefers-reduced-motion: reduce`, at load or switched on later, draw everything immediately.

- [ ] **Step 5: Layer it.** The overlay sits above section backgrounds, below text, and has `pointer-events: none`. With `line-on`, heading borders and the typed `@` become transparent, and the email stays selectable.

- [ ] **Step 6: Run `npm run build`, `npm test`, and `npm run test:site`.** Expected: all PASS. If text is crossed, fix the spacing in `global.css`, not the test.

- [ ] **Step 7: Commit** as `feat: draw the line through the page while scrolling`.

---

### Task 6: Compare, measure, and polish

**Files:**
- Create: `tests/weight.test.ts`, `tests/shots.ts`, `README.md`
- Modify: whatever the checks show

**Interfaces:**
- Consumes: `openPage`.

- [ ] **Step 1: Write the weight test.** Add up the body sizes of every response while loading `/`, and assert the total is under `300 * 1024`. Run `npm run test:site`. Expected: PASS. If not, shrink pictures first.

- [ ] **Step 2: Take screenshots.** `node tests/shots.ts` saves full-page, reduced-motion images of `/`, `/journal/`, `/journal/entry-one/`, and `/404` at 1440, 768, and 390 px to `tests/shots/`.

- [ ] **Step 3: Compare** the 1440 px home page with `design/portfolio-desktop.png`, section by section, and look closely at the two narrower sizes. Fix every visible difference that the spec does not explain.

- [ ] **Step 4: Check by hand** in Chrome: keyboard only, JavaScript off, and scrolling with 4× CPU slowdown. Record in the commit message any frame longer than 50 ms.

- [ ] **Step 5: Run the Impeccable detector once** with `detect --json` on `src/`. Fix mechanical findings that do not conflict with the approved design.

- [ ] **Step 6: Write `README.md`:** how to run, test, change the details in `site.ts`, replace a picture, and add a journal entry. No personal information.

- [ ] **Step 7: Run every check again, then commit** as `test: verify page weight and layout`. Show the owner the screenshots, especially the phone layout, which the mockup does not cover.

---

### Task 7: Publish (only after the owner says go)

**Files:**
- Create: `firebase.json`, `.firebaserc`

- [ ] **Step 1: Ask the owner** for the Firebase project name, whether to create it, and whether to publish with placeholders or wait for real details. Stop here until all three are answered.
- [ ] **Step 2: Configure hosting.** Public folder `dist`, `trailingSlash: true`, and a one-year immutable cache for `/_astro/**`. Set `site` in `astro.config.ts` to the chosen address.
- [ ] **Step 3: Run all checks, then `firebase deploy --only hosting`.** Expected: "Deploy complete!" and an address.
- [ ] **Step 4: Open the live address** at desktop and phone width, and check the home page, one journal entry, and an unknown address, which must return status 404.
- [ ] **Step 5: Commit** as `chore: add Firebase Hosting`.

---

## Decisions made during the build

Each line: what was decided, why, and what it costs if wrong.

- Setup: work on branch build-site in the main checkout, no separate worktree — owner approved that branch by name and the repo held nothing else — none, main keeps only the docs commit
- Task 1: browser tests use port 4399 and the port the server reports, not 4321 — an `astro dev` server the owner started holds 4321, and the first green run had hit it instead of the build — none
- Task 1: test:site runs files one at a time (--test-concurrency=1) — each file starts its own preview server — slightly slower tests
- Task 1: email size is (page - 2*margin) / (chars*0.62 + 0.6) up to 9.25rem, plan had 56px fixed margins — the widened @ did not fit at 1440 — email is ~132px instead of 148px with the placeholder address
- Task 1: added .gitattributes (LF line endings) and .superpowers/.impeccable to .gitignore — Windows checkout was rewriting line endings — none
- Task 1: tests/shots.ts written in Task 1 rather than Task 6 — needed to look at the layout now — none
- Task 1: site name is "Axel Gabriel" — owner supplied it mid-build; all other details stay placeholders — none
- Task 1: tests read the name and email from the page instead of fixed placeholder text — real details would otherwise break them — none
- Task 2: added src/lib/journal.ts (sorting and date format) — three files need the same code — none
- Task 2: /journal/ with no entries says "Nothing here yet." — the navigation still links there — none
- Task 3: layout() hides the plain picture, not createDisc() — if measuring the page fails later, the ordinary picture stays visible — none
- Task 3: canvas reaches 2px past the disc — the outermost turn was cut in half at the edge — none
- Task 4: from a start, a disc is entered on the first side the line can reach running right (left side if there is room for the corner, otherwise right) — on phones the disc's left side is behind the heading's start — on phones the portrait is entered from the right
- Task 4: award steps also work when the line arrives from the right (it meets the top step first) — the number of projects decides the side, and the owner will change it — none
- Task 4: my @ width test expected full width at the bottom; the plan's 35%-110% range gives 95% there, so the test now expects 7.2 — none
- Task 5: tests run Chrome with scrollbars visible and sizes use cqw (body width) instead of vw — vw includes the 15px Windows scrollbar and caused sideways scrolling at phone and tablet widths — needs a browser from 2023 or newer
- Task 5: added pixel tests for the line, the contact background and the portrait's ink — all geometry tests passed while the line was painted behind the page and invisible — none
- Task 5: the line's progress is one distance across all sections, not one per path — separate paths would slow down at the black boundary — none
- Task 5: the crossing test's minimum is 20 samples, not 100 — a 404 page has one short line — none
- Task 6: route.ts now reports how far down each stretch reaches (Piece.reach) instead of the browser sampling paths — getPointAtLength blocked the page for 589ms at load, 1445ms with a 4x slower CPU — none, covered by a load test
- Task 6: load test allows tasks up to 200ms — the worst measured is 132ms on a 4x slowed CPU — could fail on a very slow machine
- Redesign: owner asked for "more minimalist but more premium" like joshuafronda.vercel.app; stopped the first final review (commit c577486 is the old look) and will review the new version instead — the old findings are lost, the new review covers the same core
- Redesign: kept the one line for the portrait, projects and @ only; removed doodles, stairs, ruled rows and the black section — fewer ideas, thinner line, clear type sizes are what make the reference feel premium — old version is one git checkout away
- Redesign: headings show only the verb, the name stays in the markup for screen readers — the name seven times was the loudest thing on the page — sighted visitors who jump to a section rely on the menu word and the content
- Redesign: background is off-white #f4f4f2, not pure white — still black and white in spirit, and the softer ground is most of the reference's calm — one value to change back
- Redesign: line width and position snap to whole screen pixels — Chrome painted a 1.5px line at two different weights on 1x screens — 2px on ordinary screens, 1.5px on phones
- Redesign: journal pages and 404 have no line — nothing there for it to draw — none
- Final: raised four of the reviewer's minor findings and fixed them: dark photos became solid discs, colour photos could flash in colour, dates written in words came out a day early, code blocks were colourful — the owner would meet all four with their first real content — none

## Known small issues, not fixed

- The Work link does nothing if there are no projects at all.
- One very slow picture delays the whole line, the plain portrait shows meanwhile.
- With the browser's text size doubled, the line touches the menu between 916 and 964 px wide, and a very long email runs off a 320 px screen.
- Tested only in Chrome, not Safari, Firefox, or a real phone.
