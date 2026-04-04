import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { getLocalDate } from '../lib/date';
import type { Store, PlanType } from '../types';

// プランの階層: free < basic < pro < premium < enterprise
const PLAN_LEVEL: Record<string, number> = {
  free: 0,
  basic: 1,
  pro: 2,
  premium: 3,
  enterprise: 4,
};

const MEMBER_LIMITS: Record<string, number> = {
  free: 20,
  basic: 20,
  pro: 100,
  premium: 200,
  enterprise: 500,
};

interface PlanInfo {
  plan: PlanType;
  isTrial: boolean;
  trialDaysLeft: number;
  /** 制限モード（トライアル終了 & 未課金 → 閲覧のみ） */
  isRestricted: boolean;
  /** Pro以上の機能が使えるか */
  canUsePro: boolean;
  /** Premium以上の機能が使えるか */
  canUsePremium: boolean;
  /** Enterprise機能が使えるか */
  canUseEnterprise: boolean;
  /** 基本機能が使えるか */
  canUseBasic: boolean;
  memberLimit: number;
  store: Store | null;
}

/** プランが指定レベル以上かチェック */
function planAtLeast(plan: string, minPlan: string, isTrial: boolean, isActive: boolean): boolean {
  if (isTrial) return true; // トライアル中は全機能開放
  if (!isActive) return false;
  return (PLAN_LEVEL[plan] ?? 0) >= (PLAN_LEVEL[minPlan] ?? 0);
}

export function usePlan(): PlanInfo {
  const { profile } = useAuth();
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    if (!profile?.storeId) return;
    const unsubscribe = onSnapshot(doc(db, 'stores', profile.storeId), (snap) => {
      if (snap.exists()) setStore({ id: snap.id, ...snap.data() } as Store);
    });
    return unsubscribe;
  }, [profile?.storeId]);

  if (!store) {
    return { plan: 'free', isTrial: false, trialDaysLeft: 0, isRestricted: false, canUsePro: false, canUsePremium: false, canUseEnterprise: false, canUseBasic: true, memberLimit: 20, store: null };
  }

  const today = getLocalDate();
  const trialEnd = store.trialEndAt ?? '';
  const isTrial = store.subscriptionStatus === 'trial' && trialEnd >= today;
  const trialDaysLeft = isTrial
    ? Math.max(0, Math.ceil((new Date(trialEnd + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / 86400000))
    : 0;

  const plan = store.plan ?? 'free';
  const isActive = store.subscriptionStatus === 'active';

  const isRestricted = !isTrial && !isActive;
  const canUseBasic = !isRestricted;
  const canUsePro = planAtLeast(plan, 'pro', isTrial, isActive);
  const canUsePremium = planAtLeast(plan, 'premium', isTrial, isActive);
  const canUseEnterprise = planAtLeast(plan, 'enterprise', isTrial, isActive);

  const memberLimit = isTrial ? 500 : (MEMBER_LIMITS[plan] ?? 20);

  return { plan, isTrial, trialDaysLeft, isRestricted, canUsePro, canUsePremium, canUseEnterprise, canUseBasic, memberLimit, store };
}
