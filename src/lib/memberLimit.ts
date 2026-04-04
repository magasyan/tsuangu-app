import type { Store } from '../types';
import { getLocalDate } from './date';

const MEMBER_LIMITS: Record<string, number> = {
  free: 20,
  basic: 20,
  pro: 100,
  premium: 200,
  enterprise: 500,
};

/** 店舗のメンバー上限を返す */
export function getMemberLimit(store: Store): number {
  const today = getLocalDate();
  const isTrial = store.subscriptionStatus === 'trial' && (store.trialEndAt ?? '') >= today;
  if (isTrial) return 500;
  return MEMBER_LIMITS[store.plan] ?? 20;
}

/** メンバー追加可能かチェック。不可なら理由メッセージを返す */
export function checkMemberLimit(store: Store): { ok: boolean; message: string; limit: number } {
  const limit = getMemberLimit(store);
  const current = store.memberIds?.length ?? 0;
  if (current >= limit) {
    const plan = store.plan ?? 'free';
    const isBasic = plan === 'basic';
    return {
      ok: false,
      limit,
      message: isBasic
        ? `メンバー上限（${limit}人）に達しています。Proプランにアップグレードすると最大100人まで追加できます。`
        : `メンバー上限（${limit}人）に達しています。`,
    };
  }
  return { ok: true, message: '', limit };
}
