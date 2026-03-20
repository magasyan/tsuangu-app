import { useState, useEffect } from 'react';
import { signOut } from 'firebase/auth';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import BottomNav from '../components/BottomNav';
import type { Store } from '../types';

export default function Profile() {
  const { user, profile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    if (profile?.displayName) {
      setDisplayName(profile.displayName);
    }
  }, [profile?.displayName]);

  // 所属店舗をリアルタイム取得
  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) {
        setStore({ id: snap.id, ...snap.data() } as Store);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const handleSaveName = async () => {
    if (!user || !displayName.trim()) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Save name error:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-4">
        <h1 className="text-xl font-bold text-gray-800 max-w-lg mx-auto">プロフィール</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* メールアドレス */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <p className="text-xs text-gray-400 mb-1">メールアドレス</p>
          <p className="text-sm text-gray-800">{user?.email}</p>
        </section>

        {/* 表示名 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <label htmlFor="displayName" className="block text-xs text-gray-400 mb-1">
            表示名
          </label>
          <div className="flex gap-2">
            <input
              id="displayName"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              placeholder="名前を入力"
            />
            <button
              onClick={handleSaveName}
              disabled={saving || !displayName.trim()}
              className="px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors shrink-0"
            >
              {saving ? '...' : saved ? '保存済み' : '保存'}
            </button>
          </div>
        </section>

        {/* 所属店舗 */}
        {store && (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <p className="text-xs text-gray-400 mb-1">所属店舗</p>
            <p className="text-sm font-medium text-gray-800">{store.name}</p>
            <div className="mt-2 pt-2 border-t border-gray-100">
              <p className="text-xs text-gray-400 mb-0.5">招待コード</p>
              <p className="text-lg font-mono font-bold tracking-[0.2em] text-blue-600">
                {store.inviteCode}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                このコードを共有してメンバーを招待できます
              </p>
            </div>
          </section>
        )}

        {/* ログアウト */}
        <button
          onClick={handleLogout}
          className="w-full py-3 text-sm text-red-500 border border-red-300 rounded-2xl hover:bg-red-50 transition-colors"
        >
          ログアウト
        </button>
      </main>

      <BottomNav />
    </div>
  );
}
