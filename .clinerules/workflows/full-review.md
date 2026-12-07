Проведи полный аудит кодовой базы проекта на соответствие `AGENTS.md`. Не вноси правки в код — только собери отчёт.

Выполняй строго по шагам, чтобы не переполнить контекст:

### Шаг 1. Автоматические проверки (запусти в терминале)
- Backend: `uv run ruff check . && uv run pytest`
- Frontend: `npx tsc --noEmit && npm run build`
Зафиксируй все ошибки и предупреждения, если они есть.

### Шаг 2. Аудит Backend (`backend/app/`)
Прочитай модели (`models/`), схемы (`schemas/`), роутеры/сервисы и `alembic/env.py`. Проверь:
- Нет `Any` без обоснования, используются строгие аннотации Python 3.13 (`list[str]`, `X | None`).
- В Pydantic v2 используется `model_config = ConfigDict(...)` (нет `class Config`).
- В SQLAlchemy везде `async/await`, нет ленивой загрузки (везде `selectinload`/`joinedload` для связей), `expire_on_commit=False`, `commit()`/`rollback()` только в `get_db`.
- Нет захардкоженных секретов, конфиги через `pydantic-settings`.
- Все эндпоинты покрыты тестами на `httpx.AsyncClient` + `ASGITransport`.

### Шаг 3. Аудит API-контракта и Frontend (`frontend/src/`)
Сверь `frontend/src/lib/api.ts` с `backend/app/schemas/`, затем прочитай компоненты и хуки:
- Все поля JSON в `snake_case`, даты как `string`, нет выдуманных на фронте полей.
- Нет `any`, `React.FC`, `forwardRef` (в React 19 `ref` передаётся как обычный проп).
- TanStack Query v5: только `@tanstack/react-query` и объектный синтаксис `useQuery({ queryKey, queryFn })`.
- Tailwind v4: только `@import "tailwindcss";` в `src/index.css`, нет `tailwind.config.*` и `postcss.config.*`.

### Формат итогового отчёта (на русском)
Сгруппируй найденные проблемы по критичности:
1. **Критические баги / нарушения контракта / ошибки тестов** (`[Файл:строка] -> проблема -> как исправить`)
2. **Нарушения стиля и правил стека `AGENTS.md`** (`[Файл:строка] -> проблема -> как исправить`)
3. **Рекомендации по улучшению архитектуры** (до 3 пунктов)

Если нарушений нет — напиши «Полное ревью пройдено, проект полностью соответствует AGENTS.md».
