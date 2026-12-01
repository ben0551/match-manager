"""Match Manager - API and static host.

Postgres-backed (Oracle VM `efen-api`), asyncpg, Zero third-party deps beyond
FastAPI + uvicorn. Accounts use email + password (with a confirmed password at
signup), PBKDF2 hashes, and opaque server-side session cookies. Team state is
stored as a versioned document so stale writes are rejected rather than
silently overwriting another manager.
"""

import hashlib
import hmac
import json
import re
import os
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import asyncpg
from asyncpg import Pool
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "docs"
DB_URL = os.environ.get("DATABASE_URL", "postgresql://nmmadmin@140.238.199.111:5432/netball")

app = FastAPI(title="Match Manager", version="1.0.0")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SESSION_COOKIE = "nmm_session"
SESSION_TTL = 30 * 24 * 3600

# --- Database pool (lazy) -------------------------------------------------

pool: Pool | None = None


async def get_pool() -> asyncpg.Pool:
    global pool
    if pool is None:
        pool = await asyncpg.create_pool(
            DB_URL,
            min_size=1,
            max_size=10,
            command_timeout=15,
        )
    return pool


@asynccontextmanager
async def db():
    """Yield a connection from the pool; each request gets a fresh one."""
    global pool
    if pool is None:
        pool = await get_pool()
    conn = await pool.acquire()
    try:
        yield conn
    finally:
        await pool.release(conn)


# --- Helpers --------------------------------------------------------------

def hash_pw(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210_000)
    return f"{salt.hex()}${digest.hex()}"


def check_pw(password: str, stored: str) -> bool:
    try:
        salt_hex, digest_hex = stored.split("$", 1)
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), bytes.fromhex(salt_hex), 210_000
        )
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def invite_code() -> str:
    return "JOIN-" + secrets.token_hex(3).upper()


def fresh_state() -> dict[str, Any]:
    return {
        "players": [],
        "duties": {"bib": None, "scoring": None, "fruit": None},
        "dutyHistory": [],
        "autoDuty": False,
        "rotation": None,
        "rotationSavedAt": None,
        "rotationEdited": False,
        "filter": "all",
        "match": {"opponent": "", "venue": "", "round": 1, "date": ""},
        "duration": 10,
        "q": 1,
        "clock": 0,
        "running": False,
        "quarterStarted": False,
        "score": {"us": 0, "them": 0},
        "qScores": {},
        "events": [],
        "eventSeq": 0,
        "corrections": [],
        "complete": False,
    }


# --- Query helpers ---------------------------------------------------------

async def fetchrow(query: str, *params: Any):
    async with db() as c:
        return await c.fetchrow(query, *params)


async def fetch(query: str, *params: Any):
    async with db() as c:
        return await c.fetch(query, *params)


async def execute(query: str, *params: Any):
    async with db() as c:
        return await c.execute(query, *params)


# --- Account endpoints ---------------------------------------------------

@app.post("/api/signup")
async def signup(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    b = await body(request)
    email = str(b.get("email", "")).strip().lower()
    password = str(b.get("password", ""))
    confirm = str(b.get("confirm", ""))
    name = str(b.get("team_name", "")).strip() or "My Team"
    if not EMAIL_RE.match(email):
        return JSONResponse({"error": "Enter a valid email address."}, status_code=400)
    if len(password) < 8:
        return JSONResponse({"error": "Password must be at least 8 characters."}, status_code=400)
    if password != confirm:
        return JSONResponse({"error": "Passwords do not match."}, status_code=400)
    if len(name) > 80:
        return JSONResponse({"error": "Team name is too long."}, status_code=400)
    uid, tid = uuid.uuid4().hex, uuid.uuid4().hex
    now = int(time.time())
    try:
        async with db() as c:
            exists = await c.fetchval("SELECT 1 FROM users WHERE email=$1", email)
            if exists:
                return JSONResponse({"error": "An account with that email already exists."}, status_code=409)
            await c.execute(
                "INSERT INTO users(id,email,pw_hash,created_at) VALUES($1,$2,$3,$4)",
                (uid, email, hash_pw(password), now),
            )
            await c.execute(
                "INSERT INTO teams(id,name,competition,season,invite_code,owner_id,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
                (tid, name, str(b.get("competition", "")).strip()[:80], str(b.get("season", "")).strip()[:80], invite_code(), uid, now),
            )
            await c.execute(
                "INSERT INTO members(team_id,user_id,role,joined_at) VALUES($1,$2,$3,$4)",
                (tid, uid, "manager", now),
            )
            await c.execute(
                "INSERT INTO states(team_id,data,rev) VALUES($1,$2,$3)",
                (tid, json.dumps(fresh_state()), 1),
            )
            await c.execute("UPDATE users SET active_team=$1 WHERE id=$2", (tid, uid))
            user = await c.fetchrow("SELECT * FROM users WHERE id=$1", uid)
            payload = me_payload(c, user)
    except asyncpg.UniqueViolationError:
        return JSONResponse({"error": "An account with that email already exists."}, status_code=409)
    return session_response(payload, request)


@app.post("/api/login")
async def login(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    b = await body(request)
    email = str(b.get("email", "")).strip().lower()
    password = str(b.get("password", ""))
    async with db() as c:
        user = await c.fetchrow("SELECT * FROM users WHERE email=$1", email)
        if not user or not check_pw(password, user["pw_hash"]):
            return JSONResponse({"error": "Incorrect email or password."}, status_code=401)
        payload = me_payload(c, user)
    return session_response(payload, request)


def session_response(payload: dict[str, Any], request: Request) -> JSONResponse:
    token = secrets.token_urlsafe(32)
    response = JSONResponse(payload)
    secure = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
    response.set_cookie(
        "nmm_session", token, max_age=SESSION_TTL, httponly=True, samesite="lax",
        secure=secure, path="/",
    )
    return response


@app.post("/api/logout")
async def logout(request: Request):
    token = request.cookies.get("nmm_session")
    if token:
        async with db() as c:
            await c.execute("DELETE FROM sessions WHERE token_hash=$1", token_hash(token))
    res = JSONResponse({"ok": True})
    res.delete_cookie("nmm_session", path="/")
    return res


@app.get("/api/me")
async def me(request: Request):
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        return me_payload(c, user)


# --- Teams -----------------------------------------------------------------

@app.post("/api/teams")
async def create_team(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        b = await body(request)
        name = str(b.get("name", "")).strip()
        if not name or len(name) > 80:
            return JSONResponse({"error": "Team name is required (max 80 characters)."}, status_code=400)
        tid = uuid.uuid4().hex
        now = int(time.time())
        await c.execute(
            "INSERT INTO teams(id,name,competition,season,invite_code,owner_id,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
            (tid, name, str(b.get("competition", "")).strip()[:80], str(b.get("season", "")).strip()[:80], invite_code(), user["id"], now),
        )
        await c.execute(
            "INSERT INTO members(team_id,user_id,role,joined_at) VALUES($1,$2,$3,$4)",
            (tid, user["id"], "manager", now),
        )
        await c.execute(
            "INSERT INTO states(team_id,data,rev) VALUES($1,$2,$3)",
            (tid, json.dumps(fresh_state()), 1),
        )
        await c.execute("UPDATE users SET active_team=$1 WHERE id=$2", (tid, user["id"]))
        payload = me_payload(c, await c.fetchrow("SELECT * FROM users WHERE id=$1", user["id"]))
    return payload


@app.post("/api/teams/join")
async def join_team(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        b = await body(request)
        code = str(b.get("invite_code", "")).strip().upper()
        team = await c.fetchrow("SELECT * FROM teams WHERE invite_code=$1", code)
        if not team:
            return JSONResponse({"error": "Invite code not found."}, status_code=404)
        await c.execute(
            "INSERT OR IGNORE INTO members(team_id,user_id,role,joined_at) VALUES($1,$2,$3,$4)",
            (team["id"], user["id"], "player", int(time.time())),
        )
        await c.execute("UPDATE users SET active_team=$1 WHERE id=$2", (team["id"], user["id"]))
        payload = me_payload(c, await c.fetchrow("SELECT * FROM users WHERE id=$1", user["id"]))
    return payload


@app.post("/api/teams/switch")
async def switch_team(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        b = await body(request)
        team_id = str(b.get("team_id", ""))
        member = await c.fetchrow(
            "SELECT 1 FROM members WHERE team_id=$1 AND user_id=$2", team_id, user["id"]
        )
        if not member:
            return JSONResponse({"error": "You are not a member of that team."}, status_code=403)
        await c.execute("UPDATE users SET active_team=$1 WHERE id=$2", (team_id, user["id"]))
        payload = me_payload(c, await c.fetchrow("SELECT * FROM users WHERE id=$1", user["id"]))
    return payload


# --- Match state -----------------------------------------------------------

@app.get("/api/state")
async def get_state(request: Request):
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        row = await c.fetchrow("SELECT data,rev FROM states WHERE team_id=$1", user["active_team"])
        if not row:
            return JSONResponse({"error": "No team selected"}, status_code=400)
        return {"rev": row["rev"], "state": json.loads(row["data"])}


@app.put("/api/state")
async def put_state(request: Request):
    if not mutate_guard(request):
        return JSONResponse({"error": "Missing request header"}, status_code=403)
    async with db() as c:
        user = await user_from_request(request, c)
        if not user:
            return JSONResponse({"error": "Not signed in"}, status_code=401)
        b = await body(request)
        team_id = user["active_team"]
        member = await c.fetchrow(
            "SELECT role FROM members WHERE team_id=$1 AND user_id=$2", team_id, user["id"]
        )
        if not member or member["role"] != "manager":
            return JSONResponse({"error": "Only a manager can change match state."}, status_code=403)
        row = await c.fetchrow("SELECT rev FROM states WHERE team_id=$1", team_id)
        if not row:
            return JSONResponse({"error": "No team selected"}, status_code=400)
        if int(b.get("rev", -1)) != row["rev"]:
            return JSONResponse(
                {"error": "State changed elsewhere", "conflict": True, "rev": row["rev"]},
                status_code=409,
            )
        payload = b.get("state")
        if not isinstance(payload, dict):
            return JSONResponse({"error": "Invalid state"}, status_code=400)
        if len(json.dumps(payload)) > 2_000_000:
            return JSONResponse({"error": "State too large"}, status_code=400)
        await c.execute("UPDATE states SET data=$1,rev=rev+1 WHERE team_id=$2", json.dumps(payload), team_id)
        return {"rev": row["rev"] + 1}


# --- Static host -----------------------------------------------------------

app.mount("/", StaticFiles(directory=STATIC, html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    import os
    uvicorn.run(
        app, host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8000")),
    )
