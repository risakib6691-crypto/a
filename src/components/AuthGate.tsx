import React from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, Database, Mail, ShieldCheck, Users } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AuthGateProps {
  firebaseUser: User | null;
  isSigningIn: boolean;
  oneTapStatus: 'idle' | 'ready' | 'dismissed' | 'unavailable';
  authError: string | null;
  onGoogleSignIn: () => void;
  onSwitchAccount: () => void;
  onBrowsePortal: () => void;
  onOpenLegal: (page: 'privacy' | 'terms') => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  firebaseUser,
  isSigningIn,
  oneTapStatus,
  authError,
  onGoogleSignIn,
  onSwitchAccount,
  onBrowsePortal,
  onOpenLegal,
}) => {
  return (
    <div className="min-h-[calc(100vh-65px)] flex items-center justify-center px-4 py-10 bg-[#F6F8FA] dark:bg-slate-950">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        {/* Left Box Review Feature Story */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between bg-gradient-to-br from-[#6001D2] via-[#5300B8] to-[#3B0084] text-white">
          <div>
            <div className="inline-flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-white p-1 shadow-xs shrink-0 overflow-hidden">
                <img
                  src="/assets/aistudio/images_8fb266c6.jpg"
                  alt="Box Review logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-3xl font-extrabold tracking-tight font-display">Box Review</span>
            </div>
            <h1 className="mt-6 text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance">
              Your Box Review Mail &amp; Portal, powered directly by your Google account.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-purple-100 leading-relaxed max-w-xl">
              Anyone can sign in seamlessly with Google One Tap or Google Sign-In. Read, organize,
              and send your emails right here—no need to leave for Gmail—while your custom folders,
              contacts, notes, and mail logs live inside your own Google Sheets database.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white/10 p-4 border border-white/15">
              <Mail className="h-5 w-5 text-purple-200" />
              <div className="mt-2 text-sm font-semibold">Full In-App Gmail</div>
              <p className="mt-1 text-xs text-purple-100/90 leading-relaxed">
                Inbox, Starred, Sent, Drafts, Archive, Search, and Compose inside a clean Box Review
                3-pane mail interface.
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4 border border-white/15">
              <Database className="h-5 w-5 text-purple-200" />
              <div className="mt-2 text-sm font-semibold">Google Sheets Database</div>
              <p className="mt-1 text-xs text-purple-100/90 leading-relaxed">
                Auto-creates a personal BoxReview_Master_Database spreadsheet in your Drive, or link
                any shared Sheet ID.
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4 border border-white/15">
              <Users className="h-5 w-5 text-purple-200" />
              <div className="mt-2 text-sm font-semibold">Open for Everyone</div>
              <p className="mt-1 text-xs text-purple-100/90 leading-relaxed">
                Multi-user ready: every person logs in with their own Google account and gets their
                own private workspace.
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4 border border-white/15">
              <ShieldCheck className="h-5 w-5 text-purple-200" />
              <div className="mt-2 text-sm font-semibold">Permission-First Control</div>
              <p className="mt-1 text-xs text-purple-100/90 leading-relaxed">
                Every send, delete, or Google Sheet write asks for your explicit confirmation first.
              </p>
            </div>
          </div>
        </div>

        {/* Right Box Review Sign-In / Google One Tap Card */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white dark:bg-slate-900">
          <div className="text-xs font-semibold text-[#6001D2] dark:text-purple-300">
            Box Review Account Access
          </div>
          <h2 className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {firebaseUser ? 'Complete Gmail & Sheets Access' : 'Sign in to Box Review'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {firebaseUser
              ? `Signed in via Google One Tap as ${firebaseUser.displayName || firebaseUser.email}. Grant permission to load your inbox and Google Sheets database right here.`
              : 'Use Google One Tap or sign in below to access your Box Review Mail inbox and Google Sheets database.'}
          </p>

          {firebaseUser && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'User profile'}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-[#6001D2] text-white flex items-center justify-center font-semibold text-sm shrink-0">
                  {(firebaseUser.displayName || firebaseUser.email || 'Y')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {firebaseUser.displayName || 'Google User'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {firebaseUser.email}
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              label={
                isSigningIn
                  ? 'Connecting Google Account...'
                  : firebaseUser
                    ? 'Continue with Google (Gmail & Sheets)'
                    : 'Sign in with Google'
              }
              className="!w-full"
            />

            {firebaseUser && (
              <button
                type="button"
                onClick={onSwitchAccount}
                disabled={isSigningIn}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Use a different Google account
              </button>
            )}

            <button
              type="button"
              onClick={onBrowsePortal}
              className="w-full rounded-lg px-4 py-2.5 text-xs font-medium text-[#6001D2] dark:text-purple-300 hover:bg-[#6001D2]/5 dark:hover:bg-purple-950/40 transition-colors"
            >
              Browse Box Review News &amp; Finance Portal first
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <div>
              Google One Tap:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {oneTapStatus === 'ready'
                  ? 'Active — look for the Google prompt'
                  : 'Use the Google Sign-In button above'}
              </span>
            </div>
            <div>
              Permissions requested: Read/send your mail in-app, auto-sync incoming Inbox emails to
              your personal Google Sheet, and manage your folders, contacts &amp; notes.
            </div>
            <div className="pt-2 flex items-center gap-3 text-xs">
              <a
                href="/privacy.html"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegal('privacy');
                }}
                className="font-medium text-[#6001D2] dark:text-purple-300 hover:underline"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <a
                href="/terms.html"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegal('terms');
                }}
                className="font-medium text-[#6001D2] dark:text-purple-300 hover:underline"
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
