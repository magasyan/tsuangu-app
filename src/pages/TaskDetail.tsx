import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import type { Task, TaskPriority, TaskStatus } from '../types';
import { getLocalDate, getTomorrowDate } from '../lib/date';
import { useTranslate } from '../hooks/useTranslate';

const priorityLabel: Record<TaskPriority, { emoji: string; bg: string }> = {
  '至急':   { emoji: '🔴', bg: 'bg-red-100 text-red-700' },
  '今日中': { emoji: '🟡', bg: 'bg-amber-100 text-amber-700' },
  '後でOK': { emoji: '🔵', bg: 'bg-blue-100 text-blue-700' },
};

const statusConfig: Record<TaskStatus, { bg: string; label: string }> = {
  '未着手':       { bg: 'bg-gray-100 text-gray-600 border-gray-300', label: '未着手' },
  '対応中':       { bg: 'bg-amber-50 text-amber-700 border-amber-400', label: '対応中' },
  '完了報告':     { bg: 'bg-blue-50 text-blue-700 border-blue-400', label: '完了報告' },
  '責任者確認済み': { bg: 'bg-green-50 text-green-700 border-green-400', label: '責任者確認済み' },
};

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [showToast, setShowToast] = useState('');

  const myName = profile?.displayName || user?.email || '不明';
  const uid = user?.uid ?? '';
  const { isRestricted } = usePlan();
  const isHost = profile?.role === 'owner';

  useEffect(() => {
    if (!id) return;
    const unsubscribe = onSnapshot(doc(db, 'tasks', id), (snap) => {
      if (snap.exists()) {
        setTask({ id: snap.id, ...snap.data() } as Task);
      } else {
        setTask(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [id]);

  const toast = (msg: string) => {
    setShowToast(msg);
    setTimeout(() => setShowToast(''), 2000);
  };

  // スタッフ: 対応中にする
  const handleStart = async () => {
    if (!id || isRestricted) return;
    await updateDoc(doc(db, 'tasks', id), { status: '対応中' });
    toast('対応中にしました');
  };

  // スタッフ: 完了報告
  const handleComplete = async () => {
    if (!id || isRestricted) return;
    await updateDoc(doc(db, 'tasks', id), {
      status: '完了報告',
      isDone: true,
      completedBy: { uid, name: myName, completedAt: new Date().toISOString() },
    });
    toast('完了報告しました');
  };

  // スタッフ: 未着手に戻す
  const handleRevert = async () => {
    if (!id || isRestricted) return;
    await updateDoc(doc(db, 'tasks', id), {
      status: '未着手',
      isDone: false,
      completedBy: null,
    });
    toast('未着手に戻しました');
  };

  // 責任者: 差し戻す
  const handleSendBack = async (toStatus: '未着手' | '対応中') => {
    if (!id) return;
    await updateDoc(doc(db, 'tasks', id), {
      status: toStatus,
      isDone: false,
      completedBy: null,
    });
    toast(`${toStatus}に差し戻しました`);
  };

  // 責任者: 確認済みにする → アーカイブ
  const handleManagerConfirm = async () => {
    if (!id) return;
    await updateDoc(doc(db, 'tasks', id), {
      status: '責任者確認済み',
      isArchived: true,
      isDone: true,
      confirmedBy: { uid, name: myName, confirmedAt: new Date().toISOString() },
    });
    navigate('/tasks');
  };

  const formatDueDate = (dueDate: string): string => {
    if (!dueDate) return '';
    if (dueDate === getLocalDate()) return '今日';
    if (dueDate === getTomorrowDate()) return '明日';
    const d = new Date(dueDate + 'T00:00:00');
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-400 text-sm">読み込み中...</p>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-400 text-sm">タスクが見つかりません</p>
        <Link to="/tasks" className="text-blue-500 text-sm">一覧に戻る</Link>
      </div>
    );
  }

  const pl = priorityLabel[task.priority] ?? { emoji: '', bg: 'bg-gray-100 text-gray-600' };
  const isOverdue = !task.isDone && task.dueDate < getLocalDate();
  const currentStatus: TaskStatus = task.status ?? '未着手';
  const sc = statusConfig[currentStatus] ?? statusConfig['未着手'];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/tasks" className="text-blue-500 text-sm">← 一覧に戻る</Link>
          <h1 className="text-base font-semibold text-gray-800">タスク詳細</h1>
          {task.authorId === uid ? (
            <Link to={`/tasks/${id}/edit`} className="text-blue-500 text-sm">編集</Link>
          ) : (
            <div className="w-16" />
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* タグ行 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${pl.bg}`}>
            <span>{pl.emoji}</span>
            <span>{task.priority}</span>
          </span>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${isOverdue ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'}`}>
            {isOverdue ? '期限切れ' : formatDueDate(task.dueDate)}
          </span>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${sc.bg}`}>
            {sc.label}
          </span>
          <span className="text-xs text-gray-400">担当: {task.assignee}</span>
        </div>

        {/* タスク内容 */}
        <TranslatedTaskContent title={task.title} description={task.description} isDone={task.isDone} authorName={task.authorName} />

        {/* 対応履歴 */}
        {(task.completedBy || task.confirmedBy) && (
          <section className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 mb-1">対応履歴</h3>
            {task.completedBy && (
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-xs text-gray-600">完了報告: {task.completedBy.name}</span>
                <span className="text-xs text-gray-400 ml-auto">
                  {new Date(task.completedBy.completedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )}
            {task.confirmedBy && (
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-green-500 text-white flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-xs text-green-700 font-medium">責任者確認: {task.confirmedBy.name}</span>
                <span className="text-xs text-gray-400 ml-auto">
                  {new Date(task.confirmedBy.confirmedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )}
          </section>
        )}

        {/* スタッフ用アクション */}
        {currentStatus !== '責任者確認済み' && (
          <section className="space-y-2">
            {currentStatus === '未着手' && (
              <>
                <button
                  onClick={handleStart}
                  className="w-full py-3 bg-amber-500 text-white font-semibold rounded-lg hover:bg-amber-600 active:bg-amber-700 transition-colors text-sm"
                >
                  対応中にする
                </button>
                <button
                  onClick={handleComplete}
                  className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors text-sm"
                >
                  完了報告する
                </button>
              </>
            )}
            {currentStatus === '対応中' && (
              <>
                <button
                  onClick={handleComplete}
                  className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors text-sm"
                >
                  完了報告する
                </button>
                <button
                  onClick={handleRevert}
                  className="w-full py-3 bg-white text-gray-500 font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors text-sm"
                >
                  未着手に戻す
                </button>
              </>
            )}
            {currentStatus === '完了報告' && (
              <button
                onClick={handleRevert}
                className="w-full py-3 bg-white text-gray-500 font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors text-sm"
              >
                未着手に戻す
              </button>
            )}
          </section>
        )}

        {/* 責任者用 */}
        {isHost && currentStatus !== '責任者確認済み' && (
          <section className="space-y-2 pb-8">
            <p className="text-xs text-gray-400 text-center mb-1">責任者・店長用</p>
            <button
              onClick={handleManagerConfirm}
              className="w-full py-3 bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600 active:bg-green-700 transition-colors text-sm"
            >
              確認して完了にする（保管する）
            </button>
            {(currentStatus === '完了報告' || currentStatus === '対応中') && (
              <button
                onClick={() => handleSendBack('未着手')}
                className="w-full py-3 bg-white text-red-500 font-semibold rounded-lg border border-red-300 hover:bg-red-50 transition-colors text-sm"
              >
                未着手に差し戻す
              </button>
            )}
          </section>
        )}
      </main>

      {showToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg">
          {showToast}
        </div>
      )}
    </div>
  );
}

function TranslatedTaskContent({ title, description, isDone, authorName }: { title: string; description: string; isDone: boolean; authorName: string }) {
  const translatedTitle = useTranslate(title);
  const translatedDesc = useTranslate(description);

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-4">
      <h2 className={`text-lg font-bold mb-2 ${isDone ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
        {translatedTitle}
      </h2>
      {translatedDesc ? (
        <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">{translatedDesc}</p>
      ) : (
        <p className="text-sm text-gray-400">補足説明なし</p>
      )}
      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100">
        <span className="text-xs text-gray-500">{authorName}</span>
      </div>
    </section>
  );
}
