import React, { useEffect, useState } from 'react';
import { useUpdateTask } from '../hooks/useTasks';
import { TASK_STATUSES, Task, TaskPriority, TaskStatus, UpdateTaskParams } from '../lib/api';

// Подписи статусов для селекта: <option> собираются из TASK_STATUSES (единственный источник правды),
// Record<TaskStatus, string> гарантирует полноту списка подписей.
const STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  done: 'Done',
  canceled: 'Canceled',
};

interface EditTaskModalProps {
  task: Task;
  onClose: () => void;
}

// Модалка редактирования задачи: сабмит через PATCH /api/v1/tasks/{id},
// закрытие — «Отмена», Escape и клик по тёмному фону (кроме периода isPending).
export const EditTaskModal = ({ task, onClose }: EditTaskModalProps) => {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);

  const updateTaskMutation = useUpdateTask();
  const isPending = updateTaskMutation.isPending;

  // Escape закрывает модалку, пока идёт запрос — закрытие заблокировано
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isPending]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!title.trim() || isPending) {
      return;
    }

    // Пустое описание отправляем как null — бэкенд очищает поле (exclude_unset=True сохраняет null)
    const params: UpdateTaskParams = {
      title,
      description: description.trim() === '' ? null : description,
      status,
      priority,
    };

    try {
      await updateTaskMutation.mutateAsync({ id: task.id, params });
      onClose();
    } catch (error) {
      // Ошибка не закрывает модалку: текст показывает mutation.error ниже
      console.error('Ошибка при обновлении задачи:', error);
    }
  };

  const handleBackdropClick = () => {
    if (!isPending) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
      onClick={handleBackdropClick}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="bg-gray-800 rounded-lg p-4 w-full max-w-md space-y-3"
      >
        <h3 className="font-medium">Редактирование задачи</h3>

        {updateTaskMutation.isError && (
          <div className="p-2 bg-red-900/50 border border-red-700 rounded text-red-200 text-sm">
            {updateTaskMutation.error?.message}
          </div>
        )}

        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Название задачи"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
        />

        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Описание задачи (опционально)"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          rows={3}
        />

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as TaskStatus)}
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {TASK_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value as TaskPriority)}
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Приоритет задачи"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <div className="flex justify-end space-x-3 pt-1">
          <button
            type="button"
            onClick={() => {
              if (!isPending) {
                onClose();
              }
            }}
            disabled={isPending}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded disabled:opacity-50 transition-colors duration-200"
          >
            Отмена
          </button>

          <button
            type="submit"
            disabled={isPending || !title.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-50 transition-colors duration-200"
          >
            {isPending ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </div>
  );
};