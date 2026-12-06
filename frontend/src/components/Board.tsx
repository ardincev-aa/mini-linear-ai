import React, { useMemo, useState } from 'react';
import { useTasks } from '../hooks/useTasks';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { EditTaskModal } from './EditTaskModal';
import { Task } from '../lib/api';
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

// Статусы задач (в нижнем регистре, как в бэкенде)
const STATUSES = ['backlog', 'todo', 'in_progress', 'done', 'canceled'] as const;

// Компонент для колонки с поддержкой перетаскивания
interface ColumnProps {
  status: string;
  tasks: Task[];
  onEdit?: (task: Task) => void;
}

const Column: React.FC<ColumnProps> = ({ status, tasks, onEdit }) => {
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

export const Board: React.FC = () => {
  // Все хуки вызываются строго до любых условных return (правила хуков React)
  const { data: tasks, isLoading, isError } = useTasks();
  const updateTaskMutation = useUpdateTask();

  // Задача, открытая в модалке редактирования; null — модалка закрыта
  const [editingTask, setEditingTask] = useState<Task | null>(null);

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

  // Группируем задачи по статусам с мемоизацией, чтобы не пересчитывать при каждом ререндере
  const tasksByStatus: Record<string, Task[]> = useMemo(() => {
    const grouped: Record<string, Task[]> = {};
    STATUSES.forEach(status => {
      grouped[status] = [];
    });

    if (tasks) {
      tasks.forEach(task => {
        if (grouped[task.status]) {
          grouped[task.status].push(task);
        }
      });
    }

    return grouped;
  }, [tasks]);

  // Обработчик перетаскивания между колонками (не хук — может быть объявлен где угодно,
  // но держим его до условных выходов для единообразия)
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      // Здесь мы обновляем статус задачи при перетаскивании в другую колонку
      console.log('Перетаскивание завершено:', active.id, '->', over.id);

      // Вызываем мутацию для обновления статуса задачи
      updateTaskMutation.mutate({
        id: active.id as string,
        params: { status: over.id as 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled' }
      });
    }
  };

  // Условные ранние выходы — строго ПОСЛЕ всех хуков
  if (isLoading) return <div className="text-center py-8">Загрузка задач...</div>;
  if (isError) return <div className="text-center py-8 text-red-500">Ошибка загрузки задач</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-6">Канбан-доска</h2>

      <TaskForm />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {STATUSES.map(status => (
            <Column key={status} status={status} tasks={tasksByStatus[status] || []} onEdit={openEditModal} />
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