import { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Task, TaskPriority } from '../types';

const priorityLabel: Record<TaskPriority, { emoji: string; bg: string }> = {
  '至急':   { emoji: '🔴', bg: 'bg-red-100 text-red-700' },
  '今日中': { emoji: '🟡', bg: 'bg-amber-100 text-amber-700' },
  '後でOK': { emoji: '🔵', bg: 'bg-blue-100 text-blue-700' },
};

export default function Tasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'tasks'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Task[];
      setTasks(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const toggleDone = async (task: Task) => {
    try {
      await updateDoc(doc(db, 'tasks', task.id), { isDone: !task.isDone });
    } catch (err) {
      console.error('Toggle error:', err);
    }
  };

  const formatDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    if (dueDate === today) return '今日';
    if (dueDate === tomorrow) return '明日';
    const d = new Date(dueDate + 'T00:00:00');
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  const isOverdue = (task: Task): boolean => {
    if (task.isDone) return false;
    const today = new Date().toISOString().split('T')[0];
    return task.dueDate < today;
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">タスク</h1>
          <Link
            to="/tasks/new"
            className="px-4 py-1.5 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
          >
            + 新規作成
          </Link>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : tasks.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">タスクはまだありません</p>
        ) : (
          <ul className="space-y-3">
            {tasks.map((task) => {
              const pl = priorityLabel[task.priority] ?? { emoji: '', bg: 'bg-gray-100 text-gray-600' };
              const overdue = isOverdue(task);

              return (
                <li
                  key={task.id}
                  className={`bg-white rounded-xl border px-4 py-3 ${
                    overdue ? 'border-red-300' : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* チェックボタン */}
                    <button
                      onClick={() => toggleDone(task)}
                      className={`mt-0.5 w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                        task.isDone
                          ? 'bg-blue-500 border-blue-500'
                          : 'border-gray-300 hover:border-blue-400'
                      }`}
                    >
                      {task.isDone && (
                        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>

                    {/* コンテンツ */}
                    <div className="flex-1 min-w-0">
                      {/* タスク名 */}
                      <p
                        className={`text-sm font-semibold truncate ${
                          task.isDone ? 'text-gray-400 line-through' : 'text-gray-800'
                        }`}
                      >
                        {task.title}
                      </p>

                      {/* 補足 */}
                      {task.description && (
                        <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
                          {task.description}
                        </p>
                      )}

                      {/* タグ行 */}
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {/* 優先度 */}
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${pl.bg}`}>
                          <span>{pl.emoji}</span>
                          <span>{task.priority}</span>
                        </span>

                        {/* 期限 */}
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            overdue
                              ? 'bg-red-100 text-red-600 font-medium'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {overdue ? '期限切れ' : formatDueDate(task.dueDate)}
                        </span>

                        {/* 担当者 */}
                        <span className="text-xs text-gray-400">
                          {task.assignee}
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
