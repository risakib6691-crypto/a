import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Clock,
  ExternalLink,
  Globe,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatCurrency } from '../lib/ipTrackingService';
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
    <div className="min-h-[calc(100vh-112px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-5">
        {/* Telegram Channel Header Card */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Tasks Channel · USDT Rewards
              </h1>
              <p className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4]">
                Visit listed websites, send your completion proof below each task, and earn{' '}
                <span className="font-semibold text-[#1C2733] dark:text-[#F5F5F5]">USDT</span>{' '}
                directly to your Wallet upon verification.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenWallet}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#3390EC]/12 dark:bg-[#2B5278]/60 border border-[#3390EC]/25 dark:border-[#3390EC]/40 text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2] hover:bg-[#3390EC]/20 whitespace-nowrap"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Active Website Tasks</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {activeTasks.length}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Pending Review</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {pendingReviewCount}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">
              Total Task Earnings (USDT)
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(approvedEarned, currency)}
            </div>
          </div>
        </div>

        {/* Telegram Folder Switcher */}
        <div className="flex items-center gap-1 p-1 bg-[#E4E9F0] dark:bg-[#17212B] border border-transparent dark:border-[#232E3C] rounded-2xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'available'
                ? 'bg-white dark:bg-[#242F3D] text-[#3390EC] dark:text-[#6AB2F2] shadow-xs'
                : 'text-[#707579] dark:text-[#7F91A4] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]'
            }`}
          >
            Available Tasks ({activeTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'submissions'
                ? 'bg-white dark:bg-[#242F3D] text-[#3390EC] dark:text-[#6AB2F2] shadow-xs'
                : 'text-[#707579] dark:text-[#7F91A4] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]'
            }`}
          >
            My Submissions ({mySubmissions.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'admin'
                  ? 'bg-white dark:bg-[#242F3D] text-[#3390EC] dark:text-[#6AB2F2] shadow-xs'
                  : 'text-[#707579] dark:text-[#7F91A4] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Task Manager ({adminPendingCount} pending)
            </button>
          )}
        </div>

        {/* Tab 1: Available Website Tasks (Telegram Channel Message Bubble Style) */}
        {activeTab === 'available' && (
          <div className="space-y-4">
            {activeTasks.length === 0 ? (
              <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-10 text-center">
                <div className="h-12 w-12 rounded-full bg-[#3390EC]/12 dark:bg-[#2B5278]/50 text-[#3390EC] dark:text-[#6AB2F2] flex items-center justify-center mx-auto mb-3">
                  <Globe className="h-6 w-6" />
                </div>
                <div className="text-sm font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                  No active website tasks posted yet
                </div>
                <p className="mt-1 text-xs text-[#707579] dark:text-[#7F91A4] max-w-md mx-auto">
                  {isAdmin
                    ? 'Open the Task Manager tab or ?admin panel to publish new website tasks.'
                    : 'Check back soon for new website review tasks in this channel.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('admin')}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Website Task
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeTasks.map((task) => {
                  const existingSub = submissionByTaskId.get(task.id);
                  const draftProof = proofByTask[task.id] || '';
                  const initial = (task.category || task.title || 'T')[0].toUpperCase();
                  return (
                    <div
                      key={task.id}
                      className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        {/* Telegram Message Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-full bg-[#3390EC]/14 dark:bg-[#2B5278] text-[#3390EC] dark:text-[#6AB2F2] flex items-center justify-center text-xs font-bold shrink-0">
                              {initial}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2] truncate">
                                {task.category}
                              </div>
                              <div className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4] truncate">
                                {task.websiteUrl}
                              </div>
                            </div>
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                            +{formatCurrency(task.fee, currency)}
                          </div>
                        </div>

                        <h2 className="mt-3 text-base font-bold text-[#1C2733] dark:text-[#F5F5F5] leading-snug">
                          {task.title}
                        </h2>
                        {task.description && (
                          <p className="mt-1.5 text-xs text-[#707579] dark:text-[#AAB8C5] leading-relaxed">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-3">
                          <a
                            href={task.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2] hover:border-[#3390EC] transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open Website
                          </a>
                        </div>
                      </div>

                      {existingSub ? (
                        <div className="pt-3 border-t border-[#DFE5EC] dark:border-[#232E3C] space-y-1.5">
                          <div className="rounded-xl bg-[#EFF7FE] dark:bg-[#202B36] px-3.5 py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                                Proof Sent
                              </span>
                              {existingSub.status === 'approved' ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                  <CheckCheck className="h-3.5 w-3.5" />
                                  Approved (+{formatCurrency(existingSub.fee, currency)})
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
                            <div className="text-xs text-[#35404D] dark:text-[#C8D4E0]">
                              {existingSub.proofText}
                            </div>
                            {existingSub.reviewNote && (
                              <div className="text-[11px] text-[#707579] dark:text-[#7F91A4]">
                                Admin note: {existingSub.reviewNote}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (draftProof.trim().length < 3) return;
                            onRequestSubmitTask(task, draftProof.trim());
                            setProofByTask((prev) => ({ ...prev, [task.id]: '' }));
                          }}
                          className="pt-3 border-t border-[#DFE5EC] dark:border-[#232E3C] flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={draftProof}
                            onChange={(e) =>
                              setProofByTask((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            placeholder="Write review / proof message..."
                            minLength={3}
                            maxLength={1000}
                            required
                            className="flex-1 h-10 px-4 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] placeholder:text-[#707579] dark:placeholder:text-[#7F91A4] focus:outline-none focus:border-[#3390EC]"
                          />
                          <button
                            type="submit"
                            className="h-10 px-4 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>Send (+{formatCurrency(task.fee, currency)})</span>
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
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
            {mySubmissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                You have not submitted any website tasks yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] dark:bg-[#1E2A38] text-[#707579] dark:text-[#7F91A4] border-b border-[#DFE5EC] dark:border-[#232E3C]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Website Task</th>
                      <th className="px-4 py-3 font-semibold">Proof / Message</th>
                      <th className="px-4 py-3 font-semibold">Reward</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                    {mySubmissions.map((s) => (
                      <tr key={s.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                            {s.taskTitle}
                          </div>
                          <a
                            href={s.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-mono text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
                          >
                            {s.websiteUrl}
                          </a>
                        </td>
                        <td className="px-4 py-3 text-[#35404D] dark:text-[#C8D4E0] max-w-xs">
                          <div className="truncate">{s.proofText}</div>
                          {s.reviewNote && (
                            <div className="text-[11px] text-[#707579] dark:text-[#7F91A4] mt-0.5 truncate">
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
                        <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] whitespace-nowrap">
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

        {/* Tab 3: Admin Quick Task Manager */}
        {isAdmin && activeTab === 'admin' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5">
              <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                    Add New Website Task (USDT)
                  </h2>
                  <p className="text-xs text-[#707579] dark:text-[#7F91A4]">
                    Set task reward in USDT. Users see and earn all rewards in USDT.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRequestSeedTasks}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] hover:bg-[#F4F4F5] dark:hover:bg-[#242F3D]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#3390EC]" />
                  Load Starter Tasks
                </button>
              </div>

              <form
                onSubmit={handleCreateTaskSubmit}
                className="grid grid-cols-1 md:grid-cols-12 gap-3"
              >
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task website name / title *"
                  minLength={2}
                  maxLength={160}
                  required
                  className="md:col-span-4 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://example.com *"
                  required
                  className="md:col-span-4 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                  maxLength={60}
                  required
                  className="md:col-span-2 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="10000"
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  placeholder="Reward (USDT)"
                  required
                  className="md:col-span-2 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Task instructions (what to check on the website)"
                  maxLength={1000}
                  className="md:col-span-10 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <button
                  type="submit"
                  className="md:col-span-2 h-10 px-4 rounded-xl bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Publish Task
                </button>
              </form>
            </div>

            {/* Admin Submissions Queue */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C] flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  User Task Submissions ({adminSubmissions.length})
                </h3>
                <span className="text-xs text-[#707579] dark:text-[#7F91A4]">
                  Approving credits USDT reward directly to the user&apos;s Wallet
                </span>
              </div>

              {adminSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No task submissions yet.
                </div>
              ) : (
                <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                  {adminSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#1C2733] dark:text-[#F5F5F5]">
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
                        <div className="text-xs text-[#35404D] dark:text-[#C8D4E0]">
                          User: <span className="font-semibold">{sub.userName}</span> ({sub.userEmail})
                        </div>
                        <div className="text-xs text-[#707579] dark:text-[#7F91A4]">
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
                            className="h-9 w-48 px-3 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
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
                            className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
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
                            className="h-9 px-3.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-[#707579] dark:text-[#7F91A4] shrink-0">
                          {sub.reviewNote || 'Processed'}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Existing Tasks List */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C]">
                <h3 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  All Published Website Tasks ({tasks.length})
                </h3>
              </div>
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No tasks published yet.
                </div>
              ) : (
                <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#1C2733] dark:text-[#F5F5F5]">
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
                        <div className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4] truncate">
                          {t.websiteUrl}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestToggleTaskStatus(t)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] hover:bg-[#F4F4F5] dark:hover:bg-[#242F3D]"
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
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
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
