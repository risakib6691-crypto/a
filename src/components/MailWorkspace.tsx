import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  ChevronLeft,
  Database,
  Download,
  FileText,
  Folder,
  FolderPlus,
  Forward,
  Inbox,
  Mail,
  MailOpen,
  Paperclip,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Square,
  Star,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CustomFolder,
  EmailAttachment,
  EmailMessage,
  FolderCounts,
  MailFolderId,
  SheetDatabaseState,
} from '../types';
import { ComposeDraftInput } from './ComposeModal';

interface MailWorkspaceProps {
  emails: EmailMessage[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  activeFolder: MailFolderId;
  searchQuery: string;
  folderCounts: FolderCounts;
  sheetDb: SheetDatabaseState | null;
  onSelectFolder: (folder: MailFolderId) => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onCompose: (initial?: Partial<ComposeDraftInput>) => void;
  onMarkReadUnread: (ids: string[], markRead: boolean) => void;
  onToggleStar: (email: EmailMessage) => void;
  onRequestArchive: (emails: EmailMessage[]) => void;
  onRequestTrash: (emails: EmailMessage[]) => void;
  onRequestSaveEmailToSheet: (email: EmailMessage) => void;
  onRequestCreateFolder: (name: string, query: string, color: string) => void;
  onRequestQuickNote: (title: string, content: string) => void;
  onDownloadAttachment: (messageId: string, attachment: EmailAttachment) => void;
  onOpenSheetsDb: () => void;
  autoSyncEnabled: boolean;
  syncingInbox: boolean;
  unsyncedInboxCount: number;
  onRequestToggleAutoSync: (enable: boolean) => void;
  onRequestSyncInboxNow: () => void;
}

const FOLDER_COLORS = ['#6001D2', '#0F766E', '#B45309', '#1D4ED8', '#BE123C'];

function formatEmailTimestamp(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (isToday) {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function buildSandboxedEmailHtml(rawHtml: string, isDark: boolean): string {
  const textColor = isDark ? '#e2e8f0' : '#1e293b';
  const bgColor = isDark ? '#0f172a' : '#ffffff';
  const linkColor = isDark ? '#c084fc' : '#6001d2';
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data: cid:; style-src 'unsafe-inline'; font-src https: data:;" />
<base target="_blank" />
<style>
  body {
    margin: 0;
    padding: 16px;
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: ${textColor};
    background: ${bgColor};
    word-break: break-word;
  }
  a { color: ${linkColor}; }
  img { max-width: 100%; height: auto; }
  blockquote {
    margin: 8px 0;
    padding-left: 12px;
    border-left: 2px solid #cbd5e1;
    color: #64748b;
  }
</style>
</head>
<body>${rawHtml}</body>
</html>`;
}

export const MailWorkspace: React.FC<MailWorkspaceProps> = ({
  emails,
  loading,
  loadingMore,
  hasMore,
  error,
  activeFolder,
  searchQuery,
  folderCounts,
  sheetDb,
  onSelectFolder,
  onSearchChange,
  onSearchSubmit,
  onRefresh,
  onLoadMore,
  onCompose,
  onMarkReadUnread,
  onToggleStar,
  onRequestArchive,
  onRequestTrash,
  onRequestSaveEmailToSheet,
  onRequestCreateFolder,
  onRequestQuickNote,
  onDownloadAttachment,
  onOpenSheetsDb,
  autoSyncEnabled,
  syncingInbox,
  unsyncedInboxCount,
  onRequestToggleAutoSync,
  onRequestSyncInboxNow,
}) => {
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [listFilter, setListFilter] = useState<'all' | 'unread' | 'starred'>('all');
  const [renderMode, setRenderMode] = useState<'html' | 'text'>('html');
  const [utilityPanel, setUtilityPanel] = useState<'none' | 'contacts' | 'notes'>('none');
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderQuery, setNewFolderQuery] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteContent, setQuickNoteContent] = useState('');

  const density = sheetDb?.preferences.density || 'comfortable';
  const isDark = sheetDb?.preferences.theme === 'dark';

  const visibleEmails = useMemo(() => {
    return emails.filter((m) => {
      if (listFilter === 'unread') return m.isUnread;
      if (listFilter === 'starred') return m.isStarred;
      return true;
    });
  }, [emails, listFilter]);

  const selectedEmail = useMemo(() => {
    if (!selectedEmailId) return visibleEmails[0] || null;
    return emails.find((e) => e.id === selectedEmailId) || visibleEmails[0] || null;
  }, [emails, visibleEmails, selectedEmailId]);

  const loggedMessageIds = useMemo(() => {
    return new Set((sheetDb?.mailLogs || []).map((l) => l.messageId));
  }, [sheetDb]);

  const checkedEmails = useMemo(
    () => emails.filter((e) => checkedIds.includes(e.id)),
    [emails, checkedIds]
  );

  const toggleCheck = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (checkedIds.length === visibleEmails.length && visibleEmails.length > 0) {
      setCheckedIds([]);
    } else {
      setCheckedIds(visibleEmails.map((m) => m.id));
    }
  };

  const handleSelectEmail = (email: EmailMessage) => {
    setSelectedEmailId(email.id);
    if (email.isUnread) {
      onMarkReadUnread([email.id], true);
    }
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    onRequestCreateFolder(
      newFolderName.trim(),
      newFolderQuery.trim() || newFolderName.trim(),
      newFolderColor
    );
    setNewFolderName('');
    setNewFolderQuery('');
    setShowNewFolderForm(false);
  };

  const handleQuickNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNoteTitle.trim()) return;
    onRequestQuickNote(quickNoteTitle.trim(), quickNoteContent.trim());
    setQuickNoteTitle('');
    setQuickNoteContent('');
  };

  const systemFolders: Array<{
    id: MailFolderId;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'INBOX', label: 'Inbox', icon: <Inbox className="h-4 w-4" />, count: folderCounts.inboxUnread },
    { id: 'UNREAD', label: 'Unread', icon: <Mail className="h-4 w-4" /> },
    { id: 'STARRED', label: 'Starred', icon: <Star className="h-4 w-4" />, count: folderCounts.starred },
    { id: 'SENT', label: 'Sent', icon: <Send className="h-4 w-4" /> },
    { id: 'DRAFTS', label: 'Drafts', icon: <FileText className="h-4 w-4" />, count: folderCounts.drafts },
    { id: 'ARCHIVE', label: 'Archive', icon: <Archive className="h-4 w-4" /> },
    { id: 'ATTACHMENTS', label: 'Attachments', icon: <Paperclip className="h-4 w-4" /> },
    { id: 'TRASH', label: 'Trash', icon: <Trash2 className="h-4 w-4" /> },
  ];

  const customFolders: CustomFolder[] = sheetDb?.customFolders || [];

  return (
    <div className="h-[calc(100vh-64px)] flex bg-white dark:bg-slate-950 overflow-hidden">
      {/* Left Box Review Folder Sidebar */}
      <aside className="w-[232px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-[#F6F8FA] dark:bg-slate-900 flex flex-col">
        <div className="p-3.5">
          <button
            type="button"
            onClick={() => onCompose()}
            className="w-full h-11 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Compose
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-5">
          <div className="space-y-0.5">
            {systemFolders.map((f) => {
              const active = activeFolder === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onSelectFolder(f.id);
                    setCheckedIds([]);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors ${
                    active
                      ? 'bg-[#6001D2]/10 text-[#6001D2] dark:bg-purple-950/60 dark:text-purple-200 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {f.icon}
                    <span className="truncate">{f.label}</span>
                  </span>
                  {typeof f.count === 'number' && f.count > 0 && (
                    <span className="text-xs font-mono tabular-nums font-semibold">
                      {f.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Google Sheets Custom Folders */}
          <div>
            <div className="px-3 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Folders (Google Sheet)
              </span>
              <button
                type="button"
                onClick={() => setShowNewFolderForm((v) => !v)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-[#6001D2]"
                title="Create folder in Google Sheet"
                aria-label="Create custom folder"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            {showNewFolderForm && (
              <form
                onSubmit={handleCreateFolderSubmit}
                className="mx-1 mb-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-2"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-600 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="text"
                  value={newFolderQuery}
                  onChange={(e) => setNewFolderQuery(e.target.value)}
                  placeholder="Gmail filter (e.g. from:amazon)"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-600 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {FOLDER_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewFolderColor(c)}
                        style={{ backgroundColor: c }}
                        className={`h-4 w-4 rounded-full ${
                          newFolderColor === c ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white' : ''
                        }`}
                        aria-label={`Color ${c}`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded bg-[#6001D2] text-white text-[11px] font-semibold"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-0.5">
              {customFolders.map((cf) => {
                const active = activeFolder === cf.id;
                return (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => {
                      onSelectFolder(cf.id);
                      setCheckedIds([]);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors ${
                      active
                        ? 'bg-[#6001D2]/10 text-[#6001D2] dark:bg-purple-950/60 dark:text-purple-200 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 font-medium'
                    }`}
                  >
                    <Folder className="h-4 w-4 shrink-0" style={{ color: cf.color }} />
                    <span className="truncate">{cf.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Sheet Database Footer Link */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onOpenSheetsDb}
            className="w-full flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-left hover:border-[#6001D2]/50 transition-colors"
          >
            <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                {sheetDb ? sheetDb.spreadsheetTitle : 'Connecting Sheet DB...'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {sheetDb ? `${sheetDb.mailLogs.length} logged · ${sheetDb.contacts.length} contacts` : 'Google Sheets Database'}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Center Message List Column */}
      <section
        className={`${
          selectedEmail ? 'hidden md:flex' : 'flex'
        } w-full md:w-[390px] lg:w-[420px] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950`}
      >
        {/* Mail Search & Filter Bar */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="relative"
          >
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Find messages, senders, keywords..."
              className="w-full h-9 pl-9 pr-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#6001D2] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setTimeout(onSearchSubmit, 0);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 hover:text-slate-800 px-1.5 py-0.5"
              >
                Clear
              </button>
            )}
          </form>

          {/* Box Review Mail Toolbar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Select all"
                aria-label="Select all messages"
              >
                {checkedIds.length > 0 && checkedIds.length === visibleEmails.length ? (
                  <CheckSquare className="h-4 w-4 text-[#6001D2]" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onRefresh}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Refresh mail"
                aria-label="Refresh mail"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>

              {checkedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => onMarkReadUnread(checkedIds, true)}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Mark as read"
                    aria-label="Mark selected as read"
                  >
                    <MailOpen className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestArchive(checkedEmails)}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Archive selected"
                    aria-label="Archive selected"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestTrash(checkedEmails)}
                    className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                    title="Move to Trash"
                    aria-label="Move selected to Trash"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
              {(['all', 'unread', 'starred'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setListFilter(tab)}
                  className={`px-2 py-1 rounded capitalize transition-colors ${
                    listFilter === tab
                      ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Personal Google Sheet Auto-Sync Strip */}
          {sheetDb && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="min-w-0 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">
                  {syncingInbox
                    ? 'Updating your Sheet DB...'
                    : autoSyncEnabled
                      ? unsyncedInboxCount > 0
                        ? `Syncing ${unsyncedInboxCount} new inbox email(s)...`
                        : 'Inbox auto-synced to your Sheet'
                      : unsyncedInboxCount > 0
                        ? `${unsyncedInboxCount} new inbox email(s) not in Sheet`
                        : 'Inbox matches your Sheet DB'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {unsyncedInboxCount > 0 && !autoSyncEnabled && (
                  <button
                    type="button"
                    onClick={onRequestSyncInboxNow}
                    className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap"
                  >
                    Sync Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRequestToggleAutoSync(!autoSyncEnabled)}
                  className={`px-2 py-1 rounded font-semibold whitespace-nowrap transition-colors ${
                    autoSyncEnabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-[#6001D2] text-white hover:bg-[#4E01AA]'
                  }`}
                >
                  {autoSyncEnabled ? 'Auto-Sync: On' : 'Enable Auto-Sync'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {error && (
            <div className="m-3 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {loading && emails.length === 0 ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse flex items-start gap-3 py-2">
                  <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleEmails.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <Inbox className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-3" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No messages in this view
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[240px]">
                Try switching folders, clearing your search query, or composing a new message.
              </p>
            </div>
          ) : (
            <>
              {visibleEmails.map((email) => {
                const isSelected = selectedEmail?.id === email.id;
                const isChecked = checkedIds.includes(email.id);
                const isLoggedInSheet = loggedMessageIds.has(email.id);

                return (
                  <div
                    key={email.id}
                    onClick={() => handleSelectEmail(email)}
                    className={`cursor-pointer flex items-start gap-2.5 px-3.5 ${
                      density === 'compact' ? 'py-2' : 'py-3'
                    } transition-colors ${
                      isSelected
                        ? 'bg-[#6001D2]/8 dark:bg-purple-950/35'
                        : email.isUnread
                          ? 'bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900'
                          : 'bg-slate-50/40 dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => toggleCheck(email.id, e)}
                      className="mt-0.5 text-slate-400 hover:text-[#6001D2] shrink-0"
                      aria-label={`Select email from ${email.fromName}`}
                    >
                      {isChecked ? (
                        <CheckSquare className="h-4 w-4 text-[#6001D2]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStar(email);
                      }}
                      className="mt-0.5 shrink-0"
                      aria-label={email.isStarred ? 'Unstar message' : 'Star message'}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          email.isStarred
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                        }`}
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            email.isUnread
                              ? 'font-bold text-slate-900 dark:text-white'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {email.fromName}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {formatEmailTimestamp(email.timestamp)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-xs truncate flex-1 ${
                            email.isUnread
                              ? 'font-semibold text-slate-900 dark:text-slate-100'
                              : 'font-normal text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {email.subject}
                        </span>
                        {email.hasAttachment && (
                          <Paperclip className="h-3 w-3 text-slate-400 shrink-0" />
                        )}
                        {isLoggedInSheet && (
                          <span
                            title="Saved in Google Sheets Mail_Log"
                            className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0"
                          >
                            Sheet
                          </span>
                        )}
                      </div>

                      {density === 'comfortable' && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {email.snippet}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {hasMore && (
                <div className="p-3 text-center">
                  <button
                    type="button"
                    onClick={onLoadMore}
                    disabled={loadingMore}
                    className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {loadingMore ? 'Loading more...' : 'Load older messages'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Right Reading Pane */}
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-950">
        {selectedEmail ? (
          <>
            {/* Reading Pane Action Toolbar */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedEmailId(null)}
                  className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600"
                  aria-label="Back to list"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCompose({
                      to: selectedEmail.fromEmail || selectedEmail.from,
                      subject: selectedEmail.subject.startsWith('Re:')
                        ? selectedEmail.subject
                        : `Re: ${selectedEmail.subject}`,
                      body: `\n\n--- On ${selectedEmail.date}, ${selectedEmail.from} wrote:\n${selectedEmail.textBody || selectedEmail.snippet}`,
                      threadId: selectedEmail.threadId,
                      inReplyTo: selectedEmail.messageIdHeader,
                      references: selectedEmail.messageIdHeader,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Reply className="h-3.5 w-3.5" />
                  Reply
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCompose({
                      to: '',
                      subject: `Fwd: ${selectedEmail.subject}`,
                      body: `\n\n--- Forwarded message ---\nFrom: ${selectedEmail.from}\nDate: ${selectedEmail.date}\nSubject: ${selectedEmail.subject}\n\n${selectedEmail.textBody || selectedEmail.snippet}`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Forward className="h-3.5 w-3.5" />
                  Forward
                </button>
                <button
                  type="button"
                  onClick={() => onRequestArchive([selectedEmail])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => onRequestTrash([selectedEmail])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRequestSaveEmailToSheet(selectedEmail)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Database className="h-3.5 w-3.5" />
                  {loggedMessageIds.has(selectedEmail.id) ? 'Update in Sheet DB' : 'Save to Sheet DB'}
                </button>
                {selectedEmail.htmlBody && selectedEmail.textBody && (
                  <button
                    type="button"
                    onClick={() => setRenderMode((m) => (m === 'html' ? 'text' : 'html'))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {renderMode === 'html' ? 'Plain Text' : 'Rich View'}
                  </button>
                )}
              </div>
            </div>

            {/* Email Header */}
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {selectedEmail.subject}
                </h1>
                <button
                  type="button"
                  onClick={() => onToggleStar(selectedEmail)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  aria-label="Toggle star"
                >
                  <Star
                    className={`h-5 w-5 ${
                      selectedEmail.isStarred
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-400 hover:text-amber-400'
                    }`}
                  />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-[#6001D2] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {(selectedEmail.fromName || 'Y')[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {selectedEmail.fromName}{' '}
                      {selectedEmail.fromEmail && (
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          &lt;{selectedEmail.fromEmail}&gt;
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      To: {selectedEmail.to || 'me'}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {new Date(selectedEmail.timestamp).toLocaleString()}
                </div>
              </div>

              {/* Attachments */}
              {selectedEmail.attachments && selectedEmail.attachments.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
                  {selectedEmail.attachments.map((att) => (
                    <button
                      key={att.attachmentId}
                      type="button"
                      onClick={() => onDownloadAttachment(selectedEmail.id, att)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-[#6001D2] text-xs text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-[#6001D2] dark:text-purple-300" />
                      <span className="truncate max-w-[180px] font-medium">{att.filename}</span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {Math.max(1, Math.round(att.size / 1024))} KB
                      </span>
                      <Download className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sandboxed Email Body */}
            <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900">
              {selectedEmail.htmlBody && renderMode === 'html' ? (
                <iframe
                  title={`Email content: ${selectedEmail.subject}`}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={buildSandboxedEmailHtml(selectedEmail.htmlBody, isDark)}
                  className="w-full h-full min-h-[400px] border-0"
                />
              ) : (
                <pre className="p-6 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {selectedEmail.textBody || selectedEmail.snippet || '(Empty message body)'}
                </pre>
              )}
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <MailOpen className="h-12 w-12 text-slate-300 dark:text-slate-700 mb-3" />
            <div className="text-base font-semibold text-slate-800 dark:text-slate-200">
              Select an email to read
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              Your Gmail messages open right here inside Box Review Mail—never leaving the page.
            </p>
          </div>
        )}
      </main>

      {/* Box Review Mail Right Mini Utility Rail */}
      <aside className="hidden xl:flex border-l border-slate-200 dark:border-slate-800 bg-[#F6F8FA] dark:bg-slate-900">
        {utilityPanel !== 'none' && (
          <div className="w-[270px] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {utilityPanel === 'contacts' ? 'Contacts (Google Sheet)' : 'Notepad (Google Sheet)'}
              </span>
              <button
                type="button"
                onClick={() => setUtilityPanel('none')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                aria-label="Close side panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {utilityPanel === 'contacts' ? (
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {(sheetDb?.contacts || []).length === 0 ? (
                  <div className="text-xs text-slate-500 text-center py-6">
                    No contacts yet. Add contacts in the Sheets DB tab.
                  </div>
                ) : (
                  (sheetDb?.contacts || []).map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#6001D2]/40 transition-colors"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {c.email}
                      </div>
                      <button
                        type="button"
                        onClick={() => onCompose({ to: c.email })}
                        className="mt-1.5 text-[11px] font-semibold text-[#6001D2] dark:text-purple-300 hover:underline"
                      >
                        Email contact
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                <form
                  onSubmit={handleQuickNoteSubmit}
                  className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <input
                    type="text"
                    value={quickNoteTitle}
                    onChange={(e) => setQuickNoteTitle(e.target.value)}
                    placeholder="Quick note title..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                  />
                  <textarea
                    rows={2}
                    value={quickNoteContent}
                    onChange={(e) => setQuickNoteContent(e.target.value)}
                    placeholder="Saved to your Google Sheet..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2] resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded bg-[#6001D2] text-white text-xs font-semibold hover:bg-[#4E01AA]"
                  >
                    Save Note to Sheet
                  </button>
                </form>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {(sheetDb?.notes || []).map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                        {n.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="w-12 flex flex-col items-center py-3 gap-3">
          <button
            type="button"
            onClick={() => setUtilityPanel((p) => (p === 'contacts' ? 'none' : 'contacts'))}
            className={`p-2.5 rounded-lg transition-colors ${
              utilityPanel === 'contacts'
                ? 'bg-[#6001D2] text-white'
                : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Contacts (Google Sheets)"
            aria-label="Toggle contacts drawer"
          >
            <Users className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setUtilityPanel((p) => (p === 'notes' ? 'none' : 'notes'))}
            className={`p-2.5 rounded-lg transition-colors ${
              utilityPanel === 'notes'
                ? 'bg-[#6001D2] text-white'
                : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Notepad (Google Sheets)"
            aria-label="Toggle notepad drawer"
          >
            <StickyNote className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenSheetsDb}
            className="p-2.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            title="Open Google Sheets Database Console"
            aria-label="Open Google Sheets Database Console"
          >
            <Database className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </div>
  );
};
