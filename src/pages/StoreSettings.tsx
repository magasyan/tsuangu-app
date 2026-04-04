import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { useNavigate, Link } from 'react-router-dom';
import type { UserProfile, Store } from '../types';
import { DEFAULT_LABELS } from '../types';

type Mode = 'menu' | 'labels' | 'scope' | 'roleAssign' | 'transfer' | 'delete';

export default function StoreSettings() {
  const { user, profile } = useAuth();
  const { canUsePro } = usePlan();
  const navigate = useNavigate();
  const [store, setStore] = useState<Store | null>(null);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [mode, setMode] = useState<Mode>('menu');
  const [selectedMember, setSelectedMember] = useState('');
  const [deleteInput, setDeleteInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showToast, setShowToast] = useState('');

  // ラベル編集用 state
  const [editScopes, setEditScopes] = useState<string[]>([]);
  const [editRoles, setEditRoles] = useState<string[]>([]);

  const uid = user?.uid ?? '';
  const isOwner = profile?.role === 'owner' || (store?.ownerId === user?.uid);
  const canExpand = canUsePro;
  const maxLabels = canExpand ? 8 : 3;

  const scopeLabels = store?.labels?.scopes?.length ? store.labels.scopes : DEFAULT_LABELS.scopes;
  const roleLabels = store?.labels?.roles?.length ? store.labels.roles : DEFAULT_LABELS.roles;

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) {
        const s = { id: snap.id, ...snap.data() } as Store;
        setStore(s);
        setEditScopes(s.labels?.scopes?.length ? s.labels.scopes : DEFAULT_LABELS.scopes);
        setEditRoles(s.labels?.roles?.length ? s.labels.roles : DEFAULT_LABELS.roles);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'users'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const toast = (msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(''), 2500); };

  // ラベル保存
  const handleSaveLabels = async () => {
    if (!store) return;
    setLoading(true);
    try {
      const scopes = editScopes.filter((l) => l.trim());
      const roles = editRoles.filter((l) => l.trim());
      if (scopes.length === 0 || roles.length === 0) { toast('ラベルを1つ以上入力してください'); setLoading(false); return; }
      await updateDoc(doc(db, 'stores', store.id), { labels: { scopes, roles } });
      toast('ラベルを保存しました');
      setMode('menu');
    } catch { toast('保存に失敗しました'); }
    finally { setLoading(false); }
  };

  // メンバーの公開範囲・役職変更
  const handleMemberUpdate = async (memberId: string, field: string, value: string) => {
    try {
      await updateDoc(doc(db, 'users', memberId), { [field]: value });
      toast('変更しました');
    } catch { toast('変更に失敗しました'); }
  };

  // ホスト引き継ぎ
  const handleTransfer = async () => {
    if (!store || !selectedMember || selectedMember === uid) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', selectedMember), { role: 'owner' });
      await updateDoc(doc(db, 'users', uid), { role: 'staff' });
      await updateDoc(doc(db, 'stores', store.id), { ownerId: selectedMember });
      toast('ホストを引き継ぎました');
      setTimeout(() => navigate('/profile'), 1500);
    } catch { toast('引き継ぎに失敗しました'); }
    finally { setLoading(false); }
  };

  // 店舗削除
  const handleDelete = async () => {
    if (!store || deleteInput !== store.name) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'stores', store.id), { isDeleted: true, deletedAt: new Date().toISOString() });
      for (const m of members) { await updateDoc(doc(db, 'users', m.uid), { storeId: '', role: 'staff' }); }
      navigate('/store-setup');
    } catch { toast('削除に失敗しました'); }
    finally { setLoading(false); }
  };

  if (!store) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><p className="text-gray-400 text-sm">読み込み中...</p></div>;
  if (!isOwner) return <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4"><p className="text-gray-400 text-sm">この画面はホストのみ利用できます</p><Link to="/profile" className="text-blue-500 text-sm">戻る</Link></div>;

  const otherMembers = members.filter((m) => m.uid !== uid);

  const LabelEditor = ({ title, labels, setLabels, max }: { title: string; labels: string[]; setLabels: (v: string[]) => void; max: number }) => (
    <div>
      <p className="text-xs text-gray-500 font-medium mb-2">{title}</p>
      <div className="space-y-2">
        {labels.map((label, i) => (
          <div key={i} className="flex gap-2">
            <input type="text" value={label} onChange={(e) => { const n = [...labels]; n[i] = e.target.value; setLabels(n); }}
              className="flex-1 px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm" placeholder={`ラベル${i + 1}`} />
            {labels.length > 1 && (
              <button onClick={() => setLabels(labels.filter((_, j) => j !== i))} className="text-xs text-red-400 px-2">削除</button>
            )}
          </div>
        ))}
      </div>
      {labels.length < max ? (
        <button onClick={() => setLabels([...labels, ''])} className="mt-2 w-full py-2 text-xs text-blue-500 border border-blue-200 rounded-xl hover:bg-blue-50 transition-colors">+ 追加</button>
      ) : !canExpand ? (
        <Link to="/plan" className="block mt-2 w-full py-2 text-xs text-purple-600 bg-purple-50 border border-purple-200 rounded-xl text-center">Proプランでさらに追加可能 →</Link>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/profile" className="text-blue-500 text-sm">← マイページ</Link>
          <h1 className="text-base font-bold text-gray-900">店舗管理</h1>
          <div className="w-20" />
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* メニュー */}
        {mode === 'menu' && (
          <>
            <section className="bg-white rounded-2xl shadow-sm p-4">
              <p className="text-xs text-gray-400 mb-1">店舗名</p>
              <p className="text-sm font-bold text-gray-900">{store.name}</p>
              <p className="text-xs text-gray-400 mt-2">メンバー {members.length}人</p>
            </section>

            <button onClick={() => setMode('labels')} className="w-full py-3 bg-white text-gray-700 font-semibold rounded-2xl border border-gray-200 hover:bg-gray-50 transition-colors text-sm">
              ラベル管理（公開範囲・役職）
            </button>
            <button onClick={() => setMode('scope')} className="w-full py-3 bg-white text-gray-700 font-semibold rounded-2xl border border-gray-200 hover:bg-gray-50 transition-colors text-sm">
              メンバーの公開範囲を設定
            </button>
            <button onClick={() => setMode('roleAssign')} className="w-full py-3 bg-white text-gray-700 font-semibold rounded-2xl border border-gray-200 hover:bg-gray-50 transition-colors text-sm">
              メンバーの役職を設定
            </button>
            <button onClick={() => setMode('transfer')} className="w-full py-3 bg-white text-gray-700 font-semibold rounded-2xl border border-gray-200 hover:bg-gray-50 transition-colors text-sm">
              ホストを引き継ぐ
            </button>
            <button onClick={() => setMode('delete')} className="w-full py-3 bg-white text-red-500 font-semibold rounded-2xl border border-red-200 hover:bg-red-50 transition-colors text-sm">
              店舗を削除する
            </button>
          </>
        )}

        {/* ラベル管理 */}
        {mode === 'labels' && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">ラベル管理</h2>
              <button onClick={() => setMode('menu')} className="text-blue-500 text-sm">戻る</button>
            </div>
            {!canExpand && (
              <div className="bg-purple-50 rounded-xl px-4 py-3">
                <p className="text-xs text-purple-700">通常版では各{maxLabels}つまで。Proプランで最大8つまで追加できます。</p>
              </div>
            )}
            <div className="bg-white rounded-2xl shadow-sm p-5 space-y-5">
              <LabelEditor title="公開範囲ラベル" labels={editScopes} setLabels={setEditScopes} max={maxLabels} />
              <div className="border-t border-gray-100" />
              <LabelEditor title="役職ラベル" labels={editRoles} setLabels={setEditRoles} max={maxLabels} />
            </div>
            <button onClick={handleSaveLabels} disabled={loading}
              className="w-full py-3 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm">
              {loading ? '保存中...' : 'ラベルを保存'}
            </button>
          </section>
        )}

        {/* 公開範囲設定 */}
        {mode === 'scope' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">公開範囲の設定</h2>
              <button onClick={() => setMode('menu')} className="text-blue-500 text-sm">戻る</button>
            </div>
            <div className="bg-blue-50 rounded-xl px-4 py-3">
              <p className="text-xs text-blue-700">メンバーをグループに割り当てると、そのグループ宛の投稿だけが表示されます。</p>
            </div>
            <ul className="space-y-3">
              {members.map((m) => (
                <li key={m.uid} className="bg-white rounded-2xl shadow-sm p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold shrink-0">{(m.displayName || m.email || '?')[0]}</span>
                    <div>
                      <p className="text-sm font-bold text-gray-900">{m.displayName || m.email}{store.ownerId === m.uid && <span className="text-blue-500 ml-1">（ホスト）</span>}</p>
                      <p className="text-xs text-gray-400">現在: {m.scopeLabel || '未設定'}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {scopeLabels.map((label) => (
                      <button key={label} onClick={() => handleMemberUpdate(m.uid, 'scopeLabel', label)}
                        className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${m.scopeLabel === label ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>{label}</button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 役職設定 */}
        {mode === 'roleAssign' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">役職の設定</h2>
              <button onClick={() => setMode('menu')} className="text-blue-500 text-sm">戻る</button>
            </div>
            <div className="bg-blue-50 rounded-xl px-4 py-3">
              <p className="text-xs text-blue-700">メンバーに役職ラベルを設定します。表示用の名称で、内部権限（ホスト等）とは別です。</p>
            </div>
            <ul className="space-y-3">
              {members.map((m) => (
                <li key={m.uid} className="bg-white rounded-2xl shadow-sm p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold shrink-0">{(m.displayName || m.email || '?')[0]}</span>
                    <div>
                      <p className="text-sm font-bold text-gray-900">{m.displayName || m.email}{store.ownerId === m.uid && <span className="text-blue-500 ml-1">（ホスト）</span>}</p>
                      <p className="text-xs text-gray-400">現在: {m.roleLabel || '未設定'}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roleLabels.map((label) => (
                      <button key={label} onClick={() => handleMemberUpdate(m.uid, 'roleLabel', label)}
                        className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${(m as unknown as Record<string, string>).roleLabel === label ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>{label}</button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ホスト引き継ぎ */}
        {mode === 'transfer' && (
          <section className="bg-white rounded-2xl shadow-sm p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">ホストを引き継ぐ</h2>
              <button onClick={() => { setMode('menu'); setSelectedMember(''); }} className="text-blue-500 text-sm">戻る</button>
            </div>
            <p className="text-xs text-gray-500">新しいホストを選択してください。あなたの権限は一般に変更されます。</p>
            {otherMembers.length === 0 ? <p className="text-sm text-gray-400 py-4 text-center">他のメンバーがいません</p> : (
              <ul className="space-y-2">
                {otherMembers.map((m) => (
                  <li key={m.uid}><button onClick={() => setSelectedMember(m.uid)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${selectedMember === m.uid ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold shrink-0">{(m.displayName || m.email || '?')[0]}</span>
                    <span className="text-sm text-gray-800">{m.displayName || m.email}</span>
                    {selectedMember === m.uid && <span className="ml-auto text-blue-500 text-xs font-medium">選択中</span>}
                  </button></li>
                ))}
              </ul>
            )}
            <button onClick={handleTransfer} disabled={!selectedMember || loading}
              className="w-full py-3 text-sm bg-blue-500 text-white font-semibold rounded-xl hover:bg-blue-600 disabled:opacity-50 transition-colors">
              {loading ? '処理中...' : '引き継ぐ'}
            </button>
          </section>
        )}

        {/* 店舗削除 */}
        {mode === 'delete' && (
          <section className="bg-white rounded-2xl border border-red-200 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-red-600">店舗を削除する</h2>
              <button onClick={() => { setMode('menu'); setDeleteInput(''); }} className="text-gray-400 text-sm">戻る</button>
            </div>
            <div className="bg-red-50 rounded-xl px-4 py-3">
              <p className="text-sm text-red-700 font-medium">この操作は取り消せません</p>
              <p className="text-xs text-red-600 mt-1">店舗・メンバー・投稿・タスクがすべて利用できなくなります。</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">確認のため店舗名「<span className="font-bold">{store.name}</span>」を入力してください</p>
              <input type="text" value={deleteInput} onChange={(e) => setDeleteInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500 text-base" placeholder="店舗名を入力" />
            </div>
            <button onClick={handleDelete} disabled={deleteInput !== store.name || loading}
              className="w-full py-3 text-sm bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 disabled:opacity-50 transition-colors">
              {loading ? '処理中...' : '削除する'}
            </button>
          </section>
        )}
      </main>

      {showToast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">{showToast}</div>}
    </div>
  );
}
