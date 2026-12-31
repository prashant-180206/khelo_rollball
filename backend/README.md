# Khelo Roll Ball Backend

FastAPI + SQLAlchemy + Alembic backend built from `docs/database-schema.puml`. It covers the Expo app's authentication, team/player management, committee approvals, roles & permissions, tournaments & fixture generation, venue slots, match setup, live scoring/timekeeping, and scoresheet verification.

## Quick start

Run these commands from `backend/`:

```bash
cp .env.example .env
uv sync
uv run alembic upgrade head
uv run python seed.py
uv run uvicorn app.main:app --reload
```

- Swagger docs: http://localhost:8000/docs
- Health check: http://localhost:8000/health
- All API routes are prefixed with `/api/v1`.

The default database is SQLite (`sqlite:///./rollball.db`). To use MySQL, install dependencies, create the database, and set `DATABASE_URL=mysql+pymysql://user:password@host:3306/khelo_rollball` in `.env`.

## Demo accounts

Every seeded account uses password **`rollball`**:

| Email | Role | Team |
| --- | --- | --- |
| `teamadmin@rollball.test` | TeamAdmin | Maharashtra |
| `coach@rollball.test` | Coach | Maharashtra |
| `player@rollball.test` | Player | Maharashtra |
| `matchadmin@rollball.test` | MatchAdmin | — |
| `committee@rollball.test` | Committee | — |

## Architecture

```
backend/
├── alembic/                 # Alembic config + initial schema migration
├── app/
│   ├── main.py              # FastAPI app, CORS, router registration
│   ├── config.py            # env settings
│   ├── database.py          # engine, SessionLocal, Base, get_db
│   ├── dependencies.py      # JWT auth + role/permission guards
│   ├── models/              # SQLAlchemy models (all schema classes/enums)
│   ├── schemas/             # Pydantic request schemas
│   ├── services/            # auth, bootstrap, tournament fixtures, live match logic
│   ├── routers/             # API route modules
│   └── utils/               # security, serializers, parsing helpers
└── seed.py                  # demo data + generated fixtures
```

## API overview (`/api/v1`)

### Auth & sessions
- `POST /auth/signup` — registers a pending team + active `TeamAdmin` account
- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `POST /auth/forgot-password`, `POST /auth/reset-password`
- `POST /auth/accept-invite` — activates an `Invited` user and sets password
- `GET/PATCH /auth/me`, `POST /auth/change-password`
- `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `POST /auth/sessions/revoke-all`

### Roles, permissions, users & invites
- `GET/POST /roles`, `PATCH /roles/{id}`, `PUT /roles/{id}/permissions`
- `GET /permissions`
- `GET/POST /users`, `GET/PATCH /users/{id}`
- `POST/DELETE /users/{id}/roles[/{role_id}]`
- `POST /users/{id}/suspend`, `POST /users/{id}/activate` (suspend revokes active sessions)
- `GET/POST /invites`, `POST /invites/{id}/revoke`

### Teams, players & committee reviews
- `GET/POST /teams`, `GET/PATCH/DELETE /teams/{id}`
- `GET/POST /teams/{id}/reviews` — committee approve / request changes
- `GET/POST /teams/{id}/players`, `GET/PATCH/DELETE /teams/{id}/players/{player_id}`
- `POST /teams/{id}/players/{player_id}/captain`
- `POST /teams/{id}/players/{player_id}/status?status=...`
- `GET /players` — cross-team search for match setup/committee

### Competitions, venues & rule presets
- `GET/POST /competitions`, `GET/PATCH/DELETE /competitions/{id}`
- `GET/POST /venues`, `GET/PATCH/DELETE /venues/{id}`
- `POST /venues/{id}/courts`, `PATCH/DELETE /venues/{id}/courts/{court_id}`
- `GET/POST /rule-presets`, `PATCH /rule-presets/{id}`

### Tournaments, fixtures & scheduling
- `GET/POST /tournaments`, `GET/PATCH/DELETE /tournaments/{id}`
- `GET/POST /tournaments/{id}/teams`, `DELETE /tournaments/{id}/teams/{team_id}`, `PUT /tournaments/{id}/teams`
- `PUT /tournaments/{id}/venues`, `PUT /tournaments/{id}/slots`
- `POST /tournaments/{id}/stages`, `POST /tournaments/{id}/stages/{stage_id}/groups`
- `POST /tournaments/{id}/generate-fixtures` — round-robin, knockout or group+knockout; randomizes teams and schedules across allowed dates, slots and courts
- `GET /tournaments/{id}/fixtures`
- `PATCH /tournaments/{id}/fixtures/{match_id}` — reschedule court/date/time and enforce allowed slots/conflicts
- `GET /tournaments/{id}/standings`

List endpoints accept `limit` and `offset` for pagination (limit 1-500). Matches, teams, players and users have bounded default page sizes; tournament and fixture lists remain unbounded unless a limit is supplied.

### Matches, setup, live operations & scoresheets
- `GET/POST /matches`, `GET/PATCH/DELETE /matches/{id}`
- `PATCH /matches/{id}/setup` — teams, toss, court, schedule, status
- `GET/PATCH /matches/{id}/rules`
- `PATCH /matches/{id}/participants/{participant_id}`
- `PUT /matches/{id}/participants/{participant_id}/players` (bulk squad + starting/captain/GK)
- `POST /matches/{id}/participants/{participant_id}/players`
- `PATCH/DELETE /matches/{id}/players/{match_player_id}`
- Team officials: `POST/DELETE /matches/{id}/participants/{participant_id}/officials[/{official_id}]`
- Match officials: `GET/POST /matches/{id}/officials`, `PATCH/DELETE /matches/{id}/officials/{official_id}`
- Live: `POST /matches/{id}/start|pause|resume|advance-period|complete`
- `PATCH /matches/{id}/live-state` — timer/clock/possession/buzzer
- `GET/POST /matches/{id}/events`, `POST /matches/{id}/undo`
- `GET/POST /matches/{id}/timeouts`, `POST /matches/{id}/timeouts/{timeout_id}/end`
- Scoresheet: `GET/PATCH /matches/{id}/scoresheet`
- Signoffs: `POST /matches/{id}/scoresheet/signoffs`, `PATCH /matches/{id}/scoresheet/signoffs/{signoff_id}`
- `POST /matches/{id}/scoresheet/verify` — runs completion/goal-reconciliation/timeout checks and locks verified results

### Dashboard, committee, search & lookups
- `GET /dashboard` — role-aware stats, upcoming/live matches, recent results, team summary
- `GET /committee` — pending teams, users overview, results awaiting verification, reviews
- `GET /search?q=...` — global search across teams, players, matches, tournaments, venues, users
- `GET /lookups` — enums, roles, permissions, presets, venues, teams, tournaments for app forms

## Notes

- Access tokens are JWT bearer tokens. Refresh tokens are stored only as SHA-256 hashes in `user_sessions`; refresh rotates the session row (old row revoked, new row inserted).
- Enum request values accept both schema member names (`TeamAdmin`, `Senior_Above17`, `AllRounder`) and common UI spellings (`team_admin`, `Senior (Above 17)`, `All-rounder`).
- `ensure_defaults()` creates roles, permissions and timing presets automatically on app startup, so signup works even before seeding.
- `seed.py` is idempotent for reference data and skips if users already exist.
