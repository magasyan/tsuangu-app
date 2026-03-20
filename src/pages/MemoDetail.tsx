import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, onSnapshot, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Memo, MemoStatus, MemoPriority } from '../types';

const STATUSES: MemoStatus[] = ['未対応', '対応中', '完了報告'];

const priorityStyle: Record<MemoPriority, string> = {
  '至急': 'bg-red-100 text-red-700',
  '今日中': 'bg-amber-100 text-amber-700',
  '明日対応': 'bg-blue-100 text-blue-700',
};

const categoryStyle: Record<string, string> = {
  '引き継ぎ': 'bg-purple-100 text-purple-700',
  '売り切れ': 'bg-rose-100 text-rose-700',
  '発注': 'bg-green-100 text-green-700',
  '仕込み': 'bg-orange-100 text-orange-700',
  '注意': 'bg-yellow-100 text-yellow-700',
  '改善': 'bg-teal-100 text-teal-700',
};

const statusStyle: Record<MemoStatus, string> = {
  '未対応': 'bg-gray-100 text-gray-600 border-gray-300',
  '対応中': 'bg-amber-50 text-amber-700 border-amber-400',
  '完了報告': 'bg-green-50 text-green-700 border-green-400',
};

// 仮のメンバー一覧（将来的にはFirestoreから取得）
const ALL_MEMBERS = [
  { uid: 'member1', name: '田中 店長' },
  { uid: 'member2', name: '佐藤 マネージャー' },
  { uid: 'member3', name: '鈴木 副店長' },
  { uid: 'member4', name: '高橋 スタッフ' },
  { uid: 'member5', name: '伊藤 スタッフ' },
];

export default function MemoDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [memo, setMemo] = useState<Memo | null>(null);
  const [loading, setLoading] = useState(true);

  // リアルタイム取得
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

  // 既読を自動登録
  useEffect(() => {
    if (!memo || !user || !id) return;
    const readBy: Memo['readBy'] = memo.readBy ?? [];
    const alreadyRead = readBy.some((r) => r.uid === user.uid);
    if (!alreadyRead) {
      updateDoc(doc(db, 'memos', id), {
        readBy: arrayUnion({
          uid: user.uid,
          name: user.email ?? '不明',
          readAt: new Date().toISOString(),
        }),
      }).catch(console.error);
    }
  }, [memo, user, id]);

  const handleStatusChange = async (newStatus: MemoStatus) => {
    if (!id) return;
    await updateDoc(doc(db, 'memos', id), { status: newStatus });
  };

  const handleArchive = async () => {
    if (!id) return;
    await updateDoc(doc(db, 'memos', id), { isArchived: true, status: '完了報告' });
    navigate('/memos');
  };

  const handleKeep = async () => {
    if (!id) return;
    await updateDoc(doc(db, 'memos', id), { status: '完了報告' });
    navigate('/memos');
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

  const readBy = memo.readBy ?? [];
  const readUids = new Set(readBy.map((r) => r.uid));
  // 現在のログインユーザーもメンバー一覧に含める
  const membersWithSelf = ALL_MEMBERS.some((m) => m.uid === user?.uid)
    ? ALL_MEMBERS
    : [...ALL_MEMBERS, { uid: user?.uid ?? '', name: user?.email ?? '不明' }];
  const confirmedMembers = membersWithSelf.filter((m) => readUids.has(m.uid));
  const unconfirmedMembers = membersWithSelf.filter((m) => !readUids.has(m.uid));

  const currentStatus = memo.status ?? '未対応';
  const currentIdx = STATUSES.indexOf(currentStatus);
  const nextStatus = currentIdx < STATUSES.length - 1 ? STATUSES[currentIdx + 1] : null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ヘッダー */}
      <header className="bg-white border-b border-gray-200 px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/memos" className="text-blue-500 text-sm">
            ← 一覧に戻る
          </Link>
          <h1 className="text-base font-semibold text-gray-800">メモ詳細</h1>
          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* タグ行 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryStyle[memo.category] ?? 'bg-gray-100 text-gray-600'}`}>
            {memo.category}
          </span>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${priorityStyle[memo.priority] ?? 'bg-gray-100 text-gray-600'}`}>
            {memo.priority}
          </span>
          {memo.isImportant && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-500 text-white">
              重要
            </span>
          )}
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${statusStyle[currentStatus]}`}>
            {currentStatus}
          </span>
        </div>

        {/* タイトル + 本文 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <h2 className="text-lg font-bold text-gray-800 mb-2">{memo.title}</h2>
          {memo.body ? (
            <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">
              {memo.body}
            </p>
          ) : (
            <p className="text-sm text-gray-400">本文なし</p>
          )}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">{memo.authorName}</span>
            <span className="text-xs text-gray-300">|</span>
            <span className="text-xs text-gray-500">{formatDate(memo.createdAt)}</span>
          </div>
        </section>

        {/* 状態変更 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">対応状況</h3>
          <div className="flex gap-2">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => handleStatusChange(s)}
                className={`flex-1 py-2 text-xs font-medium rounded-lg border-2 transition-colors ${
                  currentStatus === s
                    ? statusStyle[s]
                    : 'bg-white text-gray-400 border-gray-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          {nextStatus && (
            <button
              onClick={() => handleStatusChange(nextStatus)}
              className="w-full mt-3 py-2.5 bg-blue-500 text-white text-sm font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors"
            >
              「{nextStatus}」に進める
            </button>
          )}
        </section>

        {/* 確認状況 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">確認状況</h3>

          {/* 確認済み */}
          <div className="mb-3">
            <p className="text-xs font-medium text-green-600 mb-1.5">
              確認済み（{confirmedMembers.length}名）
            </p>
            {confirmedMembers.length === 0 ? (
              <p className="text-xs text-gray-400 pl-2">まだ誰も確認していません</p>
            ) : (
              <ul className="space-y-1.5">
                {confirmedMembers.map((m) => (
                  <li key={m.uid} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                    <span className="text-sm text-gray-700">{m.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 未確認 */}
          <div>
            <p className="text-xs font-medium text-gray-400 mb-1.5">
              未確認（{unconfirmedMembers.length}名）
            </p>
            {unconfirmedMembers.length === 0 ? (
              <p className="text-xs text-gray-400 pl-2">全員確認済みです</p>
            ) : (
              <ul className="space-y-1.5">
                {unconfirmedMembers.map((m) => (
                  <li key={m.uid} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                    </span>
                    <span className="text-sm text-gray-400">{m.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 責任者確認ボタン */}
        <section className="space-y-2 pb-8">
          <button
            onClick={handleArchive}
            className="w-full py-3 bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600 active:bg-green-700 transition-colors text-sm"
          >
            完了にする（保管する）
          </button>
          <button
            onClick={handleKeep}
            className="w-full py-3 bg-white text-gray-600 font-semibold rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors text-sm"
          >
            確認して保留する（一覧に残す）
          </button>
        </section>
      </main>
    </div>
  );
}
