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

// Обновить задачу
export const useUpdateTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation<Task, Error, { id: string; params: UpdateTaskParams }>({
    mutationFn: async ({ id, params }) => {
      const task = await apiClient.updateTask(id, params);
      return task;
    },
    onSuccess: (_, { id }) => {
      // Инвалидируем кэш задач для обновления списка
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      // Также можно инвалидировать конкретную задачу по ID
      queryClient.invalidateQueries({ queryKey: ['task', id] });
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
    onSuccess: (_, id) => {
      // Инвалидируем кэш задач для обновления списка
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      // Также можно инвалидировать конкретную задачу по ID
      queryClient.invalidateQueries({ queryKey: ['task', id] });
    },
  });
};