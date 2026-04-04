import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Task } from '../types';

export default function Calendar() {
  const { profile } = useAuth();
  const { canUsePro } = usePlan();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState('');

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

  // 完了日でグループ化（confirmedAt を基準）
  const getTaskDate = (task: Task): string => {
    const ts = task.confirmedBy?.confirmedAt ?? task.completedBy?.completedAt ?? '';
    if (!ts) return '';
    return ts.split('T')[0];
  };

  const tasksByDate: Record<string, Task[]> = {};
  for (const t of tasks) {
    const d = getTaskDate(t);
    if (d) {
      if (!tasksByDate[d]) tasksByDate[d] = [];
      tasksByDate[d].push(t);
    }
  }

  // カレンダー生成
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const monthLabel = `${year}年${month + 1}月`;

  const prevMonth = () => {
    if (month === 0) { setYear(year - 1); setMonth(11); }
    else setMonth(month - 1);
    setSelectedDate('');
  };
  const nextMonth = () => {
    if (month === 11) { setYear(year + 1); setMonth(0); }
    else setMonth(month + 1);
    setSelectedDate('');
  };

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const selectedTasks = selectedDate ? (tasksByDate[selectedDate] ?? []) : [];

  const formatTs = (ts: string) => {
    if (!ts) return '';
    return new Date(ts).toLocaleString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  };

  // Pro未加入時のロック画面
  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">完了カレンダー</h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">📅</span>
            <p className="text-base font-bold text-purple-700">Pro機能</p>
            <p className="text-sm text-gray-500">完了タスクをカレンダーで確認できます</p>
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
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-gray-900">完了カレンダー<span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Pro</span></h1>
          <Link to="/report" className="text-xs text-blue-500 font-medium">月次レポート →</Link>
        </div>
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

            {/* カレンダー */}
            <div className="bg-white rounded-2xl shadow-sm p-4">
              {/* 曜日ヘッダー */}
              <div className="grid grid-cols-7 mb-2">
                {['日', '月', '火', '水', '木', '金', '土'].map((d, i) => (
                  <div key={d} className={`text-center text-xs font-medium py-1 ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-gray-400'}`}>
                    {d}
                  </div>
                ))}
              </div>
              {/* 日付 */}
              {weeks.map((week, wi) => (
                <div key={wi} className="grid grid-cols-7">
                  {week.map((day, di) => {
                    if (day === null) return <div key={di} className="py-2" />;
                    const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
                    const count = tasksByDate[dateStr]?.length ?? 0;
                    const isToday = dateStr === todayStr;
                    const isSelected = dateStr === selectedDate;
                    return (
                      <button
                        key={di}
                        onClick={() => setSelectedDate(isSelected ? '' : dateStr)}
                        className={`py-2 flex flex-col items-center rounded-lg transition-colors ${
                          isSelected ? 'bg-blue-500 text-white' :
                          isToday ? 'bg-blue-50' : 'hover:bg-gray-50'
                        }`}
                      >
                        <span className={`text-sm font-medium ${
                          isSelected ? 'text-white' :
                          di === 0 ? 'text-red-500' : di === 6 ? 'text-blue-500' : 'text-gray-800'
                        }`}>
                          {day}
                        </span>
                        {count > 0 && (
                          <span className={`text-[10px] font-bold mt-0.5 ${isSelected ? 'text-blue-100' : 'text-green-600'}`}>
                            {count}件
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* 選択日の完了タスク一覧 */}
            {selectedDate && (
              <div className="bg-white rounded-2xl shadow-sm p-4">
                <h2 className="text-sm font-bold text-gray-900 mb-3">
                  {parseInt(selectedDate.split('-')[1])}月{parseInt(selectedDate.split('-')[2])}日の完了タスク
                </h2>
                {selectedTasks.length === 0 ? (
                  <p className="text-sm text-gray-400 py-4 text-center">この日の完了タスクはありません</p>
                ) : (
                  <ul className="space-y-3">
                    {selectedTasks.map((task) => (
                      <li key={task.id}>
                        <Link to={`/tasks/${task.id}`} className="block border border-gray-100 rounded-xl px-4 py-3 active:bg-gray-50">
                          <p className="text-sm font-medium text-gray-800">{task.title}</p>
                          <div className="mt-2 space-y-1">
                            {task.completedBy && (
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="w-3.5 h-3.5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                                  <svg className="w-2 h-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                </span>
                                <span className="text-gray-600">完了: {task.completedBy.name}</span>
                                <span className="text-gray-400 ml-auto">{formatTs(task.completedBy.completedAt)}</span>
                              </div>
                            )}
                            {task.confirmedBy && (
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="w-3.5 h-3.5 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                                  <svg className="w-2 h-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                </span>
                                <span className="text-green-700">確認: {task.confirmedBy.name}</span>
                                <span className="text-gray-400 ml-auto">{formatTs(task.confirmedBy.confirmedAt)}</span>
                              </div>
                            )}
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
