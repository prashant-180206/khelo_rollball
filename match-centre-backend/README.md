# Roll Ball Match Centre: backend

FastAPI, SQLAlchemy and Alembic, laid out like the starter template named in the
BRD (`routers → controllers → services → models`, plus `schemas` and `utils`).
The sport's rules live on their own in `app/scoring/rollball.py`.

## Run it

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\alembic upgrade head
.venv\Scripts\python seed.py
.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

- API docs (Swagger): http://localhost:8000/docs
- Health: http://localhost:8000/api/v1/health
- Tests: `.venv\Scripts\python -m pytest`
- Dev logins (password `rollball`): `superuser@`, `admin@`, `scorer@`, `timekeeper@rollball.test`

`--host 0.0.0.0` lets a phone on the same Wi-Fi reach it. Do not use the dev
logins anywhere public.

## Settings

See `.env.example`. In production `SECRET_KEY` is required, the seed script
refuses to run, and `DATABASE_URL` should point at the chosen SQL server.

## Roles

| Role | Can |
|---|---|
| `superuser` | Everything in setup, user management, reopen a locked sheet |
| `admin` | Manage their own tournaments, teams, matches and assignments; reopen a locked sheet |
| `scorer` | See and score only matches assigned to them |

A match assignment has a duty: `scorer` records everything; `timekeeper` runs
the clock, time-outs and periods but cannot record goals or fouls. Admins cannot
score unless `ALLOW_ADMIN_SCORING=true`.

## Main endpoints (all under `/api/v1`)

| Area | Paths |
|---|---|
| Auth | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /me` |
| Users | `/users` (super user) |
| Tournaments | `/tournaments`, `/tournaments/{id}/teams`, `/tournaments/{id}/stages`, `/stages/{id}` |
| Teams | `/teams`, `/teams/{id}/players` |
| Matches | `/matches`, `/matches/{id}`, `/matches/{id}/assignments` |
| Scoring | `GET/POST /matches/{id}/actions`, `GET /matches/{id}/events` |
| Results | `GET /matches/{id}/result` |
| Search | `GET /search?q=` |
| Live | `WS /ws/matches/{id}` (first message `{"type":"auth","token":"..."}`) |

Events are only ever added. A correction is a new event (`UNDO`, `EDIT`), so the
original stays in the history. `POST .../actions` returns the accepted events and,
separately, the rejected ones with a reason. Sending the same event twice is safe.

A result is `provisional` at full time, `official` once every official has signed
and the sheet is verified, and `reopened` if an admin unlocks it.

## Keeping the two rule engines in step

The app also runs the rules, so it works with no network. After changing rules in
either place, change the other, then:

```powershell
.venv\Scripts\python tests\make_parity_cases.py
node tests\regenerate_parity.mjs
.venv\Scripts\python -m pytest tests\test_parity.py
```

## Decisions taken that the client still has to confirm (BRD section 16)

| Question | Assumed here |
|---|---|
| Sports | Roll Ball only; no sport catalogue |
| Backend template | `emp_mvc_structure` (the one the BRD names) |
| SQL engine | SQLite for development; MySQL as in the template for production |
| Result approval | Verified on the signed sheet by the scorer or an admin |
| Reopening a result | Admin or super user only |
| Scorer assignment | One scorer and one timekeeper; no two matches in the same slot |

## Deviations from the template

- Passwords use `bcrypt` directly; the template's `passlib` fails with current `bcrypt`.
- No secrets in code (the template hard-codes its database password and key).
- Schema changes go through Alembic, not `create_all` at startup.

## Not done

- Not tried on MySQL, and not deployed.
- No rate limit on login.
- Live updates assume one server process; several need a shared message broker.
- Tournament standings and player statistics tables are not built (an open question).
