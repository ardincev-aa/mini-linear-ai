# Чек-лист задачи

- [ ] **Шаг 1:** Проверить структуру backend приложения (файлы в `/home/master/projects/mini-linear/backend/app` -> `pytest` для проверки базовой функциональности)
- [ ] **Шаг 2:** Изучить существующие схемы задач (файл `/home/master/projects/mini-linear/backend/app/schemas/task.py` -> `ruff check` для статического анализа кода)
- [ ] **Шаг 3:** Проверить реализацию API эндпоинтов задач (файлы в `/home/master/projects/mini-linear/backend/app/api/v1/tasks.py` -> `pytest` для тестирования API)
- [ ] **Шаг 4:** Изучить frontend компоненты и API клиент (файл `/home/master/projects/mini-linear/frontend/src/lib/api.ts` -> проверка в браузере через Vite dev server)
- [ ] **Шаг 5:** Проверить существующие тесты для задач (файлы в `/home/master/projects/mini-linear/backend/tests` -> `pytest` запуск всех тестов)
- [ ] **Шаг 6:** Убедиться, что все зависимости установлены корректно (файл `/home/master/projects/mini-linear/backend/pyproject.toml` и `/home/master/projects/mini-linear/frontend/package.json` -> `uv run ruff check .` и `npm run build`)