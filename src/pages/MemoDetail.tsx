import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, collection, query, where, onSnapshot, updateDoc, deleteDoc, addDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getLocalDate } from '../lib/date';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import type { Memo, MemoStatus, MemoPriority, PostLabel, UserProfile } from '../types';
import { useTranslate } from '../hooks/useTranslate';

const priorityStyle: Record<MemoPriority, string> = {
  '至急': 'bg-red-100 text-red-700',
  '今日中': 'bg-amber-100 text-amber-700',
  '明日対応': 'bg-blue-100 text-blue-700',
};

const labelStyle: Record<PostLabel, string> = {
  '至急': 'bg-red-500 text-white',
  '重要': 'bg-amber-500 text-white',
  '共有': 'bg-blue-100 text-blue-700',
};

const categoryStyle: Record<string, string> = {
  '引き継ぎ': 'bg-purple-100 text-purple-700',
  '売り切れ': 'bg-rose-100 text-rose-700',
  '発注': 'bg-green-100 text-green-700',
  '仕込み': 'bg-orange-100 text-orange-700',
  '注意': 'bg-yellow-100 text-yellow-700',
  '改善': 'bg-teal-100 text-teal-700',
};

const statusConfig: Record<MemoStatus, { bg: string; label: string }> = {
  '未確認': { bg: 'bg-gray-100 text-gray-600 border-gray-300', label: '未確認' },
  '確認済み': { bg: 'bg-blue-50 text-blue-700 border-blue-400', label: '確認済み' },
  'タスク化済み': { bg: 'bg-purple-50 text-purple-700 border-purple-400', label: 'タスク化済み' },
  '責任者確認済み': { bg: 'bg-green-50 text-green-700 border-green-400', label: '責任者確認済み' },
  '保留': { bg: 'bg-amber-50 text-amber-700 border-amber-400', label: '保留' },
};

export default function MemoDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [memo, setMemo] = useState<Memo | null>(null);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showToast, setShowToast] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { isRestricted } = usePlan();
  const myName = profile?.displayName || user?.email || '不明';
  const uid = user?.uid ?? '';
  const isHost = profile?.role === 'owner';

  // メモをリアルタイム取得
  useEffect(() => {
    if (!id) return;
    const unsubscribe = onSnapshot(doc(db, 'memos', id), (snap) => {
      if (snap.exists()) {
        setMemo({ id: snap.id, ...snap.data() } as Memo);
      } else {
        setMemo(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [id]);

  // 店舗メンバーをリアルタイム取得
  useEffect(() => {
    if (!profile?.storeId) return;
    const q = query(collection(db, 'users'), where('storeId', '==', profile.storeId));
    const unsubscribe = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile));
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const confirmedBy = memo?.confirmedBy ?? [];
  const confirmedUids = new Set(confirmedBy.map((c) => c.uid));
  const alreadyConfirmed = confirmedUids.has(uid);

  const confirmedMembers = members.filter((m) => confirmedUids.has(m.uid));
  const unconfirmedMembers = members.filter((m) => !confirmedUids.has(m.uid));

  // 「確認した」ボタン（個人確認のみ。全体ステータスは変えない）
  const handleConfirm = async () => {
    if (!id || alreadyConfirmed || isRestricted) return;
    const newConfirmedBy = [...confirmedBy, { uid, name: myName, confirmedAt: new Date().toISOString() }];
    const allConfirmed = members.length > 0 && members.every((m) => newConfirmedBy.some((c) => c.uid === m.uid));
    await updateDoc(doc(db, 'memos', id), {
      confirmedBy: arrayUnion({
        uid,
        name: myName,
        confirmedAt: new Date().toISOString(),
      }),
      // 全員確認済みの場合のみステータスを「確認済み」に変更
      ...(allConfirmed ? { status: '確認済み' } : {}),
    });
    toast('確認しました');
  };

  // 責任者確認 → アーカイブ
  const handleManagerComplete = async () => {
    if (!id) return;
    await updateDoc(doc(db, 'memos', id), {
      status: '責任者確認済み',
      isArchived: true,
      managerConfirmedBy: {
        uid,
        name: myName,
        confirmedAt: new Date().toISOString(),
      },
    });
    navigate('/memos');
  };

  // 責任者: タスク化する
  const handleConvertToTask = async () => {
    if (!id || !memo) return;
    try {
      const taskRef = await addDoc(collection(db, 'tasks'), {
        title: memo.title || '（タイトルなし）',
        description: memo.body || '',
        imageUrl: memo.imageUrl || '',
        priority: memo.priority === '明日対応' ? '今日中' : memo.priority === '至急' ? '至急' : '今日中',
        status: '未着手',
        dueDate: getLocalDate(),
        assignee: '全員',
        scope: memo.scope || '全員',
        isDone: false,
        isArchived: false,
        sourcePostId: id,
        completedBy: null,
        confirmedBy: null,
        storeId: memo.storeId,
        authorId: uid,
        authorName: myName,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'memos', id), {
        status: 'タスク化済み',
        convertedToTask: true,
        convertedTaskId: taskRef.id,
      });
      toast('タスク化しました');
    } catch (err) {
      console.error('Convert to task error:', err);
      toast('タスク化に失敗しました');
    }
  };

  // 責任者確認 → 保留
  const handleManagerHold = async () => {
    if (!id) return;
    await updateDoc(doc(db, 'memos', id), {
      status: '保留',
      managerConfirmedBy: {
        uid,
        name: myName,
        confirmedAt: new Date().toISOString(),
      },
    });
    toast('保留にしました');
  };

  // 投稿削除
  const canDelete = memo?.authorId === uid || isHost;
  const handleDelete = async () => {
    if (!id) return;
    try {
      await deleteDoc(doc(db, 'memos', id));
      navigate('/posts');
    } catch (err) {
      console.error('Delete error:', err);
      toast('削除に失敗しました');
    }
    setShowDeleteConfirm(false);
  };

  const toast = (msg: string) => {
    setShowToast(msg);
    setTimeout(() => setShowToast(''), 2000);
  };

  const formatDate = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val) {
      const d = (val as { toDate: () => Date }).toDate();
      return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof val === 'string') return val;
    return '';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-400 text-sm">読み込み中...</p>
      </div>
    );
  }

  if (!memo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-400 text-sm">メモが見つかりません</p>
        <Link to="/memos" className="text-blue-500 text-sm">一覧に戻る</Link>
      </div>
    );
  }

  const currentStatus: MemoStatus = memo.status ?? '未確認';
  const sc = statusConfig[currentStatus] ?? statusConfig['未確認'];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/memos" className="text-blue-500 text-sm">← 一覧に戻る</Link>
          <h1 className="text-base font-semibold text-gray-800">投稿詳細</h1>
          {memo.authorId === uid ? (
            <Link to={`/memos/${id}/edit`} className="text-blue-500 text-sm">編集</Link>
          ) : (
            <div className="w-16" />
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* 写真 */}
        {memo.imageUrls && memo.imageUrls.length > 0 ? (
          <div className={`grid gap-2 ${memo.imageUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {memo.imageUrls.map((url, i) => (
              <img key={i} src={url} alt="" className="w-full rounded-2xl object-cover max-h-64" />
            ))}
          </div>
        ) : memo.imageUrl ? (
          <img src={memo.imageUrl} alt="" className="w-full rounded-2xl object-cover max-h-64" />
        ) : null}

        {/* タグ行 */}
        <div className="flex items-center gap-2 flex-wrap">
          {memo.label && (
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${labelStyle[memo.label] ?? 'bg-gray-100 text-gray-600'}`}>
              {memo.label}
            </span>
          )}
          {memo.category && (
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryStyle[memo.category] ?? 'bg-gray-100 text-gray-600'}`}>
              {memo.category}
            </span>
          )}
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${priorityStyle[memo.priority] ?? 'bg-gray-100 text-gray-600'}`}>
            {memo.priority}
          </span>
          {memo.isImportant && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-500 text-white">重要</span>
          )}
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${sc.bg}`}>
            {sc.label}
          </span>
          {memo.scope && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
              {memo.scope}
            </span>
          )}
        </div>

        {/* タイトル + 本文 */}
        <TranslatedContent
          title={memo.title}
          body={memo.body}
          authorName={memo.authorName}
          date={formatDate(memo.createdAt)}
        />

        {/* 確認ボタン */}
        {currentStatus !== '責任者確認済み' && (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">あなたの確認</h3>
            {alreadyConfirmed ? (
              <div className="flex items-center gap-2 py-2">
                <span className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-sm text-green-700 font-medium">確認済みです</span>
              </div>
            ) : (
              <button
                onClick={handleConfirm}
                className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors text-sm"
              >
                確認した
              </button>
            )}
          </section>
        )}

        {/* 確認状況一覧 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            確認状況（{confirmedMembers.length}/{members.length}名）
          </h3>

          {/* 確認済みユーザー */}
          {confirmedMembers.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-medium text-green-600 mb-1.5">
                確認済み（{confirmedMembers.length}名）
              </p>
              <ul className="space-y-1.5">
                {confirmedMembers.map((m) => {
                  const entry = confirmedBy.find((c) => c.uid === m.uid);
                  return (
                    <li key={m.uid} className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                      <span className="text-sm text-gray-700">{m.displayName || m.email}</span>
                      <span className="text-xs text-gray-400 ml-auto">
                        {entry?.confirmedAt ? new Date(entry.confirmedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 未確認ユーザー */}
          {unconfirmedMembers.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-400 mb-1.5">
                未確認（{unconfirmedMembers.length}名）
              </p>
              <ul className="space-y-1.5">
                {unconfirmedMembers.map((m) => (
                  <li key={m.uid} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                    </span>
                    <span className="text-sm text-gray-400">{m.displayName || m.email}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {members.length === 0 && (
            <p className="text-xs text-gray-400 py-2">メンバー情報を読み込み中...</p>
          )}

          {/* 責任者確認 */}
          {memo.managerConfirmedBy && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-green-500 text-white flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-sm font-medium text-green-700">責任者確認済み</span>
                <span className="text-xs text-gray-400 ml-auto">{memo.managerConfirmedBy.name}</span>
              </div>
            </div>
          )}
        </section>

        {/* 責任者アクション */}
        {isHost && currentStatus !== '責任者確認済み' && (
          <section className="space-y-2 pb-4">
            <p className="text-xs text-gray-400 text-center mb-1">責任者・店長用</p>
            {!memo.convertedToTask && (
              <button
                onClick={handleConvertToTask}
                className="w-full py-3 bg-purple-500 text-white font-semibold rounded-lg hover:bg-purple-600 active:bg-purple-700 transition-colors text-sm"
              >
                タスク化する
              </button>
            )}
            {memo.convertedToTask && memo.convertedTaskId && (
              <Link
                to={`/tasks/${memo.convertedTaskId}`}
                className="block w-full py-3 bg-purple-50 text-purple-700 font-semibold rounded-lg border border-purple-300 text-center text-sm"
              >
                タスクを見る
              </Link>
            )}
            <button
              onClick={handleManagerComplete}
              className="w-full py-3 bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600 active:bg-green-700 transition-colors text-sm"
            >
              完了にする（保管する）
            </button>
            <button
              onClick={handleManagerHold}
              className="w-full py-3 bg-white text-gray-600 font-semibold rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors text-sm"
            >
              確認して保留する（一覧に残す）
            </button>
          </section>
        )}

        {/* 削除ボタン */}
        {canDelete && (
          <section className="pb-8">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full py-3 bg-white text-red-500 font-semibold rounded-lg border border-red-300 hover:bg-red-50 transition-colors text-sm"
            >
              この投稿を削除する
            </button>
          </section>
        )}

        {/* 削除確認ダイアログ */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-6">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
              <h3 className="text-base font-bold text-gray-900 mb-2">この投稿を削除しますか？</h3>
              <p className="text-sm text-gray-500 mb-5">削除すると元に戻せません。</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-lg text-sm"
                >
                  キャンセル
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 py-2.5 bg-red-500 text-white font-semibold rounded-lg text-sm"
                >
                  削除する
                </button>
              </div>
            </div>
          </div>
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

function TranslatedContent({ title, body, authorName, date }: { title: string; body: string; authorName: string; date: string }) {
  const translatedTitle = useTranslate(title);
  const translatedBody = useTranslate(body);

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-4">
      <h2 className="text-lg font-bold text-gray-800 mb-2">{translatedTitle}</h2>
      {translatedBody ? (
        <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">{translatedBody}</p>
      ) : (
        <p className="text-sm text-gray-400">本文なし</p>
      )}
      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100">
        <span className="text-xs text-gray-500">{authorName}</span>
        <span className="text-xs text-gray-300">|</span>
        <span className="text-xs text-gray-500">{date}</span>
      </div>
    </section>
  );
}
