"""Netball Match Manager - API and static host.

Zero third-party dependencies beyond FastAPI + uvicorn. Accounts use email +
password (with a confirmed password at signup), PBKDF2 hashes, and opaque
server-side session cookies. Team state is stored as a versioned document so
stale writes are rejected rather than silently overwriting another manager.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import time
import uuid
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
DB = DATA / "match.db"
STATIC = ROOT / "docs"
DATA.mkdir(parents=True, exist_ok=True)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SESSION_COOKIE = "nmm_session"
SESSION_TTL = 30 * 24 * 3600
PBKDF2_ROUNDS = 210_000


def db():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


with db() as c:
    c.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            pw_hash TEXT NOT NULL,
            active_team TEXT,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id),
            expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS teams (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            competition TEXT NOT NULL DEFAULT '',
            season TEXT NOT NULL DEFAULT '',
            invite_code TEXT NOT NULL UNIQUE,
            owner_id TEXT NOT NULL REFERENCES users(id),
            created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS members (
            team_id TEXT NOT NULL REFERENCES teams(id),
            user_id TEXT NOT NULL REFERENCES users(id),
            role TEXT NOT NULL,
            joined_at INTEGER NOT NULL,
            PRIMARY KEY (team_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS states (
            team_id TEXT PRIMARY KEY REFERENCES teams(id),
            data TEXT NOT NULL,
            rev INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
        """
    )


def hash_pw(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ROUNDS)
    return f"{salt.hex()}${digest.hex()}"


def check_pw(password: str, stored: str) -> bool:
    try:
        salt_hex, digest_hex = stored.split("$", 1)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), PBKDF2_ROUNDS)
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def fresh_state() -> dict:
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


def invite_code() -> str:
    return "JOIN-" + secrets.token_hex(3).upper()


def user_from_request(request: Request, conn: sqlite3.Connection):
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    row = conn.execute(
        "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id "
        "WHERE s.token_hash=? AND s.expires_at>?",
        (token_hash(token), int(time.time())),
    ).fetchone()
    return row


def teams_for(conn: sqlite3.Connection, user_id: str):
    rows = conn.execute(
        "SELECT t.id,t.name,t.competition,t.season,t.invite_code,m.role "
        "FROM members m JOIN teams t ON t.id=m.team_id "
        "WHERE m.user_id=? ORDER BY t.created_at",
        (user_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def me_payload(conn: sqlite3.Connection, user) -> dict:
    teams = teams_for(conn, user["id"])
    active = user["active_team"] if any(t["id"] == user["active_team"] for t in teams) else (teams[0]["id"] if teams else None)
    if active and user["active_team"] != active:
        conn.execute("UPDATE users SET active_team=? WHERE id=?", (active, user["id"]))
    return {
        "user": {"id": user["id"], "email": user["email"]},
        "teams": teams,
        "active_team": active,
    }


def err(msg: str, status: int = 400) -> JSONResponse:
    return JSONResponse({"error": msg}, status_code=status)


async def body(request: Request) -> dict:
    try:
        data = await request.json()
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def mutate_guard(request: Request) -> bool:
    return request.headers.get("x-requested-with") == "XMLHttpRequest"


app = FastAPI(title="Netball Match Manager", version="1.0.0")

@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    return err("Server error", 500)


@app.post("/api/signup")
async def signup(request: Request):
    b = await body(request)
    if not mutate_guard(request):
        return err("Missing request header", 403)
    email = str(b.get("email", "")).strip().lower()
    password = str(b.get("password", ""))
    confirm = str(b.get("confirm", ""))
    name = str(b.get("team_name", "")).strip() or "My Team"
    if not EMAIL_RE.match(email):
        return err("Enter a valid email address.")
    if len(password) < 8:
        return err("Password must be at least 8 characters.")
    if password != confirm:
        return err("Passwords do not match.")
    if len(name) > 80:
        return err("Team name is too long.")
    uid, tid = uuid.uuid4().hex, uuid.uuid4().hex
    now = int(time.time())
    try:
        with db() as c:
            if c.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
                return err("An account with that email already exists.", 409)
            c.execute(
                "INSERT INTO users(id,email,pw_hash,created_at) VALUES(?,?,?,?)",
                (uid, email, hash_pw(password), now),
            )
            c.execute(
                "INSERT INTO teams(id,name,competition,season,invite_code,owner_id,created_at) VALUES(?,?,?,?,?,?,?)",
                (tid, name, str(b.get("competition", "")).strip()[:80], str(b.get("season", "")).strip()[:80], invite_code(), uid, now),
            )
            c.execute("INSERT INTO members(team_id,user_id,role,joined_at) VALUES(?,?,?,?)", (tid, uid, "manager", now))
            c.execute("INSERT INTO states(team_id,data,rev) VALUES(?,?,?)", (tid, json.dumps(fresh_state()), 1))
            c.execute("UPDATE users SET active_team=? WHERE id=?", (tid, uid))
            user = c.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
            payload = me_payload(c, user)
    except sqlite3.IntegrityError:
        return err("An account with that email already exists.", 409)
    return session_response(payload, request)


@app.post("/api/login")
async def login(request: Request):
    if not mutate_guard(request):
        return err("Missing request header", 403)
    b = await body(request)
    email = str(b.get("email", "")).strip().lower()
    password = str(b.get("password", ""))
    with db() as c:
        user = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        if not user or not check_pw(password, user["pw_hash"]):
            return err("Incorrect email or password.", 401)
        payload = me_payload(c, user)
    return session_response(payload, request)


def session_response(payload: dict, request: Request) -> JSONResponse:
    token = secrets.token_urlsafe(32)
    with db() as c:
        c.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
                  (token_hash(token), payload["user"]["id"], int(time.time()) + SESSION_TTL))
    res = JSONResponse(payload)
    secure = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
    res.set_cookie(SESSION_COOKIE, token, max_age=SESSION_TTL, httponly=True, samesite="lax", secure=secure, path="/")
    return res


@app.post("/api/logout")
async def logout(request: Request):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with db() as c:
            c.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(token),))
    res = JSONResponse({"ok": True})
    res.delete_cookie(SESSION_COOKIE, path="/")
    return res


@app.get("/api/me")
async def me(request: Request):
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        return me_payload(c, user)


@app.post("/api/teams")
async def create_team(request: Request):
    if not mutate_guard(request):
        return err("Missing request header", 403)
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        b = await body(request)
        name = str(b.get("name", "")).strip()
        if not name or len(name) > 80:
            return err("Team name is required (max 80 characters).")
        tid = uuid.uuid4().hex
        now = int(time.time())
        c.execute("INSERT INTO teams(id,name,competition,season,invite_code,owner_id,created_at) VALUES(?,?,?,?,?,?,?)",
                  (tid, name, str(b.get("competition", "")).strip()[:80], str(b.get("season", "")).strip()[:80], invite_code(), user["id"], now))
        c.execute("INSERT INTO members(team_id,user_id,role,joined_at) VALUES(?,?,?,?)", (tid, user["id"], "manager", now))
        c.execute("INSERT INTO states(team_id,data,rev) VALUES(?,?,?)", (tid, json.dumps(fresh_state()), 1))
        c.execute("UPDATE users SET active_team=? WHERE id=?", (tid, user["id"]))
        return me_payload(c, c.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone())


@app.post("/api/teams/join")
async def join_team(request: Request):
    if not mutate_guard(request):
        return err("Missing request header", 403)
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        b = await body(request)
        code = str(b.get("invite_code", "")).strip().upper()
        team = c.execute("SELECT * FROM teams WHERE invite_code=?", (code,)).fetchone()
        if not team:
            return err("Invite code not found.", 404)
        c.execute("INSERT OR IGNORE INTO members(team_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                  (team["id"], user["id"], "player", int(time.time())))
        c.execute("UPDATE users SET active_team=? WHERE id=?", (team["id"], user["id"]))
        return me_payload(c, c.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone())


@app.post("/api/teams/switch")
async def switch_team(request: Request):
    if not mutate_guard(request):
        return err("Missing request header", 403)
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        b = await body(request)
        team_id = str(b.get("team_id", ""))
        if not c.execute("SELECT 1 FROM members WHERE team_id=? AND user_id=?", (team_id, user["id"])).fetchone():
            return err("You are not a member of that team.", 403)
        c.execute("UPDATE users SET active_team=? WHERE id=?", (team_id, user["id"]))
        return me_payload(c, c.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone())


@app.get("/api/state")
async def get_state(request: Request):
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        row = c.execute("SELECT data,rev FROM states WHERE team_id=?", (user["active_team"],)).fetchone()
        if not row:
            return err("No team selected", 400)
        return {"rev": row["rev"], "state": json.loads(row["data"])}


@app.put("/api/state")
async def put_state(request: Request):
    if not mutate_guard(request):
        return err("Missing request header", 403)
    with db() as c:
        user = user_from_request(request, c)
        if not user:
            return err("Not signed in", 401)
        b = await body(request)
        team_id = user["active_team"]
        member = c.execute("SELECT role FROM members WHERE team_id=? AND user_id=?", (team_id, user["id"])).fetchone()
        if not member or member["role"] != "manager":
            return err("Only a manager can change match state.", 403)
        row = c.execute("SELECT rev FROM states WHERE team_id=?", (team_id,)).fetchone()
        if not row:
            return err("No team selected", 400)
        if int(b.get("rev", -1)) != row["rev"]:
            return JSONResponse({"error": "State changed elsewhere", "conflict": True, "rev": row["rev"]}, status_code=409)
        state = b.get("state")
        if not isinstance(state, dict):
            return err("Invalid state")
        payload = json.dumps(state)
        if len(payload) > 2_000_000:
            return err("State too large")
        c.execute("UPDATE states SET data=?,rev=rev+1 WHERE team_id=?", (payload, team_id))
        return {"rev": row["rev"] + 1}


app.mount("/", StaticFiles(directory=STATIC, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    import os
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", "8000")))
