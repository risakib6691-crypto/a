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
            Back to Box Review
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
                    Privacy Policy — Box Review
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Effective Date: December 13, 2026 · Website: https://asmedia.cyou
                  </p>
                </div>
              </div>

              <p>
                Box Review (&quot;we&quot;, &quot;our&quot;, or &quot;the Application&quot;)
                respects your privacy and is committed to protecting your personal data. This
                Privacy Policy describes what Google user data Box Review accesses, why it is
                collected, how it is used and stored, and how you can revoke access or request
                deletion.
              </p>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Google User Data We Access
                </h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Basic Google Account Profile:</strong> Your display name, email
                    address, and profile picture URL from Google Sign-In or Google One Tap to
                    identify your session.
                  </li>
                  <li>
                    <strong>Gmail API (<code>gmail.modify</code>):</strong> Used solely to display
                    your Inbox, Starred, Sent, Drafts, Archive, and Trash inside Box Review Mail,
                    search your emails, compose/send emails, save drafts, and update message labels
                    at your direction.
                  </li>
                  <li>
                    <strong>Google Sheets &amp; Drive API (<code>spreadsheets</code>,{' '}
                    <code>drive.file</code>):</strong> Used solely to create and manage your own
                    personal spreadsheet (<code>BoxReview_Master_Database</code>) or a spreadsheet
                    you choose to link for your custom folders, contacts, notes, mail logs, and
                    preferences.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. How Your Data Is Used &amp; Stored
                </h2>
                <p>
                  Your OAuth access token is held strictly in browser memory during your active
                  session and is cleared when you sign out. Emails remain in your Gmail account and
                  are fetched directly from your browser session. Your synced logs, contacts, notes,
                  and preferences are saved inside your own Google Drive spreadsheet under your full
                  control.
                </p>
                <p>
                  Basic authentication timestamps and sign-in counts are recorded in Firebase
                  Authentication and Cloud Firestore so sign-in reliability and site sign-in metrics
                  function properly.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Data Sharing, Third Parties &amp; AI Models
                </h2>
                <p>
                  Box Review never sells, rents, or transfers your Google user data to third
                  parties, advertisers, or data brokers, and never uses Gmail or Google Sheets data
                  for advertising or training generalized AI/ML models.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Google API Services User Data Policy (Limited Use)
                </h2>
                <p>
                  Box Review&apos;s use and transfer to any other app of information received from
                  Google APIs adheres to the{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#6001D2] dark:text-purple-300 underline"
                  >
                    Google API Services User Data Policy
                  </a>
                  , including the Limited Use requirements. Every mutating email or spreadsheet
                  action requires explicit user confirmation.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  5. Revoking Access, Data Deletion &amp; Contact
                </h2>
                <p>
                  You can revoke Box Review&apos;s access anytime at{' '}
                  <code>myaccount.google.com/permissions</code>, delete your{' '}
                  <code>BoxReview_Master_Database</code> sheet in Google Drive, or email{' '}
                  <strong>sakibtc85@gmail.com</strong> to request deletion of your authentication
                  record from Firestore (processed within 7 days).
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <FileText className="h-6 w-6 text-[#6001D2] dark:text-purple-300 shrink-0" />
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Terms of Service — Box Review
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Effective Date: December 13, 2026 · Website: https://asmedia.cyou
                  </p>
                </div>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Acceptance of Terms
                </h2>
                <p>
                  By accessing or signing into <strong>Box Review</strong> at{' '}
                  <strong>https://asmedia.cyou</strong>, you agree to these Terms of Service and our
                  Privacy Policy.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Authorized Use &amp; Account Responsibility
                </h2>
                <p>
                  You may only connect Google accounts that you own or are explicitly authorized to
                  access. You remain solely responsible for all emails sent, drafted, archived, or
                  deleted and all records stored in your connected Google Sheets spreadsheet. You
                  agree not to use Box Review for spam, phishing, or unlawful activity.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Service Availability
                </h2>
                <p>
                  Box Review depends on Google Workspace APIs and Firebase services and is provided
                  on an &quot;as-is&quot; and &quot;as-available&quot; basis without warranties of
                  uninterrupted availability.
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
