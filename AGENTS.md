# AGENTS.md

## Workflow (STRICT)
1. Read `backend/app/schemas/` before touching frontend API types.
2. Edit files.
3. Run checks and fix ALL errors before finishing:
   - Backend: `uv run ruff check . && uv run pytest`
   - Frontend: `npx tsc --noEmit && npm run build`

## Tech Stack & Versions
- Python 3.13, FastAPI, SQLAlchemy 2.0 (async), Pydantic v2, Alembic, PostgreSQL 17.
- TypeScript (strict), React 19, Vite, Tailwind CSS v4, TanStack Query v5.
- Package managers: ONLY `uv add <pkg>` and `npm install <pkg>`. Never edit lockfiles.

## Backend Rules
- NO `Any` type. Use strict Python 3.13 type hints (`list[str]`, `X | None`).
- NO `class Config` in Pydantic. Use `model_config = ConfigDict(from_attributes=True)`.
- NO lazy loading in SQLAlchemy. Always use `selectinload()` or `joinedload()`.
- DB session: `commit()`/`rollback()` ONLY inside `get_db`. Services only use `flush()`.
- Migrations: Run `uv run alembic revision --autogenerate -m "msg"` for any model change.
- Tests: Every endpoint needs an async `pytest` test using `httpx.AsyncClient` + `ASGITransport`.

## Frontend Rules
- JSON keys from API are ALWAYS `snake_case`. Dates are `string` (ISO).
- NO `any`, NO `React.FC`, NO `forwardRef` (pass `ref` as a regular prop in React 19).
- Tailwind v4 ONLY: `@import "tailwindcss";` in `src/index.css`. NEVER create `tailwind.config.*` or `postcss.config.*`.
- TanStack Query v5 ONLY (`@tanstack/react-query`):
  ```ts
  // Always use object syntax:
  useQuery({ queryKey: ['tasks', id], queryFn: () => fetchTask(id) })
  ```

## Communication
- Reply in Russian.
- Before coding, write max 3 short bullet points explaining the plan and trade-offs.
