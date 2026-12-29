# Roll Ball Match Centre (Expo / React Native)

Scoring, timekeeping and live shot analysis for Roll Ball matches. Built on
Expo SDK 58 + Expo Router + TypeScript. See [PLAN.md](PLAN.md) for the design,
the assumed API contract and the open questions for the client.

## Run it

The backend is in [../match-centre-backend](../match-centre-backend/README.md) (FastAPI).
Set it up and start it first, then:

```powershell
npm install
npm run web      # app in the browser (or: npm start, then scan the QR code with Expo Go)
```

Dev logins, password `rollball`: `superuser@rollball.test`, `admin@rollball.test`,
`scorer@rollball.test`, `timekeeper@rollball.test`.

The app looks for the backend on port 8000 of the machine that served it. For a
deployed server set `EXPO_PUBLIC_API_URL=https://.../api/v1`. To watch the token
refresh work, start the backend with `ACCESS_TTL_S=20`.

## Checks

```powershell
npm test          # vitest: engine, axios interceptors, cache
npm run typecheck
npx expo lint
```

## What is where

| Folder | Contents |
| --- | --- |
| `src/engine` | Match rules as a pure replay reducer (action log -> state). Shots and outcomes live here. |
| `src/court` | Court geometry, heat grid, shot filters. |
| `src/api`, `src/services` | Axios instance + interceptors (auth header, single-flight refresh on 401), one service per resource. |
| `src/lib` | Secure token store, offline cache (stale-while-revalidate), network state, sync helpers. |
| `src/store` | zustand stores: auth and the open match (local-first outbox + sync). |
| `src/sheet` | The scoresheet as the association's paper form (page 1) plus an annexure (page 2); vector signature capture; PDF export (`html.ts` builds the A4 HTML, `exportPdf.ts` prints it on web and shares a file on native). |
| `src/ui` | Design tokens (`theme.ts`), fonts, shared components, scoreboard plate. |
| `src/app` | Screens (Expo Router): login, matches / tournaments / search / profile tabs, and per-match Setup, Timekeeper, Scorer, Shot map, Scoresheet, Display. |
| `server` | The old Node mock. No longer used: the backend is `../match-centre-backend`. |

## Look and feel

Warm graphite and bone, one amber signal colour for the clock and live state, hairline rules, condensed capitals (Barlow Condensed), typed-ink entries on the sheet (IBM Plex Mono). No blue anywhere in the UI chrome; the only blues are team kit colours from the register. Light, dark or follow-the-device under Profile > Appearance. All of it lives in `src/ui/theme.ts`.

## Scoresheet

Open a match > Scoresheet. The sheet fills itself from the match log. Tap a signature line to sign with a finger, stylus or mouse; once the match is complete, goals reconcile and every assigned official has signed, the commissioner verifies and locks it (stamp + sheet ID). Unlocking keeps signatures.

Remarks or a protest (up to 180 characters) go in the box above **Verify and lock** and print on page 1. Signing them is optional; changing the wording removes that signature.

## Display

On the web, the icon in the top-right corner puts only the scoreboard on the full screen. Press Esc or the icon to leave.

## Known placeholders (confirm before the January review)

- **Court D radius (6 m) and goal width (3 m)** in `src/court/geometry.ts` are placeholders; confirm with the rule book.
- **Business rules** such as who approves a result are assumed; see the backend README.
- Not built yet: push notifications, role-specific screens (the server enforces permissions, but most buttons still show), native device testing (including PDF share) and EAS builds. The PDF uses system fonts, and an unverified sheet is stamped DRAFT.
