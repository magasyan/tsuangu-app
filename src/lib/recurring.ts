import { collection, query, where, getDocs, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { getLocalDate } from './date';
import type { RecurringTask } from '../types';

/** 定期タスクのテンプレートから今日分のタスクを生成する */
export async function generateRecurringTasks(storeId: string): Promise<number> {
  const today = getLocalDate();
  const now = new Date();
  const dayOfWeek = now.getDay();
  const dayOfMonth = now.getDate();

  const q = query(
    collection(db, 'recurringTasks'),
    where('storeId', '==', storeId),
    where('isActive', '==', true),
  );
  const snap = await getDocs(q);
  let count = 0;

  for (const d of snap.docs) {
    const tmpl = { id: d.id, ...d.data() } as RecurringTask;

    // 既に今日生成済みならスキップ
    if (tmpl.lastGeneratedAt >= today) continue;

    // 周期チェック
    let shouldGenerate = false;
    if (tmpl.interval === '毎日') {
      shouldGenerate = true;
    } else if (tmpl.interval === '毎週') {
      shouldGenerate = (tmpl.dayOfWeek ?? 1) === dayOfWeek;
    } else if (tmpl.interval === '毎月') {
      shouldGenerate = (tmpl.dayOfMonth ?? 1) === dayOfMonth;
    }

    if (!shouldGenerate) continue;

    // タスク生成
    await addDoc(collection(db, 'tasks'), {
      title: tmpl.title,
      description: tmpl.description || '',
      imageUrl: '',
      priority: tmpl.priority || '今日中',
      scope: tmpl.scope || '全員',
      status: '未着手',
      dueDate: today,
      assignee: tmpl.assignee || '全員',
      isDone: false,
      isArchived: false,
      recurringTaskId: tmpl.id,
      completedBy: null,
      confirmedBy: null,
      storeId,
      authorId: tmpl.createdBy,
      authorName: '定期タスク',
      createdAt: serverTimestamp(),
    });

    // 生成日を更新
    await updateDoc(doc(db, 'recurringTasks', tmpl.id), {
      lastGeneratedAt: today,
    });

    count++;
  }

  return count;
}
