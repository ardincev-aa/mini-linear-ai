import React from 'react';
import { Task } from '../lib/api';
import { useDeleteTask, useUpdateTask } from '../hooks/useTasks';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors
} from '@dnd-kit/core';

interface TaskCardProps {
  task: Task;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task }) => {
  const deleteTaskMutation = useDeleteTask();
  const updateTaskMutation = useUpdateTask();

  const handleDelete = async () => {
    if (window.confirm('Вы уверены, что хотите удалить эту задачу?')) {
      try {
        await deleteTaskMutation.mutateAsync(task.id);
      } catch (error) {
        console.error('Ошибка при удалении задачи:', error);
      }
    }
  };

  // Добавляем обработчик для перетаскивания
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      // Оптимистичное обновление статуса задачи
      updateTaskMutation.mutate({ id: task.id, params: { status: task.status } });
    }
  };

  return (
    <DndContext 
      sensors={useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor))}
      collisionDetection={closestCorners}
      onDragEnd={handleDragEnd}
    >
      <div className="bg-gray-700 rounded-lg p-4 shadow hover:shadow-md transition-shadow duration-200 relative">
        <button
          onClick={handleDelete}
          className="absolute top-2 right-2 text-gray-400 hover:text-red-500 transition-colors duration-200"
          aria-label="Удалить задачу"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </button>
        
        <h3 className="font-medium mb-2">{task.title}</h3>
        {task.description && (
          <p className="text-sm text-gray-300 mb-3">{task.description}</p>
        )}
        <div className="flex justify-between items-center text-xs text-gray-400">
          <span>{task.status}</span>
          <span>{new Date(task.created_at).toLocaleDateString()}</span>
        </div>
      </div>
    </DndContext>
  );
};