import { useMemo, useState } from 'react';
import { useTasks } from '../hooks/useTasks';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { EditTaskModal } from './EditTaskModal';
import { Task, TaskPriority, TaskStatus, TASK_STATUSES, isTaskStatus } from '../lib/api';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable
} from '@dnd-kit/core';
import { useUpdateTask } from '../hooks/useTasks';

// Быстрые фильтры по приоритету: null — «Все» (фильтр выключен).
// Фильтрация клиентская — по уже загруженному списку, без refetch.
const PRIORITY_FILTERS: { value: TaskPriority | null; label: string }[] = [
  { value: null, label: 'Все' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

// Компонент для колонки с поддержкой перетаскивания
interface ColumnProps {
  status: TaskStatus;
  tasks: Task[];
  onEdit?: (task: Task) => void;
}

const Column = ({ status, tasks, onEdit }: ColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({
    id: status
  });

  return (
    <div 
      ref={setNodeRef}
      className={`rounded-lg p-4 min-h-[500px] transition-colors duration-200 ${
        isOver ? 'bg-gray-700' : 'bg-gray-800'
      }`}
    >
      <h3 className="font-medium mb-4 text-center capitalize">{status.replace('_', ' ')}</h3>
      <div className="space-y-3">
        {tasks.map(task => (
          <TaskCard key={task.id} task={task} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
};

export const Board = () => {
  // Все хуки вызываются строго до любых условных return (правила хуков React)
  const { data: tasks, isLoading, isError } = useTasks();
  const updateTaskMutation = useUpdateTask();

  // Задача, открытая в модалке редактирования; null — модалка закрыта
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Активный фильтр по приоритету; null — показываем задачи всех приоритетов
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | null>(null);

  const openEditModal = (task: Task) => {
    setEditingTask(task);
  };

  const closeEditModal = () => {
    setEditingTask(null);
  };

  // Сенсоры для dnd-kit — вынесены из JSX в переменную наверху компонента.
  // activationConstraint { distance: 5 }: перетаскивание стартует только после
  // смещения курсора более чем на 5px, обычный клик больше не перехватывается сенсором
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  // Группируем задачи по статусам с мемоизацией, чтобы не пересчитывать при каждом ререндере.
  // Фильтр по приоритету применяется здесь же — на уже загруженном списке, без нового запроса.
  // Записи гарантированы для каждого TaskStatus (инициализация из TASK_STATUSES), поэтому `|| []` не нужен.
  const tasksByStatus = useMemo<Record<TaskStatus, Task[]>>(() => {
    const grouped = Object.fromEntries(
      TASK_STATUSES.map(status => [status, [] as Task[]])
    ) as Record<TaskStatus, Task[]>;

    if (tasks) {
      tasks.forEach(task => {
        if (priorityFilter !== null && task.priority !== priorityFilter) {
          return;
        }
        grouped[task.status].push(task);
      });
    }

    return grouped;
  }, [tasks, priorityFilter]);

  // Обработчик перетаскивания между колонками (не хук — может быть объявлен где угодно,
  // но держим его до условных выходов для единообразия)
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    // Drop в не-droppable зону или без смены колонки — ничего не делаем.
    // isTaskStatus гарантирует, что over.id действительно TaskStatus: с кастами `as` это
    // было невозможно проверить в рантайме, и drop мимо валидной зоны отправлял на бэкенд
    // невалидный статус (422 + залипший оптимистичный кэш).
    if (!over || active.id === over.id || !isTaskStatus(over.id)) {
      return;
    }

    updateTaskMutation.mutate({ id: String(active.id), params: { status: over.id } });
  };

  // Условные ранние выходы — строго ПОСЛЕ всех хуков
  if (isLoading) return <div className="text-center py-8">Загрузка задач...</div>;
  if (isError) return <div className="text-center py-8 text-red-500">Ошибка загрузки задач</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-6">Канбан-доска</h2>

      <TaskForm />

      {/* Ошибка обновления статуса (например, бэкенд недоступен): карточка уже откачена
          оптимистичное обновление в useUpdateTask.onError */}
      {updateTaskMutation.isError && (
        <p className="text-red-400 text-sm mb-4">
          Не удалось обновить статус: {updateTaskMutation.error?.message}
        </p>
      )}

      {/* Быстрые фильтры по приоритету: клиентская фильтрация уже загруженных задач */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-sm text-gray-400 mr-1">Приоритет:</span>
        {PRIORITY_FILTERS.map(({ value, label }) => {
          const isActive = priorityFilter === value;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setPriorityFilter(value)}
              aria-pressed={isActive}
              className={`px-3 py-1 text-sm rounded border transition-colors duration-200 ${
                isActive
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-gray-800 border-gray-600 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {TASK_STATUSES.map(status => (
            <Column key={status} status={status} tasks={tasksByStatus[status]} onEdit={openEditModal} />
          ))}
        </div>
      </DndContext>

      {/* Модалка вне DndContext, чтобы оверлей не мешал drag-сенсорам */}
      {editingTask && (
        <EditTaskModal task={editingTask} onClose={closeEditModal} />
      )}
    </div>
  );
};