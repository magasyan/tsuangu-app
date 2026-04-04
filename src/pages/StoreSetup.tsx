import { useState } from 'react';

export default function StoreSetup() {
  const [mode, setMode] = useState<'select' | 'create' | 'join'>('select');

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-2">店つなぎ</h1>
        <p className="text-center text-sm text-gray-500 mb-8">
          店舗を作成するか、招待コードで参加してください
        </p>

        {mode === 'select' && (
          <div className="space-y-3">
            <button
              onClick={() => setMode('create')}
              className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors text-base"
            >
              新しい店舗を作成する
            </button>
            <button
              onClick={() => setMode('join')}
              className="w-full py-3 bg-white text-gray-700 font-semibold rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors text-base"
            >
              招待コードで参加する
            </button>
          </div>
        )}

        {mode === 'create' && (
          <>
            <StoreCreate />
            <button
              onClick={() => setMode('select')}
              className="w-full mt-4 text-sm text-gray-400 text-center"
            >
              戻る
            </button>
          </>
        )}

        {mode === 'join' && (
          <>
            <StoreJoin />
            <button
              onClick={() => setMode('select')}
              className="w-full mt-4 text-sm text-gray-400 text-center"
            >
              戻る
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// --- 店舗作成 ---
import type { FormEvent } from 'react';
import { collection, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function StoreCreate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [storeName, setStoreName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !user) return;
    setError('');
    setLoading(true);

    try {
      const inviteCode = generateInviteCode();
      const now = new Date();
      const trialEnd = new Date(now);
      trialEnd.setMonth(trialEnd.getMonth() + 2);
      const trialStartAt = now.toISOString().split('T')[0];
      const trialEndAt = trialEnd.toISOString().split('T')[0];

      const storeRef = await addDoc(collection(db, 'stores'), {
        name: storeName.trim(),
        inviteCode,
        ownerId: user.uid,
        memberIds: [user.uid],
        plan: 'free',
        subscriptionStatus: 'trial',
        trialStartAt,
        trialEndAt,
        createdAt: serverTimestamp(),
      });

      // ユーザープロフィールを作成/更新
      await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        displayName: user.email?.split('@')[0] ?? '',
        storeId: storeRef.id,
        role: 'owner',
        createdAt: serverTimestamp(),
      }, { merge: true });

      navigate('/');
    } catch (err) {
      console.error('Store create error:', err);
      setError('店舗の作成に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-4">
      <h2 className="text-lg font-bold text-gray-900 text-center">店舗を作成</h2>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-3">{error}</div>
      )}

      <div>
        <label htmlFor="storeName" className="block text-sm font-medium text-gray-600 mb-1">
          店舗名
        </label>
        <input
          id="storeName"
          type="text"
          required
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
          className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          placeholder="例: カフェ店つなぎ渋谷店"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base"
      >
        {loading ? '作成中...' : '店舗を作成する'}
      </button>
    </form>
  );
}

// --- 店舗参加 ---
import { query, where, getDocs, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { checkMemberLimit } from '../lib/memberLimit';
import type { Store } from '../types';

function StoreJoin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (code.length !== 6 || !user) return;
    setError('');
    setLoading(true);

    try {
      // 既に店舗に所属しているか確認
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      if (userSnap.exists()) {
        const userData = userSnap.data();
        if (userData.storeId) {
          setError('既に別の店舗に所属しています。マイページから「店舗を抜ける」を行ってから参加してください。');
          setLoading(false);
          return;
        }
      }

      const q = query(collection(db, 'stores'), where('inviteCode', '==', code));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setError('招待コードが見つかりません');
        setLoading(false);
        return;
      }

      const storeDoc = snapshot.docs[0];
      const storeObj = { id: storeDoc.id, ...storeDoc.data() } as Store;

      // 削除済み店舗チェック
      if (storeObj.isDeleted) {
        setError('この店舗は削除されています');
        setLoading(false);
        return;
      }

      // メンバー上限チェック
      const limitCheck = checkMemberLimit(storeObj);
      if (!limitCheck.ok) {
        setError(limitCheck.message);
        setLoading(false);
        return;
      }

      // 店舗のメンバーに追加
      await updateDoc(doc(db, 'stores', storeDoc.id), {
        memberIds: arrayUnion(user.uid),
      });

      // ユーザープロフィールを作成/更新（displayNameは既存があれば保持）
      await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        storeId: storeDoc.id,
        role: 'staff',
        createdAt: serverTimestamp(),
      }, { merge: true });

      // displayNameが未設定の場合のみ設定
      if (!userSnap.exists() || !userSnap.data()?.displayName) {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: user.email?.split('@')[0] ?? '',
        });
      }

      navigate('/');
    } catch (err) {
      console.error('Store join error:', err);
      setError('店舗への参加に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-4">
      <h2 className="text-lg font-bold text-gray-900 text-center">店舗に参加</h2>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-3">{error}</div>
      )}

      <div>
        <label htmlFor="inviteCode" className="block text-sm font-medium text-gray-600 mb-1">
          招待コード（6桁）
        </label>
        <input
          id="inviteCode"
          type="text"
          required
          maxLength={6}
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
          className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base text-center tracking-[0.3em] font-mono"
          placeholder="ABC123"
        />
      </div>

      <button
        type="submit"
        disabled={loading || inviteCode.trim().length !== 6}
        className="w-full py-3 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base"
      >
        {loading ? '参加中...' : '参加する'}
      </button>
    </form>
  );
}
