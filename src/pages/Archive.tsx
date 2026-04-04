import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Post, Task } from '../types';

export default function Archive() {
  const { profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tab, setTab] = useState<'posts' | 'tasks'>('posts');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.storeId) return;
    const storeId = profile.storeId;

    const qPosts = query(collection(db, 'memos'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(qPosts, (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post).filter((p) => p.isArchived));
      setLoading(false);
    }, () => {
      const fallback = query(collection(db, 'memos'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post).filter((p) => p.isArchived));
        setLoading(false);
      });
    });

    const qTasks = query(collection(db, 'tasks'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubTasks = onSnapshot(qTasks, (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task).filter((t) => t.isArchived));
    }, () => {
      const fallback = query(collection(db, 'tasks'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task).filter((t) => t.isArchived));
      });
    });

    return () => { unsubPosts(); unsubTasks(); };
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

  const formatTs = (ts: string) => {
    if (!ts) return '';
    return new Date(ts).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/" className="text-blue-500 text-sm">← ホーム</Link>
          <h1 className="text-base font-bold text-gray-900">完了済み一覧</h1>
          <div className="w-16" />
        </div>
        <div className="max-w-lg mx-auto flex gap-2 mt-3">
          <button onClick={() => setTab('posts')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${tab === 'posts' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
            共有（{posts.length}）
          </button>
          <button onClick={() => setTab('tasks')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${tab === 'tasks' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
            タスク（{tasks.length}）
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : tab === 'posts' ? (
          posts.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">完了済みの共有はありません</p>
          ) : (
            <ul className="space-y-3">
              {posts.map((post) => (
                <li key={post.id}>
                  <Link to={`/memos/${post.id}`} className="block bg-white rounded-xl border border-gray-200 px-4 py-3 active:bg-gray-50">
                    {post.imageUrl && (
                      <img src={post.imageUrl} alt="" className="w-full h-28 object-cover rounded-lg mb-2" />
                    )}
                    {post.title && <p className="text-sm font-medium text-gray-500 truncate">{post.title}</p>}
                    {!post.title && post.body && <p className="text-sm text-gray-500 line-clamp-1">{post.body}</p>}
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span>投稿: {post.authorName}</span>
                        <span className="ml-auto">{formatDate(post.createdAt)}</span>
                      </div>
                      {post.managerConfirmedBy && (
                        <div className="flex items-center gap-1.5 text-xs text-green-600">
                          <span className="w-3.5 h-3.5 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                            <svg className="w-2 h-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                          <span>確認: {post.managerConfirmedBy.name}</span>
                          <span className="ml-auto text-gray-400">{formatTs(post.managerConfirmedBy.confirmedAt)}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : (
          tasks.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">完了済みのタスクはありません</p>
          ) : (
            <ul className="space-y-3">
              {tasks.map((task) => (
                <li key={task.id}>
                  <Link to={`/tasks/${task.id}`} className="block bg-white rounded-xl border border-gray-200 px-4 py-3 active:bg-gray-50">
                    {task.imageUrl && (
                      <img src={task.imageUrl} alt="" className="w-full h-28 object-cover rounded-lg mb-2" />
                    )}
                    <p className="text-sm font-medium text-gray-500 truncate">{task.title}</p>
                    <div className="mt-2 space-y-1">
                      {task.completedBy && (
                        <div className="flex items-center gap-1.5 text-xs text-blue-600">
                          <span className="w-3.5 h-3.5 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                            <svg className="w-2 h-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                          <span>完了: {task.completedBy.name}</span>
                          <span className="ml-auto text-gray-400">{formatTs(task.completedBy.completedAt)}</span>
                        </div>
                      )}
                      {task.confirmedBy && (
                        <div className="flex items-center gap-1.5 text-xs text-green-600">
                          <span className="w-3.5 h-3.5 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                            <svg className="w-2 h-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                          <span>確認: {task.confirmedBy.name}</span>
                          <span className="ml-auto text-gray-400">{formatTs(task.confirmedBy.confirmedAt)}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )
        )}
      </main>

      <BottomNav />
    </div>
  );
}
