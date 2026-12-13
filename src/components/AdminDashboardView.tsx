import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatCurrency, usdtToBdt } from '../lib/ipTrackingService';
import { OWNER_ADMIN_EMAIL } from '../lib/signInTracker';
import {
  BULK_TASKS_CODE_TEMPLATE,
  ParsedTaskCodeItem,
  parseTasksCode,
  SINGLE_TASK_CODE_TEMPLATE,
} from '../lib/taskCodeParser';
import {
  CurrencyCode,
  SignInAnalyticsSummary,
  TaskSubmission,
  WalletAccount,
  WebsiteTask,
  WithdrawRequest,
} from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AdminDashboardViewProps {
  firebaseUser: User | null;
  isAdmin: boolean;
  adminChecking: boolean;
  isSigningIn: boolean;
  authError: string | null;
  loading: boolean;
  currency: CurrencyCode;
  tasks: WebsiteTask[];
  adminSubmissions: TaskSubmission[];
  adminWithdrawals: WithdrawRequest[];
  allWallets: WalletAccount[];
  signInSummary: SignInAnalyticsSummary | null;
  onGoogleSignIn: () => void;
  onSwitchAccount: () => void;
  onExitAdmin: () => void;
  onRefreshAll: () => void;
  onRequestCreateTask: (payload: {
    title: string;
    websiteUrl: string;
    category: string;
    description: string;
    fee: number;
  }) => void;
  onRequestCreateTasksBulk: (items: ParsedTaskCodeItem[]) => void;
  onRequestUpdateTask: (
    task: WebsiteTask,
    updates: {
      title: string;
      websiteUrl: string;
      category: string;
      description: string;
      fee: number;
      status: 'active' | 'paused';
    }
  ) => void;
  onRequestSeedTasks: () => void;
  onRequestToggleTaskStatus: (task: WebsiteTask) => void;
  onRequestDeleteTask: (task: WebsiteTask) => void;
  onRequestReviewSubmission: (
    submission: TaskSubmission,
    decision: 'approved' | 'rejected',
    reviewNote: string
  ) => void;
  onRequestProcessWithdrawal: (
    request: WithdrawRequest,
    decision: 'paid' | 'rejected',
    adminNote: string
  ) => void;
}

type AdminTab = 'withdrawals' | 'tasks' | 'submissions' | 'users';
type WithdrawFilter = 'all' | 'pending' | 'paid' | 'rejected';
type SubmissionFilter = 'all' | 'pending' | 'approved' | 'rejected';

function formatDateTime(ms: number | string | null | undefined): string {
  if (!ms) return '—';
  const date = typeof ms === 'number' ? new Date(ms) : new Date(ms);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  firebaseUser,
  isAdmin,
  adminChecking,
  isSigningIn,
  authError,
  loading,
  currency,
  tasks,
  adminSubmissions,
  adminWithdrawals,
  allWallets,
  signInSummary,
  onGoogleSignIn,
  onSwitchAccount,
  onExitAdmin,
  onRefreshAll,
  onRequestCreateTask,
  onRequestCreateTasksBulk,
  onRequestUpdateTask,
  onRequestSeedTasks,
  onRequestToggleTaskStatus,
  onRequestDeleteTask,
  onRequestReviewSubmission,
  onRequestProcessWithdrawal,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('withdrawals');

  // Withdrawals filter/search & admin notes
  const [withdrawFilter, setWithdrawFilter] = useState<WithdrawFilter>('all');
  const [withdrawSearch, setWithdrawSearch] = useState('');
  const [adminNoteByReq, setAdminNoteByReq] = useState<Record<string, string>>({});

  // Create Task mode ('form' | 'code')
  const [taskCreateMode, setTaskCreateMode] = useState<'form' | 'code'>('code');
  const [taskCodeText, setTaskCodeText] = useState<string>(SINGLE_TASK_CODE_TEMPLATE);

  // Create Task form
  const [title, setTitle] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('https://');
  const [category, setCategory] = useState('Website Audit');
  const [feeInput, setFeeInput] = useState('1.50');
  const [description, setDescription] = useState('');

  // Edit Task inline state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editFee, setEditFee] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'paused'>('active');

  // Submissions filter/search & review notes
  const [subFilter, setSubFilter] = useState<SubmissionFilter>('pending');
  const [subSearch, setSubSearch] = useState('');
  const [reviewNoteBySub, setReviewNoteBySub] = useState<Record<string, string>>({});

  // Users search
  const [userSearch, setUserSearch] = useState('');
  const [uidCopied, setUidCopied] = useState(false);

  const pendingWithdrawals = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'pending'),
    [adminWithdrawals]
  );
  const paidWithdrawals = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'paid'),
    [adminWithdrawals]
  );
  const pendingWithdrawAmount = useMemo(
    () => pendingWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0),
    [pendingWithdrawals]
  );
  const uniqueWithdrawUsersCount = useMemo(
    () => new Set(adminWithdrawals.map((w) => w.uid)).size,
    [adminWithdrawals]
  );

  const pendingSubmissions = useMemo(
    () => adminSubmissions.filter((s) => s.status === 'pending'),
    [adminSubmissions]
  );
  const activeTasksCount = useMemo(
    () => tasks.filter((t) => t.status === 'active').length,
    [tasks]
  );

  const walletByUid = useMemo(() => {
    const map = new Map<string, WalletAccount>();
    for (const w of allWallets) {
      map.set(w.uid, w);
    }
    return map;
  }, [allWallets]);

  const totalAvailableWalletLiability = useMemo(
    () => allWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0),
    [allWallets]
  );

  const filteredWithdrawals = useMemo(() => {
    const q = withdrawSearch.trim().toLowerCase();
    return adminWithdrawals.filter((w) => {
      if (withdrawFilter !== 'all' && w.status !== withdrawFilter) return false;
      if (!q) return true;
      return (
        w.userName.toLowerCase().includes(q) ||
        w.userEmail.toLowerCase().includes(q) ||
        w.method.toLowerCase().includes(q) ||
        w.accountDetails.toLowerCase().includes(q)
      );
    });
  }, [adminWithdrawals, withdrawFilter, withdrawSearch]);

  const filteredSubmissions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return adminSubmissions.filter((s) => {
      if (subFilter !== 'all' && s.status !== subFilter) return false;
      if (!q) return true;
      return (
        s.taskTitle.toLowerCase().includes(q) ||
        s.userName.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.proofText.toLowerCase().includes(q)
      );
    });
  }, [adminSubmissions, subFilter, subSearch]);

  const filteredUsers = useMemo(() => {
    const profiles = signInSummary?.profiles ?? [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q)
    );
  }, [signInSummary, userSearch]);

  const parsedTaskCode = useMemo(() => parseTasksCode(taskCodeText), [taskCodeText]);

  // 1. Not signed in yet on ?admin
  if (!firebaseUser) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#6001D2]/10 dark:bg-purple-950/60 text-[#6001D2] dark:text-purple-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Box Review Admin Control
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with your authorized Admin Google account to continue.
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <GoogleSignInButton
            onClick={onGoogleSignIn}
            disabled={isSigningIn}
            label={isSigningIn ? 'Signing in...' : 'Sign in to Admin Panel'}
            className="!w-full"
          />

          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Website
          </button>
        </div>
      </div>
    );
  }

  // 2. Verifying admin role
  if (adminChecking) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 flex items-center justify-center p-8 text-xs text-slate-500">
        Verifying admin permissions...
      </div>
    );
  }

  // 3. Signed in, but not an authorized admin
  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-7 space-y-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Admin Access Restricted
              </h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                You are currently signed in as{' '}
                <span className="font-semibold font-mono">{firebaseUser.email}</span>, which does
                not have admin permissions on this database.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2 text-xs">
            <div className="text-slate-600 dark:text-slate-300">
              Sign in with the owner admin account (
              <span className="font-mono font-semibold">{OWNER_ADMIN_EMAIL}</span>) or register
              your UID in Firestore <span className="font-mono">/admins/&#123;uid&#125;</span>:
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2">
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 truncate">
                UID: {firebaseUser.uid}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(firebaseUser.uid);
                  setUidCopied(true);
                  setTimeout(() => setUidCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6001D2] dark:text-purple-300 shrink-0"
              >
                <ClipboardCopy className="h-3 w-3" />
                {uidCopied ? 'Copied' : 'Copy UID'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            <button
              type="button"
              onClick={onSwitchAccount}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleCreateTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedFee = Number(feeInput);
    if (!title.trim() || !websiteUrl.trim() || !Number.isFinite(parsedFee) || parsedFee <= 0) {
      return;
    }
    onRequestCreateTask({
      title: title.trim(),
      websiteUrl: websiteUrl.trim(),
      category: category.trim() || 'Website Audit',
      description: description.trim(),
      fee: parsedFee,
    });
    setTitle('');
    setWebsiteUrl('https://');
    setDescription('');
    setFeeInput('1.50');
  };

  const startEditingTask = (task: WebsiteTask) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditUrl(task.websiteUrl);
    setEditCategory(task.category);
    setEditFee(String(task.fee));
    setEditDescription(task.description);
    setEditStatus(task.status);
  };

  const handleSaveTaskEdit = (task: WebsiteTask) => {
    const parsedFee = Number(editFee);
    if (!editTitle.trim() || !editUrl.trim() || !Number.isFinite(parsedFee) || parsedFee <= 0) {
      return;
    }
    onRequestUpdateTask(task, {
      title: editTitle.trim(),
      websiteUrl: editUrl.trim(),
      category: editCategory.trim() || 'Website Review',
      description: editDescription.trim(),
      fee: parsedFee,
      status: editStatus,
    });
    setEditingTaskId(null);
  };

  const handleExportUsersCsv = () => {
    if (filteredUsers.length === 0) return;
    const headers = [
      'UID',
      'Name',
      'Email',
      'Sign-Ins',
      'Available Balance (USDT)',
      'Total Earned (USDT)',
      'Pending Withdraw (USDT)',
      'Total Withdrawn (USDT)',
      'Last Sign-In',
    ];
    const rows = filteredUsers.map((p) => {
      const w = walletByUid.get(p.uid);
      return [
        escapeCsvCell(p.uid),
        escapeCsvCell(p.displayName),
        escapeCsvCell(p.email),
        escapeCsvCell(p.signInCount),
        escapeCsvCell((w?.balance ?? 0).toFixed(2)),
        escapeCsvCell((w?.totalEarned ?? 0).toFixed(2)),
        escapeCsvCell((w?.pendingWithdraw ?? 0).toFixed(2)),
        escapeCsvCell((w?.totalWithdrawn ?? 0).toFixed(2)),
        escapeCsvCell(p.lastSignInAt ? new Date(p.lastSignInAt).toISOString() : ''),
      ];
    });
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `box-review-admin-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Admin Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-[#6001D2]/10 dark:bg-purple-950/60 text-[#6001D2] dark:text-purple-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Admin Control Panel
                </h1>
                <span className="px-2 py-0.5 rounded bg-[#6001D2]/10 text-[#6001D2] dark:bg-purple-950/60 dark:text-purple-300 text-[11px] font-mono font-semibold">
                  ?admin
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Manage withdrawal requests, publish &amp; edit website tasks, approve user proofs,
                and monitor all user wallets &amp; sign-ins from one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              User View
            </button>
            <button
              type="button"
              onClick={onRefreshAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh All
            </button>
          </div>
        </div>

        {/* Overview KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className="text-left rounded-xl border border-amber-200 dark:border-amber-900/70 bg-white dark:bg-slate-900 p-4 hover:border-amber-400 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Withdrawal Requests</span>
              <Wallet className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {pendingWithdrawals.length} Pending
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {uniqueWithdrawUsersCount} users · {adminWithdrawals.length} total ({paidWithdrawals.length} paid) ·{' '}
              <span className="font-mono font-semibold">
                {formatCurrency(pendingWithdrawAmount, currency)}
              </span>{' '}
              due
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#6001D2] transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Task Proof Reviews</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {pendingSubmissions.length} Pending
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {adminSubmissions.length} total submissions
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#6001D2] transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Website Tasks</span>
              <Globe className="h-4 w-4 text-[#6001D2] dark:text-purple-300" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {activeTasksCount} Active
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {tasks.length} total published tasks
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#6001D2] transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Users &amp; Wallets</span>
              <Users className="h-4 w-4 text-[#6001D2] dark:text-purple-300" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {signInSummary?.totalUsers ?? allWallets.length} Users
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Total balances:{' '}
              <span className="font-mono font-semibold">
                {formatCurrency(totalAvailableWalletLiability, currency)}
              </span>
            </div>
          </button>
        </div>

        {/* Admin Section Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'withdrawals'
                ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Withdrawals ({pendingWithdrawals.length} pending / {adminWithdrawals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'tasks'
                ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Tasks &amp; Add Task ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'submissions'
                ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Task Reviews ({pendingSubmissions.length} pending)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Users &amp; Wallets ({signInSummary?.totalUsers ?? allWallets.length})
          </button>
        </div>

        {/* TAB 1: WITHDRAWAL REQUESTS */}
        {activeTab === 'withdrawals' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  All User Withdrawal Requests ({filteredWithdrawals.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {uniqueWithdrawUsersCount} unique users have submitted {adminWithdrawals.length}{' '}
                  withdrawal requests ({pendingWithdrawals.length} awaiting payout).
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {(['all', 'pending', 'paid', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setWithdrawFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      withdrawFilter === status
                        ? 'bg-[#6001D2] text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {status}
                  </button>
                ))}
                <div className="relative w-full sm:w-56">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={withdrawSearch}
                    onChange={(e) => setWithdrawSearch(e.target.value)}
                    placeholder="Search user, number, method..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                </div>
              </div>
            </div>

            {filteredWithdrawals.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No withdrawal requests match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredWithdrawals.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {req.userName} ({req.userEmail})
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[#6001D2] dark:text-purple-300">
                          {formatCurrency(req.amount, currency)}
                        </span>
                        {currency === 'BDT' && (
                          <span className="text-[11px] font-mono text-slate-400">
                            ({req.amount.toFixed(2)} USDT)
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                            req.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : req.status === 'rejected'
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">{req.method}:</span> {req.accountDetails}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Requested {formatDateTime(req.requestedAt)}
                        {req.processedAt ? ` · Processed ${formatDateTime(req.processedAt)}` : ''}
                      </div>
                    </div>

                    {req.status === 'pending' ? (
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <input
                          type="text"
                          value={adminNoteByReq[req.id] || ''}
                          onChange={(e) =>
                            setAdminNoteByReq((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="TrxID / payment note"
                          maxLength={300}
                          className="h-9 w-48 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onRequestProcessWithdrawal(
                              req,
                              'paid',
                              adminNoteByReq[req.id] || 'Paid'
                            )
                          }
                          className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestProcessWithdrawal(
                              req,
                              'rejected',
                              adminNoteByReq[req.id] || 'Rejected & refunded'
                            )
                          }
                          className="h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                        >
                          Reject &amp; Refund
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0 font-mono">
                        {req.adminNote || 'Processed'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TASKS MANAGER */}
        {activeTab === 'tasks' && (
          <div className="space-y-6">
            {/* Add New Website Task (Code Editor or Visual Form) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Add New Website Task
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Write/paste task code (JSON or pipe lines) to add one or multiple tasks at
                    once, or switch to the visual form.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setTaskCreateMode('code')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        taskCreateMode === 'code'
                          ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Code Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskCreateMode('form')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        taskCreateMode === 'form'
                          ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Form
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onRequestSeedTasks}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#6001D2]" />
                    Load Starter Tasks
                  </button>
                </div>
              </div>

              {taskCreateMode === 'code' ? (
                <div className="space-y-3">
                  {/* Code Editor Toolbar */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setTaskCodeText(SINGLE_TASK_CODE_TEMPLATE)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#6001D2]"
                      >
                        Single Template
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskCodeText(BULK_TASKS_CODE_TEMPLATE)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#6001D2]"
                      >
                        Bulk Template (3 Tasks)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (tasks.length === 0) return;
                          const exported = tasks.map((t) => ({
                            title: t.title,
                            websiteUrl: t.websiteUrl,
                            category: t.category,
                            fee: t.fee,
                            status: t.status,
                            description: t.description,
                          }));
                          setTaskCodeText(JSON.stringify(exported, null, 2));
                        }}
                        disabled={tasks.length === 0}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#6001D2] disabled:opacity-40"
                      >
                        Load Existing Tasks as Code
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (parsedTaskCode.tasks.length > 0) {
                            setTaskCodeText(
                              JSON.stringify(
                                parsedTaskCode.tasks.length === 1
                                  ? parsedTaskCode.tasks[0]
                                  : parsedTaskCode.tasks,
                                null,
                                2
                              )
                            );
                          }
                        }}
                        disabled={parsedTaskCode.tasks.length === 0}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#6001D2] disabled:opacity-40"
                      >
                        Format Code
                      </button>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      JSON / JS Object / Pipe Lines (Title | URL | Fee | Category | Note)
                    </span>
                  </div>

                  {/* Monospace Code Editor */}
                  <div className="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
                    <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-purple-300 font-semibold">
                        <Terminal className="h-3.5 w-3.5" />
                        tasks-config.json
                      </span>
                      <span>
                        {taskCodeText.split('\n').length} lines ·{' '}
                        {parsedTaskCode.tasks.length} valid task(s)
                      </span>
                    </div>
                    <textarea
                      value={taskCodeText}
                      onChange={(e) => setTaskCodeText(e.target.value)}
                      spellCheck={false}
                      rows={11}
                      placeholder={SINGLE_TASK_CODE_TEMPLATE}
                      className="w-full p-4 bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed focus:outline-none resize-y"
                    />
                  </div>

                  {/* Validation / Live Preview */}
                  {parsedTaskCode.error ? (
                    <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{parsedTaskCode.error}</span>
                    </div>
                  ) : parsedTaskCode.tasks.length > 0 ? (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-2">
                      <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        Preview — {parsedTaskCode.tasks.length} Task(s) Ready to Publish:
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {parsedTaskCode.tasks.map((item, idx) => (
                          <div
                            key={`${item.title}-${idx}`}
                            className="rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-slate-900 px-3 py-2 text-xs flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {idx + 1}. {item.title}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                {item.category} · {item.websiteUrl}
                              </div>
                            </div>
                            <div className="text-right shrink-0 font-mono">
                              <div className="font-bold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(item.fee, currency)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.fee.toFixed(2)} USDT
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTaskCodeText('')}
                      disabled={!taskCodeText}
                      className="h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      Clear Code
                    </button>
                    <button
                      type="button"
                      disabled={parsedTaskCode.tasks.length === 0 || Boolean(parsedTaskCode.error)}
                      onClick={() => {
                        if (parsedTaskCode.tasks.length === 0 || parsedTaskCode.error) return;
                        onRequestCreateTasksBulk(parsedTaskCode.tasks);
                      }}
                      className="h-10 px-5 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Code2 className="h-4 w-4" />
                      Run Code &amp; Add {parsedTaskCode.tasks.length || ''} Task
                      {parsedTaskCode.tasks.length === 1 ? '' : 's'}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleCreateTaskSubmit}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3"
                >
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Task title *"
                    minLength={2}
                    maxLength={160}
                    required
                    className="md:col-span-4 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://example.com *"
                    required
                    className="md:col-span-4 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Category"
                    maxLength={60}
                    required
                    className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                  <div className="md:col-span-2 space-y-1">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="10000"
                      value={feeInput}
                      onChange={(e) => setFeeInput(e.target.value)}
                      placeholder="Fee (USDT)"
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                    />
                    <div className="text-[10px] font-mono text-slate-400 px-1">
                      ≈ ৳{usdtToBdt(Number(feeInput) || 0).toLocaleString('en-US')} BDT
                    </div>
                  </div>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Instructions for users (what to review or verify on the website)"
                    maxLength={1000}
                    className="md:col-span-10 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                  <button
                    type="submit"
                    className="md:col-span-2 h-10 px-4 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Task
                  </button>
                </form>
              )}
            </div>

            {/* All Published Website Tasks */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  All Website Tasks ({tasks.length})
                </h3>
              </div>
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No tasks published yet. Use the form above to add your first task.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tasks.map((t) => {
                    const isEditing = editingTaskId === t.id;
                    return (
                      <div key={t.id} className="p-4 space-y-3">
                        {isEditing ? (
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Title"
                              className="md:col-span-4 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <input
                              type="url"
                              value={editUrl}
                              onChange={(e) => setEditUrl(e.target.value)}
                              placeholder="Website URL"
                              className="md:col-span-4 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <input
                              type="text"
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              placeholder="Category"
                              className="md:col-span-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              max="10000"
                              value={editFee}
                              onChange={(e) => setEditFee(e.target.value)}
                              placeholder="Fee USDT"
                              className="md:col-span-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                            />
                            <input
                              type="text"
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              placeholder="Description"
                              className="md:col-span-8 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <select
                              value={editStatus}
                              onChange={(e) =>
                                setEditStatus(e.target.value as 'active' | 'paused')
                              }
                              className="md:col-span-2 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            >
                              <option value="active">Active</option>
                              <option value="paused">Paused</option>
                            </select>
                            <div className="md:col-span-2 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveTaskEdit(t)}
                                className="flex-1 h-9 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTaskId(null)}
                                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                aria-label="Cancel edit"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {t.title}
                                </span>
                                <span className="text-[11px] font-medium text-[#6001D2] dark:text-purple-300">
                                  {t.category}
                                </span>
                                <span className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(t.fee, currency)} ({t.fee.toFixed(2)} USDT)
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                                    t.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                  }`}
                                >
                                  {t.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 truncate">
                                <a
                                  href={t.websiteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 hover:text-[#6001D2]"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                  {t.websiteUrl}
                                </a>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <button
                                type="button"
                                onClick={() => startEditingTask(t)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestToggleTaskStatus(t)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                {t.status === 'active' ? (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5" /> Pause
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5" /> Activate
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDeleteTask(t)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TASK SUBMISSIONS */}
        {activeTab === 'submissions' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Task Proof Submissions ({filteredSubmissions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Approve verified submissions to credit reward directly into the user&apos;s wallet.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setSubFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      subFilter === status
                        ? 'bg-[#6001D2] text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {status}
                  </button>
                ))}
                <div className="relative w-full sm:w-56">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder="Search task, user, proof..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                </div>
              </div>
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No task submissions match this filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {sub.taskTitle}
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(sub.fee, currency)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                            sub.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : sub.status === 'rejected'
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        User: <span className="font-semibold">{sub.userName}</span> ({sub.userEmail})
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 break-words">
                        Proof: {sub.proofText}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Submitted {formatDateTime(sub.submittedAt)}
                      </div>
                    </div>

                    {sub.status === 'pending' ? (
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <input
                          type="text"
                          value={reviewNoteBySub[sub.id] || ''}
                          onChange={(e) =>
                            setReviewNoteBySub((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          placeholder="Review note (optional)"
                          maxLength={300}
                          className="h-9 w-48 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onRequestReviewSubmission(
                              sub,
                              'approved',
                              reviewNoteBySub[sub.id] || 'Verified'
                            )
                          }
                          className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Approve &amp; Pay {formatCurrency(sub.fee, currency)}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestReviewSubmission(
                              sub,
                              'rejected',
                              reviewNoteBySub[sub.id] || 'Incomplete proof'
                            )
                          }
                          className="h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 shrink-0">
                        {sub.reviewNote || 'Processed'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: USERS & WALLETS */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Registered Users &amp; Wallet Balances ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Total sessions: {signInSummary?.totalSessions ?? 0} · Active today:{' '}
                    {signInSummary?.signedInToday ?? 0}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative w-full sm:w-60">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter by name, email, UID..."
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportUsersCsv}
                    disabled={filteredUsers.length === 0}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No signed-in user records found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-3 font-semibold">User</th>
                        <th className="px-4 py-3 font-semibold">Email</th>
                        <th className="px-4 py-3 font-semibold text-right">Sign-Ins</th>
                        <th className="px-4 py-3 font-semibold text-right">Balance</th>
                        <th className="px-4 py-3 font-semibold text-right">Earned</th>
                        <th className="px-4 py-3 font-semibold text-right">Pending</th>
                        <th className="px-4 py-3 font-semibold text-right">Withdrawn</th>
                        <th className="px-4 py-3 font-semibold">Latest Sign-In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredUsers.map((p) => {
                        const w = walletByUid.get(p.uid);
                        return (
                          <tr key={p.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                {p.photoUrl ? (
                                  <img
                                    src={p.photoUrl}
                                    alt={p.displayName}
                                    referrerPolicy="no-referrer"
                                    className="h-7 w-7 rounded-full object-cover shrink-0"
                                  />
                                ) : (
                                  <div className="h-7 w-7 rounded-full bg-[#6001D2] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                                    {(p.displayName || 'U')[0].toUpperCase()}
                                  </div>
                                )}
                                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[150px]">
                                  {p.displayName}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 truncate max-w-[190px]">
                              {p.email}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                              {p.signInCount}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                              {formatCurrency(w?.balance ?? 0, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {formatCurrency(w?.totalEarned ?? 0, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              {formatCurrency(w?.pendingWithdraw ?? 0, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[#6001D2] dark:text-purple-300 whitespace-nowrap">
                              {formatCurrency(w?.totalWithdrawn ?? 0, currency)}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {formatDateTime(p.lastSignInAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
