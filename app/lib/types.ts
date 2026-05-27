export interface Session {
  userId: string;
  email: string;
  displayName?: string;
}

export type EmailStatus =
  | "draft"
  | "queued"
  | "scheduled"
  | "sending"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed";

export type DomainStatus = "pending" | "verified" | "failed" | "unverified";

export type MemberRole = "owner" | "admin" | "member" | "viewer";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  quietHoursStart?: number;
  quietHoursEnd?: number;
  dailySendCap?: number;
  resendConnected: boolean;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: MemberRole;
  displayName?: string;
  email?: string;
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  email: string;
  role: MemberRole;
  invitedBy: string;
  expiresAt: number;
  acceptedAt?: number;
  createdAt: number;
}

export interface ResendDomain {
  id: string;
  workspaceId: string;
  name: string;
  region?: string;
  status: DomainStatus;
  refreshedAt: number;
}

export interface Sender {
  id: string;
  projectId: string;
  resendDomainId: string;
  fromName: string;
  fromLocalPart: string;
  replyTo?: string;
  signature?: string;
}

export interface PostingSlot {
  id: string;
  projectId: string;
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  hour: number;
  minute: number;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  timezone: string;
  queuePaused: boolean;
}

export interface Template {
  id: string;
  projectId: string;
  name: string;
  subject: string;
  body: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: number;
  content?: string;
  type?: string;
}

export interface Email {
  id: string;
  batchId: string;
  workspaceId: string;
  projectId: string;
  senderId: string;
  recipient: string;
  recipientName?: string;
  contactId?: string;
  subject: string;
  body: string;
  attachments: Attachment[];
  status: EmailStatus;
  scheduledAt?: number;
  sentAt?: number;
  queuePosition?: number;
  failureReason?: string;
  retryCount: number;
  resendMessageId?: string;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export type SendMode = "now" | "scheduled" | "queued" | "draft";

export interface Contact {
  id: string;
  workspaceId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  tags: string[];
  attrs: Record<string, string>;
  createdAt: number;
}

/** Composed view: a sender joined with its domain. */
export interface SenderWithDomain extends Sender {
  fromEmail: string;
  domainStatus: DomainStatus;
}

export interface InboundAttachment {
  id: string;
  name: string;
  size: number;
  type?: string;
}

export interface InboundEmail {
  id: string;
  workspaceId: string;
  domainId: string;
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  subject: string;
  bodyHtml?: string;
  bodyText?: string;
  messageId?: string;
  read: boolean;
  contactId?: string;
  attachments: InboundAttachment[];
  receivedAt: number;
  createdAt: number;
}
