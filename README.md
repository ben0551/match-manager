# Match Manager

A real, account-backed web app for a netball team manager: weekly availability, duties,
quarter-by-quarter position planning, live scoring on a phone, an event timeline, and a match
report generated from the timeline.

The running app is at <https://netball.l.zozac.com.au/> — the same host serves the frontend and
the API, so sessions work without cross-origin cookie rules. The GitHub Pages URL redirects there.

Deployment: a Docker image is built from the `Dockerfile` and run as the `match-manager`
stack on the Synology NAS, on `traefik_default`, with a Traefik `websecure` route for
`netball.l.zozac.com.au` using the `cloudflare` cert resolver. SQLite data is bind-mounted at
`/Volume1/docker/match-manager`; the compose file lives at
`/Volume1/docker/.stacks/zozac/match-manager/compose.yaml`.
This version adds accounts, a database and role separation; it runs locally until a hosting
target is chosen.

## Accounts

- Sign up with an email address and a password entered twice. The server rejects mismatched
  passwords, malformed emails and passwords shorter than eight characters.
- Passwords are stored as salted PBKDF2-SHA256 hashes (210,000 rounds), never in plain text.
- Login uses an opaque, server-side session in an HttpOnly, SameSite=Lax cookie; the Secure flag
  is set when served over HTTPS. Sessions expire after 30 days and can be revoked by logout.
- Mutating API calls require an `X-Requested-With` header.
- A new signup creates a team automatically. Further teams can be created, or joined with an
  invite code. Managers edit and score; players can view plans and reports only. The API enforces
  this: a player's state write is rejected with 403, not merely hidden in the UI.

## Guest mode

The sign-in screen has a **Use the timer & scoring without an account** option. Guest matches live
in `localStorage` under `nmm_guest_state` and make no API calls, so match day still works without
a connection to the server. Guest state survives reload; exiting guest clears the session flag but
keeps the match for resume. Team switching and account actions are disabled, and resetting a guest
match asks for confirmation first. Guest data is not shared with an account and is never uploaded.

## The Saturday flow

1. **Match Setup** — set opponent, venue and round; record Yes / Maybe / No availability; confirm
   maybes; assign bibs, scoring and fruit, with rotation history.
2. **Position Planner** — generate a four-quarter rotation from preferences. It favours preferred
   positions, spreads court and bench time, and reduces repeated bench quarters. Swap players by
   drag-and-drop or tap-to-place; regeneration asks for confirmation first and the saved plan
   survives reloads.
3. **Live Match** — large mobile-first buttons for goals, misses and substitutions. Quarter
   length is set in Match Setup (8, 10, 12, 15 or 20 minutes; 10 is the default for kids' games)
   and the live clock follows it. There is no direct score edit: corrections need a reason, warn
   above a two-goal change, and are written to an audit trail.
4. **Event Timeline** — every goal, miss, substitution, quarter boundary and correction.
5. **Match Report** — summary, quarter scores, top scorers, misses, position summary and
   substitutions, derived from the timeline.

## Run it

Requires Python 3.11+ with FastAPI and uvicorn.

```bash
pip install -r requirements.txt
python server/server.py
```

Open <http://127.0.0.1:8000/>. The SQLite database is created at `data/match.db` on first run.

## Storage and concurrency

Team data lives in SQLite in `states`, one versioned JSON document per team. Every write sends the
revision it read; a stale write returns 409 and the client reloads the current state rather than
overwriting another manager's changes. Users, sessions, teams and memberships are separate tables.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/signup` | email, password, confirm, optional team name |
| POST | `/api/login` | email and password |
| POST | `/api/logout` | revoke session |
| GET | `/api/me` | current user, teams, roles, active team |
| POST | `/api/teams` | create a team (manager) |
| POST | `/api/teams/join` | join by invite code (player) |
| POST | `/api/teams/switch` | change active team |
| GET | `/api/state` | active team's state and revision |
| PUT | `/api/state` | versioned state write |

## Deployment note

Serve behind HTTPS with a reverse proxy forwarding `X-Forwarded-Proto`. GitHub Pages cannot host
this backend — the static Pages URL remains the earlier demo. Suitable targets: a small VPS with
systemd + Caddy/nginx, or a container host with a persistent volume for `data/`.

Cloudflare Web Analytics uses the shared `ben0551.github.io` site token on the static site only;
a new host needs its own analytics configuration.

## Not in V1

Password reset, email verification codes, push notifications, ladders, competition management,
AI coaching and player ratings.
