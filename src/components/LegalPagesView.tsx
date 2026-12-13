import React from 'react';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';

interface LegalPagesViewProps {
  page: 'privacy' | 'terms';
  onBack: () => void;
  onSwitchPage: (page: 'privacy' | 'terms') => void;
}

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  page,
  onBack,
  onSwitchPage,
}) => {
  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6001D2] dark:text-purple-300 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Yahoo! Mail &amp; Portal
          </button>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onSwitchPage('privacy')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                page === 'privacy'
                  ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitchPage('terms')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                page === 'terms'
                  ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Terms of Service
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {page === 'privacy' ? (
            <>
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-[#6001D2] dark:text-purple-300 shrink-0" />
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Privacy Policy
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Effective Date: December 13, 2026 · Domain: asmedia.cyou
                  </p>
                </div>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Information We Access
                </h2>
                <p>
                  When you sign in with Google or Google One Tap, we receive your basic Google
                  profile information (name, email address, and profile photo) and, with your
                  explicit consent, OAuth access tokens to interact with your Gmail messages, Google
                  Sheets, and app-created Google Drive spreadsheets directly in your browser.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. How Your Data Is Used &amp; Stored
                </h2>
                <p>
                  Your Gmail messages are fetched directly in your browser session to display your
                  inbox, sent mail, drafts, and search results inside the webmail interface. Your
                  OAuth access token is held strictly in memory during your active session and is
                  cleared when you sign out.
                </p>
                <p>
                  Your custom folders, contacts, notes, preferences, and synced mail logs are
                  stored in your own personal Google Sheet (<code>Yahoo_Master_Database</code>) in
                  your Google Drive. Sign-in timestamps and session counts are stored in Firebase
                  Firestore for authentication and site usage metrics.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Google API Limited Use Disclosure
                </h2>
                <p>
                  This application&apos;s use and transfer of information received from Google APIs
                  adheres to the Google API Services User Data Policy, including the Limited Use
                  requirements. We never sell user data, never use Gmail data for advertising, and
                  never execute destructive email or spreadsheet changes without explicit user
                  confirmation.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Revoking Access &amp; Contact
                </h2>
                <p>
                  You can revoke this application&apos;s access at any time from your Google Account
                  Permissions page (<code>myaccount.google.com/permissions</code>). For privacy
                  inquiries, contact <strong>sakibtc85@gmail.com</strong>.
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <FileText className="h-6 w-6 text-[#6001D2] dark:text-purple-300 shrink-0" />
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Terms of Service
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Effective Date: December 13, 2026 · Domain: asmedia.cyou
                  </p>
                </div>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Acceptance of Terms
                </h2>
                <p>
                  By accessing or signing into this application at <strong>asmedia.cyou</strong>,
                  you agree to these Terms of Service and our Privacy Policy.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Authorized Use
                </h2>
                <p>
                  You may only connect Google accounts that you own or are explicitly authorized to
                  access. You remain responsible for all emails sent, archived, or deleted and all
                  records stored in your connected Google Sheets spreadsheet.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Service Availability
                </h2>
                <p>
                  This webmail and spreadsheet workspace depends on Google Workspace APIs and
                  Firebase services and is provided on an &quot;as-is&quot; basis without
                  warranties of uninterrupted availability.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Contact
                </h2>
                <p>
                  Questions regarding these terms may be directed to{' '}
                  <strong>sakibtc85@gmail.com</strong>.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
