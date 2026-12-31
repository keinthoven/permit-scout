# Permit Scout

A personal app for planning wilderness trips and checking permit availability on Recreation.gov.

- **Permit Checker** (`/`): availability for one permit, by entry point or campsite, on a chosen date, with a calendar of the whole month.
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

## Where things are

- `src/releaseRules.js`: when each permit goes on sale. Check these every season.
- `src/areas.js`: the Trip Planner's areas.
- `src/presets.js`: the Permit Checker's permits.
- `src/placePhotos.js`: which photo shows each Yosemite and Inyo entry point and Desolation zone, with its author and license. The images are in `public/places`, resized from the originals.
- `src/api.js` and `src/normalize.js`: fetch Recreation.gov data and turn it into one format.
- `src/monthData.js` and `src/calendarDay.js`: keep the downloaded month and decide what each calendar day says.
- `scripts/fetch-shapes.mjs`: rebuilds the map shapes in `src/wildernessShapes.json`.

## Permit date checks

`.github/workflows/date-check.yml` compares the dates on Recreation.gov with the
saved copy in `scripts/saved-dates.json`. It checks every permit on Mondays, and
yearly releases that are due soon every day. If nothing changed, it stops there.
If something did, it starts the "Permit date change" task in Claude, which opens
a pull request to review, and it opens a GitHub issue that mentions the owner, which
makes GitHub email them and means each change is only reported once.

- The code that starts the Claude task is the repository secret
  `CLAUDE_DATE_CHECK_CODE`. Replace it every November, or straight away if it may
  have leaked: click Regenerate in the task's API settings and save the new one here.
- To test it, run the workflow by hand from the Actions tab. `test-ring` only
  checks the connection, `test-email` only sends the email, and `pretend` sends a made-up change.
- After changing a rule by hand, run `node scripts/checkDates.mjs save`.
- Point Reyes has no date list, so the check compares its booking windows text.
- Havasupai isn't covered, because it isn't sold on Recreation.gov.

## Checks and deploys

GitHub runs the tests and a build on every pull request. Vercel deploys `main` to the live site and forwards `/recgov` requests to Recreation.gov (`vercel.json`).
