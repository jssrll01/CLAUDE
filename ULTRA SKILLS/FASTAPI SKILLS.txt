# FASTAPI SKILLS
Checked: 2026-12-26. Assumes FastAPI with Pydantic v2. Pin versions in the project.

## Purpose
Build Python APIs with strict validation, real authentication, ownership checks, useful docs and tests. A verified result rejects bad input, hides internals and runs the same locally and deployed.

## Scope & Triggers
- **Use when:** FastAPI apps, Pydantic models, Python REST backends.
- **Do NOT use when:** general Python scripting (PY), endpoint design theory (API DESIGN), query tuning (SQL QUERY OPTIMIZATION).

## 1. Non-Negotiable Guardrails
- Separate input and output models. Never return password hashes or internal fields.
- Use `extra="forbid"` on request models to stop mass assignment.
- Every private route depends on the current user and filters by owner.
- Parameterized queries only.
- Never block the event loop inside `async def`.
- Secrets come from settings, never from code.

## 2. Setup
```sh
python3 -m venv .venv
. .venv/bin/activate
pip install fastapi uvicorn pydantic-settings pyjwt "pwdlib[argon2]" python-multipart
```
- `.` not `source` (POSIX sh).
- On Alpine, a package that tries to compile needs `apk add build-base python3-dev libffi-dev`; read the exact error first.

## 3. Structure
```text
app/main.py
app/core/config.py
app/core/security.py
app/routers/items.py
app/schemas/item.py
app/services/
app/db.py
tests/
```

## 4. Settings
```python
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    jwt_secret: str
    allowed_origins: list[str] = []
    debug: bool = False

@lru_cache
def get_settings() -> Settings:
    return Settings()
```

## 5. Application
```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.routers import items

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pool = await create_pool(get_settings().database_url)
    yield
    await app.state.pool.close()

settings = get_settings()
app = FastAPI(
    title="Shop API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.debug else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.debug else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(items.router, prefix="/api/v1")

@app.get("/health")
async def health() -> dict[str, bool]:
    return {"ok": True}
```

## 6. Schemas and Validation
```python
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator

class ItemCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=120)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    tags: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("tags")
    @classmethod
    def unique_tags(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(t.lower() for t in value))

class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    price: Decimal
    created_at: datetime
```
- `model_validator(mode="after")` for cross-field rules.
- `model_dump(exclude_unset=True)` for PATCH.

## 7. Routes and Dependencies
```python
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status

router = APIRouter(prefix="/items", tags=["items"])
CurrentUser = Annotated[User, Depends(get_current_user)]

@router.get("", response_model=list[ItemOut])
async def list_items(user: CurrentUser, limit: Annotated[int, Query(ge=1, le=100)] = 20, offset: Annotated[int, Query(ge=0)] = 0):
    return await repo.list(owner_id=user.id, limit=limit, offset=offset)

@router.post("", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
async def create_item(data: ItemCreate, user: CurrentUser):
    return await repo.create(owner_id=user.id, **data.model_dump())

@router.get("/{item_id}", response_model=ItemOut)
async def get_item(item_id: int, user: CurrentUser):
    item = await repo.get(item_id, owner_id=user.id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return item
```

## 8. Authentication
```python
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash

hasher = PasswordHash.recommended()
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")

def create_token(user_id: int, secret: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user_id), "iat": now, "exp": now + timedelta(minutes=15)}, secret, algorithm="HS256")

async def get_current_user(token: str = Depends(oauth2)):
    try:
        claims = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"], options={"require": ["exp", "sub"]})
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token", headers={"WWW-Authenticate": "Bearer"})
    user = await users.get(int(claims["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(401, "Invalid token")
    return user
```
- Rate limit login; return the same message for unknown email and wrong password.
- If an identity provider exists (Supabase, Firebase), verify its tokens instead of building login.

## 9. Errors, Async, Background
- Register handlers for domain errors; keep one error shape.
- `async def` only with async libraries (`httpx`, `asyncpg`). Blocking code goes in a plain `def` route (runs in a threadpool).
- `BackgroundTasks` for small follow-ups; a real queue for important jobs.

## 10. Docs
- Set `summary`, `tags`, `responses`, and examples with `Field(examples=[...])`.

## 11. Testing
```python
from fastapi.testclient import TestClient
from app.main import app

def test_health():
    with TestClient(app) as client:
        assert client.get("/health").json() == {"ok": True}
```
(Needs `httpx` and `pytest`.) Override auth with `app.dependency_overrides`.

## 12. Run, Deploy, Verify
```sh
uvicorn app.main:app --reload --port 8000
uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 2
```
- [ ] `python3 -m py_compile` and `pytest` pass.
- [ ] 401 without token; 404 for another user's record; 422 for extra fields.
- [ ] Docs disabled or protected in production.

## Gotchas
- **Slow under load:** blocking call in `async def`.
- **CORS error that is really a 500:** read server logs first.
- **ORM object fails to serialize:** `from_attributes=True`.
- **Lazy loading in async ORM:** load relations explicitly.
- **State per worker:** in-memory counters differ between workers → shared store.
