"""Local accounts and server-side sessions for the shared NAS application."""

import hashlib
import secrets
import time
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import Field, StringConstraints

from jiuzhou_api.domain import Contract
from jiuzhou_api.knowledge_api import Store
from jiuzhou_api.store import KnowledgeStore, write_store

router = APIRouter(prefix="/api/v1", tags=["账户"])
COOKIE = "jiuzhou_session"
SESSION_SECONDS = 14 * 24 * 60 * 60
hasher = PasswordHasher()
DUMMY_HASH = hasher.hash(secrets.token_urlsafe(32))
Username = Annotated[str, StringConstraints(
    strip_whitespace=True, to_lower=True, pattern=r"^[a-zA-Z0-9_-]{3,32}$",
)]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Password = Annotated[str, Field(min_length=10, max_length=128)]
Role = Literal["admin", "editor"]


class User(Contract):
    id: str
    username: str
    display_name: str
    role: Role
    active: bool
    created_at: str
    updated_at: str


class Session(Contract):
    user: User | None = None
    csrf_token: str | None = None


class Login(Contract):
    username: Username
    password: Annotated[str, Field(min_length=1, max_length=128)]


class AccountPatch(Contract):
    display_name: DisplayName


class PasswordChange(Contract):
    current_password: str = Field(min_length=1, max_length=128)
    password: Password


class UserCreate(AccountPatch):
    username: Username
    role: Role = "editor"


class UserPatch(AccountPatch):
    role: Role
    active: bool


class InitialPassword(Contract):
    user: User
    initial_password: str


def user_by_id(store: KnowledgeStore, ident: str) -> User:
    row = store.connection.execute(
        "SELECT id,username,display_name,role,active,created_at,updated_at FROM users WHERE id=?",
        (ident,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "没有这个账户。")
    return User(**dict(zip(User.model_fields, row, strict=True)))


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def session_for(request: Request, store: KnowledgeStore) -> tuple[Session, str]:
    digest = token_hash(request.cookies.get(COOKIE, ""))
    row = store.connection.execute(
        "SELECT user_id,csrf_token FROM sessions WHERE token_hash=? AND expires_at>?",
        (digest, int(time.time())),
    ).fetchone()
    if row:
        user = user_by_id(store, row[0])
        if user.active:
            return Session(user=user, csrf_token=row[1]), digest
    return Session(), digest


def same_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin is None:
        raise HTTPException(403, "请求缺少来源，请从本站页面操作。")
    source = urlsplit(origin)
    if source.scheme != request.url.scheme or source.netloc != request.url.netloc:
        raise HTTPException(403, "请从本站页面操作。")


def require_session(request: Request, store: KnowledgeStore) -> Session:
    session, _ = session_for(request, store)
    if session.user is None:
        raise HTTPException(401, "请先登录。")
    if request.method not in {"GET", "HEAD"}:
        same_origin(request)
        if not secrets.compare_digest(
            request.headers.get("x-csrf-token", ""), session.csrf_token,
        ):
            raise HTTPException(403, "登录状态已变化，请重新登录后操作。")
    return session


def authenticated(request: Request, store: Store) -> Session:
    return require_session(request, store)


SignedIn = Annotated[Session, Depends(authenticated)]


def administrator(session: SignedIn) -> Session:
    if session.user.role != "admin":
        raise HTTPException(403, "只有管理员可以管理成员。")
    return session


Administrator = Annotated[Session, Depends(administrator)]


def write_access(request: Request) -> Iterator[tuple[KnowledgeStore, Session]]:
    with write_store() as store:
        yield store, require_session(request, store)


WriteAccess = Annotated[tuple[KnowledgeStore, Session], Depends(write_access, scope="function")]


def admin_write(access: WriteAccess) -> tuple[KnowledgeStore, Session]:
    administrator(access[1])
    return access


AdminWrite = Annotated[tuple[KnowledgeStore, Session], Depends(admin_write, scope="function")]


def create_user(store: KnowledgeStore, data: UserCreate, password: str) -> User:
    if store.connection.execute(
        "SELECT 1 FROM users WHERE username=?", (data.username,),
    ).fetchone():
        raise HTTPException(409, "用户名已被使用。")
    ident, now = str(uuid.uuid4()), datetime.now(UTC).isoformat()
    store.connection.execute("INSERT INTO users VALUES (?,?,?,?,?,1,?,?)", (
        ident, data.username, data.display_name, hasher.hash(password), data.role, now, now,
    ))
    return user_by_id(store, ident)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


@router.get("/session", response_model=Session)
def get_session(request: Request, response: Response, store: Store) -> Session:
    response.headers["Cache-Control"] = "no-store"
    return session_for(request, store)[0]


@router.post("/session", response_model=Session, dependencies=[Depends(same_origin)])
def login(data: Login, request: Request, response: Response) -> Session:
    now = int(time.time())
    # Failed attempts must commit even though the response is 401.
    with write_store() as store:
        attempt = store.connection.execute(
            "SELECT started_at,failures FROM login_attempts WHERE username=?", (data.username,),
        ).fetchone()
        if attempt and attempt[0] > now - 300 and attempt[1] >= 10:
            raise HTTPException(429, "登录尝试过多，请五分钟后再试。")
        row = store.connection.execute(
            "SELECT id,password_hash,active FROM users WHERE username=?", (data.username,),
        ).fetchone()
        valid = verify_password(row[1] if row else DUMMY_HASH, data.password)
        if not row or not row[2] or not valid:
            store.connection.execute("DELETE FROM login_attempts WHERE started_at<=?", (now - 300,))
            store.connection.execute(
                "INSERT INTO login_attempts VALUES (?,?,1) ON CONFLICT(username) "
                "DO UPDATE SET failures=failures+1", (data.username, now),
            )
            result = None
        else:
            store.connection.execute(
                "DELETE FROM login_attempts WHERE username=?", (data.username,),
            )
            store.connection.execute("DELETE FROM sessions WHERE expires_at<=?", (now,))
            store.connection.execute("DELETE FROM sessions WHERE token_hash=?", (
                token_hash(request.cookies.get(COOKIE, "")),
            ))
            token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
            store.connection.execute("INSERT INTO sessions VALUES (?,?,?,?,?)", (
                token_hash(token), row[0], csrf, now, now + SESSION_SECONDS,
            ))
            if hasher.check_needs_rehash(row[1]):
                store.connection.execute("UPDATE users SET password_hash=? WHERE id=?", (
                    hasher.hash(data.password), row[0],
                ))
            result = Session(user=user_by_id(store, row[0]), csrf_token=csrf)
    if result is None:
        raise HTTPException(401, "用户名或密码不正确。")
    response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
                        secure=request.url.scheme == "https", samesite="lax", path="/api")
    response.headers["Cache-Control"] = "no-store"
    return result


@router.delete("/session", status_code=204)
def logout(request: Request, response: Response, access: WriteAccess) -> None:
    store, _ = access
    store.connection.execute("DELETE FROM sessions WHERE token_hash=?", (
        token_hash(request.cookies.get(COOKIE, "")),
    ))
    response.delete_cookie(COOKIE, path="/api")


@router.patch("/account", response_model=User)
def update_account(data: AccountPatch, access: WriteAccess) -> User:
    store, session = access
    store.connection.execute("UPDATE users SET display_name=?,updated_at=? WHERE id=?", (
        data.display_name, datetime.now(UTC).isoformat(), session.user.id,
    ))
    return user_by_id(store, session.user.id)


@router.put("/account/password", status_code=204)
def change_password(data: PasswordChange, request: Request, access: WriteAccess) -> None:
    store, session = access
    row = store.connection.execute(
        "SELECT password_hash FROM users WHERE id=?", (session.user.id,),
    ).fetchone()
    if not verify_password(row[0], data.current_password):
        raise HTTPException(422, "当前密码不正确。")
    store.connection.execute("UPDATE users SET password_hash=?,updated_at=? WHERE id=?", (
        hasher.hash(data.password), datetime.now(UTC).isoformat(), session.user.id,
    ))
    store.connection.execute("DELETE FROM sessions WHERE user_id=? AND token_hash<>?", (
        session.user.id, token_hash(request.cookies.get(COOKIE, "")),
    ))


@router.get("/users", response_model=list[User])
def users(store: Store, _session: Administrator, response: Response) -> list[User]:
    response.headers["Cache-Control"] = "no-store"
    return [user_by_id(store, row[0]) for row in store.connection.execute(
        "SELECT id FROM users ORDER BY created_at,id",
    )]


@router.post("/users", response_model=InitialPassword, status_code=201)
def add_user(data: UserCreate, access: AdminWrite, response: Response) -> InitialPassword:
    password = secrets.token_urlsafe(15)
    user = create_user(access[0], data, password)
    response.headers["Cache-Control"] = "no-store"
    return InitialPassword(user=user, initial_password=password)


@router.patch("/users/{ident}", response_model=User)
def update_user(ident: str, data: UserPatch, access: AdminWrite) -> User:
    store, _ = access
    current = user_by_id(store, ident)
    if current.active and current.role == "admin" and (not data.active or data.role != "admin"):
        count = store.connection.execute(
            "SELECT COUNT(*) FROM users WHERE role='admin' AND active=1",
        ).fetchone()[0]
        if count == 1:
            raise HTTPException(409, "至少保留一位有效管理员。")
    store.connection.execute(
        "UPDATE users SET display_name=?,role=?,active=?,updated_at=? WHERE id=?", (
            data.display_name, data.role, data.active, datetime.now(UTC).isoformat(), ident,
        ),
    )
    if not data.active or data.role != current.role:
        store.connection.execute("DELETE FROM sessions WHERE user_id=?", (ident,))
    return user_by_id(store, ident)


@router.put("/users/{ident}/password", response_model=InitialPassword)
def reset_password(ident: str, access: AdminWrite, response: Response) -> InitialPassword:
    password = secrets.token_urlsafe(15)
    store, session = access
    if ident == session.user.id:
        raise HTTPException(409, "请在账户栏目修改自己的密码。")
    user_by_id(store, ident)
    store.connection.execute("UPDATE users SET password_hash=?,updated_at=? WHERE id=?", (
        hasher.hash(password), datetime.now(UTC).isoformat(), ident,
    ))
    store.connection.execute("DELETE FROM sessions WHERE user_id=?", (ident,))
    response.headers["Cache-Control"] = "no-store"
    return InitialPassword(user=user_by_id(store, ident), initial_password=password)
