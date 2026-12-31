# Khelo Roll Ball — Match Centre

> **This repository currently holds two apps.**
> - The app described below, in `src/`: the first UI, with demo data.
> - A working version in [`match-centre/`](match-centre/README.md), with its FastAPI server in [`match-centre-backend/`](match-centre-backend/README.md): login, tournaments, live scoring, clock, shot map, signed scoresheet and PDF.
>
> They are independent, so either can be installed and run without the other.

A cross-platform Expo / React Native application for running Roll Ball matches end to end: match setup, timekeeping, live scoring, official scoresheet sign-off with PDF export, and a full-screen arena display.

The app is designed as a mobile-first, responsive match operations console that also works well on tablets and the web.

---

## Screens

| Screen | Route | Theme | Purpose |
| --- | --- | --- | --- |
| Start / project overview | `/` | Light | Project details, features, roles, auth entry points |
| Team admin sign up | `/auth/signup` | Light | Three-step team admin account and team registration |
| Sign in | `/auth/login` | Light | Role accounts and demo logins |
| Forgot password | `/auth/forgot-password` | Light | Password reset request |
| Workspace dashboard | `/dashboard` | Light | Role-aware home with stats and quick actions |
| Team information | `/team` | Light | View/edit team profile and registration status |
| Player roster | `/team/players` | Light | Search, filter and manage registered players |
| Register / edit player | `/team/players/register` | Light | Player registration form with validation |
| Roles & users | `/roles` | Light | Role cards, permission matrix, directory, invites |
| Tournament setup | `/tournament/setup` | Light | Competition templates, age presets, team selection and random fixture generation |
| Venues & dates | `/tournament/venues` | Light | Add venues/courts and assign fixture dates and times later |
| Match operations | `/match-admin` | Light | Schedule fixtures and assign officials |
| Committee desk | `/committee` | Light | Team approvals, role oversight, result verification |
| Profile | `/profile` | Light | Account details, permissions and sign out |
| Match setup — details | `/setup` | Light | Competition, venue, schedule, toss |
| Match setup — rules | `/setup/rules` | Light | Timing presets, time-outs, discipline rules |
| Match setup — teams | `/setup/teams` | Light | Team line-ups, captains, goalkeepers |
| Match setup — officials | `/setup/officials` | Light | Officials assignment and final review |
| Timekeeper | `/timekeeper` | Dark | Period flow, countdown clock, match controls |
| Scorer | `/scorer` | Dark | Scoreboard, possession, team actions, match feed |
| Scoresheet | `/scoresheet` | Light | Official scoresheet preview, verification, sign-off, print/PDF |
| Display | `/display` | Dark | Arena-style live score display |

Navigation is handled by the shared header (`src/components/ui/app-header.tsx`) with links between Start, Setup, Timekeeper, Scorer, Scoresheet and Display, plus role-aware workspace/sign-in controls and a live score pill on dark screens.

---

## Features

### Start screen, auth & role management
- Start screen describing the project, modules, competition details and the five user roles.
- Team admin signup with a three-step form (account, team information, review) and validation.
- Sign in with demo accounts for every role plus a forgot-password flow.
- Role-based workspace for `player`, `team_admin`, `coach`, `match_admin` and `match_handling_committee`.
- Team admin tools: edit team information, register / edit / remove players, manage availability, captaincy and status.
- Role management: role cards, permission matrix, searchable user directory, role changes, invitations and account suspension.
- Player roster, user directory, team selection and fixture lists are paginated; roster and user-directory searches are debounced.
- Match admin workspace: fixture scheduling, official assignment and match status progression.
- Tournament setup: competition templates, age-group timing presets, team selection and random fixture generation for league, knockout and group + knockout formats.
- Venues & dates desk: tournament managers can add venues and courts, then assign dates, times and venues to generated fixtures later.
- Competition setup helper: tournament defaults pre-fill match setup competition, venue, schedule, rules timing and team fields so match data is entered once.
- Committee desk: team approval / change requests, role oversight and result verification.

> Demo logins use password `rollball`: `teamadmin@rollball.test`, `coach@rollball.test`, `player@rollball.test`, `matchadmin@rollball.test`, `committee@rollball.test`.

### Match setup
- Four-step stepper with progress state and direct navigation:
  1. Match details and toss
  2. Rules & timing with age-group presets (Senior, Junior, Sub-Junior, Mini, Custom)
  3. Teams & line-ups
  4. Officials & review, then confirm and start the match
- Reusable form primitives (`Field`, `SectionCard`, `Button`, `SetupStepper`).

### Timekeeper
- Period progression across 1st Half, Half-time, 2nd Half, Extra time 1/2, Grand Goal and Full time.
- Large countdown display with Start, Reset period and End period controls.
- Match status summary, period/venue/competition info and quick control cards.

### Scorer
- Live scoreboard with team accent bars, current period and match clock.
- Ball possession bar with percentage split and active possession indicators.
- Team panels for both sides:
  - Goal, Foul, Yellow, Red, Substitution, Time-out and Suspension actions.
  - On-court player cards with role tags (GK, C, 1G, 1/3 PF), card indicators and suspension badges.
  - Bench list and team officials.
  - Undo toast bar.
- Match feed with timestamped goal, foul and yellow-card entries, plus edit/undo/undo-last controls.

### Scoresheet
- Header toolbar with status badge (`Awaiting sign-off` / `Verified & locked`), match ID, zoom controls, Print and Download PDF.
- Zoomable A4 preview canvas with fit-to-width by default, zoom in/out and horizontal scrolling when zoomed in.
- Two-page official document layout:
  - **Page 1 — Roll Ball Score Sheet**: championship/venue metadata, Team A and Team B scoring tables by period, half totals, disciplinary columns, half-time/full-time scores, extra-time boxes, captain and official signature slots, remarks, match winner, grand goal and match commissioner.
  - **Page 2 — Annexure**: player statistics and disciplinary records for both teams (goals, assists, personal/other fouls, yellow/red cards, status), event log, and summary totals.
- Sidebar:
  - **Verification**: match completion, score reconciliation, time-out check and signature progress.
  - **Sign-off**: nine official slots with initial signed state, interactive `Sign` actions, and `Verify and lock` once all signatures are collected.
- Signing an official updates the sidebar count, adds a signature mark to the paper preview, and is reflected in the exported PDF.

### Display
- Arena scoreboard matching the Match Centre display reference:
  - Competition · stage · match number bar with a **Full screen** toggle.
  - Large home/away team cards with team-colour top accents, team name, oversized score, fouls and time-outs.
  - Central period label and large match clock.
  - Bottom period summary cards: 1st Half, 2nd Half, Extra time and Grand Goal.
- Responsive: side-by-side arena layout on desktop, stacked compact layout on smaller screens.
- Full screen uses the browser Fullscreen API on web; on native it hides the app header for a distraction-free display.

---

## Tech Stack

| Area | Technology |
| --- | --- |
| Framework | Expo SDK 58 (`expo ~58.1.4`) |
| UI runtime | React `19.3.0`, React Native `0.88.2` |
| Routing | Expo Router (`expo-router ~58.1.1`, typed routes) |
| Styling | NativeWind `4.2.7` + Tailwind CSS `3.4.19` |
| Language | TypeScript `~6.0.3` (strict mode) |
| Animation / gestures | React Native Reanimated `4.7.1`, Gesture Handler `~3.3.0`, Worklets `0.13.3` |
| PDF / printing | `expo-print ~58.0.9` |
| File sharing | `expo-sharing ~58.0.25` |
| Web token storage | Tab-scoped `sessionStorage`; native token storage remains in memory |
| Web | `react-native-web ~0.21.4`, Expo Router web output |
| Other Expo modules | `expo-constants`, `expo-device`, `expo-font`, `expo-image`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `expo-web-browser`, `expo-symbols`, `expo-glass-effect`, `@expo/ui` |

---

## PDF Generation

PDF export is implemented with Expo's official modules rather than a custom PDF renderer:

- **`expo-print`** — renders the HTML scoresheet into a real A4 PDF on Android/iOS and opens the print flow.
- **`expo-sharing`** — presents the native share sheet so the generated PDF can be saved to Files, shared or sent to another app.

Key files:

- `src/lib/scoresheet-data.ts` — single source of truth for scoresheet metadata, player stats, event log and sign-offs.
- `src/lib/scoresheet-html.ts` — `buildScoresheetHtml(options)` builds the full two-page A4 document with print CSS (`@page`, page breaks, fixed headers/footers, team tables, annexure and event log).
- `src/lib/scoresheet-pdf.ts`:
  - `printScoresheet(options)` calls `Print.printAsync({ html })` on native.
  - `downloadScoresheetPdf(options)` calls `Print.printToFileAsync({ html, width: 595, height: 842 })` (A4 at 72 PPI) and shares the resulting `application/pdf` / `com.adobe.pdf` file through `Sharing.shareAsync`.
  - On web, both actions render the same HTML into a hidden iframe and invoke the browser print dialog, where the user can choose **Save as PDF**.

Both functions accept `{ signedIds, locked }`, so the exported PDF reflects the current digital sign-off state.

---

## Project Structure

```text
khelo_rollball/
├── app.json                  # Expo app config (icons, splash, plugins, typed routes)
├── babel.config.js           # Babel config with NativeWind JSX import source
├── eslint.config.js          # ESLint flat config (eslint-config-expo)
├── metro.config.js           # Metro config with NativeWind
├── tailwind.config.js        # Tailwind theme tokens and content paths
├── tsconfig.json             # TypeScript config with `@/*` path alias
├── package.json
├── assets/
│   └── images/               # App icons, splash images, tab icons
├── scripts/
│   └── reset-project.js
└── src/
    ├── app/                  # Expo Router routes
    │   ├── _layout.tsx       # Root stack navigator
    │   ├── index.tsx         # Setup: match details
    │   ├── timekeeper.tsx    # Timekeeper screen
    │   ├── scorer.tsx        # Scorer screen
    │   ├── scoresheet.tsx    # Scoresheet screen & PDF actions
    │   ├── display.tsx       # Arena display screen
    │   └── setup/
    │       ├── rules.tsx
    │       ├── teams.tsx
    │       └── officials.tsx
    ├── components/
    │   ├── app-tabs.tsx / app-tabs.web.tsx
    │   ├── animated-icon.tsx / animated-icon.web.tsx
    │   ├── external-link.tsx
    │   ├── hint-row.tsx
    │   ├── themed-text.tsx / themed-view.tsx
    │   ├── web-badge.tsx
    │   ├── match/
    │   │   └── setup-stepper.tsx
    │   ├── scorer/
    │   │   ├── icons.tsx
    │   │   ├── match-feed.tsx
    │   │   ├── scoreboard.tsx
    │   │   └── team-panel.tsx
    │   ├── scoresheet/
    │   │   ├── paper-document.tsx      # Page 1 + Page 2 A4 paper previews
    │   │   ├── scoresheet-sidebar.tsx  # Verification + Sign-off panels
    │   │   ├── scoresheet-toolbar.tsx  # Zoom / Print / Download PDF toolbar
    │   │   ├── sheet-canvas.tsx        # Scaled A4 canvas wrapper
    │   │   └── signature-scribble.tsx  # Signature mark
    │   └── ui/
    │       ├── app-header.tsx
    │       ├── button.tsx
    │       ├── card.tsx
    │       ├── collapsible.tsx
    │       ├── field.tsx
    │       ├── screen-shell.tsx
    │       └── section-card.tsx
    ├── constants/
    │   └── theme.ts          # Colors, fonts, spacing, radius tokens
    ├── hooks/
    │   ├── use-theme.ts
    │   ├── use-color-scheme.ts
    │   └── use-color-scheme.web.ts
    ├── lib/
    │   ├── match-data.ts     # Match metadata, teams, setup steps
    │   ├── scorer-data.ts    # Live match state, rosters, match feed
    │   ├── scoresheet-data.ts# Scoresheet rosters, stats, events, sign-offs
    │   ├── scoresheet-html.ts# A4 HTML template for print/PDF
    │   └── scoresheet-pdf.ts # Print & PDF sharing helpers
    └── global.css            # NativeWind CSS variables for light/dark themes
```

---

## Data Model (Demo Data)

This project currently runs on in-memory demo data so every screen is immediately explorable without a backend:

- `src/lib/match-data.ts` — match metadata (competition, venue, match number, date, time, category, age group, stage), home/away teams and setup steps.
- `src/lib/scorer-data.ts` — live match state (score, period, clock, possession), team rosters (on-court, bench, officials) and match feed entries.
- `src/lib/scoresheet-data.ts` — scoresheet-ready rosters, player statistics, event log, period totals, sign-off roles, verification checks and footer/meta strings.
- Sign-off and lock state in the Scoresheet screen are React state only; wire them to a backend or local storage to persist across sessions.

---

## Getting Started

### Prerequisites

- Node.js 20+ (Node 22 LTS recommended)
- pnpm (the repository includes `pnpm-lock.yaml`)
- Expo Go on a device, or an Android/iOS development build/emulator

### Install and run

```bash
# install dependencies
pnpm install

# start the Expo dev server
pnpm start
# or
npx expo start

# open specific targets
pnpm run web
pnpm run android
pnpm run ios
```

### Adding dependencies

Use Expo's installer so SDK-compatible versions are selected:

```bash
npx expo install <package-name>
```

### Quality checks

```bash
pnpm run lint            # ESLint
npx tsc --noEmit         # TypeScript check
npx expo-doctor          # dependency and config diagnostics
```

---

## Styling & Theming

- **NativeWind v4** utilities are used throughout components; Tailwind theme extensions live in `tailwind.config.js`.
- Light and dark CSS variables are defined in `src/global.css` and mirrored in `src/constants/theme.ts`.
- Light screens: Setup and Scoresheet (`tone="light"`, background `#f5f6f8`).
- Dark screens: Timekeeper, Scorer and Display (`tone="dark"`, background `#0c0e12`).
- `ScreenShell` provides the shared background, safe-area insets, status bar, optional app header and vertical scroll behavior. It accepts `tone`, `scroll`, `showHeader`, `maxWidth` and `contentClassName`.

---

## Platform Notes

- Generated native folders (`ios/`, `android/`) are not committed; Expo Continuous Native Generation is used. Configure native behavior through `app.json` and Expo config plugins.
- App icons, splash screen and Android adaptive icons are configured in `app.json`.
- Web output is configured for Expo Router (`web.bundler: "metro"`, `web.output: "server"`).
- The PDF and sharing modules work in Expo Go and development builds. Local image/asset URLs in printed HTML have iOS limitations; the current scoresheet blueprint uses pure HTML/CSS tables and system fonts, so it prints identically on both platforms.

---

## Building & Shipping

EAS Build, Submit and Update can be used for cloud builds and OTA updates:

```bash
npx eas-cli@latest build
npx eas-cli@latest submit
npx eas-cli@latest update
```

---

## Next Steps

- Persist match setup, live scoring, sign-offs and lock state (backend or local storage).
- Wire real timekeeper operations to the scorer and display screens with shared state.
- Add automated tests around scoresheet totals, sign-off gating and PDF HTML generation.
- Add tournament/bracket management and multi-match scheduling if needed.
