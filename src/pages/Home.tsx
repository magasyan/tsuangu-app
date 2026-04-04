import { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import type { Store, Memo, Task, UserProfile, Shift } from '../types';
import { usePlan } from '../hooks/usePlan';

import { getLocalDate } from '../lib/date';
import { isVisibleScope } from '../lib/scope';
import { generateRecurringTasks } from '../lib/recurring';
import { useLang } from '../contexts/LangContext';
import { useTranslateList } from '../hooks/useTranslate';

const today = getLocalDate();

const formatDate = (val: unknown): string => {
  if (!val) return '';
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const d = (val as { toDate: () => Date }).toDate();
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  if (typeof val === 'string') return val;
  return '';
};

export default function Home() {
  const { user, profile } = useAuth();
  const { isTrial, trialDaysLeft, isRestricted } = usePlan();
  const { t } = useLang();
  const [store, setStore] = useState<Store | null>(null);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [memos, setMemos] = useState<Memo[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);

  // 店舗情報
  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) {
        setStore({ id: snap.id, ...snap.data() } as Store);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  // 定期タスク自動生成（1日1回）
  useEffect(() => {
    if (!profile?.storeId) return;
    const key = `recurring_${profile.storeId}_${today}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    generateRecurringTasks(profile.storeId).catch(console.error);
  }, [profile?.storeId]);

  // メンバー取得
  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'users'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
    });
    return unsubscribe;
  }, [profile?.storeId]);

  // 自店舗のメモをリアルタイム取得
  useEffect(() => {
    if (!profile?.storeId) return;
    const storeId = profile.storeId;
    // storeId + createdAt の複合インデックスを使用
    const q = query(collection(db, 'memos'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMemos(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Memo));
    }, (err) => {
      console.error('Memos query error:', err);
      // インデックス未作成時のフォールバック: storeIdのみでフィルタ
      const fallback = query(collection(db, 'memos'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Memo);
        data.sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? (a.createdAt as { toMillis: () => number }).toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? (b.createdAt as { toMillis: () => number }).toMillis() : 0;
          return tb - ta;
        });
        setMemos(data);
      });
    });
    return unsubscribe;
  }, [profile?.storeId]);

  // 自店舗のタスクをリアルタイム取得
  useEffect(() => {
    if (!profile?.storeId) return;
    const storeId = profile.storeId;
    const q = query(collection(db, 'tasks'), where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task));
    }, (err) => {
      console.error('Tasks query error:', err);
      // フォールバック
      const fallback = query(collection(db, 'tasks'), where('storeId', '==', storeId));
      onSnapshot(fallback, (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task);
        data.sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? (a.createdAt as { toMillis: () => number }).toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? (b.createdAt as { toMillis: () => number }).toMillis() : 0;
          return tb - ta;
        });
        setTasks(data);
      });
    });
    return unsubscribe;
  }, [profile?.storeId]);

  // シフト取得（売上目標表示用）
  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'shifts'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setShifts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Shift));
    }, () => {});
    return unsubscribe;
  }, [profile?.storeId]);

  // クライアント側でフィルタ + ソート（仕様準拠）
  const uid = user?.uid ?? '';
  const myScope = profile?.scopeLabel;
  const memoPriorityOrder = { '至急': 0, '今日中': 1, '明日対応': 2 };
  const taskPriorityOrder = { '至急': 0, '今日中': 1, '後でOK': 2 };

  // 自分に見える投稿のみ（管理者は全部見える）
  const isOwnerFlag = profile?.role === 'owner';
  const visibleMemos = memos.filter((m) => isVisibleScope(m.scope, myScope, isOwnerFlag));
  const visibleTasks = tasks.filter((t) => isVisibleScope(t.scope, myScope, isOwnerFlag));

  // 重要な共有（ラベルが「至急」or「重要」、または旧データのisImportant）
  const labelOrder: Record<string, number> = { '至急': 0, '重要': 1, '共有': 2 };
  const importantMemos = visibleMemos
    .filter((m) => !m.isArchived && m.status !== '責任者確認済み' && (m.label === '至急' || m.label === '重要' || m.isImportant))
    .sort((a, b) => (labelOrder[a.label ?? '共有'] ?? 9) - (labelOrder[b.label ?? '共有'] ?? 9))
    .slice(0, 5);

  // 対応中のタスク（期限までずっと表示。期限切れも表示）
  const todayTasks = visibleTasks
    .filter((t) => !t.isArchived && t.status !== '責任者確認済み')
    .sort((a, b) => {
      // 優先度順 → 期限順
      const pd = (taskPriorityOrder[a.priority] ?? 9) - (taskPriorityOrder[b.priority] ?? 9);
      if (pd !== 0) return pd;
      return (a.dueDate ?? '').localeCompare(b.dueDate ?? '');
    });

  // 今日の売上目標（表示対象判定）
  const salesVisibility = store?.salesTargetVisibility ?? 'none';
  const isHost = profile?.role === 'owner';
  const myRoleLabel = profile?.roleLabel ?? '';
  const showSalesTarget = (() => {
    if (isHost) return true; // 管理者は常に見える
    if (salesVisibility === 'none') return false;
    if (salesVisibility === '全員') return true;
    return salesVisibility === myScope || salesVisibility === myRoleLabel;
  })();

  const todayShifts = shifts.filter((s) => s.date === today);
  const calcHours = (start: string, end: string): number => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
  };
  const laborRatio = store?.laborCostRatio ?? 30;
  const todayLaborCost = todayShifts.reduce((sum, s) => {
    const m = members.find((mm) => mm.uid === s.userId);
    return sum + Math.round(calcHours(s.startTime, s.endTime) * (m?.hourlyWage ?? 1000));
  }, 0);
  const todayTargetSales = laborRatio > 0 ? Math.round(todayLaborCost / (laborRatio / 100)) : 0;

  // 完了済み件数（アーカイブ）
  const archivedCount = memos.filter((m) => m.isArchived).length + tasks.filter((t) => t.isArchived).length;

  // 対応中の共有（管理者が完了するまで全員に表示）
  const activeMemos = visibleMemos.filter(
    (m) => !m.isArchived && m.status !== '責任者確認済み',
  );
  // 自分が未確認のもの（バッジ用カウント）
  const myUnconfirmedCount = activeMemos.filter(
    (m) => !(m.confirmedBy ?? []).some((c) => c.uid === uid),
  ).length;

  // 翻訳（重要な共有 + 対応中の共有）
  const importantTranslated = useTranslateList(importantMemos.map((m) => ({ title: m.title ?? '', body: m.body ?? '' })));
  const activeTranslated = useTranslateList(activeMemos.map((m) => ({ title: m.title ?? '', body: m.body ?? '' })));
  const taskTranslated = useTranslateList(todayTasks.map((t) => ({ title: t.title ?? '', body: t.description ?? '' })));

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* ヘッダー */}
      <header className="bg-white px-4 pt-11 pb-4">
        <div className="max-w-lg mx-auto">
          {/* 上段: アプリ名（左）+ 未確認バッジ（右） */}
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-gray-400 tracking-wide">店つなぎ</p>
            {myUnconfirmedCount > 0 && (
              <div className="flex items-center gap-1.5 bg-amber-50 text-amber-700 px-3 py-1 rounded-full text-xs font-semibold">
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                未確認 {myUnconfirmedCount}件
              </div>
            )}
          </div>
          {/* 中段: 店舗名（中央） */}
          <h1 className="text-xl font-extrabold text-gray-900 text-center mt-2">{store?.name ?? '読み込み中...'}</h1>
          {/* 下段: メンバー人数（中央） */}
          {store && (
            <div className="text-center mt-1">
              <button
                onClick={() => setShowMembers(!showMembers)}
                className="text-xs text-blue-600 bg-blue-50 px-3 py-0.5 rounded-full font-medium"
              >
                メンバー {members.length}人 {showMembers ? '▲' : '▼'}
              </button>
            </div>
          )}
          {/* メンバー一覧パネル */}
          {showMembers && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex flex-wrap gap-1.5">
                {members.map((m) => (
                  <span key={m.uid} className="text-xs text-gray-600 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-full">
                    {m.displayName || m.email}
                    {store?.ownerId === m.uid && (
                      <span className="text-blue-500 ml-0.5">（ホスト）</span>
                    )}
                  </span>
                ))}
              </div>
              <div className="mt-2 text-center">
                {(profile?.role === 'owner' || store?.ownerId === user?.uid) ? (
                  <Link to="/store-settings" className="text-xs text-blue-500 font-medium">
                    メンバーの編集・公開範囲の設定 →
                  </Link>
                ) : (
                  <Link to="/members" className="text-xs text-blue-500 font-medium">
                    メンバー一覧を見る →
                  </Link>
                )}
              </div>
            </div>
          )}
          {/* 機能リンク */}
          <div className="flex flex-wrap justify-end items-center gap-x-3 gap-y-1 mt-2">
            <Link to="/archive" className="text-xs text-gray-400 hover:text-gray-600">完了一覧</Link>
            <Link to="/search" className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-0.5">
              検索 <span className="text-[8px] text-purple-500 font-bold">Pro</span>
            </Link>
            <Link to="/calendar" className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-0.5">
              カレンダー <span className="text-[8px] text-purple-500 font-bold">Pro</span>
            </Link>
            <Link to="/report" className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-0.5">
              レポート <span className="text-[8px] text-purple-500 font-bold">Pro</span>
            </Link>
            <Link to="/shifts" className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-0.5">
              シフト <span className="text-[8px] text-amber-500 font-bold">Premium</span>
            </Link>
            <Link to="/daily-cost" className="text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-0.5">
              人件費 <span className="text-[8px] text-amber-500 font-bold">Premium</span>
            </Link>
          </div>
        </div>
      </header>

      {/* トライアル / 制限バナー */}
      {isTrial && trialDaysLeft <= 14 && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <Link to="/plan" className={`block rounded-xl px-4 py-3 text-sm font-medium ${trialDaysLeft <= 3 ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
            トライアル残り{trialDaysLeft}日 — プランを確認する →
          </Link>
        </div>
      )}
      {isRestricted && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <Link to="/plan" className="block rounded-xl px-4 py-3 text-sm font-medium bg-red-50 text-red-700">
            トライアル期間が終了しました — プランを選択してください →
          </Link>
        </div>
      )}

      {/* コンテンツ */}
      <main className="max-w-lg mx-auto px-4 py-5 space-y-5">
        {/* 重要な共有 */}
        <Section title={t('home.important')} count={importantMemos.length} accentColor="red">
          {importantMemos.length === 0 ? (
            <EmptyState text={t('home.noImportant')} />
          ) : (
            <ul className="divide-y divide-gray-100">
              {importantMemos.map((memo, idx) => {
                const tr = importantTranslated[idx] ?? { title: memo.title, body: memo.body };
                return (
                <li key={memo.id}>
                  <Link to={`/memos/${memo.id}`} className="py-3 flex gap-3 active:bg-gray-50">
                    <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${memo.label === '至急' ? 'bg-red-500' : 'bg-amber-500'}`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {memo.label && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${memo.label === '至急' ? 'bg-red-500 text-white' : 'bg-amber-500 text-white'}`}>
                            {memo.label}
                          </span>
                        )}
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {tr.title}
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                        {tr.body}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">{memo.authorName}</p>
                    </div>
                  </Link>
                </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* 今日の売上目標 */}
        {showSalesTarget && todayTargetSales > 0 && (
          <Link to={isHost ? '/daily-cost' : '#'} className="block bg-white rounded-2xl shadow-sm px-5 py-4 active:bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">今日の売上目標</p>
                <p className="text-2xl font-extrabold text-blue-600">¥{todayTargetSales.toLocaleString()}</p>
              </div>
              {isHost && (
                <div className="text-right">
                  <p className="text-xs text-gray-400">人件費</p>
                  <p className="text-sm font-bold text-gray-700">¥{todayLaborCost.toLocaleString()}</p>
                  <p className="text-[10px] text-gray-400">{todayShifts.length}名出勤</p>
                </div>
              )}
            </div>
          </Link>
        )}

        {/* 今日のタスク */}
        <Section title={t('home.todayTasks')} count={todayTasks.length} accentColor="blue">
          {todayTasks.length === 0 ? (
            <EmptyState text={t('home.noTasks')} />
          ) : (
            <ul className="divide-y divide-gray-100">
              {todayTasks.map((task, idx) => {
                const ttr = taskTranslated[idx] ?? { title: task.title, body: task.description };
                const myName = profile?.displayName || user?.email || '不明';
                const isHost = profile?.role === 'owner' || store?.ownerId === user?.uid;
                const handleComplete = async (e: React.MouseEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (task.isDone || isRestricted) return;
                  await updateDoc(doc(db, 'tasks', task.id), {
                    status: '完了報告',
                    isDone: true,
                    completedBy: { uid, name: myName, completedAt: new Date().toISOString() },
                  });
                };
                const handleCancel = async (e: React.MouseEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isRestricted) return;
                  await updateDoc(doc(db, 'tasks', task.id), {
                    status: '未着手',
                    isDone: false,
                    completedBy: null,
                  });
                };
                const handleHostConfirm = async (e: React.MouseEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isRestricted) return;
                  await updateDoc(doc(db, 'tasks', task.id), {
                    status: '責任者確認済み',
                    isArchived: true,
                    isDone: true,
                    confirmedBy: { uid, name: myName, confirmedAt: new Date().toISOString() },
                  });
                };
                return (
                  <li key={task.id} className="py-3">
                    <div className="flex items-center gap-3">
                      {/* 完了ボタン */}
                      <button
                        onClick={task.isDone ? handleCancel : handleComplete}
                        className={`w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                          task.isDone
                            ? 'bg-green-500 border-green-500'
                            : 'border-gray-300 hover:border-blue-400 active:bg-blue-50'
                        }`}
                      >
                        {task.isDone && (
                          <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                      {/* タスク名 + 期限 + 完了者 */}
                      <Link to={`/tasks/${task.id}`} className="flex-1 min-w-0 active:opacity-70">
                        <p className={`text-sm font-medium truncate ${task.isDone ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                          {ttr.title}
                        </p>
                        {!task.isDone && task.dueDate && (
                          <p className={`text-xs mt-0.5 ${task.dueDate < today ? 'text-red-500 font-medium' : task.dueDate === today ? 'text-amber-600' : 'text-gray-400'}`}>
                            {task.dueDate < today ? '期限切れ' : task.dueDate === today ? '今日まで' : `〜${new Date(task.dueDate + 'T00:00:00').getMonth() + 1}/${new Date(task.dueDate + 'T00:00:00').getDate()}`}
                          </p>
                        )}
                        {task.completedBy && (
                          <p className="text-xs text-green-600 mt-0.5">
                            {task.completedBy.name} が完了
                          </p>
                        )}
                      </Link>
                      {/* ホスト確認ボタン */}
                      {isHost && task.isDone && (
                        <button
                          onClick={handleHostConfirm}
                          className="shrink-0 text-xs text-green-600 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg font-medium active:bg-green-100"
                        >
                          確認
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* 未確認の共有 */}
        <Section title={t('home.unread')} count={activeMemos.length} accentColor="amber">
          {activeMemos.length === 0 ? (
            <EmptyState text={t('home.allRead')} />
          ) : (
            <ul className="divide-y divide-gray-100">
              {activeMemos.map((memo, idx) => {
                const iConfirmed = (memo.confirmedBy ?? []).some((c) => c.uid === uid);
                const confirmedCount = (memo.confirmedBy ?? []).length;
                const atr = activeTranslated[idx] ?? { title: memo.title, body: memo.body };
                return (
                  <li key={memo.id}>
                    <Link to={`/memos/${memo.id}`} className="py-3 block active:bg-gray-50">
                      <div className="flex items-start gap-3">
                        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${iConfirmed ? 'bg-green-400' : 'bg-amber-500'}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-gray-800 truncate flex-1">{atr.title || atr.body}</p>
                            {iConfirmed ? (
                              <span className="text-[10px] text-green-600 bg-green-50 px-1.5 py-0.5 rounded shrink-0">確認済み</span>
                            ) : (
                              <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">要確認</span>
                            )}
                          </div>
                          {atr.body && atr.title && (
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{atr.body}</p>
                          )}
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-gray-400">{memo.authorName}</span>
                            <span className="text-xs text-gray-300">|</span>
                            <span className="text-xs text-gray-400">{formatDate(memo.createdAt)}</span>
                            <span className="text-xs text-gray-400 ml-auto">{confirmedCount}名確認</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* 完了済みへの導線 */}
        {archivedCount > 0 && (
          <Link to="/archive" className="block bg-white rounded-2xl shadow-sm px-5 py-3 active:bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-sm text-gray-600">完了済み</span>
                <span className="text-xs text-gray-400">{archivedCount}件</span>
              </div>
              <span className="text-xs text-gray-400">→</span>
            </div>
          </Link>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

function Section({
  title,
  count,
  accentColor,
  children,
}: {
  title: string;
  count: number;
  accentColor: string;
  children: React.ReactNode;
}) {
  const badgeColors: Record<string, string> = {
    red: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-gray-900">{title}</h2>
        <span
          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
            badgeColors[accentColor] ?? 'bg-gray-100 text-gray-600'
          }`}
        >
          {count}件
        </span>
      </div>
      {children}
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="text-sm text-gray-400 py-6 text-center">{text}</p>;
}
