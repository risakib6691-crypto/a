import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Globe,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { formatMoney } from '../lib/taskWalletService';
import {
  WalletAccount,
  WalletTransaction,
  WithdrawMethod,
  WithdrawRequest,
} from '../types';

interface WalletViewProps {
  isAdmin: boolean;
  loading: boolean;
  wallet: WalletAccount | null;
  myWithdrawals: WithdrawRequest[];
  adminWithdrawals: WithdrawRequest[];
  transactions: WalletTransaction[];
  onRefresh: () => void;
  onOpenTasks: () => void;
  onRequestWithdraw: (payload: {
    amount: number;
    method: WithdrawMethod;
    accountDetails: string;
  }) => void;
  onRequestProcessWithdrawal: (
    request: WithdrawRequest,
    decision: 'paid' | 'rejected',
    adminNote: string
  ) => void;
}

const WITHDRAW_METHODS: WithdrawMethod[] = [
  'bKash',
  'Nagad',
  'Rocket',
  'PayPal',
  'Bank Transfer',
];

export const WalletView: React.FC<WalletViewProps> = ({
  isAdmin,
  loading,
  wallet,
  myWithdrawals,
  adminWithdrawals,
  transactions,
  onRefresh,
  onOpenTasks,
  onRequestWithdraw,
  onRequestProcessWithdrawal,
}) => {
  const [amountInput, setAmountInput] = useState('5.00');
  const [method, setMethod] = useState<WithdrawMethod>('bKash');
  const [accountDetails, setAccountDetails] = useState('');
  const [adminNoteByReq, setAdminNoteByReq] = useState<Record<string, string>>({});

  const available = wallet?.balance ?? 0;
  const totalEarned = wallet?.totalEarned ?? 0;
  const pendingWithdraw = wallet?.pendingWithdraw ?? 0;
  const totalWithdrawn = wallet?.totalWithdrawn ?? 0;

  const pendingAdminRequests = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'pending'),
    [adminWithdrawals]
  );

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1 || parsedAmount > available) {
      return;
    }
    if (accountDetails.trim().length < 3) return;
    onRequestWithdraw({
      amount: parsedAmount,
      method,
      accountDetails: accountDetails.trim(),
    });
    setAccountDetails('');
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Top Wallet Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Box Review Wallet &amp; Withdrawals
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Track earned task fees from completed website tasks and request payouts directly to
                your preferred account.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenTasks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5" />
              Earn via Website Tasks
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

        {/* Balance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Available Balance</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMoney(available)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Task Earnings</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(totalEarned)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending Withdrawal</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatMoney(pendingWithdraw)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Withdrawn</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#6001D2] dark:text-purple-300">
              {formatMoney(totalWithdrawn)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 cols: Withdraw Form */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Request Withdrawal
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Minimum withdrawal is $1.00. Funds are held safely while pending payout review.
              </p>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Withdraw Method
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as WithdrawMethod)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                >
                  {WITHDRAW_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account Number / Payout Details
                </label>
                <input
                  type="text"
                  value={accountDetails}
                  onChange={(e) => setAccountDetails(e.target.value)}
                  placeholder="e.g. 017XXXXXXXX (Personal) or email / bank IBAN"
                  minLength={3}
                  maxLength={200}
                  required
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Amount ($)
                  </label>
                  <button
                    type="button"
                    onClick={() => setAmountInput(available.toFixed(2))}
                    disabled={available < 1}
                    className="text-[11px] font-semibold text-[#6001D2] dark:text-purple-300 hover:underline disabled:opacity-40"
                  >
                    Use Max ({formatMoney(available)})
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={Math.max(1, available)}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
              </div>

              <button
                type="submit"
                disabled={available < 1 || Number(amountInput) > available || Number(amountInput) < 1}
                className="w-full h-10 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                {available < 1
                  ? 'Minimum $1.00 Balance Required'
                  : 'Submit Withdraw Request'}
              </button>
            </form>
          </div>

          {/* Right 7 cols: Withdraw Requests & Wallet Ledger */}
          <div className="lg:col-span-7 space-y-6">
            {/* My Withdrawal History */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  My Withdrawal Requests ({myWithdrawals.length})
                </h2>
              </div>
              {myWithdrawals.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No withdrawal requests submitted yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Method &amp; Account</th>
                        <th className="px-4 py-2.5 font-semibold">Amount</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 font-semibold">Requested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {myWithdrawals.map((w) => (
                        <tr key={w.id}>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {w.method}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {w.accountDetails}
                            </div>
                            {w.adminNote && (
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                Note: {w.adminNote}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {formatMoney(w.amount)}
                          </td>
                          <td className="px-4 py-3 font-semibold capitalize">
                            <span
                              className={
                                w.status === 'paid'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : w.status === 'rejected'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {new Date(w.requestedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Wallet Transaction Ledger */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Wallet Transaction History ({transactions.length})
                </h2>
              </div>
              {transactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No wallet transactions yet. Complete a website task to earn your first reward.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((tx) => {
                    const isCredit = tx.type === 'task_reward' || tx.type === 'withdraw_refund';
                    const isNeutral = tx.type === 'withdraw_paid';
                    return (
                      <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isCredit
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                : isNeutral
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : isNeutral ? (
                              <Clock className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {tx.description}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {new Date(tx.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                            isCredit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isNeutral
                              ? 'text-slate-600 dark:text-slate-300'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isCredit ? '+' : isNeutral ? '' : '-'}
                          {formatMoney(tx.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Admin Payout Queue */}
        {isAdmin && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#6001D2] dark:text-purple-300" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Admin Withdrawal Payouts ({pendingAdminRequests.length} pending /{' '}
                  {adminWithdrawals.length} total)
                </h2>
              </div>
            </div>
            {adminWithdrawals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No withdrawal requests submitted by users yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {adminWithdrawals.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {req.userName} ({req.userEmail})
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[#6001D2] dark:text-purple-300">
                          {formatMoney(req.amount)}
                        </span>
                        <span
                          className={`text-[11px] font-semibold capitalize ${
                            req.status === 'paid'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : req.status === 'rejected'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                        {req.method}: {req.accountDetails}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Requested {new Date(req.requestedAt).toLocaleString()}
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
                          placeholder="Transaction ID / note"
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
                          className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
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
                          className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                        >
                          Reject &amp; Refund
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 shrink-0">
                        {req.adminNote || 'Processed'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
