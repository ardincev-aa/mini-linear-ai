# Mini Linear API

FastAPI + SQLAlchemy 2.0 (async) + PostgreSQL backend.

## Setup

```bash
uv sync
cp .env.example .env
uv run alembic upgrade head
```

## Run

```bash
uv run uvicorn app.main:app --reload
```

## Migrations

```bash
uv run alembic revision --autogenerate -m "describe change"
uv run alembic upgrade head
```

## Tests

```bash
uv run pytest
```

