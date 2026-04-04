import { useState } from 'react';
import type { FormEvent } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  MEMO_CATEGORIES,
  MEMO_PRIORITIES,
  MEMO_SCOPES,
  type MemoCategory,
  type MemoPriority,
  type MemoScope,
} from '../types';

export default function MemoCreate() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [category, setCategory] = useState<MemoCategory>('引き継ぎ');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<MemoPriority>('今日中');
  const [scope, setScope] = useState<MemoScope>('全員');
  const [isImportant, setIsImportant] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('タイトルを入力してください');
      return;
    }
    setError('');
    setLoading(true);

    try {
      await addDoc(collection(db, 'memos'), {
        title: title.trim(),
        body: body.trim(),
        category,
        priority,
        scope,
        isImportant,
        isArchived: false,
        status: '未確認',
        confirmedBy: [],
        managerConfirmedBy: null,
        storeId: profile?.storeId,
        authorId: user?.uid,
        authorName: profile?.displayName || user?.email || '不明',
        createdAt: serverTimestamp(),
      });
      navigate('/memos');
    } catch (err) {
      console.error('Memo create error:', err);
      setError('メモの投稿に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const priorityColors: Record<MemoPriority, string> = {
    '至急': 'border-red-500 bg-red-50 text-red-700',
    '今日中': 'border-amber-500 bg-amber-50 text-amber-700',
    '明日対応': 'border-blue-500 bg-blue-50 text-blue-700',
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ヘッダー */}
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/memos" className="text-blue-500 text-sm">
            キャンセル
          </Link>
          <h1 className="text-base font-semibold text-gray-800">メモ作成</h1>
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

        {/* カテゴリ */}
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">カテゴリ</legend>
          <div className="flex flex-wrap gap-2">
            {MEMO_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                  category === c
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white text-gray-600 border-gray-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </fieldset>

        {/* タイトル */}
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
            タイトル
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
            placeholder="メモのタイトルを入力"
          />
        </div>

        {/* 本文 */}
        <div>
          <label htmlFor="body" className="block text-sm font-medium text-gray-700 mb-1">
            本文
          </label>
          <textarea
            id="body"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base resize-none"
            placeholder="詳細を入力（任意）"
          />
        </div>

        {/* 優先度 */}
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">優先度</legend>
          <div className="flex gap-2">
            {MEMO_PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`flex-1 py-2 text-sm rounded-lg border-2 font-medium transition-colors ${
                  priority === p
                    ? priorityColors[p]
                    : 'bg-white text-gray-500 border-gray-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </fieldset>

        {/* 公開範囲 */}
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">公開範囲</legend>
          <div className="flex gap-2">
            {MEMO_SCOPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                  scope === s
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white text-gray-600 border-gray-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>

        {/* 重要フラグ */}
        <div className="flex items-center justify-between bg-white rounded-lg border border-gray-200 px-4 py-3">
          <span className="text-sm font-medium text-gray-700">重要フラグ</span>
          <button
            type="button"
            role="switch"
            aria-checked={isImportant}
            onClick={() => setIsImportant(!isImportant)}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              isImportant ? 'bg-red-500' : 'bg-gray-300'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                isImportant ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 投稿ボタン */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base"
        >
          {loading ? '投稿中...' : 'メモを投稿'}
        </button>
      </form>
    </div>
  );
}
