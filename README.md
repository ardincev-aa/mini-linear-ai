# Mini Linear - Шпаргалка по запуску и разработке

## Архитектура и стек

Проект состоит из следующих компонентов:

- **PostgreSQL 17** в Docker контейнере на порту 5432
- **FastAPI backend** в Docker контейнере на порту 8000 с асинхронной работой
- **React 19 + Vite frontend**, собранный статикой и отдаваемый nginx в Docker контейнере на порту 3000
- **LM Studio** на хост-машине, порт 1234 (для работы с LLM)

Взаимодействие:
- Frontend обращается к backend через REST API; запросы `/api/` проксируются nginx на `http://backend:8000`
- Backend подключается к PostgreSQL через SQLAlchemy ORM (миграции применяются автоматически при старте контейнера)
- Все компоненты приложения работают в изолированных контейнерах Docker

## Запуск проекта (единой командой)

Из корня репозитория запустите:

```bash
docker compose up --build
```

Команда соберёт образы и поднимет все три сервиса одной командой. Адреса после запуска:

| Сервис | Куда обращаться |
|---|---|
| Frontend (nginx + собранное React-приложение) | http://localhost:3000 |
| Backend (FastAPI), Swagger UI | http://localhost:8000/docs |
| PostgreSQL 17 | localhost:5432 (`app_user` / `app_password`, БД `mini_linear`) |

### Заметка про LM Studio

LLM работает через **LM Studio, запущенный на хост-машине** (порт `1234`).
Перед использованием AI-функций убедитесь, что:

- в LM Studio загружена модель и включён локальный сервер на порту 1234;
- backend обращается к нему по адресу `http://host.docker.internal:1234/v1` — он уже прописан в `docker-compose.yml`, а доступ из контейнера к хосту обеспечивается `extra_hosts`.

### Разработка без Docker (опционально)

Для горячей перезагрузки можно запускать сервисы локально, как раньше:
- backend: `cd backend && uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`
- frontend: `cd frontend && npm run dev` (Vite на http://localhost:5173)

При этом контейнеры `docker compose up` поднимать не нужно, а БД можно поднять отдельно через `docker compose up -d db`.

## Остановка и сброс

### Корректная остановка серверов:
- Для бэкенда и фронтенда: `Ctrl+C` в соответствующих терминалах
- Для Docker контейнеров: 
```bash
docker compose down
```

### Сброс базы данных (если нужно):
```bash
# Остановить контейнеры
docker compose down

# Удалить данные БД (внимание: данные будут потеряны!)
docker volume rm mini-linear_pg_data

# Запустить заново
docker compose up -d
uv run alembic upgrade head
```

## Полезные команды разработки

### Тестирование:
```bash
# Запуск тестов (в директории backend)
pytest

# Проверка типов TypeScript (в директории frontend)
npx tsc --noEmit
```

### Линтеры и форматting:
```bash
# Python линтер (в директории backend)
uv run ruff check .

# TypeScript линтер (в директории frontend)
npm run lint

# Проверка типов (в директории frontend)
npm run typecheck
```

### Git workflow:
```bash
# Проверить статус изменений
git status

# Добавить изменения
git add .

# Сделать коммит
git commit -m "Описание изменений"

# Отправить в репозиторий
git push origin main
```
## Документация

* **[Руководство пользователя (`docs/USER_GUIDE.md`)](docs/USER_GUIDE.md)** — обзор возможностей приложения, сценарии работы с канбан-доской и ИИ-декомпозицией эпиков.
* **[Архитектура и AI-Workflow (`docs/WORKFLOW_AND_SETUP.md`)](docs/WORKFLOW_AND_SETUP.md)** — инженерный конспект, настройка локальных моделей в LM Studio и конвейер разработки через Cline.
