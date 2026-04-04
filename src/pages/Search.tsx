import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Post, Task } from '../types';

type Tab = 'all' | 'posts' | 'tasks';
type StatusFilter = 'all' | 'active' | 'archived';

export default function Search() {
  const { profile } = useAuth();
  const { canUsePro } = usePlan();
  const canUse = canUsePro;

  const [posts, setPosts] = useState<Post[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const [keyword, setKeyword] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const storeId = profile.storeId;

    const qPosts = query(collection(db, 'memos'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(qPosts, (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post));
      setLoading(false);
    }, () => {
      const fb = query(collection(db, 'memos'), where('storeId', '==', storeId));
      onSnapshot(fb, (snap) => { setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post)); setLoading(false); });
    });

    const qTasks = query(collection(db, 'tasks'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubTasks = onSnapshot(qTasks, (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task));
    }, () => {
      const fb = query(collection(db, 'tasks'), where('storeId', '==', storeId));
      onSnapshot(fb, (snap) => { setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task)); });
    });

    return () => { unsubPosts(); unsubTasks(); };
  }, [profile?.storeId, canUse]);

  const getDateStr = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val) {
      const d = (val as { toDate: () => Date }).toDate();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    if (typeof val === 'string') return val.split('T')[0];
    return '';
  };

  const formatDate = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val) {
      const d = (val as { toDate: () => Date }).toDate();
      return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof val === 'string') return val;
    return '';
  };

  const kw = keyword.trim().toLowerCase();

  const matchKeyword = (text: string) => !kw || text.toLowerCase().includes(kw);
  const matchDate = (dateStr: string) => {
    if (dateFrom && dateStr < dateFrom) return false;
    if (dateTo && dateStr > dateTo) return false;
    return true;
  };
  const matchStatus = (isArchived: boolean) => {
    if (statusFilter === 'active') return !isArchived;
    if (statusFilter === 'archived') return isArchived;
    return true;
  };

  const filteredPosts = (tab === 'tasks') ? [] : posts.filter((p) =>
    matchStatus(p.isArchived) &&
    matchDate(getDateStr(p.createdAt)) &&
    (matchKeyword(p.title || '') || matchKeyword(p.body || '') || matchKeyword(p.authorName || ''))
  );

  const filteredTasks = (tab === 'posts') ? [] : tasks.filter((t) =>
    matchStatus(t.isArchived) &&
    matchDate(getDateStr(t.createdAt)) &&
    (matchKeyword(t.title || '') || matchKeyword(t.description || '') || matchKeyword(t.authorName || ''))
  );

  const totalResults = filteredPosts.length + filteredTasks.length;

  // Pro未加入
  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">検索</h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">🔍</span>
            <p className="text-base font-bold text-purple-700">Pro機能</p>
            <p className="text-sm text-gray-500">過去の投稿やタスクを検索できます</p>
            <Link to="/plan" className="block w-full py-3 bg-purple-500 text-white font-bold rounded-xl hover:bg-purple-600 transition-colors text-sm">
              プランを確認する
            </Link>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
        <div className="max-w-lg mx-auto">
          <h1 className="text-xl font-extrabold text-gray-900 mb-3">検索<span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Pro</span></h1>
          {/* 検索バー */}
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white text-sm"
              placeholder="キーワードで検索"
            />
          </div>
          {/* タブ */}
          <div className="flex gap-2 mt-3">
            {([['all', 'すべて'], ['posts', '共有'], ['tasks', 'タスク']] as const).map(([v, l]) => (
              <button key={v} onClick={() => setTab(v)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${tab === v ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{l}</button>
            ))}
          </div>
          {/* 絞り込みトグル */}
          <button onClick={() => setShowFilters(!showFilters)} className="mt-2 text-xs text-blue-500 font-medium">
            {showFilters ? '絞り込みを閉じる ▲' : '絞り込み ▼'}
          </button>
          {showFilters && (
            <div className="mt-2 space-y-2 bg-gray-50 rounded-xl p-3">
              <div className="flex gap-2">
                {([['all', 'すべて'], ['active', '進行中'], ['archived', '完了済み']] as const).map(([v, l]) => (
                  <button key={v} onClick={() => setStatusFilter(v)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${statusFilter === v ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>{l}</button>
                ))}
              </div>
              <div className="flex gap-2 items-center">
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                  className="flex-1 px-2 py-1.5 text-xs border border-gray-200 rounded-lg" />
                <span className="text-xs text-gray-400">〜</span>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                  className="flex-1 px-2 py-1.5 text-xs border border-gray-200 rounded-lg" />
              </div>
              {(dateFrom || dateTo || statusFilter !== 'all') && (
                <button onClick={() => { setDateFrom(''); setDateTo(''); setStatusFilter('all'); }}
                  className="text-xs text-red-400">条件をリセット</button>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : (
          <>
            <p className="text-xs text-gray-400 mb-3">{totalResults}件の結果</p>

            {totalResults === 0 && (
              <p className="text-sm text-gray-400 py-8 text-center">該当する結果がありません</p>
            )}

            {/* 共有投稿の結果 */}
            {filteredPosts.length > 0 && (
              <div className="mb-4">
                {tab === 'all' && <p className="text-xs font-bold text-gray-500 mb-2">共有投稿</p>}
                <ul className="space-y-2">
                  {filteredPosts.slice(0, 50).map((post) => (
                    <li key={post.id}>
                      <Link to={`/memos/${post.id}`} className="block bg-white rounded-xl border border-gray-200 px-4 py-3 active:bg-gray-50">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${post.isArchived ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                            {post.isArchived ? '完了' : post.status ?? '未確認'}
                          </span>
                          {post.priority && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{post.priority}</span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-800 truncate">{post.title || post.body || '（内容なし）'}</p>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
                          <span>{post.authorName}</span>
                          <span>{formatDate(post.createdAt)}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* タスクの結果 */}
            {filteredTasks.length > 0 && (
              <div>
                {tab === 'all' && <p className="text-xs font-bold text-gray-500 mb-2">タスク</p>}
                <ul className="space-y-2">
                  {filteredTasks.slice(0, 50).map((task) => (
                    <li key={task.id}>
                      <Link to={`/tasks/${task.id}`} className="block bg-white rounded-xl border border-gray-200 px-4 py-3 active:bg-gray-50">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${task.isArchived ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                            {task.isArchived ? '完了' : task.status ?? '未着手'}
                          </span>
                          {task.priority && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{task.priority}</span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-800 truncate">{task.title}</p>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
                          {task.completedBy ? (
                            <span className="text-green-600">完了: {task.completedBy.name}</span>
                          ) : (
                            <span>{task.authorName}</span>
                          )}
                          <span>{formatDate(task.createdAt)}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
