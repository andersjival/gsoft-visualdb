export type CpdThreadStatus = "pending" | "seen" | "reviewed" | "approved";

export interface CpdMessage {
  id: string;
  threadId: string;
  role: "user" | "assistant" | "system";
  authorName?: string;
  authorEmail?: string;
  content: string;
  clientTimestamp?: string;
  createdAt: string;
}

export interface CpdThread {
  id: string;
  threadNumber: number;
  projectId?: string;
  projectName?: string;
  title: string;
  status: CpdThreadStatus;
  authorEmail?: string;
  authorName?: string;
  clientTimestamp?: string;
  seenAt?: string;
  seenBy?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  messages: CpdMessage[];
}
