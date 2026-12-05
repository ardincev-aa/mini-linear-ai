# Задачи реализации фронтенд-приложения

## Шаг 1: Scaffold — Vite + React 19 + TS strict + Tailwind v4

Создать фронтенд-приложение в папке `frontend/` на стеке React 19, Vite, TypeScript (strict mode), Tailwind CSS v4 и TanStack Query для нашего трекера задач (канбан-доска в минималистичном тёмном стиле Linear).

Файлы:
- `frontend/package.json`
- `frontend/vite.config.ts` 
- `frontend/tsconfig.json`
- `frontend/src/main.tsx`
- `frontend/src/App.tsx`
- `frontend/src/index.css`

Проверка: `cd frontend && npm run build`

## Шаг 2: CORS + API-клиент — настройка FastAPI и типизированный клиент

Настроить CORS в FastAPI (`backend/app/main.py`), чтобы фронтенд (`http://localhost:5173`) мог отправлять запросы к API (`http://localhost:8000`). Создать типизированный API-клиент на базе `fetch` для работы с `/api/v1/tasks`.

Файлы:
- `backend/app/main.py`
- `frontend/src/lib/api.ts`

Проверка: 
- `cd backend && ruff check .`
- `cd frontend && npx tsc --noEmit`

## Шаг 3: TanStack Query hooks — CRUD для задач

Создать хуки TanStack Query для работы с задачами (`useTasks`, `useCreateTask`, `useUpdateTask`, `useDeleteTask`).

Файлы:
- `frontend/src/hooks/useTasks.ts`

Проверка: `cd frontend && npx tsc --noEmit`

## Шаг 4: Канбан-доска — 5 колонок + карточки задач

Реализовать канбан-доску с колонками под все 5 статусов (`Backlog`, `Todo`, `In Progress`, `Done`, `Canceled`).

Файлы:
- `frontend/src/components/Board.tsx`
- `frontend/src/components/TaskCard.tsx`

Проверка: `cd frontend && npm run build`

## Шаг 5: CRUD-действия — создание и удаление задач

Добавить возможность создать новую задачу (инлайн-форма с полями title, description, status) и удалить задачу.

Файлы:
- `frontend/src/components/TaskForm.tsx`
- `frontend/src/components/TaskCard.tsx`

Проверка: `cd frontend && npm run build`

## Шаг 6: Drag-and-drop — перемещение между статусами

Реализовать перемещение задачи между статусами через drag-and-drop с оптимистичным обновлением интерфейса и запросом `PATCH /api/v1/tasks/{id}`.

Файлы:
- `frontend/src/components/Board.tsx`
- `frontend/src/hooks/useTasks.ts`

Проверка: `cd frontend && npm run build`