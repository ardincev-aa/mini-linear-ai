import React, { useState } from 'react';
import { useCreateTask } from '../hooks/useTasks';
import { CreateTaskParams, Task, TaskPriority } from '../lib/api';

export const TaskForm = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled'>('backlog');
  // Дефолт совпадает с бэкендом (TaskBase.priority = 'medium')
  const [priority, setPriority] = useState<TaskPriority>('medium');
  
  const createTaskMutation = useCreateTask();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) return;
    
    const newTask: CreateTaskParams = {
      title,
      description,
      status,
      priority
    };
    
    try {
      await createTaskMutation.mutateAsync(newTask);
      // Сброс формы после успешного создания
      setTitle('');
      setDescription('');
      setPriority('medium');
    } catch (error) {
      console.error('Ошибка при создании задачи:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mb-6 bg-gray-800 rounded-lg p-4">
      <h3 className="font-medium mb-3">Создать новую задачу</h3>
      
      <div className="space-y-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Название задачи"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
        />
        
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Описание задачи (опционально)"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          rows={2}
        />
        
        <div className="flex space-x-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Task['status'])}
            className="p-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="backlog">Backlog</option>
            <option value="todo">Todo</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
            <option value="canceled">Canceled</option>
          </select>
          
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="p-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Приоритет задачи"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          
          <button
            type="submit"
            disabled={createTaskMutation.isPending}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-50 transition-colors duration-200"
          >
            {createTaskMutation.isPending ? 'Создание...' : 'Создать'}
          </button>
        </div>
      </div>
    </form>
  );
};