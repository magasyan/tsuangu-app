import { useState, useEffect } from 'react';
import { signOut, deleteUser } from 'firebase/auth';
import { doc, updateDoc, onSnapshot, arrayRemove, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Store } from '../types';
import { usePlan } from '../hooks/usePlan';
import { LANGUAGES } from '../lib/i18n';

export default function Profile() {
  const { user, profile } = useAuth();
  const { canUsePro } = usePlan();
  const canUseLang = canUsePro;
  const [displayName, setDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [storeName, setStoreName] = useState('');
  const [savingStoreName, setSavingStoreName] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [leaveInput, setLeaveInput] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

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
        const s = { id: snap.id, ...snap.data() } as Store;
        setStore(s);
        setStoreName(s.name ?? '');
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

  const handleCopyInvite = async () => {
    if (!store) return;
    const link = `https://tsunagu-app.web.app/join/${store.inviteCode}`;
    const text = `店つなぎに招待します！\n\n▼ 下のリンクをタップして参加\n${link}`;
    await navigator.clipboard.writeText(text);
    showToastMsg('コピーしました！');
  };

  const [toastMessage, setToastMessage] = useState('');

  const showToastMsg = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  const handleSaveStoreName = async () => {
    if (!store || !storeName.trim()) return;
    setSavingStoreName(true);
    try {
      await updateDoc(doc(db, 'stores', store.id), { name: storeName.trim() });
      showToastMsg('店舗名を変更しました');
    } catch (err) {
      console.error('Save store name error:', err);
      showToastMsg('変更に失敗しました');
    } finally {
      setSavingStoreName(false);
    }
  };

  const isOwner = profile?.role === 'owner' || (store?.ownerId === user?.uid);

  const handleLeaveStore = async () => {
    if (!store || !user || leaveInput !== store.name) return;
    setLeaving(true);
    try {
      // メンバーリストから自分を除外
      await updateDoc(doc(db, 'stores', store.id), {
        memberIds: arrayRemove(user.uid),
      });
      // 自分の storeId をクリア
      await updateDoc(doc(db, 'users', user.uid), {
        storeId: '',
        role: 'staff',
      });
      navigate('/store-setup');
    } catch (err) {
      console.error('Leave store error:', err);
      showToastMsg('退店に失敗しました');
    } finally {
      setLeaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== '削除します' || !user) return;
    setDeleting(true);
    try {
      // 店舗から抜ける
      if (store) {
        await updateDoc(doc(db, 'stores', store.id), { memberIds: arrayRemove(user.uid) });
      }
      // ユーザードキュメント削除
      await deleteDoc(doc(db, 'users', user.uid));
      // Firebase Auth アカウント削除
      await deleteUser(user);
    } catch (err) {
      console.error('Delete account error:', err);
      showToastMsg('アカウント削除に失敗しました。再ログイン後にお試しください。');
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="bg-white px-4 pt-12 pb-4">
        <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">マイページ</h1>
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

        {/* 表示言語（Pro/トライアル） */}
        {canUseLang ? (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <p className="text-xs text-gray-400 mb-2">表示言語 <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">Pro</span></p>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={async () => {
                    if (!user) return;
                    await updateDoc(doc(db, 'users', user.uid), { lang: l.code });
                    showToastMsg(`${l.native} に変更しました`);
                  }}
                  className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                    (profile?.lang || 'ja') === l.code
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400 mb-0.5">表示言語</p>
                <p className="text-xs text-gray-500">多言語対応はProプランで利用可能</p>
              </div>
              <Link to="/plan" className="text-xs text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full font-medium">Pro</Link>
            </div>
          </section>
        )}

        {/* 所属店舗 */}
        {store && (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <p className="text-xs text-gray-400 mb-1">所属店舗</p>
            {isOwner ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
                <button
                  onClick={handleSaveStoreName}
                  disabled={savingStoreName || !storeName.trim() || storeName.trim() === store.name}
                  className="px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors shrink-0"
                >
                  {savingStoreName ? '...' : '変更'}
                </button>
              </div>
            ) : (
              <p className="text-sm font-medium text-gray-800">{store.name}</p>
            )}
            <div className="mt-2 pt-2 border-t border-gray-100">
              <p className="text-xs text-gray-400 mb-0.5">招待リンク</p>
              <p className="text-xs text-blue-500 break-all mt-1">
                https://tsunagu-app.web.app/join/{store.inviteCode}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                リンクを送るだけでワンタップで参加できます
              </p>
              <button
                onClick={handleCopyInvite}
                className="w-full mt-3 py-2.5 bg-blue-500 text-white text-sm font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors"
              >
                招待リンクをコピー
              </button>
            </div>
          </section>
        )}

        {/* ラベル・メンバー管理は店舗管理に統合 */}

        {/* 店舗管理（ホストのみ） */}
        {isOwner && (
          <Link
            to="/store-settings"
            className="block w-full py-3 text-sm text-gray-600 bg-white border border-gray-300 rounded-2xl hover:bg-gray-50 transition-colors text-center font-medium"
          >
            店舗管理
          </Link>
        )}

        {/* 店舗を抜ける */}
        {store && (
          <section>
            {!showLeave ? (
              <button
                onClick={() => setShowLeave(true)}
                className="w-full py-3 text-sm text-gray-500 border border-gray-300 rounded-2xl hover:bg-gray-50 transition-colors"
              >
                店舗を抜ける
              </button>
            ) : (
              <div className="bg-white rounded-2xl border border-red-200 p-4 space-y-3">
                <p className="text-sm text-red-600 font-medium">本当に店舗を抜けますか？</p>
                {isOwner && (
                  <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">
                    あなたはホストです。抜けるとホスト不在になります。先に「店舗管理」からホストを引き継ぐことをおすすめします。
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  確認のため店舗名「<span className="font-bold">{store.name}</span>」を入力してください
                </p>
                <input
                  type="text"
                  value={leaveInput}
                  onChange={(e) => setLeaveInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500 text-base"
                  placeholder="店舗名を入力"
                />
                <div className="flex gap-2">
                  <button onClick={() => { setShowLeave(false); setLeaveInput(''); }}
                    className="flex-1 py-2.5 text-sm text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                    キャンセル
                  </button>
                  <button onClick={handleLeaveStore} disabled={leaveInput !== store.name || leaving}
                    className="flex-1 py-2.5 text-sm bg-red-500 text-white font-semibold rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors">
                    {leaving ? '処理中...' : '抜ける'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ログアウト */}
        <button
          onClick={handleLogout}
          className="w-full py-3 text-sm text-red-500 border border-red-300 rounded-2xl hover:bg-red-50 transition-colors"
        >
          ログアウト
        </button>

        {/* 利用規約・プライバシーポリシー */}
        <div className="flex justify-center gap-4 text-xs text-gray-400">
          <Link to="/terms" className="underline">利用規約</Link>
          <Link to="/privacy" className="underline">プライバシーポリシー</Link>
        </div>

        {/* アカウント削除 */}
        <section className="pt-4">
          {!showDeleteAccount ? (
            <button onClick={() => setShowDeleteAccount(true)}
              className="w-full py-2 text-xs text-gray-400 hover:text-red-400 transition-colors">
              アカウントを削除する
            </button>
          ) : (
            <div className="bg-white rounded-2xl border border-red-200 p-4 space-y-3">
              <p className="text-sm text-red-600 font-bold">アカウントを完全に削除しますか？</p>
              <div className="bg-red-50 rounded-xl px-3 py-2 space-y-1">
                <p className="text-xs text-red-700 font-medium">この操作は取り消せません</p>
                <p className="text-xs text-red-600">アカウント・プロフィール情報が完全に削除されます。店舗データは残ります。</p>
              </div>
              <p className="text-xs text-gray-500">
                確認のため「<span className="font-bold">削除します</span>」と入力してください
              </p>
              <input type="text" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500 text-base"
                placeholder="削除します" />
              <div className="flex gap-2">
                <button onClick={() => { setShowDeleteAccount(false); setDeleteConfirm(''); }}
                  className="flex-1 py-2.5 text-sm text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                  キャンセル
                </button>
                <button onClick={handleDeleteAccount} disabled={deleteConfirm !== '削除します' || deleting}
                  className="flex-1 py-2.5 text-sm bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors">
                  {deleting ? '処理中...' : '削除する'}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      <BottomNav />

      {/* トースト通知 */}
      {showToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
