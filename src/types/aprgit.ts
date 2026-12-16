export type AprgitChangeStatus = "pending" | "reviewed" | "approved" | "rejected" | "uploaded";
export type AprgitDeployTarget = "vr2" | "v2" | "r2";

export interface AprgitProdTarget {
  label: string;
  url: string;
}

export interface AprgitProjectConfig {
  projectId: string;
  previewBranch: string;
  previewUrl: string;
  prodTargets: AprgitProdTarget[];
  githubRepo?: string;
  updatedAt: string;
}

export interface AprgitChangeItem {
  id: string;
  projectId: string;
  parentChangeId?: string | null;
  requestNumber?: number;
  title: string;
  description?: string;
  branch: string;
  commitSha?: string;
  deployTarget?: AprgitDeployTarget;
  agentName?: string;
  status: AprgitChangeStatus;
  rejectionComment?: string;
  createdAt: string;
  updatedAt: string;
  authorEmail?: string;
  clientTimestamp?: string;
  lastActionBy?: string;
  lastActionClientTimestamp?: string;
  reviewedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedClientTimestamp?: string;
  rejectedAt?: string;
  uploadedAt?: string;
  uploadedCommitSha?: string;
}

export interface AprgitStatusCounts {
  pending: number;
  reviewed: number;
  approved: number;
  rejected: number;
  uploaded: number;
  total: number;
}

export interface AprgitUserCount {
  email: string;
  count: number;
}

export interface AprgitPaginationInfo {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface AprgitChangesQuery {
  page?: number;
  limit?: number;
  status?: "all" | AprgitChangeStatus;
  author?: string;
  fallbackEmail?: string;
}

export interface AprgitProjectSummary {
  id: string;
  name: string;
  description?: string;
  color: string;
  databasesCount: number;
  config: AprgitProjectConfig;
  counts: AprgitStatusCounts;
}

export interface AprgitWorkflowStep {
  number: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt?: string;
  completedAt?: string;
}

export interface AprgitWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt?: string;
  completedAt?: string;
  steps: AprgitWorkflowStep[];
}

export interface AprgitDeployLogSnapshot {
  repo: string;
  reason?: string;
  run: {
    id?: number;
    status: string;
    conclusion: string | null;
    htmlUrl?: string;
    runNumber?: number;
    displayTitle?: string;
    staleQueue?: boolean;
    createdAt?: string;
    updatedAt?: string;
    failedStep?: string;
    jobs?: AprgitWorkflowJob[];
    logText?: string;
  } | null;
}
