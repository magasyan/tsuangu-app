// --- 共有投稿（旧メモ） ---
export const POST_LABELS = ['至急', '重要', '共有'] as const;
export type PostLabel = typeof POST_LABELS[number];

export const POST_PRIORITIES = ['至急', '今日中', '明日対応'] as const;
export type PostPriority = typeof POST_PRIORITIES[number];

export const POST_SCOPES = ['全員', '厨房', '店長のみ'] as const;
export type PostScope = typeof POST_SCOPES[number];

export const POST_STATUSES = ['未確認', '確認済み', 'タスク化済み', '責任者確認済み', '保留'] as const;
export type PostStatus = typeof POST_STATUSES[number];

export interface PostConfirmedBy {
  uid: string;
  name: string;
  confirmedAt: string;
}

export interface Post {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  imageUrls?: string[];
  category?: string;
  label?: PostLabel;
  priority: PostPriority;
  scope: PostScope;
  status: PostStatus;
  isImportant: boolean;
  isArchived: boolean;
  confirmedBy: PostConfirmedBy[];
  managerConfirmedBy?: { uid: string; name: string; confirmedAt: string } | null;
  convertedToTask: boolean;
  convertedTaskId?: string;
  createdAt: unknown;
  updatedAt?: unknown;
  authorId: string;
  authorName: string;
  storeId?: string;
}

// --- タスク ---
// --- 定期タスク ---
export const RECURRING_INTERVALS = ['毎日', '毎週', '毎月'] as const;
export type RecurringInterval = typeof RECURRING_INTERVALS[number];

export interface RecurringTask {
  id: string;
  title: string;
  description: string;
  priority: string;
  scope: string;
  assignee: string;
  interval: RecurringInterval;
  dayOfWeek?: number;  // 0=日 〜 6=土（毎週用）
  dayOfMonth?: number; // 1〜31（毎月用）
  isActive: boolean;
  lastGeneratedAt: string; // YYYY-MM-DD
  storeId: string;
  createdBy: string;
  createdAt: unknown;
}

// --- シフト ---
export interface Shift {
  id: string;
  storeId: string;
  userId: string;
  userName: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:mm
  endTime: string;    // HH:mm
  note?: string;
  createdAt: unknown;
}

export const TASK_PRIORITIES = ['至急', '今日中', '後でOK'] as const;
export type TaskPriority = typeof TASK_PRIORITIES[number];

export const TASK_STATUSES = ['未着手', '対応中', '完了報告', '責任者確認済み'] as const;
export type TaskStatus = typeof TASK_STATUSES[number];

export interface Task {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  priority: TaskPriority;
  scope?: string;
  status: TaskStatus;
  dueDate: string;
  assignee: string;
  isDone: boolean;
  isArchived: boolean;
  sourcePostId?: string;
  recurringTaskId?: string;
  completedBy?: { uid: string; name: string; completedAt: string } | null;
  confirmedBy?: { uid: string; name: string; confirmedAt: string } | null;
  authorId: string;
  authorName: string;
  createdAt: unknown;
  updatedAt?: unknown;
  storeId?: string;
}

// --- マニュアル ---
export interface Manual {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  isPinned: boolean;
  storeId: string;
  authorId: string;
  authorName: string;
  createdAt: unknown;
  updatedAt?: unknown;
}

// --- ユーザー・店舗 ---
export type UserRole = 'owner' | 'manager' | 'staff';

export interface StoreLabels {
  scopes: string[];   // 公開範囲ラベル（デフォルト: ['全員', 'スタッフ', '店長']）
  roles: string[];    // 役職ラベル（デフォルト: ['スタッフ', '責任者', '店長']）
}

export const DEFAULT_LABELS: StoreLabels = {
  scopes: ['全員', 'スタッフ', '店長'],
  roles: ['スタッフ', '責任者', '店長'],
};

export type PlanType = 'free' | 'basic' | 'pro' | 'premium' | 'enterprise';
export type SubscriptionStatus = 'trial' | 'active' | 'inactive';

export interface Store {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  memberIds: string[];
  labels?: StoreLabels;
  plan: PlanType;
  subscriptionStatus: SubscriptionStatus;
  trialStartAt: string;
  trialEndAt: string;
  laborCostRatio?: number;  // 人件費率目標（例: 30 = 30%）
  otherCostRatio?: number;  // その他経費率（例: 10 = 10%）
  salesTargetVisibility?: string; // 売上目標の表示対象（'none' | '全員' | ラベル名）
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  storeId: string;
  role: UserRole;
  scopeLabel?: string;
  roleLabel?: string;
  lang?: string;
  hourlyWage?: number;  // 時給
  createdAt: unknown;
}

// 後方互換（既存ページが参照している型名）
export type Memo = Post;
export type MemoStatus = PostStatus;
export type MemoPriority = PostPriority;
export type MemoScope = PostScope;
export type MemoConfirmedBy = PostConfirmedBy;
export const MEMO_PRIORITIES = POST_PRIORITIES;
export const MEMO_SCOPES = POST_SCOPES;
export const MEMO_STATUSES = POST_STATUSES;
export const MEMO_CATEGORIES = ['引き継ぎ', '売り切れ', '発注', '仕込み', '注意', '改善'] as const;
export type MemoCategory = typeof MEMO_CATEGORIES[number];
