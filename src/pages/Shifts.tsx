import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { getLocalDate } from '../lib/date';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Shift, UserProfile } from '../types';

const DAYS = ['日', '月', '火', '水', '木', '金', '土'];

export default function Shifts() {
  const { user, profile } = useAuth();
  const { canUsePremium } = usePlan();
  const canUse = canUsePremium;
  const isHost = profile?.role === 'owner';

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showToast, setShowToast] = useState('');

  // フォーム
  const [formUser, setFormUser] = useState('');
  const [formStart, setFormStart] = useState('09:00');
  const [formEnd, setFormEnd] = useState('17:00');
  const [formNote, setFormNote] = useState('');

  const uid = user?.uid ?? '';

  useEffect(() => {
    if (!profile?.storeId || !canUse) { setLoading(false); return; }
    const storeId = profile.storeId;
    const q = query(collection(db, 'shifts'), where('storeId', '==', storeId));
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
  const pad = (n: number) => String(n).padStart(2, '0');
  // カレンダー生成
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length > 0) { while (week.length < 7) week.push(null); weeks.push(week); }

  const todayStr = getLocalDate();

  // 日付ごとのシフト
  const getShiftsForDate = (dateStr: string): Shift[] =>
    shifts.filter((s) => s.date === dateStr);

  // 一般メンバー: 自分のシフトがある日
  const myShiftDates = new Set(shifts.filter((s) => s.userId === uid).map((s) => s.date));

  // 選択日のシフト
  const selectedShifts = selectedDate ? getShiftsForDate(selectedDate) : [];
  const myShiftToday = selectedShifts.filter((s) => s.userId === uid);
  const othersToday = selectedShifts.filter((s) => s.userId !== uid);

  const prevMonth = () => { if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1); setSelectedDate(''); };
  const nextMonth = () => { if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1); setSelectedDate(''); };

  // シフト追加
  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!formUser || !selectedDate || !profile?.storeId) return;
    const member = members.find((m) => m.uid === formUser);
    try {
      await addDoc(collection(db, 'shifts'), {
        storeId: profile.storeId,
        userId: formUser,
        userName: member?.displayName || member?.email || '不明',
        date: selectedDate,
        startTime: formStart,
        endTime: formEnd,
        note: formNote.trim(),
        createdAt: serverTimestamp(),
      });
      toast('シフトを追加しました');
      setShowForm(false);
      setFormNote('');
    } catch { toast('追加に失敗しました'); }
  };

  // シフト削除
  const handleDelete = async (shiftId: string) => {
    try {
      await deleteDoc(doc(db, 'shifts', shiftId));
      toast('削除しました');
    } catch { toast('削除に失敗しました'); }
  };

  // Pro未加入
  if (!canUse) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        <header className="bg-white px-4 pt-12 pb-4 border-t-2 border-purple-400">
          <h1 className="text-xl font-extrabold text-gray-900 max-w-lg mx-auto">シフト <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Premium</span></h1>
        </header>
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-8 space-y-4">
            <span className="text-4xl">📅</span>
            <p className="text-base font-bold text-purple-700">Premium機能</p>
            <p className="text-sm text-gray-500">シフトの確認・管理ができます</p>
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
          <h1 className="text-xl font-extrabold text-gray-900">シフト <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded ml-2">Premium</span></h1>
          <Link to="/daily-cost" className="text-xs text-purple-600 font-medium">人件費 →</Link>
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
              <p className="text-base font-bold text-gray-900">{year}年{month + 1}月</p>
              <button onClick={nextMonth} className="text-blue-500 text-sm font-medium px-2 py-1">次月 →</button>
            </div>

            {/* カレンダー */}
            <div className="bg-white rounded-2xl shadow-sm p-4">
              <div className="grid grid-cols-7 mb-2">
                {DAYS.map((d, i) => (
                  <div key={d} className={`text-center text-xs font-medium py-1 ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-gray-400'}`}>{d}</div>
                ))}
              </div>
              {weeks.map((w, wi) => (
                <div key={wi} className="grid grid-cols-7">
                  {w.map((day, di) => {
                    if (day === null) return <div key={di} className="py-2" />;
                    const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
                    const dayShifts = getShiftsForDate(dateStr);
                    const hasMyShift = myShiftDates.has(dateStr);
                    const isToday = dateStr === todayStr;
                    const isSelected = dateStr === selectedDate;
                    const count = isHost ? dayShifts.length : (hasMyShift ? 1 : 0);

                    return (
                      <button key={di} onClick={() => setSelectedDate(isSelected ? '' : dateStr)}
                        className={`py-2 flex flex-col items-center rounded-lg transition-colors ${isSelected ? 'bg-blue-500 text-white' : isToday ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                        <span className={`text-sm font-medium ${isSelected ? 'text-white' : di === 0 ? 'text-red-500' : di === 6 ? 'text-blue-500' : 'text-gray-800'}`}>{day}</span>
                        {count > 0 && (
                          <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? 'bg-blue-200' : hasMyShift ? 'bg-blue-500' : 'bg-gray-300'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* 選択日の詳細 */}
            {selectedDate && (
              <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-gray-900">
                    {parseInt(selectedDate.split('-')[1])}月{parseInt(selectedDate.split('-')[2])}日のシフト
                  </h2>
                  {isHost && (
                    <button onClick={() => { setShowForm(!showForm); setFormUser(members[0]?.uid ?? ''); }}
                      className="text-xs text-blue-500 font-medium">{showForm ? 'キャンセル' : '+ 追加'}</button>
                  )}
                </div>

                {/* 管理者用: 追加フォーム */}
                {isHost && showForm && (
                  <form onSubmit={handleAdd} className="space-y-2 bg-gray-50 rounded-xl p-3">
                    <select value={formUser} onChange={(e) => setFormUser(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200">
                      {members.map((m) => (
                        <option key={m.uid} value={m.uid}>{m.displayName || m.email}</option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input type="time" value={formStart} onChange={(e) => setFormStart(e.target.value)}
                        className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-200" />
                      <span className="text-gray-400 self-center">〜</span>
                      <input type="time" value={formEnd} onChange={(e) => setFormEnd(e.target.value)}
                        className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-200" />
                    </div>
                    <input type="text" value={formNote} onChange={(e) => setFormNote(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200" placeholder="メモ（任意）" />
                    <button type="submit" className="w-full py-2 bg-blue-500 text-white text-sm font-bold rounded-lg">追加</button>
                  </form>
                )}

                {/* シフト一覧 */}
                {isHost ? (
                  // 管理者: 全メンバーのシフト
                  selectedShifts.length === 0 ? (
                    <p className="text-sm text-gray-400 py-4 text-center">この日のシフトはありません</p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedShifts.map((s) => (
                        <li key={s.id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-3 py-2.5">
                          <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">
                            {s.userName[0]}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800">{s.userName}</p>
                            <p className="text-xs text-gray-500">{s.startTime} 〜 {s.endTime}{s.note ? ` ・ ${s.note}` : ''}</p>
                          </div>
                          <button onClick={() => handleDelete(s.id)} className="text-xs text-red-400 shrink-0">削除</button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  // 一般メンバー: 自分のシフト + 同日メンバー
                  <>
                    {myShiftToday.length === 0 ? (
                      <p className="text-sm text-gray-400 py-2 text-center">この日はシフトがありません</p>
                    ) : (
                      <div className="space-y-2">
                        {myShiftToday.map((s) => (
                          <div key={s.id} className="bg-blue-50 rounded-xl px-4 py-3">
                            <p className="text-sm font-bold text-blue-700">{s.startTime} 〜 {s.endTime}</p>
                            {s.note && <p className="text-xs text-blue-600 mt-0.5">{s.note}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                    {/* 同日メンバー */}
                    {othersToday.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-400 mb-1.5">一緒に入るメンバー</p>
                        <div className="flex flex-wrap gap-1.5">
                          {othersToday.map((s) => (
                            <span key={s.id} className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">
                              {s.userName}（{s.startTime}〜{s.endTime}）
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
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
