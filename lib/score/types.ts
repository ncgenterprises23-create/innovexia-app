export interface UserData {
  id: string;
  username: string;
  email: string;
  roleName: string;
  imageUrl?: string;
  image_url?: string;
}

export interface DelegationData {
  id: string;
  delegation_name: string;
  description: string;
  status: string;
  doer_name: string;
  assigned_to: string;
  due_date?: string;
  updated_at?: string;
}

export interface ChecklistData {
  id: string;
  question: string;
  status: string;
  assignee: string;
  doer_name?: string;
  due_date?: string;
  updated_at?: string;
}

export interface StepConfig {
  step: number;
  stepName: string;
  doerName: string;
  tatValue?: number;
  tatUnit?: 'hours' | 'days';
}

export interface CategoryStats {
  total: number;
  completed: number;
  onTime: number;
  items: unknown[];
}

export interface ChartDataPoint {
  label: string;
  score: number;
  onTime: number;
  finalScore: number;
}

export interface UserScore {
  user: UserData;
  totalTasks: number;
  completedTasks: number;
  onTimeTasks: number;
  scorePercentage: number;
  onTimePercentage: number;
  finalScorePercentage: number;
  delegationStats: CategoryStats & { items: DelegationData[] };
  checklistStats: CategoryStats & { items: ChecklistData[] };
  o2dStats: CategoryStats;
  crmStats: CategoryStats;
  complainStats: CategoryStats;
  purchaseStats: CategoryStats;
  factoryStats: CategoryStats;
  jobWorkStats: CategoryStats;
  rmDefectStats: CategoryStats;
  exportFmsStats: CategoryStats;
  salesExportEnquiryStats: CategoryStats;
  collectionStats: CategoryStats;
  payableStats: CategoryStats;
  trendData: ChartDataPoint[];
}

export interface ScoreComputeContext {
  dateRange: { from: string; to: string };
  searchQuery: string;
  chartFilterType: 'week' | 'month' | 'custom' | 'tillDate' | string;
  includeItems: boolean;
}