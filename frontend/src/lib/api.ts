// Типы для задачи
export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled';
  created_at: string;
}

// Параметры создания задачи
export interface CreateTaskParams {
  title: string;
  description?: string;
  status: 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled';
}

// Параметры обновления задачи (контракт: backend/app/schemas/task.py -> TaskUpdate, все поля опциональны)
export interface UpdateTaskParams {
  title?: string;
  // Явный null очищает описание: репозиторий применяет model_dump(exclude_unset=True)
  description?: string | null;
  status?: 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled';
}

// Параметры ИИ-декомпозиции эпика (контракт: backend/app/schemas/task.py -> EpicDecomposeRequest)
export interface DecomposeEpicParams {
  title: string;
  description?: string;
}

// Базовый URL берётся из окружения сборки Vite.
// Пустая строка "" в VITE_API_BASE_URL означает относительные пути /api/v1/...
// (запросы идут на тот же origin и проксируются nginx-ом в docker compose).
const DEFAULT_BASE_URL = 'http://localhost:8000';

// --- Generic helpers for fetch -------------------------------------------------

// Readable error with HTTP status code: instead of 'HTTP error! status: N' the UI receives
// a message parsed from FastAPI's `detail` (either plain text or validation errors).
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError'; // For correctly recognizing the error via instanceof in the UI
    this.status = status;
  }
}

// Runtime check for a plain object: the server's JSON may have any structure.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// Builds one readable message from the body of an error response (FastAPI/pydantic ValidationError format).
// `detail` can be a string or an array of errors `{loc, msg, type}` — values are read strictly through unknown.
function buildApiErrorMessage(status: number, rawBody: string): string {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    // If the response is not valid JSON (e.g., HTML from nginx), fall back to a generic message below.
  }

  if (isRecord(parsed)) {
    const detail: unknown = parsed.detail;

    // `detail` in the form of plain text, for example {'detail': 'Task not found'}
    if (typeof detail === 'string' && detail.trim() !== '') {
      return detail;
    }

    // Array of validation errors from FastAPI: join into one string as "field: error; field: error".
    if (Array.isArray(detail)) {
      const issues: string[] = [];
      for (const item of detail) {
        if (!isRecord(item)) {
          continue;
        }

        const message = typeof item.msg === 'string' ? item.msg : '';
        const location = Array.isArray(item.loc)
          ? item.loc.map((part: unknown) => String(part)).join('.')
          : '';

        if (location !== '' && message !== '') {
          issues.push(`${location}: ${message}`);
        } else if (message !== '') {
          issues.push(message);
        }
      }
      if (issues.length > 0) {
        return issues.join('; ');
      }
    }
  }

  // `detail` is missing or unparseable: keep the status code and truncate the response body to 200 characters.
  const fragment = rawBody.slice(0, 200);
  return fragment === '' ? `Request error (HTTP ${status})` : `Request error (HTTP ${status}): ${fragment}`;
}

// Universal wrapper over fetch: performs a request and parses the JSON response as type T.
// - For non-2xx responses throws ApiError with status code and a message built from FastAPI's `detail`.
// - 204 No Content / empty body are not passed through `.json()` — returns an "empty" result instead.
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  // Read the body as text once so we can check it for emptiness without an extra `.json()` call on errors and 204.
  const rawBody = (await response.text()).trim();

  if (!response.ok) {
    throw new ApiError(response.status, buildApiErrorMessage(response.status, rawBody));
  }

  // Empty responses have nothing to parse into T; typing is preserved by casting through unknown.
  if (rawBody === '') {
    return undefined as unknown as T;
  }

  return JSON.parse(rawBody) as T;
}

// API client for working with tasks
class TaskAPIClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = (baseUrl ?? import.meta.env.VITE_API_BASE_URL ?? DEFAULT_BASE_URL).trim();
  }

  // Получить все задачи
  async getTasks(): Promise<Task[]> {
    const response = await fetch(`${this.baseUrl}/api/v1/tasks`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return response.json();
  }

  // Создать новую задачу
  async createTask(params: CreateTaskParams): Promise<Task> {
    const response = await fetch(`${this.baseUrl}/api/v1/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return response.json();
  }

  // Обновить задачу
  async updateTask(id: string, params: UpdateTaskParams): Promise<Task> {
    const response = await fetch(`${this.baseUrl}/api/v1/tasks/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return response.json();
  }

  // Декомпозировать эпик на подзадачи с помощью ИИ (POST /api/v1/tasks/decompose)
  async decomposeEpic(params: DecomposeEpicParams): Promise<Task[]> {
    const response = await fetch(`${this.baseUrl}/api/v1/tasks/decompose`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  // Удалить задачу
  async deleteTask(id: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/v1/tasks/${id}`, {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
  }
}

// Экспортируем экземпляр API клиента
export const apiClient = new TaskAPIClient();