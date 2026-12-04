# Portfolio

A quiet black-and-white personal site. One continuous line draws the portrait and the projects, and ends as the @ in the email address.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # type check, then a production build in dist/
```

## Change the content

- **Your details, projects, hobbies, awards, and links:** edit `src/data/site.ts`. A missing field fails the build.
- **Pictures:** replace a file in `src/assets/`. Square pictures with one clear subject and strong light and shadow work best, because the line gets thicker where the picture is darker. Update the matching description in `site.ts`.
- **Journal:** add a Markdown file to `src/content/journal/`. The file name becomes the address.

  ```md
  ---
  title: What I learned this week
  date: 2026-12-05
  ---

  Write here.
  ```

  The home page shows the three newest entries. With no entries, the section disappears.

## Check it

```sh
npm test             # line geometry
npm run test:site    # builds the site, then tests it in the Chrome you have installed
node tests/shots.ts  # screenshots at three widths, saved in tests/shots/
```

`npm run test:site` checks that the line never crosses text, that long names and emails fit, and that the page works without JavaScript and with reduced motion.

## How the line works

- `src/lib/spiral.ts` winds a line through a picture.
- `src/lib/route.ts` plans the route between pictures.
- `src/scripts/line.ts` measures the page, then draws as you scroll. It finds its way by the `data-line` attributes in the markup.

The design and the build plan are in `docs/superpowers/`.
