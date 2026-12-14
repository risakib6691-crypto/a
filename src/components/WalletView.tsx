import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCheck,
  Clock,
  Globe,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  formatCurrency,
  isValidBdMobileNumber,
  normalizeBdMobileNumber,
  roundAmount,
} from '../lib/ipTrackingService';
import { MIN_WITHDRAW_USDT } from '../lib/taskWalletService';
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
  isBdCountry: boolean;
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

type BdMethodChoice = 'bKash' | 'Nagad' | 'USDT (TRC20)' | 'USDT (BEP20)';
type GlobalMethodChoice = 'USDT (TRC20)' | 'USDT (BEP20)' | 'PayPal' | 'Bank Transfer';

export const WalletView: React.FC<WalletViewProps> = ({
  isAdmin,
  loading,
  currency,
  isBdCountry,
  wallet,
  myWithdrawals,
  adminWithdrawals,
  transactions,
  onRefresh,
  onOpenTasks,
  onRequestWithdraw,
  onRequestProcessWithdrawal,
}) => {
  const [bdChoice, setBdChoice] = useState<BdMethodChoice>('bKash');
  const [bdAccountType, setBdAccountType] = useState<'Personal' | 'Agent'>('Personal');
  const [bdNumber, setBdNumber] = useState('');

  const [globalChoice, setGlobalChoice] = useState<GlobalMethodChoice>('USDT (TRC20)');
  const [walletAddressOrAccount, setWalletAddressOrAccount] = useState('');

  const [amountInput, setAmountInput] = useState('50.00');
  const [formError, setFormError] = useState<string | null>(null);
  const [adminNoteByReq, setAdminNoteByReq] = useState<Record<string, string>>({});

  const available = wallet?.balance ?? 0;
  const totalEarned = wallet?.totalEarned ?? 0;
  const pendingWithdraw = wallet?.pendingWithdraw ?? 0;
  const totalWithdrawn = wallet?.totalWithdrawn ?? 0;

  const pendingAdminRequests = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'pending'),
    [adminWithdrawals]
  );

  const parsedUsdtAmount = useMemo(() => {
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return roundAmount(num);
  }, [amountInput]);

  const isAmountValid = parsedUsdtAmount >= MIN_WITHDRAW_USDT && parsedUsdtAmount <= available;

  const isUsingBdMobileMethod =
    isBdCountry && (bdChoice === 'bKash' || bdChoice === 'Nagad');

  const activeMethodLabel = isBdCountry ? bdChoice : globalChoice;

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isAmountValid) {
      setFormError(
        `Minimum withdrawal is ${MIN_WITHDRAW_USDT.toFixed(2)} USDT and cannot exceed ${formatCurrency(available, currency)}.`
      );
      return;
    }

    if (isUsingBdMobileMethod) {
      if (!isValidBdMobileNumber(bdNumber)) {
        setFormError(
          `Please enter a valid 11-digit Bangladesh ${bdChoice} number (e.g. 01712345678).`
        );
        return;
      }
      const cleanNumber = normalizeBdMobileNumber(bdNumber);
      onRequestWithdraw({
        amount: parsedUsdtAmount,
        method: bdChoice as 'bKash' | 'Nagad',
        accountDetails: `${cleanNumber} (${bdAccountType})`,
      });
      setBdNumber('');
      return;
    }

    const cleanTarget = walletAddressOrAccount.trim();
    if (cleanTarget.length < 3) {
      setFormError('Please enter valid payout details (at least 3 characters).');
      return;
    }

    const mappedMethod: WithdrawMethod =
      activeMethodLabel === 'PayPal' ? 'PayPal' : 'Bank Transfer';
    const formattedDetails =
      activeMethodLabel === 'USDT (TRC20)'
        ? `USDT TRC20: ${cleanTarget}`
        : activeMethodLabel === 'USDT (BEP20)'
        ? `USDT BEP20: ${cleanTarget}`
        : cleanTarget;

    onRequestWithdraw({
      amount: parsedUsdtAmount,
      method: mappedMethod,
      accountDetails: formattedDetails.slice(0, 200),
    });
    setWalletAddressOrAccount('');
  };

  return (
    <div className="min-h-[calc(100vh-112px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-5">
        {/* Telegram Wallet Header */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Telegram-Style USDT Wallet
              </h1>
              <p className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4]">
                {isBdCountry
                  ? 'All balances are in USDT. Withdraw via bKash, Nagad, or USDT wallet.'
                  : 'All balances are in USDT with TRC20, BEP20, PayPal, and Bank payout options.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenTasks}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5" />
              Earn USDT via Tasks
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

        {/* Balance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Available Balance</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(available, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Total Task Earnings</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {formatCurrency(totalEarned, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Pending Withdrawal</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatCurrency(pendingWithdraw, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Total Withdrawn</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#3390EC] dark:text-[#6AB2F2]">
              {formatCurrency(totalWithdrawn, currency)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 5 cols: Withdraw Form */}
          <div className="lg:col-span-5 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  Request Withdrawal (USDT)
                </h2>
                <p className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4]">
                  Minimum {MIN_WITHDRAW_USDT.toFixed(2)} USDT. Funds are held safely until payout confirmation.
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#3390EC] dark:text-[#6AB2F2] shrink-0">
                USDT
              </span>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
              {isBdCountry ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
                      Select Withdrawal Method
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['bKash', 'Nagad', 'USDT (TRC20)', 'USDT (BEP20)'] as const).map((m) => {
                        const selected = bdChoice === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setBdChoice(m);
                              setFormError(null);
                            }}
                            className={`h-10 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                              selected
                                ? m === 'bKash'
                                  ? 'border-pink-600 bg-pink-50 text-pink-700 dark:border-pink-500 dark:bg-pink-950/40 dark:text-pink-300'
                                  : m === 'Nagad'
                                  ? 'border-orange-600 bg-orange-50 text-orange-700 dark:border-orange-500 dark:bg-orange-950/40 dark:text-orange-300'
                                  : 'border-[#3390EC] bg-[#3390EC]/12 text-[#3390EC] dark:border-[#6AB2F2] dark:bg-[#2B5278]/50 dark:text-[#6AB2F2]'
                                : 'border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-[#707579] dark:text-[#AAB8C5] hover:border-[#3390EC]/50'
                            }`}
                          >
                            {m === 'bKash' || m === 'Nagad' ? (
                              <Smartphone className="h-3.5 w-3.5" />
                            ) : (
                              <Wallet className="h-3.5 w-3.5" />
                            )}
                            <span>{m}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isUsingBdMobileMethod ? (
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1">
                          {bdChoice} Number *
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
                          className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1">
                          Account Type
                        </label>
                        <select
                          value={bdAccountType}
                          onChange={(e) =>
                            setBdAccountType(e.target.value as 'Personal' | 'Agent')
                          }
                          className="w-full h-10 px-2.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                        >
                          <option value="Personal">Personal</option>
                          <option value="Agent">Agent</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1">
                        {bdChoice} Wallet Address *
                      </label>
                      <input
                        type="text"
                        value={walletAddressOrAccount}
                        onChange={(e) => {
                          setWalletAddressOrAccount(e.target.value);
                          setFormError(null);
                        }}
                        placeholder={
                          bdChoice === 'USDT (TRC20)'
                            ? 'T... (TRC20 address)'
                            : '0x... (BEP20 address)'
                        }
                        minLength={3}
                        maxLength={180}
                        required
                        className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
                      Withdraw Method (USDT / Global)
                    </label>
                    <select
                      value={globalChoice}
                      onChange={(e) => {
                        setGlobalChoice(e.target.value as GlobalMethodChoice);
                        setFormError(null);
                      }}
                      className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                    >
                      <option value="USDT (TRC20)">USDT (TRC20 Wallet)</option>
                      <option value="USDT (BEP20)">USDT (BEP20 Wallet)</option>
                      <option value="PayPal">PayPal (USDT Equivalent)</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1">
                      {globalChoice === 'USDT (TRC20)'
                        ? 'USDT TRC20 Wallet Address *'
                        : globalChoice === 'USDT (BEP20)'
                        ? 'USDT BEP20 Wallet Address *'
                        : globalChoice === 'PayPal'
                        ? 'PayPal Email *'
                        : 'Bank IBAN / Account Details *'}
                    </label>
                    <input
                      type="text"
                      value={walletAddressOrAccount}
                      onChange={(e) => {
                        setWalletAddressOrAccount(e.target.value);
                        setFormError(null);
                      }}
                      placeholder={
                        globalChoice === 'USDT (TRC20)'
                          ? 'T... (TRC20 address)'
                          : globalChoice === 'USDT (BEP20)'
                          ? '0x... (BEP20 address)'
                          : globalChoice === 'PayPal'
                          ? 'you@example.com'
                          : 'IBAN / SWIFT / Account number'
                      }
                      minLength={3}
                      maxLength={180}
                      required
                      className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                    />
                  </div>
                </>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                    Amount (USDT)
                  </label>
                  <button
                    type="button"
                    onClick={() => setAmountInput(available.toFixed(2))}
                    disabled={available < MIN_WITHDRAW_USDT}
                    className="text-[11px] font-semibold text-[#3390EC] dark:text-[#6AB2F2] hover:underline disabled:opacity-40"
                  >
                    Use Max ({formatCurrency(available, currency)})
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min={MIN_WITHDRAW_USDT}
                  max={Math.max(MIN_WITHDRAW_USDT, available)}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setFormError(null);
                  }}
                  required
                  className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={available < MIN_WITHDRAW_USDT || !isAmountValid}
                className="w-full h-10 rounded-full bg-[#3390EC] hover:bg-[#277ED6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                {available < MIN_WITHDRAW_USDT
                  ? `Minimum ${MIN_WITHDRAW_USDT.toFixed(2)} USDT Balance Required`
                  : `Apply for ${activeMethodLabel} Withdraw`}
              </button>
            </form>
          </div>

          {/* Right 7 cols: Withdraw Requests & Wallet Ledger */}
          <div className="lg:col-span-7 space-y-5">
            {/* My Withdrawal History */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C]">
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  My Withdrawal Requests ({myWithdrawals.length})
                </h2>
              </div>
              {myWithdrawals.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No withdrawal requests submitted yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-[#1E2A38] text-[#707579] dark:text-[#7F91A4] border-b border-[#DFE5EC] dark:border-[#232E3C]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Method &amp; Account</th>
                        <th className="px-4 py-2.5 font-semibold">Amount</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 font-semibold">Requested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                      {myWithdrawals.map((w) => (
                        <tr key={w.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                              {w.method}
                            </div>
                            <div className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4]">
                              {w.accountDetails}
                            </div>
                            {w.adminNote && (
                              <div className="text-[11px] text-[#707579] dark:text-[#7F91A4] mt-0.5">
                                Note: {w.adminNote}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-semibold text-[#1C2733] dark:text-[#F5F5F5] whitespace-nowrap">
                            {formatCurrency(w.amount, currency)}
                          </td>
                          <td className="px-4 py-3 font-semibold capitalize">
                            <span
                              className={`inline-flex items-center gap-1 ${
                                w.status === 'paid'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : w.status === 'rejected'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {w.status === 'paid' && <CheckCheck className="h-3.5 w-3.5" />}
                              {w.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] whitespace-nowrap">
                            {new Date(w.requestedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Wallet Transaction Feed */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C]">
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  Wallet Transaction Feed ({transactions.length})
                </h2>
              </div>
              {transactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No wallet transactions yet. Complete a website task to earn your first USDT reward.
                </div>
              ) : (
                <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                  {transactions.map((tx) => {
                    const isCredit =
                      tx.type === 'task_reward' ||
                      tx.type === 'referral_reward' ||
                      tx.type === 'withdraw_refund';
                    const isNeutral = tx.type === 'withdraw_paid';
                    return (
                      <div
                        key={tx.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
                              isCredit
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                : isNeutral
                                ? 'bg-[#F4F4F5] dark:bg-[#242F3D] text-[#707579] dark:text-[#AAB8C5]'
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
                            <div className="text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                              {tx.description}
                            </div>
                            <div className="text-[11px] text-[#707579] dark:text-[#7F91A4] font-mono tabular-nums">
                              {new Date(tx.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                            isCredit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isNeutral
                              ? 'text-[#707579] dark:text-[#AAB8C5]'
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
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#3390EC] dark:text-[#6AB2F2]" />
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  Admin Withdrawal Payouts ({pendingAdminRequests.length} pending /{' '}
                  {adminWithdrawals.length} total)
                </h2>
              </div>
            </div>
            {adminWithdrawals.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                No withdrawal requests submitted by users yet.
              </div>
            ) : (
              <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                {adminWithdrawals.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                          {req.userName} ({req.userEmail})
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[#3390EC] dark:text-[#6AB2F2]">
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
                      <div className="text-xs font-mono text-[#35404D] dark:text-[#C8D4E0]">
                        {req.method}: {req.accountDetails}
                      </div>
                      <div className="text-[11px] text-[#707579] dark:text-[#7F91A4]">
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
                          className="h-9 w-48 px-3 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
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
                          className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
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
                          className="h-9 px-3.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                        >
                          Reject &amp; Refund
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-[#707579] dark:text-[#7F91A4] shrink-0">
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
