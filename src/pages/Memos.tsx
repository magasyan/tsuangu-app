import { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Memo, MemoPriority } from '../types';

export default function Memos() {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'memos'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Memo[];
      setMemos(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const priorityStyle: Record<MemoPriority, string> = {
    '至急': 'bg-red-100 text-red-700',
    '今日中': 'bg-amber-100 text-amber-700',
    '明日対応': 'bg-blue-100 text-blue-700',
  };

  const categoryStyle: Record<string, string> = {
    '引き継ぎ': 'bg-purple-100 text-purple-700',
    '売り切れ': 'bg-rose-100 text-rose-700',
    '発注': 'bg-green-100 text-green-700',
    '仕込み': 'bg-orange-100 text-orange-700',
    '注意': 'bg-yellow-100 text-yellow-700',
    '改善': 'bg-teal-100 text-teal-700',
  };

  const formatDate = (createdAt: unknown): string => {
    if (!createdAt) return '';
    if (typeof createdAt === 'object' && createdAt !== null && 'toDate' in createdAt) {
      const d = (createdAt as { toDate: () => Date }).toDate();
      return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof createdAt === 'string') return createdAt;
    return '';
  };

  // アーカイブ済みを除外
  const visibleMemos = memos.filter((m) => !m.isArchived);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">メモ</h1>
          <Link
            to="/memos/new"
            className="px-4 py-1.5 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
          >
            + 新規作成
          </Link>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : visibleMemos.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">メモはまだありません</p>
        ) : (
          <ul className="space-y-3">
            {visibleMemos.map((memo) => (
              <li key={memo.id}>
                <Link
                  to={`/memos/${memo.id}`}
                  className="block bg-white rounded-xl border border-gray-200 px-4 py-3 active:bg-gray-50 transition-colors"
                >
                  {/* 上段: カテゴリ + 優先度 */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        categoryStyle[memo.category] ?? 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {memo.category}
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        priorityStyle[memo.priority] ?? 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {memo.priority}
                    </span>
                    {memo.isImportant && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-500 text-white">
                        重要
                      </span>
                    )}
                  </div>

                  {/* タイトル */}
                  <p className="text-sm font-semibold text-gray-800 truncate">
                    {memo.title}
                  </p>

                  {/* 下段: 投稿者 + 日時 */}
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xs text-gray-400">{memo.authorName}</span>
                    <span className="text-xs text-gray-300">|</span>
                    <span className="text-xs text-gray-400">
                      {formatDate(memo.createdAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
