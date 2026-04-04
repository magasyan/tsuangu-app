import { useState } from 'react';
import type { FormEvent } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { TASK_PRIORITIES, type TaskPriority } from '../types';
import { getLocalDate } from '../lib/date';
import { usePlan } from '../hooks/usePlan';
import { containsBannedWord } from '../lib/contentFilter';

const priorityConfig: Record<TaskPriority, { emoji: string; active: string }> = {
  '至急':   { emoji: '🔴', active: 'border-red-500 bg-red-50 text-red-700' },
  '今日中': { emoji: '🟡', active: 'border-amber-500 bg-amber-50 text-amber-700' },
  '後でOK': { emoji: '🔵', active: 'border-blue-500 bg-blue-50 text-blue-700' },
};

export default function TaskCreate() {
  const { user, profile } = useAuth();
  const { isRestricted } = usePlan();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('今日中');
  const [dueDate, setDueDate] = useState(getLocalDate());
  const [assignee, setAssignee] = useState('全員');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('タスク名を入力してください');
      return;
    }
    if (containsBannedWord(`${title} ${description}`)) {
      setError('不適切な表現が含まれています。内容を見直してください。');
      return;
    }
    setError('');
    setLoading(true);

    try {
      await addDoc(collection(db, 'tasks'), {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate,
        assignee,
        scope: '全員',
        status: '未着手',
        isDone: false,
        isArchived: false,
        completedBy: null,
        confirmedBy: null,
        storeId: profile?.storeId,
        authorId: user?.uid,
        authorName: profile?.displayName || user?.email || '不明',
        createdAt: serverTimestamp(),
      });
      navigate('/tasks');
    } catch (err) {
      console.error('Task create error:', err);
      setError('タスクの作成に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ヘッダー */}
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/tasks" className="text-blue-500 text-sm">
            キャンセル
          </Link>
          <h1 className="text-base font-semibold text-gray-800">タスク作成</h1>
          <div className="w-16" />
        </div>
      </header>

      {/* フォーム */}
      <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-4 py-4 space-y-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        {/* タスク名 */}
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
            タスク名
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
            placeholder="タスク名を入力"
          />
        </div>

        {/* 補足説明 */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
            補足説明
          </label>
          <textarea
            id="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base resize-none"
            placeholder="詳細や注意点など（任意）"
          />
        </div>

        {/* 優先度 */}
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">優先度</legend>
          <div className="flex gap-2">
            {TASK_PRIORITIES.map((p) => {
              const cfg = priorityConfig[p];
              const isActive = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-2.5 text-sm rounded-lg border-2 font-medium transition-colors flex items-center justify-center gap-1.5 ${
                    isActive ? cfg.active : 'bg-white text-gray-500 border-gray-200'
                  }`}
                >
                  <span>{cfg.emoji}</span>
                  <span>{p}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 期限 */}
        <div>
          <label htmlFor="dueDate" className="block text-sm font-medium text-gray-700 mb-1">
            期限
          </label>
          <input
            id="dueDate"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          />
        </div>

        {/* 担当者 */}
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">担当者</legend>
          <div className="flex gap-2">
            {['全員', '自分'].map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAssignee(a)}
                className={`flex-1 py-2.5 text-sm rounded-lg border transition-colors ${
                  assignee === a
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white text-gray-600 border-gray-300'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </fieldset>

        {/* 投稿ボタン */}
        {isRestricted ? (
          <Link to="/plan" className="block w-full py-3 bg-gray-300 text-white font-semibold rounded-lg text-center text-base">
            プランを選択するとタスクを作成できます
          </Link>
        ) : (
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base">
            {loading ? '作成中...' : 'タスクを作成'}
          </button>
        )}
      </form>
    </div>
  );
}
