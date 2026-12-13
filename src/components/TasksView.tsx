import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatCurrency, usdtToBdt } from '../lib/ipTrackingService';
import { CurrencyCode, TaskSubmission, WebsiteTask } from '../types';

interface TasksViewProps {
  isAdmin: boolean;
  loading: boolean;
  currency: CurrencyCode;
  tasks: WebsiteTask[];
  mySubmissions: TaskSubmission[];
  adminSubmissions: TaskSubmission[];
  walletBalance: number;
  onRefresh: () => void;
  onOpenWallet: () => void;
  onRequestSubmitTask: (task: WebsiteTask, proofText: string) => void;
  onRequestCreateTask: (payload: {
    title: string;
    websiteUrl: string;
    category: string;
    description: string;
    fee: number;
  }) => void;
  onRequestSeedTasks: () => void;
  onRequestToggleTaskStatus: (task: WebsiteTask) => void;
  onRequestDeleteTask: (task: WebsiteTask) => void;
  onRequestReviewSubmission: (
    submission: TaskSubmission,
    decision: 'approved' | 'rejected',
    reviewNote: string
  ) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  isAdmin,
  loading,
  currency,
  tasks,
  mySubmissions,
  adminSubmissions,
  walletBalance,
  onRefresh,
  onOpenWallet,
  onRequestSubmitTask,
  onRequestCreateTask,
  onRequestSeedTasks,
  onRequestToggleTaskStatus,
  onRequestDeleteTask,
  onRequestReviewSubmission,
}) => {
  const [proofByTask, setProofByTask] = useState<Record<string, string>>({});
  const [adminNotesBySub, setAdminNotesBySub] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<'available' | 'submissions' | 'admin'>('available');

  // Admin Create Website Task Form
  const [title, setTitle] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('https://');
  const [category, setCategory] = useState('Website Audit');
  const [feeInput, setFeeInput] = useState('1.50');
  const [description, setDescription] = useState('');

  const submissionByTaskId = useMemo(() => {
    const map = new Map<string, TaskSubmission>();
    for (const s of mySubmissions) {
      map.set(s.taskId, s);
    }
    return map;
  }, [mySubmissions]);

  const activeTasks = useMemo(() => tasks.filter((t) => t.status === 'active'), [tasks]);
  const pendingReviewCount = useMemo(
    () => mySubmissions.filter((s) => s.status === 'pending').length,
    [mySubmissions]
  );
  const approvedEarned = useMemo(
    () =>
      mySubmissions
        .filter((s) => s.status === 'approved')
        .reduce((sum, s) => sum + Number(s.fee || 0), 0),
    [mySubmissions]
  );
  const adminPendingCount = useMemo(
    () => adminSubmissions.filter((s) => s.status === 'pending').length,
    [adminSubmissions]
  );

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

  return (
    <div className="min-h-[calc(100vh-112px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Top Tasks Header & KPI Strip */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-[#6001D2]/10 dark:bg-purple-950/60 text-[#6001D2] dark:text-purple-300 flex items-center justify-center shrink-0">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Website Tasks &amp; Rewards ({currency})
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Visit listed task websites, submit your review proof, and earn rewards in{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {currency === 'BDT' ? 'BDT (৳)' : 'USDT'}
                </span>{' '}
                credited to your Wallet upon approval.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenWallet}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 whitespace-nowrap"
            >
              <Wallet className="h-3.5 w-3.5" />
              Wallet:{' '}
              <span className="font-mono tabular-nums">
                {formatCurrency(walletBalance, currency)}
              </span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Website Tasks</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {activeTasks.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending Review</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {pendingReviewCount}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Task Rewards Earned</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(approvedEarned, currency)}
            </div>
          </div>
        </div>

        {/* Section Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'available'
                ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Available Website Tasks ({activeTasks.length})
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
            My Submissions ({mySubmissions.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'admin'
                  ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Task Manager ({adminPendingCount} pending)
            </button>
          )}
        </div>

        {/* Tab 1: Available Website Tasks */}
        {activeTab === 'available' && (
          <div className="space-y-4">
            {activeTasks.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
                <Globe className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No active website tasks available right now
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {isAdmin
                    ? 'Open the Admin Task Manager tab to add a new task website and set its task reward.'
                    : 'Please check back soon when new website review tasks are published.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('admin')}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Website Task
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeTasks.map((task) => {
                  const existingSub = submissionByTaskId.get(task.id);
                  const draftProof = proofByTask[task.id] || '';
                  return (
                    <div
                      key={task.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-xs font-semibold text-[#6001D2] dark:text-purple-300">
                            {task.category}
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                            +{formatCurrency(task.fee, currency)}
                          </div>
                        </div>
                        <h2 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {task.title}
                        </h2>
                        {task.description && (
                          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-3 flex items-center gap-2 text-xs">
                          <a
                            href={task.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-[#6001D2] dark:text-purple-300 hover:border-[#6001D2]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Visit Task Website
                          </a>
                          <span className="text-[11px] font-mono text-slate-400 truncate">
                            {task.websiteUrl}
                          </span>
                        </div>
                      </div>

                      {existingSub ? (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              Submission Status
                            </span>
                            {existingSub.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approved (+{formatCurrency(existingSub.fee, currency)} added)
                              </span>
                            ) : existingSub.status === 'rejected' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                                <XCircle className="h-3.5 w-3.5" />
                                Rejected
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                <Clock className="h-3.5 w-3.5" />
                                Pending Review
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Your note: {existingSub.proofText}
                          </div>
                          {existingSub.reviewNote && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              Reviewer note: {existingSub.reviewNote}
                            </div>
                          )}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (draftProof.trim().length < 3) return;
                            onRequestSubmitTask(task, draftProof.trim());
                            setProofByTask((prev) => ({ ...prev, [task.id]: '' }));
                          }}
                          className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                        >
                          <input
                            type="text"
                            value={draftProof}
                            onChange={(e) =>
                              setProofByTask((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            placeholder="Write your website feedback / completion proof (min 3 chars)..."
                            minLength={3}
                            maxLength={1000}
                            required
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                          />
                          <button
                            type="submit"
                            className="w-full h-9 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold transition-colors"
                          >
                            Submit Task ({formatCurrency(task.fee, currency)} Reward)
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: My Submissions */}
        {activeTab === 'submissions' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {mySubmissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                You have not submitted any website tasks yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Website Task</th>
                      <th className="px-4 py-3 font-semibold">Proof / Note</th>
                      <th className="px-4 py-3 font-semibold">Reward</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mySubmissions.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {s.taskTitle}
                          </div>
                          <a
                            href={s.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono text-[#6001D2] dark:text-purple-300 hover:underline"
                          >
                            {s.websiteUrl}
                          </a>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs">
                          <div className="truncate">{s.proofText}</div>
                          {s.reviewNote && (
                            <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                              Note: {s.reviewNote}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatCurrency(s.fee, currency)}
                        </td>
                        <td className="px-4 py-3 font-semibold capitalize">
                          <span
                            className={
                              s.status === 'approved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : s.status === 'rejected'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(s.submittedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Admin Task Manager */}
        {isAdmin && activeTab === 'admin' && (
          <div className="space-y-6">
            {/* Create Task Website Form */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Add New Website Task
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Base reward is set in USDT and automatically shown as{' '}
                    <span className="font-semibold">BDT (৳)</span> in Bangladesh or{' '}
                    <span className="font-semibold">USDT</span> internationally.
                  </p>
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

              <form onSubmit={handleCreateTaskSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task website name / title *"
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
                  placeholder="Task instructions (what to check on the website)"
                  maxLength={1000}
                  className="md:col-span-10 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <button
                  type="submit"
                  className="md:col-span-2 h-10 px-4 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Publish Task
                </button>
              </form>
            </div>

            {/* Admin Submissions Queue */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  User Task Submissions ({adminSubmissions.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Approving credits reward directly to the user&apos;s Wallet
                </span>
              </div>

              {adminSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No task submissions yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminSubmissions.map((sub) => (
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
                            className={`text-[11px] font-semibold capitalize ${
                              sub.status === 'approved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : sub.status === 'rejected'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          User: <span className="font-semibold">{sub.userName}</span> ({sub.userEmail})
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Proof: {sub.proofText}
                        </div>
                      </div>

                      {sub.status === 'pending' ? (
                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          <input
                            type="text"
                            value={adminNotesBySub[sub.id] || ''}
                            onChange={(e) =>
                              setAdminNotesBySub((prev) => ({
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
                                adminNotesBySub[sub.id] || 'Verified'
                              )
                            }
                            className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Approve &amp; Pay {formatCurrency(sub.fee, currency)}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRequestReviewSubmission(
                                sub,
                                'rejected',
                                adminNotesBySub[sub.id] || 'Incomplete proof'
                              )
                            }
                            className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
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

            {/* Existing Tasks List (Pause/Resume/Delete) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  All Published Website Tasks ({tasks.length})
                </h3>
              </div>
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No tasks published yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {t.title}
                          </span>
                          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(t.fee, currency)}
                          </span>
                          <span
                            className={`text-[11px] font-semibold capitalize ${
                              t.status === 'active'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {t.websiteUrl}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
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
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
