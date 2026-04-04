import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Manual } from '../types';

export default function Manuals() {
  const { user, profile } = useAuth();
  const [manuals, setManuals] = useState<Manual[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const isHost = profile?.role === 'owner';

  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(
      collection(db, 'manuals'),
      where('storeId', '==', profile.storeId),
      orderBy('createdAt', 'desc'),
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      setManuals(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Manual));
      setLoading(false);
    }, () => {
      const fallback = query(collection(db, 'manuals'), where('storeId', '==', profile.storeId));
      onSnapshot(fallback, (snap) => {
        setManuals(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Manual));
        setLoading(false);
      });
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const handleTogglePin = async (manual: Manual) => {
    await updateDoc(doc(db, 'manuals', manual.id), { isPinned: !manual.isPinned });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDoc(doc(db, 'manuals', deleteTarget));
    setDeleteTarget(null);
  };

  const pinned = manuals.filter((m) => m.isPinned);
  const unpinned = manuals.filter((m) => !m.isPinned);
  const sorted = [...pinned, ...unpinned];

  const formatDate = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val) {
      const d = (val as { toDate: () => Date }).toDate();
      return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    }
    return '';
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-gray-900">マニュアル</h1>
          {isHost && (
            <Link
              to="/manuals/new"
              className="px-4 py-2 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 active:bg-blue-700 transition-colors shadow-sm"
            >
              追加する
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : sorted.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">マニュアルはまだありません</p>
        ) : (
          <ul className="space-y-3">
            {sorted.map((manual) => (
              <li key={manual.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <button
                  onClick={() => setExpandedId(expandedId === manual.id ? null : manual.id)}
                  className="w-full px-4 py-3 text-left active:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {manual.isPinned && (
                      <span className="text-xs font-bold text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">固定</span>
                    )}
                    <p className="text-sm font-semibold text-gray-800 flex-1 truncate">{manual.title}</p>
                    <span className="text-xs text-gray-400">{expandedId === manual.id ? '▲' : '▼'}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{formatDate(manual.createdAt)}</p>
                </button>

                {expandedId === manual.id && (
                  <div className="px-4 pb-4 border-t border-gray-100">
                    {manual.imageUrl && (
                      <img src={manual.imageUrl} alt="" className="w-full rounded-lg mt-3 max-h-52 object-cover" />
                    )}
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed mt-3">
                      {manual.body || '本文なし'}
                    </p>

                    {isHost && (
                      <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
                        <button
                          onClick={() => handleTogglePin(manual)}
                          className="flex-1 py-2 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50"
                        >
                          {manual.isPinned ? '固定を解除' : '上部に固定'}
                        </button>
                        <Link
                          to={`/manuals/${manual.id}/edit`}
                          className="flex-1 py-2 text-xs font-medium rounded-lg border border-blue-300 text-blue-600 hover:bg-blue-50 text-center"
                        >
                          編集
                        </Link>
                        <button
                          onClick={() => setDeleteTarget(manual.id)}
                          className="flex-1 py-2 text-xs font-medium rounded-lg border border-red-300 text-red-500 hover:bg-red-50"
                        >
                          削除
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* 削除確認 */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-6">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-base font-bold text-gray-900 mb-2">このマニュアルを削除しますか？</h3>
            <p className="text-sm text-gray-500 mb-5">削除すると元に戻せません。</p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-lg text-sm"
              >
                キャンセル
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 py-2.5 bg-red-500 text-white font-semibold rounded-lg text-sm"
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
