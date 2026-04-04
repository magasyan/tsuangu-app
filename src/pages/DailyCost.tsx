import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { getLocalDate } from '../lib/date';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Shift, UserProfile, Store } from '../types';
import { DEFAULT_LABELS } from '../types';

export default function DailyCost() {
  const { profile } = useAuth();
  const { canUsePremium } = usePlan();
  const canUse = canUsePremium;
  const isHost = profile?.role === 'owner';

  const [store, setStore] = useState<Store | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(getLocalDate());
  const [showSettings, setShowSettings] = useState(false);
  const [laborRatio, setLaborRatio] = useState(30);
  const [otherRatio, setOtherRatio] = useState(10);
  const [salesVisibility, setSalesVisibility] = useState('none');
  const [showToast, setShowToast] = useState('');

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) {
        const s = { id: snap.id, ...snap.data() } as Store;
        setStore(s);
        if (s.laborCostRatio != null) setLaborRatio(s.laborCostRatio);
        if (s.otherCostRatio != null) setOtherRatio(s.otherCostRatio);
        if (s.salesTargetVisibility) setSalesVisibility(s.salesTargetVisibility);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const q = query(collection(db, 'shifts'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setShifts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Shift));
      setLoading(false);
    });
    return unsubscribe;
  }, [profile?.storeId, canUse]);

  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'users'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const toast = (msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(''), 2000); };
  const scopeLabels = store?.labels?.scopes?.length ? store.labels.scopes : DEFAULT_LABELS.scopes;
  const roleLabels = store?.labels?.roles?.length ? store.labels.roles : DEFAULT_LABELS.roles;
  const visibilityOptions = ['none', '全員', ...scopeLabels.filter((l) => l !== '全員'), ...roleLabels];

  // 対象日のシフト
  const dayShifts = shifts.filter((s) => s.date === date);

  // 時間計算
  const calcHours = (start: string, end: string): number => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
  };

  // メンバーの時給取得
  const getWage = (userId: string): number => {
    const m = members.find((m) => m.uid === userId);
    return m?.hourlyWage ?? 1000;
  };

  // 人件費計算
  const laborDetails = dayShifts.map((s) => {
    const hours = calcHours(s.startTime, s.endTime);
    const wage = getWage(s.userId);
    return { shift: s, hours, wage, cost: Math.round(hours * wage) };
  });
  const totalLaborCost = laborDetails.reduce((sum, d) => sum + d.cost, 0);
  const totalHours = laborDetails.reduce((sum, d) => sum + d.hours, 0);

  // 目標売上計算
  const targetSales = laborRatio > 0 ? Math.round(totalLaborCost / (laborRatio / 100)) : 0;
  const otherCost = Math.round(targetSales * (otherRatio / 100));
  const totalCost = totalLaborCost + otherCost;

  // 経費率設定保存
  const handleSaveSettings = async () => {
    if (!store) return;
    try {
      await updateDoc(doc(db, 'stores', store.id), {
        laborCostRatio: laborRatio,
        otherCostRatio: otherRatio,
        salesTargetVisibility: salesVisibility,
      });
      toast('設定を保存しました');
      setShowSettings(false);
    } catch { toast('保存に失敗しました'); }
  };

  // 時給設定保存
  const handleSaveWage = async (userId: string, wage: number) => {
    try {
      await updateDoc(doc(db, 'users', userId), { hourlyWage: wage });
      toast('時給を更新しました');
    } catch { toast('更新に失敗しました'); }
  };

  const fmt = (n: number) => n.toLocaleString();
  const dateLabel = (() => {
    const d = date.split('-');
    return `${parseInt(d[1])}月${parseInt(d[2])}日`;
  })();

  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">人件費・目標売上 <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Premium</span></h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">💰</span>
            <p className="text-base font-bold text-purple-700">Premium機能</p>
            <p className="text-sm text-gray-500">シフトと連動した人件費・目標売上を確認できます</p>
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
          <h1 className="text-lg font-extrabold text-gray-900">人件費・目標売上 <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-1">Premium</span></h1>
          <div className="flex items-center gap-3">
            <Link to="/export" className="text-xs text-purple-600 font-medium">帳票出力</Link>
            {isHost && (
              <button onClick={() => setShowSettings(!showSettings)} className="text-xs text-blue-500 font-medium">
                {showSettings ? '閉じる' : '設定'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : (
          <>
            {/* 設定パネル */}
            {isHost && showSettings && (
              <section className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">経費率設定</p>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-gray-500 w-24">人件費率目標</label>
                  <input type="number" min={1} max={100} value={laborRatio} onChange={(e) => setLaborRatio(Number(e.target.value))}
                    className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg text-right" />
                  <span className="text-sm text-gray-500">%</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-gray-500 w-24">その他経費率</label>
                  <input type="number" min={0} max={100} value={otherRatio} onChange={(e) => setOtherRatio(Number(e.target.value))}
                    className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg text-right" />
                  <span className="text-sm text-gray-500">%</span>
                </div>
                <button onClick={handleSaveSettings} className="w-full py-2 bg-blue-500 text-white text-sm font-bold rounded-lg">保存</button>

                <div className="border-t border-gray-100 pt-3">
                  <p className="text-xs font-bold text-gray-500 mb-2">メンバー時給設定</p>
                  {members.map((m) => (
                    <div key={m.uid} className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-gray-700 w-20 truncate">{m.displayName || m.email}</span>
                      <input type="number" min={0} step={50} defaultValue={m.hourlyWage ?? 1000}
                        onBlur={(e) => handleSaveWage(m.uid, Number(e.target.value))}
                        className="flex-1 px-2 py-1.5 text-sm border border-gray-200 rounded-lg text-right" />
                      <span className="text-xs text-gray-400">円</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-gray-100 pt-3">
                  <p className="text-xs font-bold text-gray-500 mb-2">今日の売上目標の表示対象</p>
                  <p className="text-[10px] text-gray-400 mb-2">ホーム画面に売上目標を表示する対象を選べます。人件費などの詳細は管理者のみに表示されます。</p>
                  <div className="flex flex-wrap gap-1.5">
                    {visibilityOptions.map((opt) => (
                      <button key={opt} onClick={() => setSalesVisibility(opt)}
                        className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                          salesVisibility === opt
                            ? 'bg-blue-500 text-white border-blue-500'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}>
                        {opt === 'none' ? '非表示' : opt}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* 日付選択 */}
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() - 1); setDate(getLocalDate(d)); }}
                className="text-blue-500 text-sm font-medium px-2 py-1">← 前日</button>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                className="text-base font-bold text-gray-900 bg-transparent text-center" />
              <button onClick={() => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + 1); setDate(getLocalDate(d)); }}
                className="text-blue-500 text-sm font-medium px-2 py-1">翌日 →</button>
            </div>

            {/* サマリーカード */}
            <section className="bg-white rounded-2xl shadow-sm p-5">
              <p className="text-xs text-gray-400 mb-3">{dateLabel}の見込み</p>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="text-center">
                  <p className="text-xs text-gray-400">人件費</p>
                  <p className="text-2xl font-extrabold text-gray-900">¥{fmt(totalLaborCost)}</p>
                  <p className="text-[10px] text-gray-400">{dayShifts.length}名 / {totalHours.toFixed(1)}h</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400">目標売上</p>
                  <p className="text-2xl font-extrabold text-blue-600">¥{fmt(targetSales)}</p>
                  <p className="text-[10px] text-gray-400">人件費率 {laborRatio}%</p>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">人件費（{laborRatio}%）</span>
                  <span className="text-gray-700 font-medium">¥{fmt(totalLaborCost)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">その他経費（{otherRatio}%）</span>
                  <span className="text-gray-700 font-medium">¥{fmt(otherCost)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold border-t border-gray-100 pt-1.5">
                  <span className="text-gray-500">合計経費</span>
                  <span className="text-gray-900">¥{fmt(totalCost)}</span>
                </div>
              </div>
            </section>

            {/* シフト内訳 */}
            {dayShifts.length > 0 && (
              <section className="bg-white rounded-2xl shadow-sm p-4">
                <p className="text-xs font-bold text-gray-500 mb-2">シフト内訳</p>
                <ul className="space-y-2">
                  {laborDetails.map((d) => (
                    <li key={d.shift.id} className="flex items-center gap-3 text-sm">
                      <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">
                        {d.shift.userName[0]}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-800 font-medium truncate">{d.shift.userName}</p>
                        <p className="text-xs text-gray-400">{d.shift.startTime}〜{d.shift.endTime}（{d.hours.toFixed(1)}h × ¥{fmt(d.wage)}）</p>
                      </div>
                      <span className="text-sm font-bold text-gray-700 shrink-0">¥{fmt(d.cost)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {dayShifts.length === 0 && (
              <div className="text-center py-6">
                <p className="text-sm text-gray-400">この日のシフトが登録されていません</p>
                <Link to="/shifts" className="text-xs text-blue-500 mt-1 inline-block">シフト画面で追加 →</Link>
              </div>
            )}
          </>
        )}
      </main>

      <BottomNav />
      {showToast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">{showToast}</div>}
    </div>
  );
}
