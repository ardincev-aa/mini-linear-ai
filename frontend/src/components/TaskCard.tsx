import React from 'react';
import { Task } from '../lib/api';

interface TaskCardProps {
  task: Task;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task }) => {
  return (
    <div className="bg-gray-700 rounded-lg p-4 shadow hover:shadow-md transition-shadow duration-200">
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