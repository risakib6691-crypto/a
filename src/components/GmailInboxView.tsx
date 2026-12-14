import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Folder,
  Inbox,
  Lock,
  LogOut,
  Mail,
  MailOpen,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  X,
} from 'lucide-react';
import {
  fetchGmailInboxPage,
  fetchGmailLabels,
  fetchGmailMessageDetail,
  fetchGmailProfile,
  GmailUnauthorizedError,
} from '../lib/gmailInboxService';
import {
  CustomFolder,
  GmailLabelInfo,
  GmailMessageDetail,
  GmailMessageSummary,
  GmailProfileInfo,
} from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GmailInboxViewProps {
  userEmail: string;
  gmailAccessToken: string | null;
  connectingGmail: boolean;
  gmailConnectError: string | null;
  customFolders: CustomFolder[];
  savedMessageIds: Set<string>;
  onConnectGmail: () => void;
  onDisconnectGmail: () => void;
  onTokenExpired: () => void;
  onRequestSaveMailLog: (message: GmailMessageDetail, folderName: string, note: string) => void;
}

type SystemFolderId = 'INBOX' | 'UNREAD' | 'STARRED' | 'IMPORTANT' | 'SENT' | 'ALL';

function parseSenderName(rawFrom: string): { name: string; email: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: trimmed.split('@')[0] || trimmed, email: trimmed };
}

function formatShortDate(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatBytes(size: number): string {
  if (!size || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export const GmailInboxView: React.FC<GmailInboxViewProps> = ({
  userEmail,
  gmailAccessToken,
  connectingGmail,
  gmailConnectError,
  customFolders,
  savedMessageIds,
  onConnectGmail,
  onDisconnectGmail,
  onTokenExpired,
  onRequestSaveMailLog,
}) => {
  const [profile, setProfile] = useState<GmailProfileInfo | null>(null);
  const [labels, setLabels] = useState<GmailLabelInfo[]>([]);
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string>('INBOX');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<GmailMessageDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [archiveNote, setArchiveNote] = useState('');

  // Clear local inbox state whenever access token is removed
  useEffect(() => {
    if (!gmailAccessToken) {
      setProfile(null);
      setLabels([]);
      setMessages([]);
      setNextPageToken(null);
      setSelectedMessageId(null);
      setSelectedDetail(null);
      setListError(null);
      setDetailError(null);
    }
  }, [gmailAccessToken]);

  const loadInboxData = useCallback(
    async (folder: string, queryText: string) => {
      if (!gmailAccessToken) return;
      setLoadingList(true);
      setListError(null);
      try {
        let labelId: string | undefined = folder;
        let q = queryText.trim();
        if (folder === 'UNREAD') {
          labelId = 'INBOX';
          q = q ? `is:unread ${q}` : 'is:unread';
        } else if (folder === 'ALL') {
          labelId = undefined;
        }

        const [prof, lbls, page] = await Promise.all([
          profile ? Promise.resolve(profile) : fetchGmailProfile(gmailAccessToken),
          labels.length > 0 ? Promise.resolve(labels) : fetchGmailLabels(gmailAccessToken),
          fetchGmailInboxPage({
            accessToken: gmailAccessToken,
            labelId,
            query: q,
            maxResults: 20,
          }),
        ]);

        setProfile(prof);
        setLabels(lbls);
        setMessages(page.messages);
        setNextPageToken(page.nextPageToken);
        if (page.messages.length > 0) {
          setSelectedMessageId((prev) =>
            prev && page.messages.some((m) => m.id === prev) ? prev : page.messages[0].id
          );
        } else {
          setSelectedMessageId(null);
          setSelectedDetail(null);
        }
      } catch (err: unknown) {
        if (err instanceof GmailUnauthorizedError) {
          onTokenExpired();
          return;
        }
        setListError(err instanceof Error ? err.message : 'Failed to load Gmail inbox.');
      } finally {
        setLoadingList(false);
      }
    },
    [gmailAccessToken, labels, onTokenExpired, profile]
  );

  useEffect(() => {
    if (gmailAccessToken) {
      void loadInboxData(selectedFolder, activeQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmailAccessToken, selectedFolder, activeQuery]);

  useEffect(() => {
    if (!gmailAccessToken || !selectedMessageId) {
      setSelectedDetail(null);
      return;
    }
    let active = true;
    setLoadingDetail(true);
    setDetailError(null);
    fetchGmailMessageDetail(gmailAccessToken, selectedMessageId)
      .then((detail) => {
        if (!active) return;
        setSelectedDetail(detail);
        setArchiveNote('');
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof GmailUnauthorizedError) {
          onTokenExpired();
          return;
        }
        setDetailError(err instanceof Error ? err.message : 'Failed to read message.');
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [gmailAccessToken, onTokenExpired, selectedMessageId]);

  const handleLoadMore = async () => {
    if (!gmailAccessToken || !nextPageToken || loadingMore) return;
    setLoadingMore(true);
    try {
      let labelId: string | undefined = selectedFolder;
      let q = activeQuery.trim();
      if (selectedFolder === 'UNREAD') {
        labelId = 'INBOX';
        q = q ? `is:unread ${q}` : 'is:unread';
      } else if (selectedFolder === 'ALL') {
        labelId = undefined;
      }

      const page = await fetchGmailInboxPage({
        accessToken: gmailAccessToken,
        labelId,
        query: q,
        pageToken: nextPageToken,
        maxResults: 20,
      });
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const unique = page.messages.filter((m) => !seen.has(m.id));
        return [...prev, ...unique];
      });
      setNextPageToken(page.nextPageToken);
    } catch (err: unknown) {
      if (err instanceof GmailUnauthorizedError) {
        onTokenExpired();
        return;
      }
      setListError(err instanceof Error ? err.message : 'Failed to load more messages.');
    } finally {
      setLoadingMore(false);
    }
  };

  const labelUnreadMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const lbl of labels) {
      if (typeof lbl.messagesUnread === 'number') {
        map.set(lbl.id, lbl.messagesUnread);
      }
    }
    return map;
  }, [labels]);

  const userCustomLabels = useMemo(
    () => labels.filter((l) => l.type === 'user'),
    [labels]
  );

  // Permission Gate when Gmail access token is not granted yet
  if (!gmailAccessToken) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-3xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-7 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Mail className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5]">
                Private Custom Gmail Inbox
              </h1>
              <p className="text-xs text-[#707579] dark:text-[#7F91A4]">
                Connected only for <span className="font-mono font-semibold">{userEmail}</span>
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F8FAFC] dark:bg-[#202B36] p-4 space-y-2.5 text-xs text-[#35404D] dark:text-[#C8D4E0]">
            <div className="flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>100% Private to You:</strong> Your Gmail messages are loaded directly inside
                your own session with your permission. Admins and other users can{' '}
                <strong>never</strong> view your emails.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#3390EC] dark:text-[#6AB2F2] shrink-0 mt-0.5" />
              <span>
                <strong>Read-Only Custom Inbox API:</strong> Browse Inbox, Unread, Starred, Sent,
                and your custom labels/search filters without storing your session token on any
                server.
              </span>
            </div>
          </div>

          {gmailConnectError && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {gmailConnectError}
            </div>
          )}

          <GoogleSignInButton
            onClick={onConnectGmail}
            disabled={connectingGmail}
            label={connectingGmail ? 'Requesting Gmail access...' : 'Allow Gmail Inbox Access'}
            className="!w-full"
          />
        </div>
      </div>
    );
  }

  const systemFolders: Array<{ id: SystemFolderId; label: string; icon: React.ReactNode }> = [
    { id: 'INBOX', label: 'Inbox', icon: <Inbox className="h-4 w-4" /> },
    { id: 'UNREAD', label: 'Unread', icon: <Mail className="h-4 w-4" /> },
    { id: 'STARRED', label: 'Starred', icon: <Star className="h-4 w-4" /> },
    { id: 'IMPORTANT', label: 'Important', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'SENT', label: 'Sent', icon: <Send className="h-4 w-4" /> },
    { id: 'ALL', label: 'All Mail', icon: <MailOpen className="h-4 w-4" /> },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  };

  const currentFolderTitle =
    systemFolders.find((f) => f.id === selectedFolder)?.label ||
    userCustomLabels.find((l) => l.id === selectedFolder)?.name ||
    'Custom Inbox';

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-5 px-3 sm:px-6">
      <div className="mx-auto max-w-[1360px] space-y-4">
        {/* Top Inbox Header */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                  Custom Gmail Inbox
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Lock className="h-3 w-3" />
                  Private · Only You
                </span>
              </div>
              <div className="text-xs text-[#707579] dark:text-[#7F91A4] font-mono truncate">
                {profile?.emailAddress || userEmail}
                {profile ? ` · ${profile.messagesTotal.toLocaleString()} messages` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-72">
              <Search className="h-3.5 w-3.5 text-[#707579] dark:text-[#7F91A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search sender, subject, keyword..."
                className="w-full h-9 pl-9 pr-8 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
              />
              {(searchInput || activeQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveQuery('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#707579] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => void loadInboxData(selectedFolder, activeQuery)}
              disabled={loadingList}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              Sync
            </button>

            <button
              type="button"
              onClick={onDisconnectGmail}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect
            </button>
          </div>
        </div>

        {listError && (
          <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            {listError}
          </div>
        )}

        {/* Telegram-Style 3-Pane Custom Inbox */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Rail: System Folders, Quick Custom Filters, Gmail Labels */}
          <aside className="lg:col-span-3 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-3 space-y-4">
            <div className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#707579] dark:text-[#7F91A4]">
                Mailbox
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
                {systemFolders.map((folder) => {
                  const active = selectedFolder === folder.id;
                  const unreadCount =
                    folder.id === 'UNREAD'
                      ? labelUnreadMap.get('INBOX')
                      : labelUnreadMap.get(folder.id);
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => setSelectedFolder(folder.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#3390EC]/12 text-[#3390EC] dark:bg-[#2B5278]/70 dark:text-[#6AB2F2]'
                          : 'text-[#35404D] dark:text-[#C8D4E0] hover:bg-[#F4F4F5] dark:hover:bg-[#242F3D]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        {folder.icon}
                        <span className="truncate">{folder.label}</span>
                      </span>
                      {typeof unreadCount === 'number' && unreadCount > 0 && (
                        <span className="text-[11px] font-mono tabular-nums font-bold text-[#3390EC] dark:text-[#6AB2F2]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {customFolders.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-[#DFE5EC] dark:border-[#232E3C]">
                <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#707579] dark:text-[#7F91A4]">
                  Custom Filters
                </div>
                <div className="space-y-1">
                  {customFolders.map((cf) => (
                    <button
                      key={cf.id}
                      type="button"
                      onClick={() => {
                        setSelectedFolder('ALL');
                        setSearchInput(cf.query);
                        setActiveQuery(cf.query);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        activeQuery === cf.query
                          ? 'bg-[#3390EC]/12 text-[#3390EC] dark:bg-[#2B5278]/70 dark:text-[#6AB2F2]'
                          : 'text-[#35404D] dark:text-[#C8D4E0] hover:bg-[#F4F4F5] dark:hover:bg-[#242F3D]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: cf.color }} />
                        <span className="truncate">{cf.name}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#707579] dark:text-[#7F91A4] truncate max-w-[72px]">
                        {cf.query}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {userCustomLabels.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-[#DFE5EC] dark:border-[#232E3C]">
                <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#707579] dark:text-[#7F91A4]">
                  Gmail Labels
                </div>
                <div className="space-y-1">
                  {userCustomLabels.map((lbl) => (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => setSelectedFolder(lbl.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                        selectedFolder === lbl.id
                          ? 'bg-[#3390EC]/12 text-[#3390EC] dark:bg-[#2B5278]/70 dark:text-[#6AB2F2]'
                          : 'text-[#35404D] dark:text-[#C8D4E0] hover:bg-[#F4F4F5] dark:hover:bg-[#242F3D]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Tag className="h-3.5 w-3.5 shrink-0 text-[#707579]" />
                        <span className="truncate">{lbl.name}</span>
                      </span>
                      {typeof lbl.messagesUnread === 'number' && lbl.messagesUnread > 0 && (
                        <span className="text-[11px] font-mono text-[#3390EC] dark:text-[#6AB2F2]">
                          {lbl.messagesUnread}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Middle Pane: Message Thread List */}
          <section
            className={`lg:col-span-4 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden ${
              selectedMessageId ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="px-4 py-3 border-b border-[#DFE5EC] dark:border-[#232E3C] flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                {currentFolderTitle}
                {activeQuery ? ` · "${activeQuery}"` : ''}
              </div>
              <span className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4] shrink-0">
                {messages.length} loaded
              </span>
            </div>

            {loadingList && messages.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                <RefreshCw className="h-6 w-6 text-[#3390EC] animate-spin mx-auto mb-2.5" />
                Loading your private Gmail messages...
              </div>
            ) : messages.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                No messages found in {currentFolderTitle}.
              </div>
            ) : (
              <div className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C] max-h-[680px] overflow-y-auto">
                {messages.map((msg) => {
                  const sender = parseSenderName(msg.from);
                  const active = selectedMessageId === msg.id;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => setSelectedMessageId(msg.id)}
                      className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-3 ${
                        active
                          ? 'bg-[#3390EC]/10 dark:bg-[#2B5278]/45'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]'
                      }`}
                    >
                      <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                        {(sender.name || 'M')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              msg.isUnread
                                ? 'font-bold text-[#1C2733] dark:text-[#F5F5F5]'
                                : 'font-semibold text-[#35404D] dark:text-[#C8D4E0]'
                            }`}
                          >
                            {sender.name}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] shrink-0">
                            {formatShortDate(msg.internalDateMs)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {msg.isUnread && (
                            <span className="h-2 w-2 rounded-full bg-[#3390EC] shrink-0" />
                          )}
                          <span
                            className={`text-xs truncate ${
                              msg.isUnread
                                ? 'font-semibold text-[#1C2733] dark:text-[#F5F5F5]'
                                : 'text-[#35404D] dark:text-[#C8D4E0]'
                            }`}
                          >
                            {msg.subject}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#707579] dark:text-[#7F91A4] line-clamp-2">
                          {msg.snippet}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {nextPageToken && (
                  <div className="p-3 text-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadMore()}
                      disabled={loadingMore}
                      className="w-full h-9 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] disabled:opacity-60"
                    >
                      {loadingMore ? 'Loading more...' : 'Load Older Messages'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right Pane: Full Message Reader */}
          <section
            className={`lg:col-span-5 rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden min-h-[460px] flex flex-col ${
              selectedMessageId ? 'block' : 'hidden lg:flex'
            }`}
          >
            {!selectedMessageId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                <MailOpen className="h-8 w-8 text-[#3390EC] mb-2.5 opacity-80" />
                Select an email from your private inbox to read it here.
              </div>
            ) : loadingDetail ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-xs text-[#707579] dark:text-[#7F91A4]">
                <RefreshCw className="h-6 w-6 text-[#3390EC] animate-spin mb-2" />
                Loading message content...
              </div>
            ) : detailError ? (
              <div className="p-6 text-xs text-red-600 dark:text-red-400">{detailError}</div>
            ) : selectedDetail ? (
              <>
                <div className="px-5 py-4 border-b border-[#DFE5EC] dark:border-[#232E3C] space-y-3">
                  <div className="flex items-center justify-between gap-2 lg:hidden">
                    <button
                      type="button"
                      onClick={() => setSelectedMessageId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3390EC] dark:text-[#6AB2F2]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to {currentFolderTitle}
                    </button>
                  </div>

                  <h2 className="text-base font-bold text-[#1C2733] dark:text-[#F5F5F5] leading-snug break-words">
                    {selectedDetail.subject}
                  </h2>

                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-0.5 text-xs min-w-0">
                      <div className="font-semibold text-[#1C2733] dark:text-[#F5F5F5] break-all">
                        From: {selectedDetail.from}
                      </div>
                      {selectedDetail.to && (
                        <div className="text-[#707579] dark:text-[#7F91A4] break-all">
                          To: {selectedDetail.to}
                        </div>
                      )}
                      <div className="text-[11px] font-mono text-[#707579] dark:text-[#7F91A4]">
                        {selectedDetail.date}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {selectedDetail.labelIds.slice(0, 4).map((lbl) => (
                        <span
                          key={lbl}
                          className="text-[10px] font-mono font-semibold text-[#3390EC] dark:text-[#6AB2F2] bg-[#3390EC]/10 dark:bg-[#2B5278]/50 px-2 py-0.5 rounded-md"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  </div>

                  {selectedDetail.attachments.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      {selectedDetail.attachments.map((att, idx) => (
                        <div
                          key={`${att.filename}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F8FAFC] dark:bg-[#202B36] text-[11px] text-[#35404D] dark:text-[#C8D4E0]"
                        >
                          <Paperclip className="h-3 w-3 text-[#3390EC]" />
                          <span className="truncate max-w-[180px]">{att.filename}</span>
                          {att.size > 0 && (
                            <span className="font-mono text-[#707579]">
                              ({formatBytes(att.size)})
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-1 p-5 overflow-y-auto max-h-[480px]">
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-[13px] leading-relaxed text-[#1C2733] dark:text-[#E5ECF4]">
                    {selectedDetail.bodyText}
                  </pre>
                </div>

                {/* Private Archive Action (saves only to owner's /users/{uid}/mailLogs) */}
                <div className="px-5 py-3.5 border-t border-[#DFE5EC] dark:border-[#232E3C] bg-[#F8FAFC] dark:bg-[#1E2A38] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={archiveNote}
                    onChange={(e) => setArchiveNote(e.target.value)}
                    placeholder="Optional private note before archiving..."
                    maxLength={500}
                    className="flex-1 h-9 px-3 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-white dark:bg-[#17212B] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onRequestSaveMailLog(selectedDetail, currentFolderTitle, archiveNote)
                    }
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {savedMessageIds.has(selectedDetail.id.replace(/[^a-zA-Z0-9_-]/g, '_'))
                      ? 'Update Private Archive'
                      : 'Save to Private Archive'}
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
};
