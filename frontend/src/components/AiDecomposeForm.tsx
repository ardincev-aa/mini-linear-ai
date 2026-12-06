import React, { useState } from 'react';
import { useDecomposeEpic } from '../hooks/useTasks';

export const AiDecomposeForm: React.FC = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const decomposeMutation = useDecomposeEpic();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return;

    try {
      await decomposeMutation.mutateAsync({ title, description });
      // Сброс формы после успешной декомпозиции
      setTitle('');
      setDescription('');
    } catch (error) {
      console.error('Ошибка при ИИ-декомпозиции эпика:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mb-6 bg-gray-800 rounded-lg p-4">
      <h3 className="font-medium mb-3">Разбить эпик с помощью ИИ</h3>

      <div className="space-y-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Название эпика"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          required
        />

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Описание эпика (опционально)"
          className="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          rows={3}
        />

        {/* Обработка ошибок ИИ-декомпозиции */}
        {decomposeMutation.isError && (
          <p className="text-red-400 text-sm">
            Не удалось разбить эпик: {decomposeMutation.error.message}
          </p>
        )}

        {/* Успешный результат */}
        {decomposeMutation.isSuccess && decomposeMutation.data.length > 0 && (
          <p className="text-green-400 text-sm">
            Создано подзадач: {decomposeMutation.data.length}. Они добавлены на доску в колонку Todo.
          </p>
        )}

        <div className="flex space-x-3">
          <button
            type="submit"
            disabled={decomposeMutation.isPending || !title.trim()}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded disabled:opacity-50 transition-colors duration-200"
          >
            {decomposeMutation.isPending ? 'Разбиваю...' : 'Разбить эпик с помощью ИИ'}
          </button>
        </div>
      </div>
    </form>
  );
};