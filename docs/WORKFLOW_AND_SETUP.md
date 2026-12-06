# Инженерно-продуктовый конспект и настройка окружения (`mini-linear-ai`)

## 1. Боевой пресет локальной LLM (LM Studio + Cline под 20 ГБ VRAM)

Единая гибридная конфигурация на базе `Qwen4-35B-A3B` для режимов `Plan` и `Act` без переключения весов:

* **Железо и движок:** AMD Radeon RX 7900 XT (20 ГБ VRAM) + Intel i7-14700KF (32 ГБ RAM), бэкенд `ROCm llama.cpp (Windows)`, Guardrails: `Relaxed`.
* **Модель:** `unsloth/Qwen4-35B-A3B-GGUF` в квантовании `IQ2_S` (27.3 ГБ).
* **Параметры загрузки (LM Studio → `Load`):**
  * **Context Length:** `131072` (128K)
  * **GPU Offload:** `41` слой в GPU (таблица Engram / хвост выгружается в системную RAM)
  * **Offload KV Cache to GPU Memory:** `On`, **Unified KV Cache:** `On`, **Flash Attention:** `On`
  * **K / V Cache Quantization:** `Q8_0` / `Q8_0`
  * **Speculative Decoding:** `MTP` (Multi-Token Prediction)
  * **Max Concurrent Predictions:** `1`, **CPU Thread Pool Size:** `8`
* **Параметры генерации (LM Studio → `Inference`):**
  * **Enable Thinking:** `On` (глубина регулируется со стороны Cline через `Reasoning Effort: Low`)
  * **Temperature:** `1`, **Top K:** `20`, **Top P:** `0.95`, **Min P:** `0.01`, **Repeat Penalty:** `1.1`
* **Настройки агента (Cline):**
  * **Model ID:** `qwen4-35b-a3b`, **Context Window Size:** `120000`
  * **Reasoning Effort:** `Low`, **Auto Compact:** `On` (`Agentic`)
  * **Terminal:** `Enable aggressive terminal reuse`, `Shell integration timeout: 8s`
  * **System Prompt в LM Studio:** пустой (Cline формирует свой системный промпт и читает правила из `AGENTS.md`).

---

## 2. Конвейер агентской разработки (Spec-Driven Development)

1. **Единый источник правил (`AGENTS.md`):** фиксирует стек, соглашения об именовании (`snake_case` в JSON API), запрет на ручную правку lock-файлов (`uv.lock`, `package-lock.json`) и обязательные проверки после правок.
2. **Кастомные слэш-команды (`.clinerules/workflows/`):**
   * `/plan-tasks` — исследование кодовой базы и нарезка фичи в `TASKS.md` на 4–6 атомарных шагов (по 1–2 файла на шаг + конкретная команда проверки).
   * `/next-task` — выполнение строго одного следующего шага с ориентацией по истории `git log`, прогон проверок и предложение текста коммита.
   * `/review-diff` — самопроверка изменений через `git diff` на соответствие `AGENTS.md`.
3. **Цикл итерации:** `Plan (TASKS.md)` → чистый чат (`New Task`) → `/next-task` (`Act`) → автопроверка → `git commit` → следующий шаг.

---

## 3. Архитектура Fullstack-приложения

* **Backend (`backend/`):** Python 3.14, FastAPI, SQLAlchemy 2.0 (async), PostgreSQL 17, Alembic, Pydantic v2, `uv`. Реализован Repository Pattern (`TaskRepository`), CRUD API `/api/v1/tasks` и сервис ИИ-декомпозиции (`ai_decomposer.py` на `AsyncOpenAI` со Structured Outputs), покрытый 25 автотестами `pytest`.
* **Frontend (`frontend/`):** React 19, Vite, TypeScript (`strict: true`), Tailwind CSS v4 (`@tailwindcss/vite`), TanStack Query v5, `@dnd-kit/core`. Реализована 5-колоночная канбан-доска с созданием, удалением, перетаскиванием карточек (оптимистичные обновления) и формой ИИ-декомпозиции эпиков.
* **Инфраструктура и CI/CD:**
  * `docker-compose.yml` — единый запуск 3 контейнеров (`db`, `backend`, `frontend` на базе Nginx с проксированием `/api/` и связью с хостом через `host.docker.internal:1234`).
  * `.github/workflows/ci.yml` — параллельный CI в GitHub Actions (`ruff` + `pytest` для бэкенда, `tsc --noEmit` + `npm run build` для фронтенда).
