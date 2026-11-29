# storybook-trip

A handmade, offline storybook game for one family. A Christmas gift.

- It runs in iPad Safari from the Home Screen, with no connection.
- Family photos and videos are added on the iPad and never leave it. None are in this repo.
- Not made, sponsored or approved by Disney.

## For people working on it

Read `docs/CONTRACTS.md` first, then `docs/DECISIONS.md`.

```
npm install
npm test                      # lints: no media in the repo, no network calls in the game
CHANNEL=next npm run build    # writes dist/next/
npm run serve                 # http://localhost:4173/next/
```

Pushing to `main` publishes the test channel at `/next/`. The gift channel at `/play/`
changes only when the "Build and publish" workflow is run by hand with **promote** ticked.
