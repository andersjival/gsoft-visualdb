export type AprgitNotificationEventType = "created" | "uploaded";

export interface AprgitNotificationItem {
  id: string;
  projectId: string;
  projectName: string;
  changeId: string;
  requestNumber: number;
  eventType: AprgitNotificationEventType;
  title: string;
  body: string;
  commitSha?: string;
  url: string;
  createdAt: string;
}

export type AprgitBrowserPermission = NotificationPermission | "unsupported";
