import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, Task, CreateTaskParams, UpdateTaskParams } from '../lib/api';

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