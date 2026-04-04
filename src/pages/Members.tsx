import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import type { UserProfile, Store } from '../types';
import { DEFAULT_LABELS as DEFAULTS } from '../types';
import { usePlan } from '../hooks/usePlan';

export default function Members() {
  const { user, profile } = useAuth();
  const { memberLimit } = usePlan();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [showToast, setShowToast] = useState('');
  const [expandedUid, setExpandedUid] = useState('');

  const isOwner = profile?.role === 'owner' || (store?.ownerId === user?.uid);
  const scopeLabels = store?.labels?.scopes?.length ? store.labels.scopes : DEFAULTS.scopes;
  const roleLabels = store?.labels?.roles?.length ? store.labels.roles : DEFAULTS.roles;

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) setStore({ id: snap.id, ...snap.data() } as Store);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'users'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
      setLoading(false);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const toast = (msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(''), 1500); };

  const handleUpdate = async (memberId: string, field: string, value: string) => {
    try {
      await updateDoc(doc(db, 'users', memberId), { [field]: value });
      toast('変更しました');
    } catch {
      toast('変更に失敗しました');
    }
  };

  const toggleExpand = (uid: string) => {
    if (!isOwner) return;
    setExpandedUid(expandedUid === uid ? '' : uid);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/" className="text-blue-500 text-sm">← ホーム</Link>
          <h1 className="text-base font-bold text-gray-900">メンバー</h1>
          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-400">
                {members.length}人が参加中（上限 {memberLimit}人）
                {isOwner && <span className="ml-2 text-blue-500">タップで設定</span>}
              </p>
              {isOwner && store && (
                <button
                  onClick={async () => {
                    const link = `https://tsunagu-app.web.app/join/${store.inviteCode}`;
                    await navigator.clipboard.writeText(link);
                    toast('招待リンクをコピーしました');
                  }}
                  className="text-xs text-blue-500 bg-blue-50 px-2.5 py-1 rounded-full font-medium"
                >
                  招待リンクをコピー
                </button>
              )}
            </div>
            <ul className="space-y-3">
              {members.map((m) => {
                const isExpanded = expandedUid === m.uid;
                return (
                  <li key={m.uid} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    {/* メンバー行（タップで展開） */}
                    <button
                      onClick={() => toggleExpand(m.uid)}
                      className={`w-full text-left px-4 py-3.5 flex items-center gap-3 ${isOwner ? 'active:bg-gray-50' : ''}`}
                    >
                      <span className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold shrink-0">
                        {(m.displayName || m.email || '?')[0]}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">
                          {m.displayName || m.email}
                          {store?.ownerId === m.uid && (
                            <span className="text-blue-500 font-medium ml-1">（ホスト）</span>
                          )}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {m.roleLabel && (
                            <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                              {m.roleLabel}
                            </span>
                          )}
                          {m.scopeLabel && (
                            <span className="text-[10px] font-medium text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">
                              {m.scopeLabel}
                            </span>
                          )}
                          {!m.roleLabel && !m.scopeLabel && (
                            <span className="text-[10px] text-gray-300">未設定</span>
                          )}
                        </div>
                      </div>
                      {isOwner && (
                        <span className="text-xs text-gray-300 shrink-0">{isExpanded ? '▲' : '▼'}</span>
                      )}
                    </button>

                    {/* ホスト展開パネル: 公開範囲 + 役職 */}
                    {isOwner && isExpanded && (
                      <div className="px-4 pb-4 space-y-4 border-t border-gray-100">
                        {/* 公開範囲 */}
                        <div className="pt-3">
                          <p className="text-xs text-gray-400 font-medium mb-2">公開範囲</p>
                          <div className="flex flex-wrap gap-1.5">
                            {scopeLabels.map((label) => (
                              <button key={label} onClick={() => handleUpdate(m.uid, 'scopeLabel', label)}
                                className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                                  m.scopeLabel === label
                                    ? 'bg-blue-500 text-white border-blue-500'
                                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                }`}>
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 役職 */}
                        <div>
                          <p className="text-xs text-gray-400 font-medium mb-2">役職</p>
                          <div className="flex flex-wrap gap-1.5">
                            {roleLabels.map((label) => (
                              <button key={label} onClick={() => handleUpdate(m.uid, 'roleLabel', label)}
                                className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                                  m.roleLabel === label
                                    ? 'bg-blue-500 text-white border-blue-500'
                                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                }`}>
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>

      {showToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">
          {showToast}
        </div>
      )}
    </div>
  );
}
