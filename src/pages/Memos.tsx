import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Memo, MemoPriority, MemoStatus } from '../types';

const statusBadge: Record<MemoStatus, string> = {
  '未確認': 'bg-gray-100 text-gray-600',
  '確認済み': 'bg-blue-100 text-blue-700',
  'タスク化済み': 'bg-purple-100 text-purple-700',
  '責任者確認済み': 'bg-green-100 text-green-700',
  '保留': 'bg-amber-100 text-amber-700',
};

export default function Memos() {
  const { user, profile } = useAuth();
  const [memos, setMemos] = useState<Memo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'active' | 'archived'>('active');

  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'memos'), where('storeId', '==', profile.storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Memo[];
      setMemos(data);
      setLoading(false);
    });
    return unsubscribe;
  }, [profile?.storeId]);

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

  const uid = user?.uid ?? '';
  const activeMemos = memos.filter((m) => !m.isArchived);
  const archivedMemos = memos.filter((m) => m.isArchived);
  const displayMemos = filter === 'active' ? activeMemos : archivedMemos;

  // 自分が未確認かチェック
  const isUnconfirmed = (memo: Memo) =>
    !(memo.confirmedBy ?? []).some((c) => c.uid === uid);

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
            対応中（{activeMemos.length}）
          </button>
          <button
            onClick={() => setFilter('archived')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filter === 'archived'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            保管済み（{archivedMemos.length}）
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : displayMemos.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">
            {filter === 'active' ? 'メモはまだありません' : '保管済みのメモはありません'}
          </p>
        ) : (
          <ul className="space-y-3">
            {displayMemos.map((memo) => {
              const unconfirmed = isUnconfirmed(memo);
              const status: MemoStatus = memo.status ?? '未確認';

              return (
                <li key={memo.id}>
                  <Link
                    to={`/memos/${memo.id}`}
                    className={`block bg-white rounded-xl border px-4 py-3 active:bg-gray-50 transition-colors ${
                      unconfirmed && filter === 'active' ? 'border-amber-300' : 'border-gray-200'
                    }`}
                  >
                    {/* 上段: カテゴリ + 優先度 + ステータス */}
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${(memo.category && categoryStyle[memo.category]) ?? 'bg-gray-100 text-gray-600'}`}>
                        {memo.category ?? ''}
                      </span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${priorityStyle[memo.priority] ?? 'bg-gray-100 text-gray-600'}`}>
                        {memo.priority}
                      </span>
                      {memo.isImportant && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-500 text-white">
                          重要
                        </span>
                      )}
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusBadge[status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {status}
                      </span>
                      {unconfirmed && filter === 'active' && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500 text-white">
                          要確認
                        </span>
                      )}
                    </div>

                    {/* タイトル */}
                    <p className={`text-sm font-semibold truncate ${filter === 'archived' ? 'text-gray-400' : 'text-gray-800'}`}>
                      {memo.title}
                    </p>

                    {/* 下段: 投稿者 + 日時 + 確認人数 */}
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-xs text-gray-400">{memo.authorName}</span>
                      <span className="text-xs text-gray-300">|</span>
                      <span className="text-xs text-gray-400">{formatDate(memo.createdAt)}</span>
                      <span className="text-xs text-gray-400 ml-auto">
                        {(memo.confirmedBy ?? []).length}名確認
                      </span>
                    </div>
                  </Link>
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
