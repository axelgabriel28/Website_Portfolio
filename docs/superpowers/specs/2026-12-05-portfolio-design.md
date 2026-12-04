# Personal portfolio site: design

**Date:** 2026-12-05
**Status:** Approved 2026-12-05
**Visual reference:** `design/portfolio-desktop.svg` and `design/portfolio-desktop.png`, for the idea of the line only. The look was replaced by the revision below.

## Revision, 2026-12-05: calmer and more premium

You asked for the site to be "more minimalist but more premium", with joshuafronda.vercel.app as the reference. Where this section disagrees with the rest of the document, this section wins.

- **Page:** soft off-white (`#f4f4f2`) with near-black text and one grey. No black section.
- **First screen:** the portrait hangs from the top of the page on the line. Your name is large at the bottom left, with one sentence at the bottom right. All of it fits on a laptop screen.
- **Headings:** your name is written once. Each heading adds only a verb: made, comes from, likes, won, wrote, is at. Screen readers still hear the full sentence.
- **Type:** clear sizes from large to small, medium weight instead of bold, and quiet grey for details.
- **The line:** about 1.5 px instead of 3. It winds the portrait and the project pictures, runs down the right margin, and ends as the `@`. The hobby doodles, the award stairs, and the ruled journal rows are gone. Thin dividers replace them.
- **Projects:** a short list with small pictures on the thread. The whole row is the link, and pointing at one lets the others fade back.
- **Journal pages and 404:** no line, only type and dividers.

Items marked *(call)* are choices made while writing this, not things you asked for. Change any of them.

## Intent

A simple, minimalist personal website that amazes clients and tech recruiters. One continuous line draws the whole page. Each heading is an unfinished sentence ("Your Name made"), and the line under it draws the answer.

## Goals

- Personal info, hobbies, achievements, projects, journal, and contacts are all on the site.
- The first screen is striking and unlike other portfolios.
- A visitor can reach the projects or the email address in one click.
- Adding a journal entry means adding one file.
- Black and white only, for now.

## Not included

Contact form, CMS, database, analytics, comments, dark mode, 3D, and separate project pages *(call: "View project" links to the project itself)*.

## What would make it a failure

- The line gets in the way of reading or scrolling.
- It is slow or broken on a phone.
- It reads as a copy of Opening Hours, the inspiration site.
- Personal details or projects appear that you did not supply.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Astro, plain CSS, TypeScript (chosen)** | Ships almost no script, and journal entries are Markdown files. Adds a build step. |
| Hand-written HTML and CSS | No build step, but the layout is copied by hand for every journal entry. |
| Next.js or React | Suits app-like sites. Adds script and upkeep this site does not need. |

You chose the first, with TypeScript instead of JavaScript.

## Stack

- **Astro 7**, static output.
- **TypeScript 6**, strict mode, for all source, config, and tests. No `.js` source files. TypeScript 7 is out, but `@astrojs/check` 0.9 supports only versions 5 and 6. Browsers still receive compiled JavaScript.
- **Plain CSS** with a few custom properties.
- **Archivo**, self-hosted, so visitors make no request to Google.
- **Firebase Hosting.** The free plan allows 360 MB of traffic per day.
- **Tests** use Node's built-in runner, which runs TypeScript directly. Browser checks use `playwright-core` with the Chrome already installed. *(added while planning; development only, visitors never download it.)*

## Content

- `src/data/site.ts`: name, one-sentence summary, bio, location, projects, hobbies, awards, and links, all typed, so a missing field fails the build. *(call: one file instead of many Markdown files, because these lists are short.)*
- `src/content/journal/*.md`: one file per entry with a title and date, checked by a schema.
- Everything starts as the placeholders in the mockup. Real details go in only when you supply them.

## Pages

- `/`: the mockup, in this order: is, made, comes from, likes, won, wrote, is at. The three newest journal entries show here.
- `/journal/`: all entries, newest first, on the same ruled line.
- `/journal/<entry>/`: one entry in a comfortable reading width. The line appears only under the title, so it does not compete with the text. *(call)*
- `/404`: one sentence and a link home. *(call)*

Navigation is Work, About, Journal, Contact. Achievements and hobbies sit under About.

## The line

- **Discs (portrait and projects):** drawn on a canvas. The line winds in to the centre and back out, thicker where the picture is darker. The picture is an ordinary small image, so changing a photo means replacing one file.
- **Connecting line:** one inline SVG path behind the content. Its route is calculated from where the headings and discs actually sit, and recalculated when the layout changes.
- **Doodles, steps, and journal rules:** part of that same path.
- **The `@`:** the line thickens into it, as in the mockup. The email is also a real, selectable link with a text label for screen readers.
- **Motion:** the line draws itself as the visitor scrolls, and each disc winds up when the line reaches it. There is no other animation. Scrolling is never slowed or captured.

## Screen sizes

- **Wide (900 px and up):** as in the mockup, with disc sizes and spacing scaling to the width.
- **Narrow (below 900 px):** one column. The line switches between the left and right edges, as on desktop, passes under each heading, and enters each disc. Hobbies and awards become ruled rows like the journal, and the hobbies keep their doodles. *(changed while planning: one set of rules for every width, and four award steps do not fit on a phone.)* The email gets smaller so that it fits on one line, and a long address may break after the `@`. The mockup does not cover this size, so you will review it in the browser.

## Accessibility and fallbacks

- Real headings, links, and lists in reading order. The line and doodles are hidden from screen readers.
- Each disc has a text description.
- Visible keyboard focus, a skip link, and links at least 44 px high.
- With reduced motion turned on, the line and discs appear already drawn.
- Without JavaScript, all text and links work, the plain images show in place of the discs, and headings get a simple underline.

## Limits to meet

- Home page under 300 KB on first load, including font and images. That allows roughly 1,200 uncached loads per day on the free plan.
- Smooth scrolling on a mid-range phone.
- No sideways scrolling at 320 px wide.

## Checks

- Unit tests for the line geometry: a disc starts and ends at the correct edges, its width stays within limits, and the route has no gaps between sections.
- `astro check` and the production build pass.
- Screenshots at 1440, 768, and 390 px wide, compared with the mockup where it applies.
- Manual pass with keyboard only, reduced motion, and JavaScript off.

## Needs you

- **Before launch:** your real details, a portrait photo, project images and links, and which email address to show publicly.
- **Before the first deploy:** approval to create a Firebase project, and its name, which sets the free `web.app` address.

## Left to the builder

File layout beyond the content files above, exact animation timing, image sizes, and spacing between the sizes shown in the mockup.
