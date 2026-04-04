import type { Lang } from './i18n';

const API_KEY = import.meta.env.VITE_GOOGLE_TRANSLATE_API_KEY as string | undefined;
const ENDPOINT = 'https://translation.googleapis.com/language/translate/v2';

// メモリキャッシュ: "text::targetLang" → 翻訳結果
const cache = new Map<string, string>();

/** Google Translation API で翻訳する。APIキー未設定時は原文を返す */
export async function translateText(text: string, targetLang: Lang): Promise<string> {
  if (!text.trim()) return text;
  if (targetLang === 'ja') return text;
  if (!API_KEY) return text;

  // ミャンマー語のコード変換（アプリ内 'my' → Google API 'my'、そのまま）
  const langMap: Record<string, string> = { ja: 'ja', en: 'en', vi: 'vi', my: 'my', th: 'th', bn: 'bn' };
  const target = langMap[targetLang] ?? targetLang;

  const cacheKey = `${text}::${target}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`${ENDPOINT}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, source: 'ja', target, format: 'text' }),
    });

    if (!res.ok) {
      console.warn('Translation API error:', res.status);
      return text;
    }

    const data = await res.json();
    const translated: string = data.data?.translations?.[0]?.translatedText ?? text;

    cache.set(cacheKey, translated);
    return translated;
  } catch (err) {
    console.warn('Translation failed:', err);
    return text;
  }
}

/** 複数テキストをまとめて翻訳（APIコール1回で済む） */
export async function translateTexts(texts: string[], targetLang: Lang): Promise<string[]> {
  if (targetLang === 'ja' || !API_KEY) return texts;

  const langMap: Record<string, string> = { ja: 'ja', en: 'en', vi: 'vi', my: 'my', th: 'th', bn: 'bn' };
  const target = langMap[targetLang] ?? targetLang;

  // キャッシュ済みとそうでないものを分離
  const results: (string | null)[] = texts.map((t) => {
    if (!t.trim()) return t;
    return cache.get(`${t}::${target}`) ?? null;
  });

  const uncachedIndices = results.map((r, i) => (r === null ? i : -1)).filter((i) => i >= 0);

  if (uncachedIndices.length === 0) return results as string[];

  const uncachedTexts = uncachedIndices.map((i) => texts[i]);

  try {
    const res = await fetch(`${ENDPOINT}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: uncachedTexts, source: 'ja', target, format: 'text' }),
    });

    if (!res.ok) {
      console.warn('Translation API error:', res.status);
      return texts;
    }

    const data = await res.json();
    const translations: { translatedText: string }[] = data.data?.translations ?? [];

    uncachedIndices.forEach((origIdx, transIdx) => {
      const translated = translations[transIdx]?.translatedText ?? texts[origIdx];
      cache.set(`${texts[origIdx]}::${target}`, translated);
      results[origIdx] = translated;
    });

    return results.map((r, i) => r ?? texts[i]);
  } catch (err) {
    console.warn('Translation failed:', err);
    return texts;
  }
}
