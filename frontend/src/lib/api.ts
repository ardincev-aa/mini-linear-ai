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

// API клиент для работы с задачами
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