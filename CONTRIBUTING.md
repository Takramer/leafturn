# Contributing to leafturn

Thanks for helping. Small, clear changes are easiest to merge.

## Run it locally

```sh
npm install
npm run build
```

The demo is `index.html`. Serve the folder with any static server and open it. It needs no build step.

## Run the checks

```sh
npm run check
```

This checks that `dist` is fresh, that the README matches the code, the page-turn maths, and the demo page in Chromium. Run `npx playwright install chromium` once if the page check cannot find a browser. `npm run bench` reruns the speed numbers.

## What to send

- **Bug:** open a PR with a test or a repro that fails without your fix.
- **New feature:** open an issue first, so we can agree on it before you write code.
- One change per PR.
- Keep the existing code style. No new dependencies.
- Run `npm run build` and commit the updated `dist`, since the check fails on a stale one.
