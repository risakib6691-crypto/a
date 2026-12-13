export type AppView = 'mail' | 'portal' | 'sheets' | 'contacts' | 'signins' | 'privacy' | 'terms';

export type MailFolderId =
  | 'INBOX'
  | 'UNREAD'
  | 'STARRED'
  | 'SENT'
  | 'DRAFTS'
  | 'ARCHIVE'
  | 'TRASH'
  | 'ATTACHMENTS'
  | string; // Supports custom Google Sheet folder IDs

export interface EmailAttachment {
  filename: string;
  mimeType: string;
  size: number;
  attachmentId: string;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  from: string;
  fromName: string;
  fromEmail: string;
  to: string;
  cc: string;
  subject: string;
  date: string;
  timestamp: number;
  isUnread: boolean;
  isStarred: boolean;
  hasAttachment: boolean;
  htmlBody?: string;
  textBody?: string;
  attachments?: EmailAttachment[];
  messageIdHeader?: string;
}

export interface FolderCounts {
  inboxUnread: number;
  inboxTotal: number;
  starred: number;
  drafts: number;
  trash: number;
}

export interface CustomFolder {
  id: string;
  name: string;
  color: string;
  query: string;
  createdAt: string;
}

export interface SheetMailLog {
  messageId: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  folder: string;
  starred: string;
  snippet: string;
  notes: string;
  syncedAt: string;
}

export interface SheetContact {
  id: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  notes: string;
  updatedAt: string;
}

export interface SheetNote {
  id: string;
  title: string;
  content: string;
  status: 'Active' | 'Done';
  updatedAt: string;
}

export interface UserPreferences {
  density: 'comfortable' | 'compact';
  signature: string;
  defaultView: AppView;
  theme: 'light' | 'dark';
  autoSyncInbox: boolean;
}

export interface SheetDatabaseState {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  mailLogs: SheetMailLog[];
  customFolders: CustomFolder[];
  contacts: SheetContact[];
  notes: SheetNote[];
  preferences: UserPreferences;
  lastSyncedAt: string;
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  affectedItems?: string[];
  onConfirm: () => Promise<void> | void;
}

export interface PortalArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  readTime: string;
  imageUrl?: string;
  accentLabel?: string;
}

export interface UserSignInProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  signInCount: number;
  firstSignInAt: number | null;
  lastSignInAt: number | null;
}

export interface UserSignInEvent {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  authMethod: 'google_popup' | 'google_one_tap';
  signedInAt: number | null;
}

export interface SignInAnalyticsSummary {
  totalUsers: number;
  totalSessions: number;
  signedInToday: number;
  profiles: UserSignInProfile[];
  recentEvents: UserSignInEvent[];
}

