/** 禁止用語フィルター */

const BANNED_WORDS = [
  "死ね", "殺す", "殺せ", "殺した", "ころす", "ころせ",
  "きもい", "キモい", "キモイ",
  "ガイジ", "がいじ", "池沼",
  "障害者", "知恵遅れ",
  "ブス", "ぶす", "デブ", "でぶ",
  "クソ", "くそ", "糞",
  "レイプ", "れいぷ", "強姦",
  "ちんこ", "まんこ", "セックス",
  "エロ", "えろ",
  "爆破", "放火",
  "覚醒剤", "大麻", "麻薬", "シャブ",
  "バカ", "ばか", "馬鹿",
  "アホ", "あほ", "阿呆",
  "うざい", "ウザい", "ウザイ",
  "消えろ", "きえろ",
];

/** テキストに禁止用語が含まれているかチェック */
export function containsBannedWord(text: string): boolean {
  const normalized = text.toLowerCase();
  return BANNED_WORDS.some((word) => normalized.includes(word.toLowerCase()));
}
