import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { collection, query, where, getDocs, getDoc, doc, setDoc, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Store } from '../types';
import { checkMemberLimit } from '../lib/memberLimit';

export default function JoinByLink() {
  const { code } = useParams<{ code: string }>();
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'joining' | 'done' | 'error' | 'already'>('loading');
  const [storeName, setStoreName] = useState('');
  const [error, setError] = useState('');
  const joiningRef = useRef(false);

  useEffect(() => {
    if (authLoading) return;

    // 未ログイン → 新規登録画面へ（招待コードを保持）
    if (!user) {
      sessionStorage.setItem('pendingInviteCode', code ?? '');
      navigate('/signup', { replace: true });
      return;
    }

    // すでに店舗に所属しているかチェック
    if (profile?.storeId) {
      // 所属店舗が削除済みかどうか確認
      const checkStore = async () => {
        try {
          const storeSnap = await getDoc(doc(db, 'stores', profile.storeId));
          const storeData = storeSnap.data() as Store | undefined;
          if (storeSnap.exists() && !storeData?.isDeleted) {
            setStatus('already');
            return;
          }
        } catch { /* ignore */ }
        // 削除済み or 見つからない → 参加を許可
        if (!joiningRef.current) {
          joiningRef.current = true;
          joinStore();
        }
      };
      checkStore();
      return;
    }

    // 参加処理（二重実行防止）
    if (!joiningRef.current) {
      joiningRef.current = true;
      joinStore();
    }
  }, [authLoading, user, profile?.storeId]);

  const joinStore = async () => {
    if (!code || !user) return;
    setStatus('joining');

    try {
      const upperCode = code.toUpperCase();
      const q = query(collection(db, 'stores'), where('inviteCode', '==', upperCode));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setError('招待コードが無効です');
        setStatus('error');
        return;
      }

      const storeDoc = snapshot.docs[0];
      const storeData = storeDoc.data();
      const storeObj = { id: storeDoc.id, ...storeData } as Store;

      // メンバー上限チェック
      const limitCheck = checkMemberLimit(storeObj);
      if (!limitCheck.ok) {
        setError(limitCheck.message);
        setStatus('error');
        return;
      }

      // 削除済み店舗チェック
      if (storeObj.isDeleted) {
        setError('この店舗は削除されています');
        setStatus('error');
        return;
      }

      // メンバーに追加
      await updateDoc(doc(db, 'stores', storeDoc.id), {
        memberIds: arrayUnion(user.uid),
      });

      // 既存ユーザー情報を確認
      const existingUser = await getDoc(doc(db, 'users', user.uid));
      const existingData = existingUser.data();

      // ユーザープロフィール作成（既存フィールドを保持）
      await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        storeId: storeDoc.id,
        role: 'staff',
        createdAt: serverTimestamp(),
      }, { merge: true });

      // displayNameが未設定の場合のみ設定
      if (!existingData?.displayName) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: user.email?.split('@')[0] ?? '',
        });
      }

      setStoreName(storeData.name ?? '');
      setStatus('done');

      setTimeout(() => navigate('/', { replace: true }), 1500);
    } catch (err) {
      console.error('Join error:', err);
      setError('参加に失敗しました。もう一度お試しください。');
      setStatus('error');
      joiningRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-3xl font-bold text-gray-800 mb-6">店つなぎ</h1>

        {status === 'loading' && (
          <p className="text-gray-400 text-sm">読み込み中...</p>
        )}

        {status === 'joining' && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <p className="text-gray-600 text-sm">店舗に参加しています...</p>
          </div>
        )}

        {status === 'done' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-3">
            <span className="w-12 h-12 mx-auto rounded-full bg-green-100 text-green-600 flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <p className="text-lg font-bold text-gray-800">{storeName}</p>
            <p className="text-sm text-green-600 font-medium">参加しました！</p>
            <p className="text-xs text-gray-400">ホームに移動します...</p>
          </div>
        )}

        {status === 'already' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <p className="text-sm font-bold text-gray-800">すでに別の店舗に所属しています</p>
            <div className="bg-amber-50 rounded-xl px-4 py-3 space-y-1">
              <p className="text-xs text-amber-700 font-medium">この招待に参加するには</p>
              <p className="text-xs text-amber-600">現在の店舗から抜けてから、もう一度この招待リンクを開いてください。</p>
            </div>
            <p className="text-xs text-gray-400">マイページ → 「店舗を抜ける」から操作できます</p>
            <div className="space-y-2">
              <Link to="/profile" className="block w-full py-3 bg-blue-500 text-white font-semibold rounded-xl text-sm text-center">
                マイページへ
              </Link>
              <Link to="/" className="block w-full py-2 text-gray-500 text-sm text-center">
                ホームへ戻る
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <p className="text-sm text-red-600">{error}</p>
            <button
              onClick={() => { joiningRef.current = false; joinStore(); }}
              className="block w-full py-3 bg-blue-500 text-white font-semibold rounded-lg text-sm"
            >
              もう一度試す
            </button>
            <Link
              to="/store-setup"
              className="block w-full py-3 bg-white text-gray-600 font-semibold rounded-lg border border-gray-300 text-sm"
            >
              手動で参加する
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
