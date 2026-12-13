import React, { useMemo, useState } from 'react';
import { Activity, Clock, Download, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { SignInAnalyticsSummary, UserSignInProfile } from '../types';

interface SignInAnalyticsViewProps {
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  summary: SignInAnalyticsSummary | null;
  myProfile: UserSignInProfile | null;
  onRefresh: () => void;
}

function formatDateTime(ms: number | null): string {
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const SignInAnalyticsView: React.FC<SignInAnalyticsViewProps> = ({
  isAdmin,
  loading,
  error,
  summary,
  myProfile,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');

  const filteredProfiles = useMemo(() => {
    if (!summary) return [];
    const q = search.trim().toLowerCase();
    if (!q) return summary.profiles;
    return summary.profiles.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [summary, search]);

  const handleExportCsv = () => {
    if (!summary || filteredProfiles.length === 0) return;
    const headers = ['UID', 'Name', 'Email', 'Sign-In Count', 'First Sign-In', 'Latest Sign-In'];
    const rows = filteredProfiles.map((p) => [
      escapeCsvCell(p.uid),
      escapeCsvCell(p.displayName),
      escapeCsvCell(p.email),
      escapeCsvCell(p.signInCount),
      escapeCsvCell(p.firstSignInAt ? new Date(p.firstSignInAt).toISOString() : ''),
      escapeCsvCell(p.lastSignInAt ? new Date(p.lastSignInAt).toISOString() : ''),
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `box-review-signins-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-10 px-4">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#3390EC]/12 dark:bg-[#2B5278]/60 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-[#3390EC] dark:text-[#6AB2F2]" />
            </div>
            <h1 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5]">
              Your Sign-In Activity
            </h1>
          </div>
          <p className="text-xs text-[#707579] dark:text-[#AAB8C5] leading-relaxed">
            Site-wide sign-in counts are visible only to the website owner. Here is your own
            account activity:
          </p>
          {myProfile ? (
            <div className="rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] p-4 text-xs space-y-1.5">
              <div className="font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                {myProfile.displayName} ({myProfile.email})
              </div>
              <div className="text-[#35404D] dark:text-[#C8D4E0] font-mono tabular-nums">
                Total sign-ins: {myProfile.signInCount}
              </div>
              <div className="text-[#707579] dark:text-[#7F91A4]">
                First signed in: {formatDateTime(myProfile.firstSignInAt)}
              </div>
              <div className="text-[#707579] dark:text-[#7F91A4]">
                Latest sign-in: {formatDateTime(myProfile.lastSignInAt)}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#707579] dark:text-[#7F91A4]">
              No sign-in record loaded yet.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-5">
        {/* Header */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5]">
              Website Sign-In Analytics
            </h1>
            <p className="mt-1 text-xs text-[#707579] dark:text-[#7F91A4]">
              Live count of everyone who has signed into your Box Review website using
              Google Sign-In or Google One Tap.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!summary || filteredProfiles.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] text-[#1C2733] dark:text-[#F5F5F5] text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Count
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#707579] dark:text-[#7F91A4]">
              <span>Total People Signed In</span>
              <Users className="h-4 w-4 text-[#3390EC] dark:text-[#6AB2F2]" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {summary ? summary.totalUsers : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-[#707579] dark:text-[#7F91A4]">
              Unique Google accounts registered
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#707579] dark:text-[#7F91A4]">
              <span>Total Sign-In Sessions</span>
              <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {summary ? summary.totalSessions : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-[#707579] dark:text-[#7F91A4]">
              Cumulative sign-ins across users
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#707579] dark:text-[#7F91A4]">
              <span>Active Today</span>
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#1C2733] dark:text-[#F5F5F5]">
              {summary ? summary.signedInToday : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-[#707579] dark:text-[#7F91A4]">
              Users signed in since midnight
            </div>
          </div>
        </div>

        {/* Main Grid: Users Table + Recent Sign-In Events */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFE5EC] dark:border-[#232E3C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Signed-In Users ({filteredProfiles.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-[#707579] dark:text-[#7F91A4] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name or email..."
                  className="w-full h-9 pl-8 pr-3 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
              </div>
            </div>

            {loading && !summary ? (
              <div className="p-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                Loading sign-in records...
              </div>
            ) : filteredProfiles.length === 0 ? (
              <div className="p-10 text-center">
                <Users className="h-9 w-9 text-[#DFE5EC] dark:text-[#2B3948] mx-auto mb-2.5" />
                <div className="text-sm font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                  No matching sign-in records
                </div>
                <p className="mt-1 text-xs text-[#707579] dark:text-[#7F91A4]">
                  Users will appear here as soon as they sign in with Google.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] dark:bg-[#1E2A38] text-[#707579] dark:text-[#7F91A4] border-b border-[#DFE5EC] dark:border-[#232E3C]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold text-right">Sign-Ins</th>
                      <th className="px-4 py-3 font-semibold">First Sign-In</th>
                      <th className="px-4 py-3 font-semibold">Latest Sign-In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                    {filteredProfiles.map((p) => (
                      <tr key={p.uid} className="hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {p.photoUrl ? (
                              <img
                                src={p.photoUrl}
                                alt={p.displayName}
                                referrerPolicy="no-referrer"
                                className="h-7 w-7 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-7 w-7 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                                {(p.displayName || 'U')[0].toUpperCase()}
                              </div>
                            )}
                            <span className="font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate max-w-[160px]">
                              {p.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#707579] dark:text-[#AAB8C5] truncate max-w-[200px]">
                          {p.email}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                          {p.signInCount}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] whitespace-nowrap">
                          {formatDateTime(p.firstSignInAt)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] whitespace-nowrap">
                          {formatDateTime(p.lastSignInAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Sign-In Events */}
          <div className="lg:col-span-4 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFE5EC] dark:border-[#232E3C]">
              <h2 className="text-sm font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Recent Sign-In Events
              </h2>
            </div>
            <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C] max-h-[480px] overflow-y-auto">
              {summary && summary.recentEvents.length > 0 ? (
                summary.recentEvents.map((ev) => (
                  <div key={ev.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                        {ev.displayName}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] shrink-0">
                        {formatDateTime(ev.signedInAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[#707579] dark:text-[#7F91A4] flex items-center gap-1.5 truncate">
                      <span className="font-mono truncate">{ev.email}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.authMethod === 'google_one_tap' ? 'One Tap' : 'Google Sign-In'}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No sign-in events recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
