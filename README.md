# Mini Linear - Шпаргалка по запуску и разработке

## Архитектура и стек

Проект состоит из следующих компонентов:

- **PostgreSQL 17** в Docker контейнере на порту 5432
- **FastAPI backend** на порту 8000 с асинхронной работой
- **React 19 + Vite frontend** на порту 5173 
- **LM Studio** на порту 1234 (для работы с LLM)

Взаимодействие:
- Frontend взаимодействует с backend через REST API
- Backend подключается к PostgreSQL через SQLAlchemy ORM
- Все компоненты работают в изолированных контейнерах Docker

## Запуск проекта (пошагово по 3 терминалам)

### 1. Поднятие базы данных и миграций
```bash
# Запустить PostgreSQL в Docker
docker compose up -d

# Применить миграции к БД
cd backend
uv run alembic upgrade head
```

### 2. Запуск бэкенда
```bash
# В директории backend
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Доступ к Swagger UI:
# http://localhost:8000/docs
```

### 3. Запуск фронтенда
```bash
# В директории frontend
npm run dev

# Приложение будет доступно по адресу:
# http://localhost:5173
```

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