import { useState, useRef, useEffect } from 'react';
import type { FormEvent } from 'react';
import { doc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { compressImage } from '../lib/image';
import { containsBannedWord } from '../lib/contentFilter';
import type { Manual } from '../types';

export default function ManualEdit() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [manual, setManual] = useState<Manual | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const unsubscribe = onSnapshot(doc(db, 'manuals', id), (snap) => {
      if (snap.exists()) {
        const data = { id: snap.id, ...snap.data() } as Manual;
        setManual(data);
        setTitle(data.title);
        setBody(data.body);
        if (data.imageUrl) setImagePreview(data.imageUrl);
      }
      setFetching(false);
    });
    return unsubscribe;
  }, [id]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !title.trim()) {
      setError('タイトルを入力してください');
      return;
    }
    if (containsBannedWord(`${title} ${body}`)) {
      setError('不適切な表現が含まれています。');
      return;
    }
    setError('');
    setLoading(true);

    try {
      let imageUrl = manual?.imageUrl ?? '';

      if (imageFile) {
        try {
          const compressed = await compressImage(imageFile);
          const path = `manuals/${profile?.storeId}/${Date.now()}.jpg`;
          const storageRef = ref(storage, path);
          await uploadBytes(storageRef, compressed);
          imageUrl = await getDownloadURL(storageRef);
        } catch {
          setError('画像のアップロードに失敗しました。');
          setLoading(false);
          return;
        }
      } else if (!imagePreview) {
        imageUrl = '';
      }

      await updateDoc(doc(db, 'manuals', id), {
        title: title.trim(),
        body: body.trim(),
        imageUrl,
        updatedAt: serverTimestamp(),
      });
      navigate('/manuals');
    } catch (err) {
      console.error('Manual edit error:', err);
      setError('更新に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-400 text-sm">読み込み中...</p>
      </div>
    );
  }

  if (!manual) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-400 text-sm">マニュアルが見つかりません</p>
        <Link to="/manuals" className="text-blue-500 text-sm">一覧に戻る</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/manuals" className="text-gray-400 text-sm">キャンセル</Link>
          <h1 className="text-base font-bold text-gray-900">マニュアル編集</h1>
          <div className="w-16" />
        </div>
      </header>

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-4 py-5 space-y-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-xl px-4 py-3">{error}</div>
        )}

        {/* 写真 */}
        <div>
          {imagePreview ? (
            <div className="relative">
              <img src={imagePreview} alt="プレビュー" className="w-full rounded-2xl object-cover max-h-52" />
              <button
                type="button"
                onClick={removeImage}
                className="absolute top-2 right-2 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-8 bg-gray-50 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400 text-sm font-medium hover:bg-gray-100 transition-colors"
            >
              写真を追加（任意）
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-base"
          placeholder="タイトル"
          required
        />

        <textarea
          rows={8}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-base resize-none"
          placeholder="マニュアルの内容を入力"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 active:bg-blue-700 disabled:opacity-50 transition-colors text-base shadow-sm"
        >
          {loading ? '更新中...' : '更新する'}
        </button>
      </form>
    </div>
  );
}
