import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Post, PostStatus, PostLabel } from '../types';
import { isVisibleScope } from '../lib/scope';
import { useTranslateList } from '../hooks/useTranslate';

const statusBadge: Record<PostStatus, string> = {
  '未確認': 'bg-gray-100 text-gray-600',
  '確認済み': 'bg-blue-100 text-blue-700',
  'タスク化済み': 'bg-purple-100 text-purple-700',
  '責任者確認済み': 'bg-green-100 text-green-700',
  '保留': 'bg-amber-100 text-amber-700',
};

const priorityBadge: Record<string, string> = {
  '至急': 'bg-red-100 text-red-700',
  '今日中': 'bg-amber-100 text-amber-700',
  '明日対応': 'bg-blue-100 text-blue-700',
};

const labelBadge: Record<PostLabel, string> = {
  '至急': 'bg-red-500 text-white',
  '重要': 'bg-amber-500 text-white',
  '共有': 'bg-blue-100 text-blue-700',
};

const LABEL_ORDER: Record<string, number> = { '至急': 0, '重要': 1, '共有': 2 };

export default function Posts() {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'active' | 'archived'>('active');

  useEffect(() => {
    if (!profile?.storeId) return;
    const storeId = profile.storeId;
    const q = query(collection(db, 'memos'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post));
      setLoading(false);
    }, () => {
      // インデックス未作成時のフォールバック
      const fallback = query(collection(db, 'memos'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post));
        setLoading(false);
      });
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const formatDate = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val) {
      const d = (val as { toDate: () => Date }).toDate();
      return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof val === 'string') return val;
    return '';
  };

  const uid = user?.uid ?? '';
  const myScope = profile?.scopeLabel;
  const isOwnerFlag = profile?.role === 'owner';
  const visiblePosts = posts.filter((p) => isVisibleScope(p.scope, myScope, isOwnerFlag));
  const activePosts = visiblePosts
    .filter((p) => !p.isArchived)
    .sort((a, b) => (LABEL_ORDER[a.label ?? '共有'] ?? 2) - (LABEL_ORDER[b.label ?? '共有'] ?? 2));
  const archivedPosts = visiblePosts.filter((p) => p.isArchived);
  const displayPosts = filter === 'active' ? activePosts : archivedPosts;

  // 表示対象の投稿を翻訳
  const translatedContents = useTranslateList(
    displayPosts.map((p) => ({ title: p.title ?? '', body: p.body ?? '' }))
  );

  const isUnconfirmed = (post: Post) =>
    !(post.confirmedBy ?? []).some((c) => c.uid === uid);

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-gray-900">共有</h1>
          <Link to="/posts/new"
            className="px-4 py-2 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 active:bg-blue-700 transition-colors shadow-sm">
            気づきを送る
          </Link>
        </div>
        <div className="max-w-lg mx-auto flex gap-2 mt-3">
          <button onClick={() => setFilter('active')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${filter === 'active' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
            対応中（{activePosts.length}）
          </button>
          <button onClick={() => setFilter('archived')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${filter === 'archived' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
            完了履歴（{archivedPosts.length}）
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : displayPosts.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">
            {filter === 'active' ? '投稿はまだありません' : '完了履歴はありません'}
          </p>
        ) : (
          <ul className="space-y-3">
            {displayPosts.map((post, idx) => {
              const unconfirmed = isUnconfirmed(post);
              const status: PostStatus = post.status ?? '未確認';
              const tr = translatedContents[idx] ?? { title: post.title, body: post.body };

              return (
                <li key={post.id}>
                  <Link to={`/memos/${post.id}`}
                    className={`block bg-white rounded-xl border px-4 py-3 active:bg-gray-50 transition-colors ${unconfirmed && filter === 'active' ? 'border-amber-300' : 'border-gray-200'}`}>
                    {/* 画像サムネイル */}
                    {post.imageUrls && post.imageUrls.length > 1 ? (
                      <div className="grid grid-cols-3 gap-1 mb-2">
                        {post.imageUrls.map((url, i) => (
                          <img key={i} src={url} alt="" className="w-full h-20 object-cover rounded-lg" />
                        ))}
                      </div>
                    ) : post.imageUrl ? (
                      <img src={post.imageUrl} alt="" className="w-full h-32 object-cover rounded-lg mb-2" />
                    ) : null}

                    {filter === 'active' ? (
                      <>
                        {/* タグ */}
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          {post.label && (
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${labelBadge[post.label] ?? 'bg-gray-100 text-gray-600'}`}>
                              {post.label}
                            </span>
                          )}
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${priorityBadge[post.priority] ?? 'bg-gray-100 text-gray-600'}`}>
                            {post.priority}
                          </span>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusBadge[status]}`}>
                            {status}
                          </span>
                          {unconfirmed && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500 text-white">要確認</span>
                          )}
                        </div>
                        {tr.title && (
                          <p className="text-sm font-semibold truncate text-gray-800">{tr.title}</p>
                        )}
                        {tr.body && (
                          <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{tr.body}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-xs text-gray-400">{post.authorName}</span>
                          <span className="text-xs text-gray-300">|</span>
                          <span className="text-xs text-gray-400">{formatDate(post.createdAt)}</span>
                          <span className="text-xs text-gray-400 ml-auto">{(post.confirmedBy ?? []).length}名確認</span>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* アーカイブ表示: 確認者・日時を表示 */}
                        {tr.title && (
                          <p className="text-sm font-semibold truncate text-gray-500">{tr.title}</p>
                        )}
                        {!tr.title && tr.body && (
                          <p className="text-sm text-gray-500 line-clamp-1">{tr.body}</p>
                        )}
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">投稿者:</span>
                            <span className="text-xs text-gray-600">{post.authorName}</span>
                            <span className="text-xs text-gray-400 ml-auto">{formatDate(post.createdAt)}</span>
                          </div>
                          {post.managerConfirmedBy && (
                            <div className="flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              </span>
                              <span className="text-xs text-green-700">確認: {post.managerConfirmedBy.name}</span>
                              <span className="text-xs text-gray-400 ml-auto">
                                {post.managerConfirmedBy.confirmedAt ? new Date(post.managerConfirmedBy.confirmedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </>
                    )}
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
