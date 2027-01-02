# The demo film

A silent film of the real site, from a finished report to a project on an exhbt. There are two cuts, each filmed from its own browser window.

| Cut | File | Size | Length | Still | Captions |
|---|---|---|---|---|---|
| Wide, for a laptop | `demo-wide.mp4` | 1600 by 1000 | 42.63 seconds | `demo-wide.jpg` | `demo-wide.vtt` |
| Tall, for a phone, TikTok or Reels | `demo-tall.mp4` | 1080 by 1920 | 42.30 seconds | `demo-tall.jpg` | `demo-tall.vtt` |

Both are H.264 at 30 frames a second, with no sound. The timings differ a little, so each has its own captions file. Those files describe what happens, for somebody who can't see it. The short lines on the picture are part of the film.

## What happens

1. A finished report lies open, with a graph and a table of results.
2. On Build your exhbt, a name is typed and a direction is picked.
3. The report is added, and its first page appears on the exhbt.
4. Exhbt reads the report and marks the numbers in it while the project is written.
5. The finished example project opens, and the page scrolls from the question and steps to the graph and what was found.
6. The exhbt it belongs to changes look twice, and the film ends on exhbt.co.uk.

## What is real and what is staged

- The pages are the site's own, filmed as they run. The questions skipped, the account and every wait are cut.
- The report is the site's sample file, `public/start/Power-forecast-report.pdf`. It is made up, and says so.
- The finished project is the site's own example (`lib/exhbt.ts`). It isn't what the AI wrote from the report. The film cuts from the building screen to it, and the draft asked for on the building screen is never answered.
- "Example. Only the name and degree are real." is on the picture until the end card (`docs/decisions/0038`).
- The report on its desk, the captions, the pointer, the file's name beside it and the end card are drawn by the recorder.

## Filming it again

Start a development site with the live switches on, at `http://localhost:3100`. Then, from the top of the repository:

```
node scripts/demo-video/record.mjs
```

It takes about four minutes and writes over the films, stills and captions here. Add `wide` or `tall` for one of them. `DEMO_SITE` names another address, and `DEMO_CRF` sets the quality (21 unless set, and lower is better and bigger). It needs `ffmpeg`, `pdftoppm` and Playwright's Chromium. If a length changes, change it above.
