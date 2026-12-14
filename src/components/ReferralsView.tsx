import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Link2,
  RefreshCw,
  Send,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../lib/ipTrackingService';
import { normalizeReferralCode, REFERRAL_REWARD_USDT } from '../lib/referralService';
import { MIN_WITHDRAW_USDT } from '../lib/taskWalletService';
import {
  CurrencyCode,
  ReferralCodeIndex,
  ReferralProfile,
  ReferralRecord,
} from '../types';

interface ReferralsViewProps {
  loading: boolean;
  redeeming: boolean;
  currency: CurrencyCode;
  profile: ReferralProfile | null;
  codeIndex: ReferralCodeIndex | null;
  myReferrals: ReferralRecord[];
  pendingRefCode: string;
  referralError: string | null;
  onRefresh: () => void;
  onOpenWallet: () => void;
  onRedeemCode: (code: string) => Promise<void> | void;
}

export const ReferralsView: React.FC<ReferralsViewProps> = ({
  loading,
  redeeming,
  currency,
  profile,
  codeIndex,
  myReferrals,
  pendingRefCode,
  referralError,
  onRefresh,
  onOpenWallet,
  onRedeemCode,
}) => {
  const [codeInput, setCodeInput] = useState(pendingRefCode || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (pendingRefCode && !profile?.referredByCode) {
      setCodeInput(pendingRefCode);
    }
  }, [pendingRefCode, profile?.referredByCode]);

  const myCode = profile?.code || '';
  const inviteLink = useMemo(() => {
    if (!myCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(myCode)}`;
  }, [myCode]);

  const referralCount = Math.max(codeIndex?.referralCount ?? 0, myReferrals.length);
  const referralEarned = Math.max(
    codeIndex?.totalReferralEarned ?? 0,
    myReferrals
      .filter((r) => r.status === 'credited')
      .reduce((sum, r) => sum + Number(r.rewardAmount || REFERRAL_REWARD_USDT), 0)
  );

  const handleCopy = (value: string, type: 'code' | 'link') => {
    if (!value) return;
    void navigator.clipboard?.writeText(value);
    setCopiedType(type);
    setTimeout(() => setCopiedType((prev) => (prev === type ? null : prev)), 2000);
  };

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleaned = normalizeReferralCode(codeInput);
    if (cleaned.length < 4) {
      setFormError('Please enter a valid referral code (at least 4 characters).');
      return;
    }
    if (myCode && cleaned === myCode) {
      setFormError('You cannot use your own referral code.');
      return;
    }
    void onRedeemCode(cleaned);
  };

  return (
    <div className="min-h-[calc(100vh-112px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-5">
        {/* Telegram Referral Header */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Referral Program — Earn {formatCurrency(REFERRAL_REWARD_USDT, currency)} per Invite
              </h1>
              <p className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4]">
                Share your personal referral code or invite link. When a user signs in and applies
                your code, {formatCurrency(REFERRAL_REWARD_USDT, currency)} is credited directly to
                your wallet.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenWallet}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Wallet className="h-3.5 w-3.5" />
              Wallet (Min {MIN_WITHDRAW_USDT.toFixed(0)} USDT)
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

        {referralError && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
            {referralError}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Reward Per Referral</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(REFERRAL_REWARD_USDT, currency)}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Total Referrals</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {referralCount}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Total Referral Earnings</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#3390EC] dark:text-[#6AB2F2]">
              {formatCurrency(referralEarned, currency)}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4">
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">Minimum Withdrawal</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {formatCurrency(MIN_WITHDRAW_USDT, currency)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 5 cols: My Code + Use a Code */}
          <div className="lg:col-span-5 space-y-5">
            {/* Your Generated Referral Code */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  Your Referral Code &amp; Invite Link
                </h2>
                <p className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4]">
                  Every account gets a unique permanent referral code. Share it to earn{' '}
                  {formatCurrency(REFERRAL_REWARD_USDT, currency)} per verified friend.
                </p>
              </div>

              <div className="rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#707579] dark:text-[#7F91A4]">
                    Personal Referral Code
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold font-mono tracking-wider text-[#3390EC] dark:text-[#6AB2F2]">
                    {myCode || (loading ? 'Generating...' : 'Unavailable')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!myCode}
                  onClick={() => handleCopy(myCode, 'code')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3390EC] hover:bg-[#277ED6] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                  Shareable Invite Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteLink}
                    placeholder="Generating link..."
                    className="flex-1 h-10 px-3 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!inviteLink}
                    onClick={() => handleCopy(inviteLink, 'link')}
                    className="h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] disabled:opacity-50 text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {copiedType === 'link' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Redeem / Use a Referral Code */}
            <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#3390EC] dark:text-[#6AB2F2]" />
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  Use a Referral Code
                </h2>
              </div>

              {profile?.referredByCode ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="text-xs text-[#1C2733] dark:text-[#F5F5F5]">
                    Referral code{' '}
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {profile.referredByCode}
                    </span>{' '}
                    has been applied to your account. Your referrer received{' '}
                    <span className="font-mono font-semibold">
                      {formatCurrency(REFERRAL_REWARD_USDT, currency)}
                    </span>
                    .
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRedeemSubmit} className="space-y-3">
                  <p className="text-xs text-[#707579] dark:text-[#7F91A4]">
                    Enter a friend&apos;s referral code below (one-time per account) to reward them{' '}
                    {formatCurrency(REFERRAL_REWARD_USDT, currency)}.
                  </p>
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(normalizeReferralCode(e.target.value));
                      setFormError(null);
                    }}
                    placeholder="Enter referral code (e.g. BR8K2M4P)"
                    maxLength={24}
                    required
                    className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-mono uppercase tracking-wider text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                  />

                  {formError && (
                    <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                      {formError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={redeeming || !codeInput.trim()}
                    className="w-full h-10 rounded-full bg-[#3390EC] hover:bg-[#277ED6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {redeeming ? 'Applying Referral Code...' : 'Apply Referral Code'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right 7 cols: My Invited Users */}
          <div className="lg:col-span-7 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DFE5EC] dark:border-[#232E3C] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#3390EC] dark:text-[#6AB2F2]" />
                <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  My Referrals ({myReferrals.length})
                </h2>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                +{formatCurrency(REFERRAL_REWARD_USDT, currency)} each
              </span>
            </div>

            {myReferrals.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <div className="text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                  No referrals yet
                </div>
                <p className="text-xs text-[#707579] dark:text-[#7F91A4] max-w-md mx-auto">
                  Share your code <span className="font-mono font-semibold">{myCode || '—'}</span>{' '}
                  or invite link with friends. As soon as they sign in and apply your code,{' '}
                  {formatCurrency(REFERRAL_REWARD_USDT, currency)} is added to your USDT wallet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                {myReferrals.map((ref) => (
                  <div
                    key={ref.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center text-xs font-bold shrink-0">
                        {(ref.referredName || 'M')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                          {ref.referredName}
                        </div>
                        <div className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4]">
                          Code {ref.referrerCode} · {new Date(ref.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(ref.rewardAmount, currency)}
                      </div>
                      <div className="text-[11px] capitalize text-[#707579] dark:text-[#7F91A4]">
                        {ref.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
