# Чек-лист: улучшение API-слоя и UX доски — оптимистичные обновления (только фронтенд, без изменений бэкенда)

## Результаты предпроверки (выполнены)
- ✅ Контракт бэкенда (`backend/app/schemas/task.py`): `PATCH /api/v1/tasks/{id}` — `TaskUpdate` со всеми опциональными полями; `description` принимает явный `null` (репозиторий использует `model_dump(exclude_unset=True)`); ошибки валидации FastAPI приходят в виде `detail` (строка либо массив `{loc, msg, type}`); DELETE отвечает 204 без тела.
- ✅ `frontend/src/lib/api.ts`: 5 методов дублируют логику fetch/проверки `response.ok`/заголовков; ошибки — только `HTTP error! status: N`, `detail` не парсится, обработки 204 как отдельного случая нет.
- ✅ `frontend/src/hooks/useTasks.ts`: `useUpdateTask` не использует оптимистику — карточка на доске двигается только после ответа сервера; в `onSuccess` есть мёртвый ключ инвалидации `['task', id]` (такой же ключ есть и в `useDeleteTask`).
- ✅ `frontend/src/components/Board.tsx`: `handleDragEnd` вызывает `updateTaskMutation.mutate({ id, params: { status } })` — интерфейс мутации менять не нужно, оптимистика инкапсулируется внутри хука.

## Шаги

- [ ] **Шаг 1:** В `frontend/src/lib/api.ts` добавить generic-хелпер `fetchJson<T>(url: string, init?: RequestInit): Promise<T>` и типизированную ошибку `ApiError` (поле `status` + читаемое сообщение). Логика: проверка `response.ok`; перед парсингом обрабатывать пустой ответ (204 No Content / пустое тело — не вызывать `.json()`); при ошибке парсить FastAPI `detail` — если это строка, брать её, если массив валидационных ошибок (`{loc, msg, type}` из `unknown`, без `any`) — форматировать в одно человекочитаемое сообщение. Методы клиента пока не трогать, хелпер должен компилироваться, но нигде не вызываться. (`frontend/src/lib/api.ts` -> `cd frontend && npx tsc --noEmit`)

- [ ] **Шаг 2:** В `frontend/src/lib/api.ts` перевести все 5 методов `TaskAPIClient` (`getTasks`, `createTask`, `updateTask`, `decomposeEpic`, `deleteTask`) на `fetchJson` — удалить дублирующийся код fetch/проверки `ok`/заголовков/`JSON.stringify`. Публичные сигнатуры и экспортируемые типы (`Task`, `CreateTaskParams`, `UpdateTaskParams`, `DecomposeEpicParams`) не менять. (`frontend/src/lib/api.ts` -> `cd frontend && npx tsc --noEmit && npm run build`)

- [ ] **Шаг 3:** В `frontend/src/hooks/useTasks.ts` переписать `useUpdateTask` по оптимистичному паттерну TanStack Query v5: в `onMutate` — `cancelQueries({ queryKey: ['tasks'] })`, снять снапшот через `getQueryData(['tasks'])`, затем `setQueryData(['tasks'], ...)` с немедленным применением изменений к задаче (для drag&drop — смена `status`, для модалки — `title`/`description`; явный `description: null` очищает описание). Возвращать снапшот как контекст мутации. (`frontend/src/hooks/useTasks.ts` -> `cd frontend && npx tsc --noEmit`)

- [ ] **Шаг 4:** В `frontend/src/hooks/useTasks.ts` закончить `useUpdateTask`: в `onError` — откат состояния из снапшота через `setQueryData(['tasks'], snapshot)`; в `onSettled` — `invalidateQueries({ queryKey: ['tasks'] })` вместо прежнего `onSuccess`. Удалить мёртвый ключ инвалидации `['task', id]` из `useUpdateTask` и аналогичный мёртвый ключ из `useDeleteTask`. (`frontend/src/hooks/useTasks.ts` -> `cd frontend && npx tsc --noEmit`)

- [ ] **Шаг 5:** Браузерная проверка (`cd frontend && npm run dev` + запущенный бэкенд): перетаскивание карточки — мгновенное перемещение в новую колонку без ожидания ответа сервера; после перезагрузки страницы статус сохраняется (ответ сервера совпал с оптимистичным); при выключенном бэкенде карточка откатывается в исходную колонку и показывается читаемая ошибка с разобранным `detail` (проверить на модалке: пустой `title` -> ошибка валидации 422 с текстом из `detail`); удаление задачи (204) проходит без ошибок; редактирование через модалку работает как раньше. (`frontend/src/hooks/useTasks.ts`, `frontend/src/lib/api.ts` -> браузерный сценарий + `cd frontend && npx tsc --noEmit && npm run build`)

---

## Архив: предыдущая задача — фича «Редактирование существующей задачи по клику на карточку» (только фронтенд)

Бэкенд готов: `PATCH /api/v1/tasks/{task_id}` (`backend/app/api/v1/tasks.py`), payload — `TaskUpdate` из `backend/app/schemas/task.py` (все поля опциональны, snake_case).

## Результаты предпроверки (выполнены)
- ✅ `frontend/src/lib/api.ts`: `UpdateTaskParams` уже поддерживает опциональные `title`, `description`, `status`. **Требуется правка:** `description?: string` → `string | null` — репозиторий (`task_repository.py`) применяет `model_dump(exclude_unset=True)`, поэтому явный `null` очищает описание, а текущий тип это не позволяет отправить.
- ✅ `frontend/src/hooks/useTasks.ts`: `useUpdateTask()` принимает `{ id, params }`, в `onSuccess` инвалидирует кэш `['tasks']` и `['task', id]`; оптимистичного обновления нет — по требованиям достаточно инвалидации. **Изменений не требует.**
- ✅ Контракт полей JSON совпадает с бэкендом (`id`, `title`, `description`, `status`, `created_at`) — поля вроде `updated_at` не добавляем.

## Шаги

- [x] **Шаг 1:** Создать модалку `frontend/src/components/EditTaskModal.tsx` + поправить тип в `frontend/src/lib/api.ts` (`UpdateTaskParams.description: string | null`). Модалка: пропсы `{ task, onClose }`; форма предзаполнена значениями задачи (description → `task.description ?? ''`); поля — `title` (обязательное, непустое после trim), textarea `description` (пустая → отправлять `null`), select из 5 статусов (`backlog`/`todo`/`in_progress`/`done`/`canceled`, подписи как в TaskForm); сабмит через `useUpdateTask` — кнопка «Сохранить» `disabled={isPending || !title.trim()}`, при успехе закрывает модалку (onClose), при ошибке текст ошибки (`error.message`) показывается пользователю прямо в модалке красным блоком и не закрывается. Закрытие: кнопки «Отмена», клавиша Escape (`keydown`-листенер в `useEffect`) и клик по тёмному фону (backdrop `onClick` с `stopPropagation` на контенте); **во время `isPending` закрытие по Escape/фону/кнопкам заблокировано** — все обработчики и кнопки «Отмена»/«Сохранить» игнорируют или режут действия, пока идёт запрос. Стиль — минималистичный тёмный Linear в духе TaskForm (`bg-gray-700`/`bg-gray-800`, оверлей `fixed inset-0 bg-black/60`). -> проверка: `cd frontend && npx tsc --noEmit && npm run build`

- [x] **Шаг 2:** В `frontend/src/components/TaskCard.tsx` добавить опциональный проп `onEdit?: (task: Task) => void`; на теле карточки повесить `onClick`, вызывающий `onEdit(task)`; добавить `cursor-pointer`. Конфликтов нет: dnd-kit использует `PointerSensor { activationConstraint: { distance: 5 } }` — клик перетаскивание не перехватывает, а кнопка удаления уже делает `stopPropagation`; проп опционален, поэтому Board пока компилируется без изменений. -> проверка: `cd frontend && npx tsc --noEmit && npm run build`

- [x] **Шаг 3:** В `frontend/src/components/Board.tsx`: состояние `editingTask: Task | null` (`useState`) и хендлеры открытия/закрытия; прокинуть `onEdit` через пропсы `Column` → `TaskCard`; рендерить `<EditTaskModal task={editingTask} onClose={() => setEditingTask(null)} />` вне `DndContext`, когда состояние непустое. -> проверка: `cd frontend && npx tsc --noEmit && npm run build`

- [x] **Шаг 4:** Финальная E2E-проверка в браузере (`npm run dev` + запущенный бэкенд): клик по телу карточки открывает модалку с предзаполненными значениями; изменение `title`/`description`/`status` сохраняется и отражается на доске (и после перезагрузки); при отправке «Сохранить» блокируется, Escape/клик по фону не закрывают модалку до завершения запроса, после успеха она закрывается; ошибка сервера отображается текстом в модалке; очистка description → описание исчезает с карточки (`null`); Cancel / Escape / клик по фону (вне отправки) закрывают без сохранения; кнопка удаления и drag-n-drop между колонками работают как раньше. -> проверка: `cd frontend && npx tsc --noEmit && npm run build` + браузерный сценарий

---

## Архив: предыдущая задача — Docker-упаковка приложения (единый запуск docker compose up --build)

- [x] **Шаг 1:** Создать `backend/Dockerfile` на базе `python:3.14-slim` (uv через `COPY --from=ghcr.io/astral-sh/uv`, `uv sync --frozen --no-dev`, запуск при старте: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000`) и `backend/.dockerignore` (.venv, .env, __pycache__, tests) -> проверка: `cd backend && docker build -t mini-linear-backend .`
- [x] **Шаг 2:** Создать multi-stage `frontend/Dockerfile` (stage1: `node:22-alpine`, `npm ci` + сборка с пустым `VITE_API_BASE_URL`; stage2: `nginx:alpine` на 80 порту, статика `/app/dist`, inline nginx-конфиг с проксированием `/api/` на `http://backend:8000`) и `frontend/.dockerignore` (node_modules, dist, .env) -> проверка: `cd frontend && docker build -t mini-linear-frontend .`
- [x] **Шаг 3:** Обновить корневой `docker-compose.yml`: `healthcheck` для `db` (`pg_isready`), сервисы `backend` (порт 8000, `DATABASE_URL=postgresql+asyncpg://app_user:app_password@db:5432/mini_linear`, `LLM_BASE_URL=http://host.docker.internal:1234/v1`, `extra_hosts: host-gateway`, `depends_on: db: condition: service_healthy`) и `frontend` (порт 3000:80) -> проверка: `docker compose config && docker compose up --build -d`
- [x] **Шаг 4:** Обновить раздел запуска в `README.md`: единая команда `docker compose up --build`, адреса http://localhost:3000 и http://localhost:8000/docs, заметка про LM Studio на хосте (порт 1234) -> проверка: вычитка раздела + повторный запуск по инструкции
- [x] **Шаг 5:** End-to-end проверка в браузере: http://localhost:3000 (доска задач через nginx-прокси), http://localhost:8000/docs (Swagger), `docker compose ps` -> проверка: всё работает одной командой
