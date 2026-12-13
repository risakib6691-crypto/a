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
    <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[#DFE5EC] dark:border-[#232E3C] flex items-center justify-between gap-4 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Box Review
          </button>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F4F7] dark:bg-[#242F3D] text-xs font-semibold">
            <button
              type="button"
              onClick={() => onSwitchPage('privacy')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                page === 'privacy'
                  ? 'bg-white dark:bg-[#17212B] text-[#3390EC] dark:text-[#6AB2F2] shadow-2xs'
                  : 'text-[#707579] dark:text-[#7F91A4]'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitchPage('terms')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                page === 'terms'
                  ? 'bg-white dark:bg-[#17212B] text-[#3390EC] dark:text-[#6AB2F2] shadow-2xs'
                  : 'text-[#707579] dark:text-[#7F91A4]'
              }`}
            >
              Terms of Service
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-[#35404D] dark:text-[#C8D4E0] leading-relaxed">
          {page === 'privacy' ? (
            <>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#3390EC]/12 dark:bg-[#2B5278]/60 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5 text-[#3390EC] dark:text-[#6AB2F2]" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                    Privacy Policy — Box Review
                  </h1>
                  <p className="text-xs text-[#707579] dark:text-[#7F91A4]">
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
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  1. Google User Data We Access
                </h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Basic Google Account Profile (<code>openid</code>, <code>email</code>,{' '}
                    <code>profile</code>):</strong> Your display name, email address, and profile
                    picture URL from Google Sign-In or Google One Tap to authenticate and
                    personalize your session.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  2. How Your Data Is Used &amp; Stored
                </h2>
                <p>
                  Box Review does not request access to your Gmail, Google Drive, or other sensitive
                  Google Workspace data. Your notes, contacts, custom folders, preferences, website
                  task submissions, wallet balances, and payout withdrawal requests are stored in
                  Firebase Cloud Firestore under strict owner and administrative verification rules.
                </p>
                <p>
                  Basic authentication timestamps and sign-in counts are recorded in Firebase
                  Authentication and Cloud Firestore so sign-in reliability and site sign-in metrics
                  function properly.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  3. Data Sharing, Third Parties &amp; AI Models
                </h2>
                <p>
                  Box Review never sells, rents, or transfers your Google user data to third
                  parties, advertisers, or data brokers, and never uses your profile or workspace
                  data for advertising or training generalized AI/ML models.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  4. Google API Services User Data Policy
                </h2>
                <p>
                  Box Review&apos;s use of basic profile information received from Google Sign-In
                  adheres to the{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#3390EC] dark:text-[#6AB2F2] underline"
                  >
                    Google API Services User Data Policy
                  </a>
                  . Every mutating workspace database action requires explicit user confirmation.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  5. Revoking Access, Data Deletion &amp; Contact
                </h2>
                <p>
                  You can revoke Box Review&apos;s sign-in access anytime at{' '}
                  <code>myaccount.google.com/permissions</code>, delete your custom folders,
                  contacts, or notes directly inside Box Review, or email{' '}
                  <strong>sakibtc85@gmail.com</strong> to request deletion of your authentication
                  and workspace records from Firestore (processed within 7 days).
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#3390EC]/12 dark:bg-[#2B5278]/60 flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5 text-[#3390EC] dark:text-[#6AB2F2]" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                    Terms of Service — Box Review
                  </h1>
                  <p className="text-xs text-[#707579] dark:text-[#7F91A4]">
                    Effective Date: December 13, 2026 · Website: https://asmedia.cyou
                  </p>
                </div>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  1. Acceptance of Terms
                </h2>
                <p>
                  By accessing or signing into <strong>Box Review</strong> at{' '}
                  <strong>https://asmedia.cyou</strong>, you agree to these Terms of Service and our
                  Privacy Policy.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  2. Authorized Use &amp; Account Responsibility
                </h2>
                <p>
                  You may only connect Google accounts that you own or are explicitly authorized to
                  access. You remain solely responsible for all contacts, notes, and records saved
                  inside your private workspace database. You agree not to use Box Review for spam,
                  phishing, or unlawful activity.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                  3. Service Availability
                </h2>
                <p>
                  Box Review depends on Google Sign-In and Firebase services and is provided on an
                  &quot;as-is&quot; and &quot;as-available&quot; basis without warranties of
                  uninterrupted availability.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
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
