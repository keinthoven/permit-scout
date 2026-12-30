# Permit Scout

A personal app for planning wilderness trips and checking permit availability on Recreation.gov.

- **Permit Checker** (`/`): availability for one permit, by entry point or campsite, on a chosen date.
- **Trip Planner** (`/plan`): a map and list of wilderness areas, with when to book each one.

Live at https://permit-scout-two.vercel.app.

## Run it locally

Needs Node 22.12 or later.

```
npm ci
npm run dev      # http://localhost:3000
npm test
npm run build
```

The photo and name lookup for some permits needs a RIDB key. It's optional: copy `.env.example` to `.env` and add yours. The key is built into the public site's code, so don't treat it as secret.

## Where things are

- `src/releaseRules.js`: when each permit goes on sale. Check these every season.
- `src/areas.js`: the Trip Planner's areas.
- `src/presets.js`: the Permit Checker's permits.
- `src/api.js` and `src/normalize.js`: fetch Recreation.gov data and turn it into one format.
- `scripts/fetch-shapes.mjs`: rebuilds the map shapes in `src/wildernessShapes.json`.

## Checks and deploys

GitHub runs the tests and a build on every pull request. Vercel deploys `main` to the live site and forwards `/recgov` and `/ridb` requests to Recreation.gov (`vercel.json`).
