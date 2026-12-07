import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  apiClient,
  Task,
  CreateTaskParams,
  UpdateTaskParams,
  DecomposeEpicParams,
} from '../lib/api';

// Получить все задачи
export const useTasks = () => {
  return useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: async () => {
      const tasks = await apiClient.getTasks();
      return tasks;
    },
  });
};

// Создать новую задачу
export const useCreateTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation<Task, Error, CreateTaskParams>({
    mutationFn: async (params) => {
      const task = await apiClient.createTask(params);
      return task;
    },
    onSuccess: () => {
      // Инвалидируем кэш задач для обновления списка
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

// Применяет патч к одной задаче внутри оптимистичного обновления:
// undefined-поле остаётся без изменений, явный description: null очищает описание.
const applyTaskPatch = (task: Task, params: UpdateTaskParams): Task => {
  const updated: Task = { ...task };

  if (params.title !== undefined) {
    updated.title = params.title;
  }
  if (params.description !== undefined) {
    // Явный null очищает описание — та же семантика, что и на бэкенде (exclude_unset=True сохраняет null)
    updated.description = params.description;
  }
  if (params.status !== undefined) {
    updated.status = params.status;
  }
  if (params.priority !== undefined) {
    // Приоритет виден на карточке сразу, не дожидаясь invalidateQueries в onSettled
    updated.priority = params.priority;
  }

  return updated;
};

// Обновить задачу (оптимистичное обновление кэша: карточка двигается сразу, не дожидаясь сервера)
export const useUpdateTask = () => {
  const queryClient = useQueryClient();

  return useMutation<Task, Error, { id: string; params: UpdateTaskParams }, Task[] | undefined>({
    mutationFn: async ({ id, params }) => {
      const task = await apiClient.updateTask(id, params);
      return task;
    },
    // Оптимистичное обновление до отправки запроса (паттерн TanStack Query v5)
    onMutate: async ({ id, params }) => {
      // Отменяем in-flight рефетчи ['tasks'], чтобы серверный ответ не затёр оптимистичное состояние
      await queryClient.cancelQueries({ queryKey: ['tasks'] });

      // Снимок текущего кэша — он понадобится для отката состояния при ошибке запроса
      const snapshot = queryClient.getQueryData<Task[]>(['tasks']);

      if (snapshot !== undefined) {
        // Мгновенно применяем изменения: drag&drop меняет status, модалка — title/description
        queryClient.setQueryData<Task[]>(
          ['tasks'],
          snapshot.map(task => (task.id === id ? applyTaskPatch(task, params) : task))
        );
      }

      // Возвращаем снимок как контекст мутации (используется в onError для отката)
      return snapshot;
    },
    // При ошибке запроса откатываем оптимистичное состояние к снапшоту из onMutate
    onError: (_, __, snapshot) => {
      if (snapshot !== undefined) {
        queryClient.setQueryData<Task[]>(['tasks'], snapshot);
      }
    },
    onSettled: () => {
      // После успеха или ошибки синхронизируем кэш с сервером (откат может быть неточным)
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

// Декомпозировать эпик на подзадачи с помощью ИИ
export const useDecomposeEpic = () => {
  const queryClient = useQueryClient();

  return useMutation<Task[], Error, DecomposeEpicParams>({
    mutationFn: async (params) => {
      // Бэкенд создаёт подзадачи со статусом todo и возвращает их список
      const tasks = await apiClient.decomposeEpic(params);
      return tasks;
    },
    onSuccess: () => {
      // Инвалидируем кэш задач, чтобы доска показала новые подзадачи
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

// Удалить задачу
export const useDeleteTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.deleteTask(id);
    },
    onSuccess: () => {
      // Инвалидируем кэш задач для обновления списка
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};