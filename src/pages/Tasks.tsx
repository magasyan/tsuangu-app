import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Task, TaskPriority } from '../types';
import { getLocalDate, getTomorrowDate } from '../lib/date';
import { isVisibleScope } from '../lib/scope';
import { useTranslateList } from '../hooks/useTranslate';

const priorityLabel: Record<TaskPriority, { emoji: string; bg: string }> = {
  '至急':   { emoji: '🔴', bg: 'bg-red-100 text-red-700' },
  '今日中': { emoji: '🟡', bg: 'bg-amber-100 text-amber-700' },
  '後でOK': { emoji: '🔵', bg: 'bg-blue-100 text-blue-700' },
};

export default function Tasks() {
  const { user, profile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'active' | 'done'>('active');

  useEffect(() => {
    if (!profile?.storeId) return;
    const storeId = profile.storeId;
    const q = query(collection(db, 'tasks'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Task[];
      setTasks(data);
      setLoading(false);
    }, () => {
      const fallback = query(collection(db, 'tasks'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Task[]);
        setLoading(false);
      });
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const toggleDone = async (task: Task) => {
    try {
      await updateDoc(doc(db, 'tasks', task.id), { isDone: !task.isDone });
    } catch (err) {
      console.error('Toggle error:', err);
    }
  };

  const formatDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    if (dueDate === getLocalDate()) return '今日';
    if (dueDate === getTomorrowDate()) return '明日';
    const d = new Date(dueDate + 'T00:00:00');
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  const isOverdue = (task: Task): boolean => {
    if (task.isDone) return false;
    return task.dueDate < getLocalDate();
  };

  const isOwnerFlag = profile?.role === 'owner';
  const visibleTasks = tasks.filter((t) => isVisibleScope(t.scope, profile?.scopeLabel, isOwnerFlag));
  const activeTasks = visibleTasks.filter((t) => !t.isArchived);
  const doneTasks = visibleTasks.filter((t) => t.isArchived);
  const displayTasks = filter === 'active' ? activeTasks : doneTasks;

  const translatedContents = useTranslateList(
    displayTasks.map((t) => ({ title: t.title ?? '', body: t.description ?? '' }))
  );

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-gray-900">タスク</h1>
          <div className="flex items-center gap-2">
            <Link to="/recurring" className="text-xs text-blue-500 font-medium inline-flex items-center gap-1">定期 <span className="text-[8px] text-purple-500 font-bold">Pro</span></Link>
            <Link to="/tasks/new"
              className="px-4 py-2 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 active:bg-blue-700 transition-colors shadow-sm">
              + 新規作成
            </Link>
          </div>
        </div>
        {/* フィルタータブ */}
        <div className="max-w-lg mx-auto flex gap-2 mt-3">
          <button
            onClick={() => setFilter('active')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filter === 'active'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            進行中（{activeTasks.length}）
          </button>
          <button
            onClick={() => setFilter('done')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filter === 'done'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            完了履歴（{doneTasks.length}）
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : displayTasks.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">
            {filter === 'active' ? 'タスクはまだありません' : '完了履歴はありません'}
          </p>
        ) : (
          <ul className="space-y-3">
            {displayTasks.map((task, idx) => {
              const pl = priorityLabel[task.priority] ?? { emoji: '', bg: 'bg-gray-100 text-gray-600' };
              const overdue = isOverdue(task);
              const tr = translatedContents[idx] ?? { title: task.title, body: task.description };

              return (
                <li key={task.id} className={`bg-white rounded-xl border px-4 py-3 ${overdue && filter === 'active' ? 'border-red-300' : 'border-gray-200'}`}>
                  {filter === 'active' ? (
                    <>
                      {/* 進行中表示 */}
                      <div className="flex items-center gap-3">
                        <button onClick={() => toggleDone(task)}
                          className={`w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${task.isDone ? 'bg-blue-500 border-blue-500' : 'border-gray-300 hover:border-blue-400'}`}>
                          {task.isDone && (
                            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                        <Link to={`/tasks/${task.id}`} className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate ${task.isDone ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{tr.title}</p>
                        </Link>
                        {task.authorId === user?.uid && (
                          <Link to={`/tasks/${task.id}/edit`} className="shrink-0 text-xs text-blue-500 px-2 py-1 rounded-lg border border-blue-200 hover:bg-blue-50 transition-colors">編集</Link>
                        )}
                      </div>
                      <Link to={`/tasks/${task.id}`} className="block pl-9 mt-1">
                        {tr.body && <p className="text-xs text-gray-400 line-clamp-1">{tr.body}</p>}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${pl.bg}`}>
                            <span>{pl.emoji}</span><span>{task.priority}</span>
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${overdue ? 'bg-red-100 text-red-600 font-medium' : 'bg-gray-100 text-gray-500'}`}>
                            {overdue ? '期限切れ' : formatDueDate(task.dueDate)}
                          </span>
                          <span className="text-xs text-gray-400">{task.assignee}</span>
                          {task.status === '対応中' && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">対応中</span>}
                          {task.status === '完了報告' && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">完了報告</span>}
                        </div>
                      </Link>
                    </>
                  ) : (
                    <>
                      {/* 完了履歴表示 */}
                      <Link to={`/tasks/${task.id}`} className="block">
                        {task.imageUrl && (
                          <img src={task.imageUrl} alt="" className="w-full h-32 object-cover rounded-lg mb-2" />
                        )}
                        <p className="text-sm font-semibold text-gray-500 truncate">{tr.title}</p>
                        <div className="mt-2 space-y-1">
                          {task.completedBy && (
                            <div className="flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              </span>
                              <span className="text-xs text-gray-600">完了: {task.completedBy.name}</span>
                              <span className="text-xs text-gray-400 ml-auto">
                                {new Date(task.completedBy.completedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          )}
                          {task.confirmedBy && (
                            <div className="flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              </span>
                              <span className="text-xs text-green-700">確認: {task.confirmedBy.name}</span>
                              <span className="text-xs text-gray-400 ml-auto">
                                {new Date(task.confirmedBy.confirmedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          )}
                        </div>
                      </Link>
                    </>
                  )}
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
