import { useState, useRef, useEffect } from 'react';
import type { FormEvent } from 'react';
import { collection, addDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { POST_PRIORITIES, type PostPriority, POST_LABELS, type PostLabel, DEFAULT_LABELS } from '../types';
import type { Store } from '../types';
import { compressImage } from '../lib/image';
import { usePlan } from '../hooks/usePlan';
import { containsBannedWord } from '../lib/contentFilter';

export default function PostCreate() {
  const { user, profile } = useAuth();
  const { isRestricted } = usePlan();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) setStore({ id: snap.id, ...snap.data() } as Store);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  const scopeOptions = store?.labels?.scopes?.length ? store.labels.scopes : DEFAULT_LABELS.scopes;

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [label, setLabel] = useState<PostLabel>('共有');
  const [priority, setPriority] = useState<PostPriority>('今日中');
  const [scope, setScope] = useState(scopeOptions[0] ?? '全員');

  // ラベル変更時にscopeが選択肢にない場合はリセット
  useEffect(() => {
    if (!scopeOptions.includes(scope)) {
      setScope(scopeOptions[0] ?? '全員');
    }
  }, [scopeOptions]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const total = imageFiles.length + files.length;
    if (total > 5) {
      setError('写真は5枚までです');
      return;
    }
    setError('');
    setImageFiles((prev) => [...prev, ...files]);
    setImagePreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(imagePreviews[index]);
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim() && imageFiles.length === 0) {
      setError('内容または写真を入力してください');
      return;
    }
    if (containsBannedWord(`${title} ${body}`)) {
      setError('不適切な表現が含まれています。内容を見直してください。');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const imageUrls: string[] = [];

      // 画像アップロード（複数対応）
      for (const file of imageFiles) {
        let compressed: Blob;
        try {
          compressed = await compressImage(file);
        } catch {
          setError('画像の圧縮に失敗しました。別の画像をお試しください。');
          setLoading(false);
          return;
        }

        try {
          const path = `posts/${profile?.storeId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
          const storageRef = ref(storage, path);
          await uploadBytes(storageRef, compressed);
          const url = await getDownloadURL(storageRef);
          imageUrls.push(url);
        } catch {
          setError('画像のアップロードに失敗しました。通信状況を確認してください。');
          setLoading(false);
          return;
        }
      }

      await addDoc(collection(db, 'memos'), {
        title: title.trim(),
        body: body.trim(),
        imageUrl: imageUrls[0] ?? '',
        imageUrls,
        label,
        priority,
        scope,
        isImportant: label === '至急',
        status: '未確認',
        isArchived: false,
        confirmedBy: [],
        managerConfirmedBy: null,
        convertedToTask: false,
        convertedTaskId: null,
        storeId: profile?.storeId,
        authorId: user?.uid,
        authorName: profile?.displayName || user?.email || '不明',
        createdAt: serverTimestamp(),
      });
      navigate('/posts');
    } catch (err) {
      console.error('Post create error:', err);
      setError('投稿に失敗しました。通信状況を確認してください。');
    } finally {
      setLoading(false);
    }
  };

  const labelColors: Record<PostLabel, string> = {
    '至急': 'border-red-500 bg-red-50 text-red-700',
    '重要': 'border-amber-500 bg-amber-50 text-amber-700',
    '共有': 'border-blue-500 bg-blue-50 text-blue-700',
  };

  const priorityColors: Record<PostPriority, string> = {
    '至急': 'border-red-500 bg-red-50 text-red-700',
    '今日中': 'border-amber-500 bg-amber-50 text-amber-700',
    '明日対応': 'border-blue-500 bg-blue-50 text-blue-700',
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/posts" className="text-gray-400 text-sm">キャンセル</Link>
          <h1 className="text-base font-bold text-gray-900">気づきを共有</h1>
          <div className="w-16" />
        </div>
      </header>

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-4 py-5 space-y-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-xl px-4 py-3">{error}</div>
        )}

        <p className="text-xs text-gray-400 text-center">写真だけでも、一言だけでもOKです</p>

        {/* 写真 */}
        <div>
          {imagePreviews.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-2">
              {imagePreviews.map((src, i) => (
                <div key={i} className="relative">
                  <img src={src} alt={`プレビュー${i + 1}`} className="w-full h-24 rounded-xl object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-1 right-1 w-6 h-6 bg-black/50 text-white rounded-full flex items-center justify-center text-xs"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
          {imagePreviews.length < 5 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-10 bg-blue-50 border-2 border-dashed border-blue-200 rounded-2xl text-blue-500 text-sm font-medium hover:bg-blue-100 transition-colors"
            >
              <svg className="w-10 h-10 mx-auto mb-2 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z" />
              </svg>
              {imagePreviews.length === 0 ? '写真で共有する' : '写真を追加する'}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleImageSelect} className="hidden" />
        </div>

        {/* タイトル */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-base"
          placeholder="ひとことタイトル（なくてもOK）"
        />

        {/* 本文 */}
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-base resize-none"
          placeholder="気づいたことを入力"
        />

        {/* ラベル */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-1.5">ラベル</p>
          <div className="flex gap-2">
            {POST_LABELS.map((l) => (
              <button key={l} type="button" onClick={() => setLabel(l)}
                className={`flex-1 py-2 text-sm rounded-lg border-2 font-medium transition-colors ${label === l ? labelColors[l] : 'bg-white text-gray-500 border-gray-200'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* 優先度 */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-1.5">対応期限</p>
          <div className="flex gap-2">
            {POST_PRIORITIES.map((p) => (
              <button key={p} type="button" onClick={() => setPriority(p)}
                className={`flex-1 py-2 text-sm rounded-lg border-2 font-medium transition-colors ${priority === p ? priorityColors[p] : 'bg-white text-gray-500 border-gray-200'}`}>
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* 公開範囲 */}
        <div className="flex gap-2">
          {scopeOptions.map((s) => (
            <button key={s} type="button" onClick={() => setScope(s)}
              className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${scope === s ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-600 border-gray-300'}`}>
              {s}
            </button>
          ))}
        </div>

        {/* 投稿ボタン */}
        {isRestricted ? (
          <Link to="/plan" className="block w-full py-3.5 bg-gray-300 text-white font-bold rounded-xl text-center text-base">
            プランを選択すると投稿できます
          </Link>
        ) : (
          <button type="submit" disabled={loading}
            className="w-full py-3.5 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base shadow-sm">
            {loading ? '送信中...' : '気づきを送る'}
          </button>
        )}
      </form>
    </div>
  );
}
