import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Globe,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  BDT_PER_USDT,
  bdtToUsdt,
  formatCurrency,
  isValidBdMobileNumber,
  normalizeBdMobileNumber,
  roundAmount,
  usdtToBdt,
} from '../lib/ipTrackingService';
import {
  CurrencyCode,
  WalletAccount,
  WalletTransaction,
  WithdrawMethod,
  WithdrawRequest,
} from '../types';

interface WalletViewProps {
  isAdmin: boolean;
  loading: boolean;
  currency: CurrencyCode;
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

type GlobalUiMethod = 'USDT (TRC20)' | 'USDT (BEP20)' | 'PayPal' | 'Bank Transfer';

export const WalletView: React.FC<WalletViewProps> = ({
  isAdmin,
  loading,
  currency,
  wallet,
  myWithdrawals,
  adminWithdrawals,
  transactions,
  onRefresh,
  onOpenTasks,
  onRequestWithdraw,
  onRequestProcessWithdrawal,
}) => {
  const isBd = currency === 'BDT';

  const [bdMethod, setBdMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [bdAccountType, setBdAccountType] = useState<'Personal' | 'Agent'>('Personal');
  const [bdNumber, setBdNumber] = useState('');

  const [globalMethod, setGlobalMethod] = useState<GlobalUiMethod>('USDT (TRC20)');
  const [globalDetails, setGlobalDetails] = useState('');

  const [amountInput, setAmountInput] = useState(isBd ? String(BDT_PER_USDT * 5) : '5.00');
  const [formError, setFormError] = useState<string | null>(null);
  const [adminNoteByReq, setAdminNoteByReq] = useState<Record<string, string>>({});

  useEffect(() => {
    setFormError(null);
    setAmountInput(isBd ? String(BDT_PER_USDT * 5) : '5.00');
  }, [isBd]);

  const available = wallet?.balance ?? 0;
  const totalEarned = wallet?.totalEarned ?? 0;
  const pendingWithdraw = wallet?.pendingWithdraw ?? 0;
  const totalWithdrawn = wallet?.totalWithdrawn ?? 0;

  const availableDisplayMax = isBd ? usdtToBdt(available) : roundAmount(available);
  const minDisplayAmount = isBd ? BDT_PER_USDT : 1;

  const pendingAdminRequests = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'pending'),
    [adminWithdrawals]
  );

  const parsedInputNumber = Number(amountInput);
  const baseUsdtAmount = useMemo(() => {
    if (!Number.isFinite(parsedInputNumber) || parsedInputNumber <= 0) return 0;
    if (!isBd) return roundAmount(parsedInputNumber);
    const converted = bdtToUsdt(parsedInputNumber);
    if (
      available > 0 &&
      Math.abs(parsedInputNumber - availableDisplayMax) < 0.5 &&
      converted > available
    ) {
      return roundAmount(available);
    }
    return converted;
  }, [parsedInputNumber, isBd, available, availableDisplayMax]);

  const isAmountValid =
    Number.isFinite(parsedInputNumber) &&
    parsedInputNumber >= minDisplayAmount &&
    baseUsdtAmount >= 1 &&
    baseUsdtAmount <= available;

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isAmountValid) {
      setFormError(
        isBd
          ? `Minimum withdrawal is ৳${BDT_PER_USDT} BDT (1.00 USDT) and cannot exceed ${formatCurrency(available, currency)}.`
          : `Minimum withdrawal is 1.00 USDT and cannot exceed ${formatCurrency(available, currency)}.`
      );
      return;
    }

    if (isBd) {
      if (!isValidBdMobileNumber(bdNumber)) {
        setFormError(
          `Please enter a valid 11-digit Bangladesh ${bdMethod} number (e.g. 01712345678).`
        );
        return;
      }
      const cleanNumber = normalizeBdMobileNumber(bdNumber);
      onRequestWithdraw({
        amount: baseUsdtAmount,
        method: bdMethod,
        accountDetails: `${cleanNumber} (${bdAccountType})`,
      });
      setBdNumber('');
      return;
    }

    const cleanGlobal = globalDetails.trim();
    if (cleanGlobal.length < 3) {
      setFormError('Please enter valid payout details (at least 3 characters).');
      return;
    }

    const mappedMethod: WithdrawMethod =
      globalMethod === 'PayPal' ? 'PayPal' : 'Bank Transfer';
    const formattedDetails =
      globalMethod === 'USDT (TRC20)'
        ? `USDT TRC20: ${cleanGlobal}`
        : globalMethod === 'USDT (BEP20)'
        ? `USDT BEP20: ${cleanGlobal}`
        : cleanGlobal;

    onRequestWithdraw({
      amount: baseUsdtAmount,
      method: mappedMethod,
      accountDetails: formattedDetails.slice(0, 200),
    });
    setGlobalDetails('');
  };

  return (
    <div className="min-h-[calc(100vh-112px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Top Wallet Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Box Review Wallet &amp; Withdrawals ({currency})
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isBd
                  ? 'Balances display in BDT (৳) with bKash & Nagad withdrawal.'
                  : 'Balances display in USDT with global payout options.'}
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
              {formatCurrency(available, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Task Earnings</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(totalEarned, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending Withdrawal</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatCurrency(pendingWithdraw, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Withdrawn</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#6001D2] dark:text-purple-300">
              {formatCurrency(totalWithdrawn, currency)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 cols: Region-Aware Withdraw Form */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBd ? 'Withdraw via bKash / Nagad (BDT)' : 'Request Withdrawal (USDT)'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {isBd
                    ? `Minimum ৳${BDT_PER_USDT} BDT (1.00 USDT). Enter your bKash or Nagad number to apply.`
                    : 'Minimum withdrawal is 1.00 USDT. Funds are held safely while pending review.'}
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                  isBd
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-purple-50 text-[#6001D2] dark:bg-purple-950/60 dark:text-purple-300'
                }`}
              >
                {currency}
              </span>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
              {isBd ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Select Bangladesh Payment Method
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['bKash', 'Nagad'] as const).map((m) => {
                        const selected = bdMethod === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setBdMethod(m);
                              setFormError(null);
                            }}
                            className={`h-11 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                              selected
                                ? m === 'bKash'
                                  ? 'border-pink-600 bg-pink-50 text-pink-700 dark:border-pink-500 dark:bg-pink-950/40 dark:text-pink-300'
                                  : 'border-orange-600 bg-orange-50 text-orange-700 dark:border-orange-500 dark:bg-orange-950/40 dark:text-orange-300'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                            }`}
                          >
                            <Smartphone className="h-4 w-4" />
                            <span>{m}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {bdMethod} Number *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={bdNumber}
                        onChange={(e) => {
                          setBdNumber(e.target.value);
                          setFormError(null);
                        }}
                        placeholder="017XXXXXXXX"
                        maxLength={17}
                        required
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Account Type
                      </label>
                      <select
                        value={bdAccountType}
                        onChange={(e) =>
                          setBdAccountType(e.target.value as 'Personal' | 'Agent')
                        }
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="Personal">Personal</option>
                        <option value="Agent">Agent</option>
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Withdraw Method (USDT / Global)
                    </label>
                    <select
                      value={globalMethod}
                      onChange={(e) => {
                        setGlobalMethod(e.target.value as GlobalUiMethod);
                        setFormError(null);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="USDT (TRC20)">USDT (TRC20 Wallet)</option>
                      <option value="USDT (BEP20)">USDT (BEP20 Wallet)</option>
                      <option value="PayPal">PayPal (USDT Equivalent)</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {globalMethod === 'USDT (TRC20)'
                        ? 'USDT TRC20 Wallet Address *'
                        : globalMethod === 'USDT (BEP20)'
                        ? 'USDT BEP20 Wallet Address *'
                        : globalMethod === 'PayPal'
                        ? 'PayPal Email *'
                        : 'Bank IBAN / Account Details *'}
                    </label>
                    <input
                      type="text"
                      value={globalDetails}
                      onChange={(e) => {
                        setGlobalDetails(e.target.value);
                        setFormError(null);
                      }}
                      placeholder={
                        globalMethod === 'USDT (TRC20)'
                          ? 'T... (TRC20 address)'
                          : globalMethod === 'USDT (BEP20)'
                          ? '0x... (BEP20 address)'
                          : globalMethod === 'PayPal'
                          ? 'you@example.com'
                          : 'IBAN / SWIFT / Account number'
                      }
                      minLength={3}
                      maxLength={180}
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                    />
                  </div>
                </>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Amount ({currency})
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setAmountInput(
                        isBd
                          ? String(availableDisplayMax)
                          : available.toFixed(2)
                      )
                    }
                    disabled={available < 1}
                    className="text-[11px] font-semibold text-[#6001D2] dark:text-purple-300 hover:underline disabled:opacity-40"
                  >
                    Use Max ({formatCurrency(available, currency)})
                  </button>
                </div>
                <input
                  type="number"
                  step={isBd ? '1' : '0.01'}
                  min={minDisplayAmount}
                  max={Math.max(minDisplayAmount, availableDisplayMax)}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setFormError(null);
                  }}
                  required
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                {isBd && Number.isFinite(parsedInputNumber) && parsedInputNumber > 0 && (
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    Equivalent: {baseUsdtAmount.toFixed(2)} USDT (1 USDT = ৳{BDT_PER_USDT})
                  </div>
                )}
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={available < 1 || !isAmountValid}
                className="w-full h-10 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                {available < 1
                  ? isBd
                    ? `Minimum ৳${BDT_PER_USDT} BDT Balance Required`
                    : 'Minimum 1.00 USDT Balance Required'
                  : isBd
                  ? `Apply for ${bdMethod} Withdraw`
                  : 'Submit USDT Withdraw Request'}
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
                          <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatCurrency(w.amount, currency)}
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
                          {formatCurrency(tx.amount, currency)}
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
                          {formatCurrency(req.amount, currency)}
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
