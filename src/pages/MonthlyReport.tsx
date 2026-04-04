import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Task } from '../types';

export default function MonthlyReport() {
  const { profile } = useAuth();
  const { canUsePro } = usePlan();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [showToast, setShowToast] = useState(false);

  const canUse = canUsePro;

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const storeId = profile.storeId;
    const q = query(collection(db, 'tasks'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task);
      setTasks(all.filter((t) => t.isArchived && t.status === '責任者確認済み'));
      setLoading(false);
    }, () => {
      const fallback = query(collection(db, 'tasks'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task);
        setTasks(all.filter((t) => t.isArchived && t.status === '責任者確認済み'));
        setLoading(false);
      });
    });
    return unsubscribe;
  }, [profile?.storeId, canUse]);

  const pad = (n: number) => String(n).padStart(2, '0');
  const monthPrefix = `${year}-${pad(month + 1)}`;
  const monthLabel = `${year}年${month + 1}月`;

  const getTaskDate = (task: Task): string => {
    const ts = task.confirmedBy?.confirmedAt ?? task.completedBy?.completedAt ?? '';
    if (!ts) return '';
    return ts.split('T')[0];
  };

  // 当月の完了タスクを日付順でソート
  const monthTasks = tasks
    .filter((t) => getTaskDate(t).startsWith(monthPrefix))
    .sort((a, b) => getTaskDate(a).localeCompare(getTaskDate(b)));

  // テキスト生成
  const generateText = (): string => {
    if (monthTasks.length === 0) return `${monthLabel} 完了タスク\n\nなし`;
    const lines = monthTasks.map((t) => {
      const d = getTaskDate(t);
      const dateLabel = `${parseInt(d.split('-')[1])}/${parseInt(d.split('-')[2])}`;
      const completedName = t.completedBy?.name ?? '';
      const confirmedName = t.confirmedBy?.name ?? '';
      let detail = t.title;
      if (completedName || confirmedName) {
        const parts = [];
        if (completedName) parts.push(`完了：${completedName}`);
        if (confirmedName) parts.push(`確認：${confirmedName}`);
        detail += `（${parts.join(' / ')}）`;
      }
      return `- ${dateLabel} ${detail}`;
    });
    return `${monthLabel} 完了タスク\n\n${lines.join('\n')}`;
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generateText());
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  const prevMonth = () => {
    if (month === 0) { setYear(year - 1); setMonth(11); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setYear(year + 1); setMonth(0); }
    else setMonth(month + 1);
  };

  // Pro未加入時
  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">月次レポート</h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">📋</span>
            <p className="text-base font-bold text-purple-700">Pro機能</p>
            <p className="text-sm text-gray-500">月ごとの完了タスクを一覧表示・コピーできます</p>
            <Link to="/plan" className="block w-full py-3 bg-purple-500 text-white font-bold rounded-xl hover:bg-purple-600 transition-colors text-sm">
              プランを確認する
            </Link>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
        <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">月次レポート<span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Pro</span></h1>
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

            {/* 件数 + コピーボタン */}
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-400">{monthTasks.length}件の完了タスク</p>
              <button
                onClick={handleCopy}
                disabled={monthTasks.length === 0}
                className="text-xs text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg font-medium hover:bg-blue-100 disabled:opacity-40 transition-colors"
              >
                一覧をコピー
              </button>
            </div>

            {/* テキスト一覧 */}
            <div className="bg-white rounded-2xl shadow-sm p-5">
              {monthTasks.length === 0 ? (
                <p className="text-sm text-gray-400 py-6 text-center">この月の完了タスクはありません</p>
              ) : (
                <ul className="space-y-3">
                  {monthTasks.map((task) => {
                    const d = getTaskDate(task);
                    const dateLabel = `${parseInt(d.split('-')[1])}/${parseInt(d.split('-')[2])}`;
                    return (
                      <li key={task.id} className="flex gap-3">
                        <span className="text-sm font-bold text-gray-400 w-10 shrink-0">{dateLabel}</span>
                        <div className="flex-1 min-w-0">
                          <Link to={`/tasks/${task.id}`} className="text-sm font-medium text-gray-800 hover:text-blue-600">
                            {task.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400">
                            {task.completedBy && <span>完了：{task.completedBy.name}</span>}
                            {task.confirmedBy && (
                              <>
                                <span className="text-gray-300">|</span>
                                <span className="text-green-600">確認：{task.confirmedBy.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* コピー用プレビュー */}
            {monthTasks.length > 0 && (
              <details className="bg-white rounded-2xl shadow-sm">
                <summary className="px-5 py-3 text-xs text-gray-400 cursor-pointer">コピーされるテキストを確認</summary>
                <pre className="px-5 pb-4 text-xs text-gray-500 whitespace-pre-wrap font-sans leading-relaxed">
                  {generateText()}
                </pre>
              </details>
            )}
          </>
        )}
      </main>

      <BottomNav />

      {showToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">
          コピーしました
        </div>
      )}
    </div>
  );
}
