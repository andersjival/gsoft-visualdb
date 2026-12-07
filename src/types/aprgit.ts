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

export interface AprgitProjectSummary {
  id: string;
  name: string;
  description?: string;
  color: string;
  databasesCount: number;
  config: AprgitProjectConfig;
  counts: Record<AprgitChangeStatus, number> & { total: number };
}
