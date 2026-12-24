import type { TaskBucket, UnifiedTask } from './types';

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function isTodayDate(d: Date | null): boolean {
  if (!d || Number.isNaN(d.getTime())) return false;
  const today = startOfToday();
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

export function isBeforeToday(d: Date | null): boolean {
  if (!d || Number.isNaN(d.getTime())) return false;
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  return target.getTime() < startOfToday().getTime();
}

export function isTodayOrFuture(d: Date | null): boolean {
  if (!d || Number.isNaN(d.getTime())) return true;
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  return target.getTime() >= startOfToday().getTime();
}

/** Matches PC Dashboard buckets: delayed = overdue pending; pending = due today or future. */
export function taskMatchesBucket(task: UnifiedTask, bucket: TaskBucket): boolean {
  if (bucket === 'all') return true;
  if (task.status === 'Completed') {
    return bucket === 'today' && isTodayDate(task.updatedDate);
  }
  if (bucket === 'overdue') {
    return task.status === 'Pending' && isBeforeToday(task.dueDate);
  }
  if (bucket === 'today') {
    return task.status === 'Pending' && isTodayDate(task.dueDate);
  }
  if (bucket === 'pending') {
    return task.status === 'Pending' && isTodayOrFuture(task.dueDate);
  }
  return true;
}