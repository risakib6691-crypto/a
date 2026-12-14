import React from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, Database, Globe, ShieldCheck, Users } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AuthGateProps {
  firebaseUser: User | null;
  isSigningIn: boolean;
  oneTapStatus: 'idle' | 'ready' | 'dismissed' | 'unavailable';
  authError: string | null;
  pendingRefCode?: string;
  onGoogleSignIn: () => void;
  onOpenLegal: (page: 'privacy' | 'terms') => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  firebaseUser,
  isSigningIn,
  oneTapStatus,
  authError,
  pendingRefCode,
  onGoogleSignIn,
  onOpenLegal,
}) => {
  return (
    <div className="min-h-[calc(100vh-65px)] flex items-center justify-center px-4 py-10 bg-[#F1F4F7] dark:bg-[#0E1621]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden shadow-sm">
        {/* Left Telegram-Styled Brand & Feature Channel Card */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between bg-gradient-to-br from-[#2AABEE] via-[#229ED9] to-[#1A84BC] text-white">
          <div>
            <div className="inline-flex items-center gap-3">
              <img
                src="/assets/aistudio/images_8fb266c6.jpg"
                alt="Box Review logo"
                className="h-12 w-12 rounded-full bg-white p-1 object-contain shadow-sm shrink-0"
              />
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display">
                Box Review
              </span>
            </div>
            <h1 className="mt-6 text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance">
              Fast, Cloud-Synced Tasks, USDT Wallet &amp; Workspace.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-sky-50 leading-relaxed max-w-xl">
              Sign in seamlessly with Google One Tap or Google Sign-In. Complete website review
              tasks, track your USDT wallet balance and payouts, and keep your contacts, notes, and
              folders synced instantly.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-white/14 p-4 border border-white/20">
              <Globe className="h-5 w-5 text-white" />
              <div className="mt-2 text-sm font-semibold">Website Tasks &amp; USDT Wallet</div>
              <p className="mt-1 text-xs text-sky-50/90 leading-relaxed">
                Complete website reviews, earn USDT rewards into your wallet, and withdraw anytime.
              </p>
            </div>
            <div className="rounded-2xl bg-white/14 p-4 border border-white/20">
              <Database className="h-5 w-5 text-white" />
              <div className="mt-2 text-sm font-semibold">Saved Cloud Workspace</div>
              <p className="mt-1 text-xs text-sky-50/90 leading-relaxed">
                Stores your contacts, notes, custom folders, and preferences synced across sessions.
              </p>
            </div>
            <div className="rounded-2xl bg-white/14 p-4 border border-white/20">
              <Users className="h-5 w-5 text-white" />
              <div className="mt-2 text-sm font-semibold">Multi-User Ready</div>
              <p className="mt-1 text-xs text-sky-50/90 leading-relaxed">
                Every user signs in with their Google account and receives their own private space.
              </p>
            </div>
            <div className="rounded-2xl bg-white/14 p-4 border border-white/20">
              <ShieldCheck className="h-5 w-5 text-white" />
              <div className="mt-2 text-sm font-semibold">Privacy-First Sign-In</div>
              <p className="mt-1 text-xs text-sky-50/90 leading-relaxed">
                Uses only your basic Google profile (name, email, photo) with zero unnecessary
                permissions.
              </p>
            </div>
          </div>
        </div>

        {/* Right Telegram-Style Account Access Panel */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white dark:bg-[#17212B]">
          <img
            src="/assets/aistudio/images_8fb266c6.jpg"
            alt="Box Review"
            className="h-12 w-12 rounded-full bg-white p-1 object-contain border border-[#DFE5EC] dark:border-[#2B3948] shadow-xs mb-4"
          />
          <div className="text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2]">
            Box Review Messenger-Style Workspace
          </div>
          <h2 className="mt-1.5 text-2xl font-bold text-[#1C2733] dark:text-[#F5F5F5] tracking-tight">
            Sign in to Box Review
          </h2>
          <p className="mt-2 text-sm text-[#707579] dark:text-[#AAB8C5] leading-relaxed">
            Use Google One Tap or sign in below to access Website Tasks, USDT Wallet &amp;
            Withdrawals, private contacts, notes, and folders.
          </p>

          {firebaseUser && (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] p-3.5">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'User profile'}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-[#3390EC] text-white flex items-center justify-center font-semibold text-sm shrink-0">
                  {(firebaseUser.displayName || firebaseUser.email || 'B')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                  {firebaseUser.displayName || 'Google User'}
                </div>
                <div className="text-xs text-[#707579] dark:text-[#7F91A4] truncate">
                  {firebaseUser.email}
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
            </div>
          )}

          {pendingRefCode && (
            <div className="mt-4 rounded-xl border border-[#3390EC]/30 bg-[#3390EC]/10 dark:bg-[#2B5278]/40 px-3.5 py-2.5 text-xs text-[#1C2733] dark:text-[#F5F5F5]">
              Invite code{' '}
              <span className="font-mono font-bold text-[#3390EC] dark:text-[#6AB2F2]">
                {pendingRefCode}
              </span>{' '}
              detected — sign in with Google to activate it.
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              className="!w-full !rounded-xl"
            />
          </div>

          <div className="mt-6 pt-5 border-t border-[#DFE5EC] dark:border-[#232E3C] text-xs text-[#707579] dark:text-[#7F91A4] space-y-1.5">
            <div>
              Google One Tap:{' '}
              <span className="font-medium text-[#1C2733] dark:text-[#F5F5F5]">
                {oneTapStatus === 'ready'
                  ? 'Active — look for the Google prompt'
                  : 'Use the Google Sign-In button above'}
              </span>
            </div>
            <div>
              Permissions requested: Basic Google profile only (name, email, and avatar) to
              personalize and protect your cloud workspace.
            </div>
            <div className="pt-2 flex items-center gap-3 text-xs">
              <a
                href="/privacy.html"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegal('privacy');
                }}
                className="font-medium text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true" className="text-[#DFE5EC] dark:text-[#2B3948]">
                ·
              </span>
              <a
                href="/terms.html"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegal('terms');
                }}
                className="font-medium text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
              >
                Terms of Service
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
