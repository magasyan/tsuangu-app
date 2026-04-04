import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import { RECURRING_INTERVALS, TASK_PRIORITIES, DEFAULT_LABELS } from '../types';
import type { RecurringTask, RecurringInterval, TaskPriority, Store } from '../types';

const DAYS = ['日', '月', '火', '水', '木', '金', '土'];

export default function RecurringTasks() {
  const { user, profile } = useAuth();
  const { canUsePro } = usePlan();
  const canUse = canUsePro;
  const isHost = profile?.role === 'owner';

  const [templates, setTemplates] = useState<RecurringTask[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [showToast, setShowToast] = useState('');

  // フォーム
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('今日中');
  const [interval, setInterval] = useState<RecurringInterval>('毎日');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [assignee, setAssignee] = useState('全員');
  const [scope, setScope] = useState('全員');

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) setStore({ id: snap.id, ...snap.data() } as Store);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const q = query(collection(db, 'recurringTasks'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setTemplates(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as RecurringTask));
      setLoading(false);
    });
    return unsubscribe;
  }, [profile?.storeId, canUse]);

  const toast = (msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(''), 2000); };
  const scopeLabels = store?.labels?.scopes?.length ? store.labels.scopes : DEFAULT_LABELS.scopes;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !profile?.storeId || !user) return;
    try {
      await addDoc(collection(db, 'recurringTasks'), {
        title: title.trim(),
        description: description.trim(),
        priority,
        scope,
        assignee,
        interval,
        dayOfWeek: interval === '毎週' ? dayOfWeek : null,
        dayOfMonth: interval === '毎月' ? dayOfMonth : null,
        isActive: true,
        lastGeneratedAt: '',
        storeId: profile.storeId,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      toast('定期タスクを作成しました');
      setTitle(''); setDescription('');
      setMode('list');
    } catch { toast('作成に失敗しました'); }
  };

  const toggleActive = async (tmpl: RecurringTask) => {
    await updateDoc(doc(db, 'recurringTasks', tmpl.id), { isActive: !tmpl.isActive });
    toast(tmpl.isActive ? '停止しました' : '再開しました');
  };

  const intervalLabel = (tmpl: RecurringTask): string => {
    if (tmpl.interval === '毎日') return '毎日';
    if (tmpl.interval === '毎週') return `毎週${DAYS[tmpl.dayOfWeek ?? 1]}曜`;
    if (tmpl.interval === '毎月') return `毎月${tmpl.dayOfMonth ?? 1}日`;
    return tmpl.interval;
  };

  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">定期タスク</h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">🔄</span>
            <p className="text-base font-bold text-purple-700">Pro機能</p>
            <p className="text-sm text-gray-500">繰り返しタスクを自動生成できます</p>
            <Link to="/plan" className="block w-full py-3 bg-purple-500 text-white font-bold rounded-xl hover:bg-purple-600 transition-colors text-sm">プランを確認する</Link>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-gray-900">定期タスク<span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Pro</span></h1>
          {isHost && mode === 'list' && (
            <button onClick={() => setMode('create')} className="px-4 py-2 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 transition-colors shadow-sm">+ 追加</button>
          )}
          {mode === 'create' && (
            <button onClick={() => setMode('list')} className="text-blue-500 text-sm">キャンセル</button>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : mode === 'list' ? (
          <>
            {templates.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-sm text-gray-400 mb-2">定期タスクはまだありません</p>
                {isHost && <p className="text-xs text-gray-400">右上の「+ 追加」から作成してください</p>}
              </div>
            ) : (
              <ul className="space-y-3">
                {templates.map((tmpl) => (
                  <li key={tmpl.id} className={`bg-white rounded-2xl shadow-sm p-4 ${!tmpl.isActive ? 'opacity-50' : ''}`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">{tmpl.title}</p>
                        {tmpl.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{tmpl.description}</p>}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{intervalLabel(tmpl)}</span>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{tmpl.priority}</span>
                          <span className="text-xs text-gray-400">{tmpl.assignee}</span>
                        </div>
                      </div>
                      {isHost && (
                        <button onClick={() => toggleActive(tmpl)}
                          className={`shrink-0 text-xs px-3 py-1.5 rounded-lg border font-medium ml-3 ${tmpl.isActive ? 'text-red-500 border-red-200 hover:bg-red-50' : 'text-green-600 border-green-200 hover:bg-green-50'}`}>
                          {tmpl.isActive ? '停止' : '再開'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          /* 作成フォーム */
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">タスク名</label>
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm" placeholder="例: グリスト掃除" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">補足説明</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm resize-none" placeholder="手順や注意点（任意）" />
              </div>

              {/* 繰り返し */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">繰り返し</label>
                <div className="flex gap-2">
                  {RECURRING_INTERVALS.map((iv) => (
                    <button key={iv} type="button" onClick={() => setInterval(iv)}
                      className={`flex-1 py-2 text-sm rounded-lg border-2 font-medium transition-colors ${interval === iv ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-500 border-gray-200'}`}>{iv}</button>
                  ))}
                </div>
                {interval === '毎週' && (
                  <div className="flex gap-1 mt-2">
                    {DAYS.map((d, i) => (
                      <button key={i} type="button" onClick={() => setDayOfWeek(i)}
                        className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors ${dayOfWeek === i ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-500 border-gray-200'}`}>{d}</button>
                    ))}
                  </div>
                )}
                {interval === '毎月' && (
                  <div className="mt-2">
                    <select value={dayOfMonth} onChange={(e) => setDayOfMonth(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm">
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>{d}日</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 優先度 */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">優先度</label>
                <div className="flex gap-2">
                  {TASK_PRIORITIES.map((p) => (
                    <button key={p} type="button" onClick={() => setPriority(p)}
                      className={`flex-1 py-2 text-sm rounded-lg border-2 font-medium transition-colors ${priority === p ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-500 border-gray-200'}`}>{p}</button>
                  ))}
                </div>
              </div>

              {/* 公開範囲 */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">公開範囲</label>
                <div className="flex gap-2 flex-wrap">
                  {scopeLabels.map((s) => (
                    <button key={s} type="button" onClick={() => setScope(s)}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${scope === s ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-200'}`}>{s}</button>
                  ))}
                </div>
              </div>

              {/* 担当 */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">担当</label>
                <div className="flex gap-2">
                  {['全員', '自分'].map((a) => (
                    <button key={a} type="button" onClick={() => setAssignee(a)}
                      className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${assignee === a ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-200'}`}>{a}</button>
                  ))}
                </div>
              </div>
            </div>

            <button type="submit"
              className="w-full py-3 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 transition-colors text-sm shadow-sm">
              定期タスクを作成
            </button>
          </form>
        )}
      </main>

      <BottomNav />

      {showToast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">{showToast}</div>}
    </div>
  );
}
