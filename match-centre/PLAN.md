# Roll Ball Match Centre: Expo app, implementation plan

Target: the client's physical review in the **first week of January 2027**, then hand-over to the people who run real matches. Built from the v0.2 web prototype (which stays untouched in `../rollball-prototype`).

## 1. What changes vs the prototype

| | Prototype | This app |
|---|---|---|
| Stack | Vanilla JS + Python SSE server | **React Native (Expo, TypeScript)**, Expo Router, runs on Android, iOS and web |
| Sync | Server-Sent Events | REST + **offline outbox** + polling pull (works with spotty rink-side Wi-Fi) |
| Auth | none | **JWT access + refresh token** in `expo-secure-store` |
| Data | one hard-coded match | matches and tournaments from an API, **paginated**, **globally searchable** |
| Shots | goal / penalty only | **shot and goal outcomes + court heatmap and shot map** (client's two new features) |
| Match rules | `js/engine.js` | **ported unchanged** to `src/engine` (pure TypeScript) so scoring logic stays the tested one |

## 2. Required modules (from Aniket) and where they live

| Requirement | Implementation |
|---|---|
| Local storage and API caching | `src/lib/storage.ts` (AsyncStorage wrapper), `src/lib/cache.ts` (TTL + stale-while-revalidate; serves stale data when offline) |
| JWT and refresh tokens, `expo-secure-store` | `src/lib/secureStore.ts`, `src/services/authService.ts`, `src/store/auth.ts` |
| Centralised Axios interceptors, modular services | `src/api/client.ts` (one Axios instance; request interceptor adds the token; response interceptor does a **single-flight refresh** on 401, retries queued calls, logs out if refresh fails). One file per service in `src/services/` |
| Pagination | `src/hooks/usePaginated.ts` (page/limit, infinite scroll, pull-to-refresh, per-page cache) used by Matches and Tournaments |
| Global search | `src/services/searchService.ts` + `src/app/(tabs)/search.tsx` (debounced; matches, tournaments, teams, players; falls back to cached data offline) |

## 3. Client feature 1: court heatmap and shot map

- Top-down court **40 m × 20 m** with the **D arc** at both ends (`src/court/geometry.ts`, drawn with `react-native-svg`).
- Positions are stored **normalised to the attacking direction** (the team always attacks the same way), so heatmaps stay comparable across halves when teams change ends. The full-court view mirrors Team B.
- **Heatmap**: smoothed density grid of shot and goal locations. **Shot markers**: one per shot, shape/colour by outcome (goal, saved, pole, close miss, wide).
- **Filters**: team, half (1st / 2nd / extra time), player. Tap a marker to see player, time and outcome.
- Location capture is **optional and fast** during a match: tap on an attacking-half court (one tap), or "Skip location".

## 4. Client feature 2: detailed shot and goal outcomes

Goal scored, ask how:
`Direct shot` · `Hit the pole and went in` · `Rebound` · `Penalty`

Shot not scored, ask what happened:
`Saved` · `Hit the pole (no goal)` · `Missed` → `Close miss (just wide/over)` · `Wide`

Engine changes (additive only, the old events and scores still replay correctly):
- `GOAL` gains `how`, `x`, `y` (old goals without them replay as direct shot / no location; `kind: 'penalty'` still maps to `how: 'penalty'`).
- New `SHOT` event for not-scored shots: `result`, `miss`, `x`, `y`, `jersey`, `team`. It does **not** change the score, fouls, or possession, and is undoable and editable like other events.
- Per-player stats gain shots, on-target, shot accuracy.

## 5. Flow changes (small, to make it work for real scorers)

1. **One entry point per team: "Shot"**. Outcome first (Goal / Saved / Pole / Missed), then player, then optional location. The old "Goal" button stays as a one-tap shortcut into the same sheet with Goal pre-selected.
2. Assist stays optional and only appears after a goal that was not a penalty.
3. Every entry keeps the **Undo toast**. Last entry undo is always one tap.
4. Match screens work **fully offline**; a status chip shows `Online / Offline / n pending`.
5. Setup wizard keeps the four steps; the registered-team picker now reads from the API (cached).
6. To be confirmed with the operators at the review (cheap to change): whether location should be required for goals, and whether penalty throws should auto-place at the penalty mark.

## 6. Architecture

```
src/
  engine/        pure match rules ported from js/engine.js (+ shots, stats, court) ; unit tested
  court/         court geometry, heat grid, filters
  api/           axios client + interceptors + error normalisation
  services/      auth, matches, tournaments, teams, search, actions (sync)
  lib/           secure store, storage, cache, network
  store/         zustand: auth, match (action log + derived state), sync outbox
  hooks/         usePaginated, useDebounce, useClock
  ui/            design tokens, Button, Card, Chip, Sheet, Court (svg)
  app/           expo-router screens
    (auth)/login
    (tabs)/index (matches) · tournaments · search · profile
    match/[id]/ setup · timekeeper · scorer · shots · scoresheet · display
server/          local mock API (zero-dependency Node) implementing the contract below
```

**Match state** = replay of an ordered action log (the proven design). Actions carry device timestamps so the clock works offline. Sync is an **outbox**: actions are applied locally at once, queued, pushed in order, and the server returns its sequence number; other devices pull `GET /matches/:id/actions?since=seq` every ~1.5 s. Server order wins; pending local actions replay on top.

## 7. API contract (assumed, needs to be matched to the real backend)

```
POST /auth/login      {email,password}      -> {accessToken, refreshToken, user}
POST /auth/refresh    {refreshToken}        -> {accessToken, refreshToken}
POST /auth/logout
GET  /matches?page&limit&status&q           -> {data[], page, limit, total}
POST /matches                                -> match
GET  /matches/:id
GET  /matches/:id/actions?since=seq         -> {actions[], seq, serverNow}
POST /matches/:id/actions                   -> {actions[] with seq}   (batch, idempotent by action id)
GET  /tournaments?page&limit&q
GET  /teams                                  -> registered teams with rosters
GET  /search?q                               -> {matches[], tournaments[], teams[], players[]}
```

## 8. Build order

1. Scaffold, dependencies, design tokens, router shell
2. Engine port + shots/outcomes + court heat grid, with unit tests
3. lib (secure store, storage, cache, network) and Axios client with interceptors
4. Mock API server, services, auth flow
5. Matches/Tournaments (paginated), Search
6. Match screens: Setup, Timekeeper, Scorer with shot sheet, Shots (heatmap and map), Scoresheet summary, Display
7. Typecheck, tests, run on web, interaction test of the shot flow and token refresh

## 9. Out of scope for this first pass (flagged, not forgotten)

- Embedding the app fonts in the exported PDF (it uses system fonts), and a custom file name for the native share sheet (signature pads and PDF export themselves are done)
- Native builds / store submission (EAS)
- Push notifications, roles enforcement beyond display

## 10. Open questions for the client

- Real **API base URL and contract** (section 7 is our assumption).
- **D arc radius** and goal width (we use placeholder values in one constant).
- Should location be **mandatory for goals**?
