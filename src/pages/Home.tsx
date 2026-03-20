import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { mockMemos, mockTasks } from '../lib/mockData';
import BottomNav from '../components/BottomNav';
import type { Store } from '../types';

const today = new Date().toISOString().split('T')[0];

const importantMemos = mockMemos.filter((m) => m.isImportant).slice(0, 3);
const todayTasks = mockTasks.filter((t) => t.dueDate === today);
const unreadMemos = mockMemos.filter((m) => !m.isRead);

const unconfirmedCount = unreadMemos.length;

export default function Home() {
  const { profile } = useAuth();
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) {
        setStore({ id: snap.id, ...snap.data() } as Store);
      }
    });
    return unsubscribe;
  }, [profile?.storeId]);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* ヘッダー */}
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-4">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-800">つなぐ</h1>
              <p className="text-sm text-gray-500 mt-0.5">{store?.name ?? '読み込み中...'}</p>
            </div>
            {unconfirmedCount > 0 && (
              <div className="flex items-center gap-1.5 bg-red-50 text-red-600 px-3 py-1.5 rounded-full text-sm font-medium">
                <span className="w-2 h-2 bg-red-500 rounded-full" />
                未確認 {unconfirmedCount}件
              </div>
            )}
          </div>
        </div>
      </header>

      {/* コンテンツ */}
      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* 重要メモ */}
        <Section title="重要メモ" count={importantMemos.length} accentColor="red">
          {importantMemos.length === 0 ? (
            <EmptyState text="重要なメモはありません" />
          ) : (
            <ul className="divide-y divide-gray-100">
              {importantMemos.map((memo) => (
                <li key={memo.id} className="py-3 flex gap-3">
                  <span className="mt-1 w-2 h-2 bg-red-500 rounded-full shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">
                      {memo.title}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                      {memo.body}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{memo.authorName}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* 今日のタスク */}
        <Section title="今日のタスク" count={todayTasks.length} accentColor="blue">
          {todayTasks.length === 0 ? (
            <EmptyState text="今日のタスクはありません" />
          ) : (
            <ul className="divide-y divide-gray-100">
              {todayTasks.map((task) => (
                <li key={task.id} className="py-3 flex items-center gap-3">
                  <span
                    className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                      task.isDone
                        ? 'bg-blue-500 border-blue-500'
                        : 'border-gray-300'
                    }`}
                  >
                    {task.isDone && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </span>
                  <span
                    className={`text-sm ${
                      task.isDone
                        ? 'text-gray-400 line-through'
                        : 'text-gray-800'
                    }`}
                  >
                    {task.title}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* 未確認メモ */}
        <Section title="未確認メモ" count={unreadMemos.length} accentColor="amber">
          {unreadMemos.length === 0 ? (
            <EmptyState text="未確認のメモはありません" />
          ) : (
            <ul className="divide-y divide-gray-100">
              {unreadMemos.map((memo) => (
                <li key={memo.id} className="py-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-1.5 w-2 h-2 bg-amber-500 rounded-full shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {memo.title}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                        {memo.body}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-400">
                          {memo.authorName}
                        </span>
                        <span className="text-xs text-gray-300">|</span>
                        <span className="text-xs text-gray-400">
                          {memo.createdAt}
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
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
    <section className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-semibold text-gray-800">{title}</h2>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${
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
  return <p className="text-sm text-gray-400 py-4 text-center">{text}</p>;
}
