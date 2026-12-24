export type UnifiedTaskStatus = 'Pending' | 'Completed';

export interface UnifiedTask {
  id: string;
  title: string;
  sourceModule: string;
  status: UnifiedTaskStatus;
  dueDate: Date | null;
  updatedDate: Date | null;
  doerName: string;
  rawTaskData: Record<string, unknown>;
}

export type TaskBucket = 'today' | 'overdue' | 'pending' | 'all';