/** ローカルタイムゾーンで YYYY-MM-DD を返す */
export function getLocalDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 明日の YYYY-MM-DD を返す */
export function getTomorrowDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDate(d);
}
