/** 投稿のscopeが自分に見えるかどうか判定 */
export function isVisibleScope(
  postScope: string | undefined,
  myScopeLabel: string | undefined,
  isOwner?: boolean,
): boolean {
  // 管理者は全投稿が見える
  if (isOwner) return true;
  // scope未設定 or 「全員」は全員に見える
  if (!postScope || postScope === '全員') return true;
  // 自分のラベルが未設定なら「全員」のみ見える
  if (!myScopeLabel) return false;
  // 一致すれば見える
  return postScope === myScopeLabel;
}
