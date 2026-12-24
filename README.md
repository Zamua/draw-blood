# Draw Blood

A 2D stick figure action game for the browser, on laptop and phone, alone or with a friend over the internet.

Play: https://98hbp26k.hostthis.dev

`dev/DESIGN.md` holds the design and **every spoiler**.

## Build

```
cd node && npm install && cd ..
node build.mjs      # makes dist/ (--dev skips minifying)
```

There is no framework. `build.mjs` joins the files in `src/` in a fixed order into one script.

## Tests

```
node dev/play.mjs <scenario> 951x669 /tmp/prefix_      # add t to the size for touch: 951x669t
```

The scenarios are in `scenarios/` and run the real page against a stand-in rooms server. They need Playwright with Chromium. Some scripts expect the work folder to be `/home/user/stick/game`.

`src/hearthsync.min.js` is built from [hearthsync](https://github.com/Zamua/hearthsync) through `node/hs-entry.ts`.
