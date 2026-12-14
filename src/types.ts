export type AppView =
  | 'tasks'
  | 'mail'
  | 'wallet'
  | 'referrals'
  | 'database'
  | 'contacts'
  | 'signins'
  | 'admin'
  | 'privacy'
  | 'terms';

export interface CustomFolder {
  id: string;
  name: string;
  color: string;
  query: string;
  createdAt: string;
}

export interface MailLogEntry {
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

export interface WorkspaceContact {
  id: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  notes: string;
  updatedAt: string;
}

export interface WorkspaceNote {
  id: string;
  title: string;
  content: string;
  status: 'Active' | 'Done';
  updatedAt: string;
}

export interface UserPreferences {
  density: 'comfortable' | 'compact';
  signature: string;
  defaultView: 'tasks' | 'wallet' | 'database' | 'contacts';
  theme: 'light' | 'dark';
  autoSyncInbox: boolean;
}

export interface WorkspaceDatabaseState {
  mailLogs: MailLogEntry[];
  customFolders: CustomFolder[];
  contacts: WorkspaceContact[];
  notes: WorkspaceNote[];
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

export interface WebsiteTask {
  id: string;
  title: string;
  websiteUrl: string;
  category: string;
  description: string;
  fee: number;
  status: 'active' | 'paused';
  createdBy: string;
  createdAt: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  websiteUrl: string;
  fee: number;
  uid: string;
  userEmail: string;
  userName: string;
  proofText: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface WalletAccount {
  uid: string;
  balance: number;
  totalEarned: number;
  pendingWithdraw: number;
  totalWithdrawn: number;
  lastWithdrawRequestId?: string;
  lastReferralId?: string;
  updatedAt: string;
}

export type WithdrawMethod = 'bKash' | 'Nagad' | 'Rocket' | 'PayPal' | 'Bank Transfer';

export interface WithdrawRequest {
  id: string;
  uid: string;
  userEmail: string;
  userName: string;
  amount: number;
  method: WithdrawMethod;
  accountDetails: string;
  status: 'pending' | 'paid' | 'rejected';
  adminNote: string;
  requestedAt: string;
  processedAt: string | null;
}

export interface WalletTransaction {
  id: string;
  uid: string;
  type:
    | 'task_reward'
    | 'referral_reward'
    | 'withdraw_request'
    | 'withdraw_paid'
    | 'withdraw_refund';
  amount: number;
  description: string;
  referenceId: string;
  createdAt: string;
}

export interface ReferralCodeIndex {
  code: string;
  ownerUid: string;
  ownerName: string;
  referralCount: number;
  totalReferralEarned: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralProfile {
  uid: string;
  code: string;
  referredByUid: string;
  referredByCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode: string;
  referredUid: string;
  referredName: string;
  rewardAmount: number;
  status: 'credited' | 'pending';
  txId: string;
  createdAt: string;
  creditedAt: string | null;
}

export type IpTrackingMode = 'auto' | 'bd' | 'global';

export type CurrencyCode = 'BDT' | 'USDT';

export interface IpTrackingState {
  ip: string;
  countryCode: string;
  countryName: string;
  city: string;
  isp: string;
  loading: boolean;
  error: string | null;
  mode: IpTrackingMode;
  activeCountryCode: string;
  currency: CurrencyCode;
  detectedAt: string | null;
}

export interface GmailProfileInfo {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export interface GmailLabelInfo {
  id: string;
  name: string;
  type: 'system' | 'user';
  messagesTotal?: number;
  messagesUnread?: number;
}

export interface GmailAttachmentMeta {
  filename: string;
  mimeType: string;
  size: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  internalDateMs: number;
  snippet: string;
  labelIds: string[];
  isUnread: boolean;
  isStarred: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
  attachments: GmailAttachmentMeta[];
}
