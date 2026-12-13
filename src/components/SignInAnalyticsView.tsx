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
      <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-10 px-4">
        <div className="mx-auto max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-[#6001D2]" />
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Your Sign-In Activity
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Site-wide sign-in counts are visible only to the website owner. Here is your own
            account activity:
          </p>
          {myProfile ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 text-xs space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {myProfile.displayName} ({myProfile.email})
              </div>
              <div className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                Total sign-ins: {myProfile.signInCount}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                First signed in: {formatDateTime(myProfile.firstSignInAt)}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Latest sign-in: {formatDateTime(myProfile.lastSignInAt)}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">No sign-in record loaded yet.</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Website Sign-In Analytics
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Live count of everyone who has signed into your Box Review website using
              Google Sign-In or Google One Tap.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!summary || filteredProfiles.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Count
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Total People Signed In</span>
              <Users className="h-4 w-4 text-[#6001D2] dark:text-purple-300" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary ? summary.totalUsers : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Unique Google accounts registered
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Total Sign-In Sessions</span>
              <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary ? summary.totalSessions : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Cumulative sign-ins across users
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Active Today</span>
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary ? summary.signedInToday : loading ? '...' : 0}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Users signed in since midnight
            </div>
          </div>
        </div>

        {/* Main Grid: Users Table + Recent Sign-In Events */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Signed-In Users ({filteredProfiles.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name or email..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
              </div>
            </div>

            {loading && !summary ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading sign-in records...
              </div>
            ) : filteredProfiles.length === 0 ? (
              <div className="p-10 text-center">
                <Users className="h-9 w-9 text-slate-300 dark:text-slate-700 mx-auto mb-2.5" />
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No matching sign-in records
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Users will appear here as soon as they sign in with Google.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold text-right">Sign-Ins</th>
                      <th className="px-4 py-3 font-semibold">First Sign-In</th>
                      <th className="px-4 py-3 font-semibold">Latest Sign-In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredProfiles.map((p) => (
                      <tr key={p.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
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
                              <div className="h-7 w-7 rounded-full bg-[#6001D2] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                                {(p.displayName || 'U')[0].toUpperCase()}
                              </div>
                            )}
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[160px]">
                              {p.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                          {p.email}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {p.signInCount}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTime(p.firstSignInAt)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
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
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Recent Sign-In Events
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
              {summary && summary.recentEvents.length > 0 ? (
                summary.recentEvents.map((ev) => (
                  <div key={ev.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {ev.displayName}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {formatDateTime(ev.signedInAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <span className="font-mono truncate">{ev.email}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.authMethod === 'google_one_tap' ? 'One Tap' : 'Google Sign-In'}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-slate-500">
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
