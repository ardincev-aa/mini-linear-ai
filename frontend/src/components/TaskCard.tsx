import React from 'react';
import { Task } from '../lib/api';
import { useDeleteTask } from '../hooks/useTasks';
import { useDraggable } from '@dnd-kit/core';

interface TaskCardProps {
  task: Task;
  onEdit?: (task: Task) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, onEdit }) => {
  const deleteTaskMutation = useDeleteTask();

  const handleDelete = async () => {
    if (window.confirm('Вы уверены, что хотите удалить эту задачу?')) {
      try {
        await deleteTaskMutation.mutateAsync(task.id);
      } catch (error) {
        console.error('Ошибка при удалении задачи:', error);
      }
    }
  };

  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: task.id
  });

  return (
    <div 
      ref={setNodeRef}
      style={{ transform: `translate3d(${transform?.x ?? 0}px, ${transform?.y ?? 0}px, 0)` }}
      {...listeners}
      {...attributes}
      onClick={() => onEdit?.(task)}
      className="bg-gray-700 rounded-lg p-4 shadow hover:shadow-md transition-shadow duration-200 relative cursor-pointer"
    >
      <button
        // Останавливаем всплытие pointerdown до listeners dnd-kit на родительском div,
        // иначе нажатие на корзину перехватывается как попытка начать перетаскивание
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleDelete();
        }}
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
  );
};