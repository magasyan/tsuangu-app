import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Shift, UserProfile, Store, Task } from '../types';

export default function Export() {
  const { profile } = useAuth();
  const { canUseEnterprise } = usePlan();
  const canUse = canUseEnterprise;

  const [store, setStore] = useState<Store | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [showToast, setShowToast] = useState('');

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) setStore({ id: snap.id, ...snap.data() } as Store);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const storeId = profile.storeId;
    const qShifts = query(collection(db, 'shifts'), where('storeId', '==', storeId));
    const unsubShifts = onSnapshot(qShifts, (snap) => {
      setShifts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Shift));
      setLoading(false);
    });
    const qTasks = query(collection(db, 'tasks'), where('storeId', '==', storeId));
    const unsubTasks = onSnapshot(qTasks, (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task));
    });
    const qMembers = query(collection(db, 'users'), where('storeId', '==', storeId));
    const unsubMembers = onSnapshot(qMembers, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
    });
    return () => { unsubShifts(); unsubTasks(); unsubMembers(); };
  }, [profile?.storeId, canUse]);

  const toast = (msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(''), 2000); };
  const pad = (n: number) => String(n).padStart(2, '0');
  const monthPrefix = `${year}-${pad(month + 1)}`;
  const monthLabel = `${year}年${month + 1}月`;

  const prevMonth = () => { if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1); };
  const nextMonth = () => { if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1); };

  const calcHours = (start: string, end: string): number => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
  };

  const getWage = (userId: string): number => {
    const m = members.find((m) => m.uid === userId);
    return m?.hourlyWage ?? 1000;
  };

  // 月のシフトデータ
  const monthShifts = shifts.filter((s) => s.date.startsWith(monthPrefix));
  const monthTasks = tasks.filter((t) => t.isArchived && t.status === '責任者確認済み' && (t.confirmedBy?.confirmedAt ?? '').startsWith(monthPrefix));

  const laborRatio = store?.laborCostRatio ?? 30;
  const otherRatio = store?.otherCostRatio ?? 10;

  // 日別集計
  const dates = [...new Set(monthShifts.map((s) => s.date))].sort();
  const dailySummary = dates.map((date) => {
    const dayShifts = monthShifts.filter((s) => s.date === date);
    const details = dayShifts.map((s) => {
      const hours = calcHours(s.startTime, s.endTime);
      const wage = getWage(s.userId);
      return { name: s.userName, hours, wage, cost: Math.round(hours * wage) };
    });
    const laborCost = details.reduce((sum, d) => sum + d.cost, 0);
    const targetSales = laborRatio > 0 ? Math.round(laborCost / (laborRatio / 100)) : 0;
    const totalHours = details.reduce((sum, d) => sum + d.hours, 0);
    return { date, staff: dayShifts.length, totalHours, laborCost, targetSales, details };
  });

  const totalLaborCost = dailySummary.reduce((sum, d) => sum + d.laborCost, 0);
  const totalTargetSales = dailySummary.reduce((sum, d) => sum + d.targetSales, 0);
  const totalOtherCost = Math.round(totalTargetSales * (otherRatio / 100));
  const fmt = (n: number) => n.toLocaleString();

  // CSV生成
  const generateCSV = (): string => {
    const header = '日付,出勤人数,合計時間,人件費,目標売上';
    const rows = dailySummary.map((d) =>
      `${d.date},${d.staff},${d.totalHours.toFixed(1)},${d.laborCost},${d.targetSales}`
    );
    const summary = [
      '',
      `合計,,,,`,
      `人件費合計,,,${totalLaborCost},`,
      `その他経費（${otherRatio}%）,,,${totalOtherCost},`,
      `合計経費,,,${totalLaborCost + totalOtherCost},`,
      `目標売上合計,,,,${totalTargetSales}`,
    ];
    return [header, ...rows, ...summary].join('\n');
  };

  // 人件費明細CSV
  const generateDetailCSV = (): string => {
    const header = '日付,名前,開始,終了,時間,時給,人件費';
    const rows = monthShifts.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)).map((s) => {
      const hours = calcHours(s.startTime, s.endTime);
      const wage = getWage(s.userId);
      return `${s.date},${s.userName},${s.startTime},${s.endTime},${hours.toFixed(1)},${wage},${Math.round(hours * wage)}`;
    });
    return [header, ...rows].join('\n');
  };

  const downloadCSV = (content: string, filename: string) => {
    const bom = '\uFEFF';
    const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast('ダウンロードしました');
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast('コピーしました');
  };

  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">帳票出力 <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Enterprise</span></h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">📊</span>
            <p className="text-base font-bold text-purple-700">Enterprise機能</p>
            <p className="text-sm text-gray-500">人件費・売上データを税理士提出用に出力できます</p>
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
        <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">帳票出力 <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Enterprise</span></h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {loading ? (
          <p className="text-center text-gray-400 text-sm py-8">読み込み中...</p>
        ) : (
          <>
            {/* 月切り替え */}
            <div className="flex items-center justify-between bg-white rounded-2xl shadow-sm px-4 py-3">
              <button onClick={prevMonth} className="text-blue-500 text-sm font-medium px-2 py-1">← 前月</button>
              <p className="text-base font-bold text-gray-900">{monthLabel}</p>
              <button onClick={nextMonth} className="text-blue-500 text-sm font-medium px-2 py-1">次月 →</button>
            </div>

            {/* 月次サマリー */}
            <section className="bg-white rounded-2xl shadow-sm p-5">
              <p className="text-xs font-bold text-gray-500 mb-3">{monthLabel} サマリー</p>
              <div className="grid grid-cols-2 gap-4 mb-3">
                <div className="text-center">
                  <p className="text-xs text-gray-400">人件費合計</p>
                  <p className="text-xl font-extrabold text-gray-900">¥{fmt(totalLaborCost)}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400">目標売上合計</p>
                  <p className="text-xl font-extrabold text-blue-600">¥{fmt(totalTargetSales)}</p>
                </div>
              </div>
              <div className="border-t border-gray-100 pt-2 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">その他経費（{otherRatio}%）</span>
                  <span className="text-gray-700">¥{fmt(totalOtherCost)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-gray-500">合計経費</span>
                  <span className="text-gray-900">¥{fmt(totalLaborCost + totalOtherCost)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">営業日数</span>
                  <span className="text-gray-700">{dates.length}日</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">完了タスク数</span>
                  <span className="text-gray-700">{monthTasks.length}件</span>
                </div>
              </div>
            </section>

            {/* 出力ボタン */}
            <section className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
              <p className="text-xs font-bold text-gray-500">提出用データ出力</p>

              <button onClick={() => downloadCSV(generateCSV(), `${store?.name ?? '店舗'}_日別集計_${monthPrefix}.csv`)}
                className="w-full py-3 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 transition-colors flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                日別集計CSV をダウンロード
              </button>

              <button onClick={() => downloadCSV(generateDetailCSV(), `${store?.name ?? '店舗'}_人件費明細_${monthPrefix}.csv`)}
                className="w-full py-3 bg-white text-blue-600 text-sm font-bold rounded-xl border border-blue-200 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                人件費明細CSV をダウンロード
              </button>

              <button onClick={() => copyToClipboard(generateCSV())}
                className="w-full py-2.5 text-xs text-gray-500 hover:text-gray-700 transition-colors">
                テキストとしてコピー
              </button>
            </section>

            {/* 日別一覧プレビュー */}
            {dailySummary.length > 0 && (
              <section className="bg-white rounded-2xl shadow-sm p-4">
                <p className="text-xs font-bold text-gray-500 mb-2">日別一覧</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-gray-400 border-b border-gray-100">
                        <th className="text-left py-1.5 pr-2">日付</th>
                        <th className="text-right py-1.5 px-1">人数</th>
                        <th className="text-right py-1.5 px-1">時間</th>
                        <th className="text-right py-1.5 px-1">人件費</th>
                        <th className="text-right py-1.5 pl-1">目標売上</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailySummary.map((d) => (
                        <tr key={d.date} className="border-b border-gray-50">
                          <td className="py-1.5 pr-2 text-gray-700">{parseInt(d.date.split('-')[1])}/{parseInt(d.date.split('-')[2])}</td>
                          <td className="py-1.5 px-1 text-right text-gray-600">{d.staff}</td>
                          <td className="py-1.5 px-1 text-right text-gray-600">{d.totalHours.toFixed(1)}h</td>
                          <td className="py-1.5 px-1 text-right text-gray-700 font-medium">¥{fmt(d.laborCost)}</td>
                          <td className="py-1.5 pl-1 text-right text-blue-600 font-medium">¥{fmt(d.targetSales)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {dailySummary.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-6">この月のシフトデータがありません</p>
            )}
          </>
        )}
      </main>

      <BottomNav />
      {showToast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">{showToast}</div>}
    </div>
  );
}
