import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { TASK_PRIORITIES, type TaskPriority } from '../types';

const priorityConfig: Record<TaskPriority, { emoji: string; active: string }> = {
  '至急':   { emoji: '🔴', active: 'border-red-500 bg-red-50 text-red-700' },
  '今日中': { emoji: '🟡', active: 'border-amber-500 bg-amber-50 text-amber-700' },
  '後でOK': { emoji: '🔵', active: 'border-blue-500 bg-blue-50 text-blue-700' },
};

import { usePlan } from '../hooks/usePlan';

export default function TaskEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isRestricted } = usePlan();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('今日中');
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState('全員');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    getDoc(doc(db, 'tasks', id)).then((snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      setTitle(d.title ?? '');
      setDescription(d.description ?? '');
      setPriority(d.priority ?? '今日中');
      setDueDate(d.dueDate ?? '');
      setAssignee(d.assignee ?? '全員');
      setLoading(false);
    });
  }, [id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !id) {
      setError('タスク名を入力してください');
      return;
    }
    setError('');
    setSaving(true);

    try {
      await updateDoc(doc(db, 'tasks', id), {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate,
        assignee,
        updatedAt: serverTimestamp(),
      });
      navigate(`/tasks/${id}`);
    } catch (err) {
      console.error('Task update error:', err);
      setError('タスクの更新に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-400 text-sm">読み込み中...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to={`/tasks/${id}`} className="text-blue-500 text-sm">キャンセル</Link>
          <h1 className="text-base font-semibold text-gray-800">タスクを編集</h1>
          <div className="w-16" />
        </div>
      </header>

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-4 py-4 space-y-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">タスク名</label>
          <input id="title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base" />
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">補足説明</label>
          <textarea id="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base resize-none" />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">優先度</legend>
          <div className="flex gap-2">
            {TASK_PRIORITIES.map((p) => {
              const cfg = priorityConfig[p];
              return (
                <button key={p} type="button" onClick={() => setPriority(p)}
                  className={`flex-1 py-2.5 text-sm rounded-lg border-2 font-medium transition-colors flex items-center justify-center gap-1.5 ${priority === p ? cfg.active : 'bg-white text-gray-500 border-gray-200'}`}>
                  <span>{cfg.emoji}</span><span>{p}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="dueDate" className="block text-sm font-medium text-gray-700 mb-1">期限</label>
          <input id="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base" />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">担当者</legend>
          <div className="flex gap-2">
            {['全員', '自分'].map((a) => (
              <button key={a} type="button" onClick={() => setAssignee(a)}
                className={`flex-1 py-2.5 text-sm rounded-lg border transition-colors ${assignee === a ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-300'}`}>
                {a}
              </button>
            ))}
          </div>
        </fieldset>

        {isRestricted ? (
          <Link to="/plan" className="block w-full py-3 bg-gray-300 text-white font-bold rounded-xl text-center text-base">
            プランを選択すると編集できます
          </Link>
        ) : (
          <button type="submit" disabled={saving}
            className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base">
            {saving ? '保存中...' : '変更を保存'}
          </button>
        )}
      </form>
    </div>
  );
}
