import { useState, useRef } from 'react';
import type { FormEvent } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { compressImage } from '../lib/image';
import { containsBannedWord } from '../lib/contentFilter';

export default function ManualCreate() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    if (!title.trim()) {
      setError('タイトルを入力してください');
      return;
    }
    if (containsBannedWord(`${title} ${body}`)) {
      setError('不適切な表現が含まれています。内容を見直してください。');
      return;
    }
    setError('');
    setLoading(true);

    try {
      let imageUrl = '';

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
      }

      await addDoc(collection(db, 'manuals'), {
        title: title.trim(),
        body: body.trim(),
        imageUrl,
        isPinned: false,
        storeId: profile?.storeId,
        authorId: user?.uid,
        authorName: profile?.displayName || user?.email || '不明',
        createdAt: serverTimestamp(),
      });
      navigate('/manuals');
    } catch (err) {
      console.error('Manual create error:', err);
      setError('作成に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white px-4 pt-12 pb-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Link to="/manuals" className="text-gray-400 text-sm">キャンセル</Link>
          <h1 className="text-base font-bold text-gray-900">マニュアル作成</h1>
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

        {/* タイトル */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-base"
          placeholder="タイトル"
          required
        />

        {/* 本文 */}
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
          {loading ? '作成中...' : 'マニュアルを作成'}
        </button>
      </form>
    </div>
  );
}
