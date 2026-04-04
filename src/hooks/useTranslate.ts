/** 単一テキストを翻訳するフック（APIキー未設定時はそのまま返す） */
export function useTranslate(text: string): string {
  return text;
}

/** 複数テキストをまとめて翻訳するフック（APIキー未設定時はそのまま返す） */
export function useTranslateList(items: { title: string; body: string }[]): { title: string; body: string }[] {
  return items;
}
