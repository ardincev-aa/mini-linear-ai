import React from 'react';
import { useTasks } from '../hooks/useTasks';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { Task } from '../lib/api';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors
} from '@dnd-kit/core';

// Статусы задач (в нижнем регистре, как в бэкенде)
const STATUSES = ['backlog', 'todo', 'in_progress', 'done', 'canceled'] as const;

export const Board: React.FC = () => {
  const { data: tasks, isLoading, isError } = useTasks();

  if (isLoading) return <div className="text-center py-8">Загрузка задач...</div>;
  if (isError) return <div className="text-center py-8 text-red-500">Ошибка загрузки задач</div>;

  // Группируем задачи по статусам
  const tasksByStatus: Record<string, Task[]> = {};
  STATUSES.forEach(status => {
    tasksByStatus[status] = [];
  });

  if (tasks) {
    tasks.forEach(task => {
      if (tasksByStatus[task.status]) {
        tasksByStatus[task.status].push(task);
      }
    });
  }

  // Обработчик перетаскивания между колонками
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      // Здесь можно реализовать логику обновления статуса задачи при перетаскивании
      console.log('Перетаскивание завершено:', active.id, '->', over.id);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-6">Канбан-доска</h2>
      
      <TaskForm />
      
      <DndContext 
        sensors={useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor))}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {STATUSES.map(status => (
            <div key={status} className="bg-gray-800 rounded-lg p-4 min-h-[500px]">
              <h3 className="font-medium mb-4 text-center capitalize">{status.replace('_', ' ')}</h3>
              <div className="space-y-3">
                {tasksByStatus[status]?.map(task => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </DndContext>
    </div>
  );
};