export const MEMO_CATEGORIES = ['引き継ぎ', '売り切れ', '発注', '仕込み', '注意', '改善'] as const;
export type MemoCategory = typeof MEMO_CATEGORIES[number];

export const MEMO_PRIORITIES = ['至急', '今日中', '明日対応'] as const;
export type MemoPriority = typeof MEMO_PRIORITIES[number];

export const MEMO_SCOPES = ['全員', '厨房', '店長のみ'] as const;
export type MemoScope = typeof MEMO_SCOPES[number];

export const MEMO_STATUSES = ['未対応', '対応中', '完了報告'] as const;
export type MemoStatus = typeof MEMO_STATUSES[number];

export interface MemoReadBy {
  uid: string;
  name: string;
  readAt: unknown;
}

export interface Memo {
  id: string;
  title: string;
  body: string;
  category: MemoCategory;
  priority: MemoPriority;
  scope: MemoScope;
  status: MemoStatus;
  isImportant: boolean;
  isArchived: boolean;
  readBy: MemoReadBy[];
  createdAt: unknown;
  authorId: string;
  authorName: string;
}

export const TASK_PRIORITIES = ['至急', '今日中', '後でOK'] as const;
export type TaskPriority = typeof TASK_PRIORITIES[number];

export const TASK_ASSIGNEES = ['全員', '自分'] as const;
export type TaskAssignee = typeof TASK_ASSIGNEES[number];

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  assignee: string;
  isDone: boolean;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface Store {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  memberIds: string[];
  createdAt: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  storeId: string;
  createdAt: unknown;
}
