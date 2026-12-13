import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, Moon, Sun } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ComposeDraftInput, ComposeModal } from './components/ComposeModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LegalPagesView } from './components/LegalPagesView';
import { MailWorkspace } from './components/MailWorkspace';
import { PortalHome } from './components/PortalHome';
import { SheetsDbView } from './components/SheetsDbView';
import {
  AuthExpiredError,
  fetchAttachmentBlobUrl,
  fetchFolderCounts,
  fetchMessages,
  modifyMessageLabels,
  saveDraft,
  sendEmail,
  trashMessages,
} from './lib/gmailService';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  initGoogleOneTap,
  logout,
} from './lib/googleAuth';
import {
  connectCustomSpreadsheet,
  emailToSheetLog,
  initOrFindDatabaseSheet,
  loadDatabaseState,
  saveContactsToSheet,
  saveCustomFoldersToSheet,
  saveMailLogsToSheet,
  saveNotesToSheet,
  savePreferencesToSheet,
  syncIncomingInboxToSheet,
} from './lib/sheetsDbService';
import { SignInAnalyticsView } from './components/SignInAnalyticsView';
import {
  ensureUserSignInRecorded,
  fetchMySignInProfile,
  fetchOwnerSignInAnalytics,
  isOwnerAdmin,
  recordUserSignIn,
} from './lib/signInTracker';
import {
  AppView,
  ConfirmDialogState,
  CustomFolder,
  EmailAttachment,
  EmailMessage,
  FolderCounts,
  MailFolderId,
  SheetContact,
  SheetDatabaseState,
  SheetNote,
  SignInAnalyticsSummary,
  UserPreferences,
  UserSignInProfile,
} from './types';

const INITIAL_COUNTS: FolderCounts = {
  inboxUnread: 0,
  inboxTotal: 0,
  starred: 0,
  drafts: 0,
  trash: 0,
};

const CLOSED_CONFIRM: ConfirmDialogState = {
  isOpen: false,
  title: '',
  description: '',
  confirmLabel: 'Confirm',
  onConfirm: () => {},
};

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [oneTapStatus, setOneTapStatus] = useState<'idle' | 'ready' | 'dismissed' | 'unavailable'>(
    'idle'
  );
  const [previewPortalMode, setPreviewPortalMode] = useState(false);

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const page = params.get('page');
      const path = window.location.pathname.toLowerCase();
      if (page === 'privacy' || path === '/privacy') return 'privacy';
      if (page === 'terms' || path === '/terms') return 'terms';
    }
    return 'mail';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Gmail state
  const [activeFolder, setActiveFolder] = useState<MailFolderId>('INBOX');
  const [searchQuery, setSearchQuery] = useState('');
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [inboxMessages, setInboxMessages] = useState<EmailMessage[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [mailLoading, setMailLoading] = useState(false);
  const [mailLoadingMore, setMailLoadingMore] = useState(false);
  const [mailError, setMailError] = useState<string | null>(null);
  const [folderCounts, setFolderCounts] = useState<FolderCounts>(INITIAL_COUNTS);

  // Google Sheets DB state
  const [sheetDb, setSheetDb] = useState<SheetDatabaseState | null>(null);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [syncingInbox, setSyncingInbox] = useState(false);

  // Firestore Sign-In Analytics state
  const [signInSummary, setSignInSummary] = useState<SignInAnalyticsSummary | null>(null);
  const [mySignInProfile, setMySignInProfile] = useState<UserSignInProfile | null>(null);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // Modals
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInitial, setComposeInitial] = useState<Partial<ComposeDraftInput> | undefined>(
    undefined
  );
  const [confirmState, setConfirmState] = useState<ConfirmDialogState>(CLOSED_CONFIRM);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3800);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const openLegalPage = useCallback((page: 'privacy' | 'terms') => {
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `/?page=${page}`);
    }
    setActiveView(page);
  }, []);

  const handleSessionError = useCallback(
    (err: unknown) => {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setAccessToken(null);
        setAuthError(err.message);
        showToast(err.message, 'error');
        return true;
      }
      return false;
    },
    [showToast]
  );

  const refreshSignInAnalytics = useCallback(async (user: User | null) => {
    if (!user) {
      setSignInSummary(null);
      setMySignInProfile(null);
      return;
    }
    setSignInLoading(true);
    setSignInError(null);
    try {
      const mine = await fetchMySignInProfile(user.uid);
      setMySignInProfile(mine);
      if (isOwnerAdmin(user)) {
        const summary = await fetchOwnerSignInAnalytics();
        setSignInSummary(summary);
      }
    } catch (err: unknown) {
      setSignInError(err instanceof Error ? err.message : 'Failed to load sign-in analytics.');
    } finally {
      setSignInLoading(false);
    }
  }, []);

  // Auth listener + Google One Tap initialization
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setFirebaseUser(user);
        setAccessToken(token);
        setAuthResolved(true);
        setAuthError(null);
        void ensureUserSignInRecorded(user).then(() => refreshSignInAnalytics(user));
      },
      (user) => {
        setFirebaseUser(user);
        setAccessToken(getAccessToken());
        setAuthResolved(true);
        void ensureUserSignInRecorded(user).then(() => refreshSignInAnalytics(user));
      },
      () => {
        setFirebaseUser(null);
        setAccessToken(null);
        setEmails([]);
        setSheetDb(null);
        setSignInSummary(null);
        setMySignInProfile(null);
        setFolderCounts(INITIAL_COUNTS);
        setAuthResolved(true);
      }
    );

    initGoogleOneTap(
      (user) => {
        setFirebaseUser(user);
        void recordUserSignIn(user, 'google_one_tap', true).then(() =>
          refreshSignInAnalytics(user)
        );
        showToast(`Signed in via Google One Tap as ${user.displayName || user.email}`);
      },
      (status) => setOneTapStatus(status)
    );

    return () => unsubscribe();
  }, [showToast, refreshSignInAnalytics]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn(firebaseUser?.email);
      setFirebaseUser(res.user);
      setAccessToken(res.accessToken);
      setPreviewPortalMode(false);
      await recordUserSignIn(res.user, 'google_popup', true);
      await refreshSignInAnalytics(res.user);
      showToast(`Welcome to Box Review, ${res.user.displayName || res.user.email}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setAuthError(message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setFirebaseUser(null);
    setAccessToken(null);
    setEmails([]);
    setSheetDb(null);
    setSignInSummary(null);
    setMySignInProfile(null);
    setPreviewPortalMode(false);
    showToast('Signed out cleanly.');
  };

  const loadEmails = useCallback(
    async (folder: MailFolderId, query: string, pageToken?: string, append = false) => {
      if (!accessToken) return;
      if (append) {
        setMailLoadingMore(true);
      } else {
        setMailLoading(true);
      }
      setMailError(null);

      try {
        const customFolder = sheetDb?.customFolders.find((f) => f.id === folder);
        const res = await fetchMessages(
          accessToken,
          folder,
          query,
          customFolder?.query || '',
          25,
          pageToken
        );
        setEmails((prev) => (append ? [...prev, ...res.messages] : res.messages));
        if (folder === 'INBOX' && !query.trim() && !append) {
          setInboxMessages(res.messages);
        }
        setNextPageToken(res.nextPageToken);
      } catch (err: unknown) {
        if (!handleSessionError(err)) {
          setMailError(err instanceof Error ? err.message : 'Failed to load emails.');
        }
      } finally {
        setMailLoading(false);
        setMailLoadingMore(false);
      }
    },
    [accessToken, sheetDb?.customFolders, handleSessionError]
  );

  const loadCounts = useCallback(async () => {
    if (!accessToken) return;
    try {
      const counts = await fetchFolderCounts(accessToken);
      setFolderCounts(counts);
    } catch (err: unknown) {
      handleSessionError(err);
    }
  }, [accessToken, handleSessionError]);

  const initSheetsDatabase = useCallback(async () => {
    if (!accessToken || !firebaseUser) return;
    setSheetLoading(true);
    try {
      const db = await initOrFindDatabaseSheet(accessToken, firebaseUser.uid);
      setSheetDb(db);
      if (db.preferences.theme === 'dark' || db.preferences.theme === 'light') {
        setTheme(db.preferences.theme);
      }
      if (db.preferences.defaultView) {
        const preferred = db.preferences.defaultView;
        setActiveView((prev) => (prev === 'privacy' || prev === 'terms' ? prev : preferred));
      }
    } catch (err: unknown) {
      if (!handleSessionError(err)) {
        showToast(
          err instanceof Error ? err.message : 'Could not initialize Google Sheets database.',
          'error'
        );
      }
    } finally {
      setSheetLoading(false);
    }
  }, [accessToken, firebaseUser, handleSessionError, showToast]);

  // Initial load once user + access token are ready
  useEffect(() => {
    if (accessToken && firebaseUser) {
      loadEmails('INBOX', '');
      loadCounts();
      initSheetsDatabase();
    }
  }, [accessToken, firebaseUser, loadEmails, loadCounts, initSheetsDatabase]);

  // Live background Inbox polling every 30 seconds to catch newly arrived mail
  useEffect(() => {
    if (!accessToken || !firebaseUser) return;

    const pollInbox = async () => {
      try {
        const res = await fetchMessages(accessToken, 'INBOX', '', '', 25);
        setInboxMessages(res.messages);
        if (activeFolder === 'INBOX' && !searchQuery.trim()) {
          setEmails(res.messages);
        }
        const counts = await fetchFolderCounts(accessToken);
        setFolderCounts(counts);
      } catch (err: unknown) {
        handleSessionError(err);
      }
    };

    const timer = setInterval(pollInbox, 30000);
    return () => clearInterval(timer);
  }, [accessToken, firebaseUser, activeFolder, searchQuery, handleSessionError]);

  // Auto-sync newly arrived Inbox emails into the client's personal Google Sheet when opted in
  useEffect(() => {
    if (!accessToken || !sheetDb || !sheetDb.preferences.autoSyncInbox || syncingInbox) return;
    if (inboxMessages.length === 0) return;

    const loggedIds = new Set(sheetDb.mailLogs.map((l) => l.messageId));
    const hasUnsynced = inboxMessages.some((m) => !loggedIds.has(m.id));
    if (!hasUnsynced) return;

    let cancelled = false;
    const runAutoSync = async () => {
      setSyncingInbox(true);
      try {
        const { updatedLogs, newCount } = await syncIncomingInboxToSheet(
          accessToken,
          sheetDb.spreadsheetId,
          sheetDb.mailLogs,
          inboxMessages
        );
        if (!cancelled && newCount > 0) {
          setSheetDb((prev) =>
            prev
              ? { ...prev, mailLogs: updatedLogs, lastSyncedAt: new Date().toISOString() }
              : prev
          );
          showToast(`Auto-synced ${newCount} new inbox email(s) to your Google Sheet.`);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          handleSessionError(err);
        }
      } finally {
        if (!cancelled) {
          setSyncingInbox(false);
        }
      }
    };

    runAutoSync();
    return () => {
      cancelled = true;
    };
  }, [accessToken, sheetDb, inboxMessages, syncingInbox, handleSessionError, showToast]);

  const handleSelectFolder = (folder: MailFolderId) => {
    setActiveFolder(folder);
    loadEmails(folder, searchQuery);
  };

  const handleMarkReadUnread = async (ids: string[], markRead: boolean) => {
    if (!accessToken || ids.length === 0) return;
    try {
      await modifyMessageLabels(
        accessToken,
        ids,
        markRead ? [] : ['UNREAD'],
        markRead ? ['UNREAD'] : []
      );
      setEmails((prev) =>
        prev.map((m) => (ids.includes(m.id) ? { ...m, isUnread: !markRead } : m))
      );
      loadCounts();
    } catch (err: unknown) {
      if (!handleSessionError(err)) {
        showToast(err instanceof Error ? err.message : 'Failed to update read status.', 'error');
      }
    }
  };

  const handleToggleStar = async (email: EmailMessage) => {
    if (!accessToken) return;
    const nextStarred = !email.isStarred;
    try {
      await modifyMessageLabels(
        accessToken,
        [email.id],
        nextStarred ? ['STARRED'] : [],
        nextStarred ? [] : ['STARRED']
      );
      setEmails((prev) =>
        prev.map((m) => (m.id === email.id ? { ...m, isStarred: nextStarred } : m))
      );
      loadCounts();
    } catch (err: unknown) {
      if (!handleSessionError(err)) {
        showToast(err instanceof Error ? err.message : 'Failed to update star.', 'error');
      }
    }
  };

  // Explicit Confirmation Handlers for Mutating / Destructive Actions
  const handleRequestArchive = (targets: EmailMessage[]) => {
    if (!accessToken || targets.length === 0) return;
    setConfirmState({
      isOpen: true,
      title: `Archive ${targets.length} message(s)?`,
      description:
        'Archiving removes these messages from your Inbox while keeping them searchable in Archive.',
      confirmLabel: 'Archive',
      affectedItems: targets.map((t) => `${t.fromName}: ${t.subject}`),
      onConfirm: async () => {
        try {
          await modifyMessageLabels(
            accessToken,
            targets.map((t) => t.id),
            [],
            ['INBOX']
          );
          const ids = new Set(targets.map((t) => t.id));
          setEmails((prev) => prev.filter((m) => !ids.has(m.id)));
          loadCounts();
          showToast(`Archived ${targets.length} message(s).`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to archive.', 'error');
          }
        }
      },
    });
  };

  const handleRequestTrash = (targets: EmailMessage[]) => {
    if (!accessToken || targets.length === 0) return;
    setConfirmState({
      isOpen: true,
      title: `Move ${targets.length} message(s) to Trash?`,
      description:
        'This will move the selected email(s) to your Gmail Trash folder. You can restore them from Trash if needed.',
      confirmLabel: 'Move to Trash',
      destructive: true,
      affectedItems: targets.map((t) => `${t.fromName}: ${t.subject}`),
      onConfirm: async () => {
        try {
          await trashMessages(
            accessToken,
            targets.map((t) => t.id)
          );
          const ids = new Set(targets.map((t) => t.id));
          setEmails((prev) => prev.filter((m) => !ids.has(m.id)));
          loadCounts();
          showToast(`Moved ${targets.length} message(s) to Trash.`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to trash messages.', 'error');
          }
        }
      },
    });
  };

  const handleRequestSendEmail = (draft: ComposeDraftInput) => {
    if (!accessToken) return;
    setConfirmState({
      isOpen: true,
      title: 'Send email from your account?',
      description: `This will send your email directly via Gmail to ${draft.to}.`,
      confirmLabel: 'Send Email',
      affectedItems: [`To: ${draft.to}`, `Subject: ${draft.subject}`],
      onConfirm: async () => {
        try {
          await sendEmail(accessToken, draft);
          setComposeOpen(false);
          showToast('Email sent successfully.');
          if (activeFolder === 'SENT') {
            loadEmails('SENT', searchQuery);
          }
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to send email.', 'error');
          }
        }
      },
    });
  };

  const handleRequestSaveDraft = (draft: ComposeDraftInput) => {
    if (!accessToken) return;
    setConfirmState({
      isOpen: true,
      title: 'Save message as Gmail Draft?',
      description: `Save "${draft.subject}" to your Gmail Drafts folder.`,
      confirmLabel: 'Save Draft',
      onConfirm: async () => {
        try {
          await saveDraft(accessToken, draft);
          setComposeOpen(false);
          loadCounts();
          showToast('Draft saved to Gmail.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to save draft.', 'error');
          }
        }
      },
    });
  };

  const handleRequestSaveEmailToSheet = (email: EmailMessage) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: 'Save email to Google Sheets?',
      description: `Write this email's metadata and snippet into the Mail_Log tab of "${sheetDb.spreadsheetTitle}".`,
      confirmLabel: 'Save to Sheet',
      affectedItems: [`${email.fromName} — ${email.subject}`],
      onConfirm: async () => {
        try {
          const entry = emailToSheetLog(email, String(activeFolder));
          const updated = [
            entry,
            ...sheetDb.mailLogs.filter((l) => l.messageId !== email.id),
          ];
          await saveMailLogsToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) => (prev ? { ...prev, mailLogs: updated, lastSyncedAt: new Date().toISOString() } : prev));
          showToast('Saved email record to Google Sheets.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to write to Google Sheet.', 'error');
          }
        }
      },
    });
  };

  const handleRequestSyncInbox = () => {
    const targetList = inboxMessages.length > 0 ? inboxMessages : emails;
    if (!accessToken || !sheetDb || targetList.length === 0) return;
    setConfirmState({
      isOpen: true,
      title: `Sync ${targetList.length} inbox emails to your Google Sheet?`,
      description: `This will update the Mail_Log tab of your personal spreadsheet "${sheetDb.spreadsheetTitle}" with incoming inbox messages.`,
      confirmLabel: 'Sync to My Sheet',
      affectedItems: targetList.slice(0, 5).map((e) => `${e.fromName}: ${e.subject}`),
      onConfirm: async () => {
        setSyncingInbox(true);
        try {
          const { updatedLogs, newCount } = await syncIncomingInboxToSheet(
            accessToken,
            sheetDb.spreadsheetId,
            sheetDb.mailLogs,
            targetList
          );
          setSheetDb((prev) =>
            prev ? { ...prev, mailLogs: updatedLogs, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast(
            newCount > 0
              ? `Synced ${newCount} new inbox email(s) to your Google Sheet.`
              : 'Your Google Sheet Mail_Log is already up to date.'
          );
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to sync inbox.', 'error');
          }
        } finally {
          setSyncingInbox(false);
        }
      },
    });
  };

  const handleRequestToggleAutoSync = (enable: boolean) => {
    if (!accessToken || !sheetDb) return;
    const nextPrefs: UserPreferences = {
      ...sheetDb.preferences,
      autoSyncInbox: enable,
    };
    setConfirmState({
      isOpen: true,
      title: enable
        ? 'Enable automatic Inbox sync to your Google Sheet?'
        : 'Pause automatic Inbox sync?',
      description: enable
        ? `When enabled, newly arriving emails in ${firebaseUser?.email || 'your'} Inbox will automatically update the Mail_Log tab of your own Google Sheet "${sheetDb.spreadsheetTitle}".`
        : `Stop automatic Inbox updates to "${sheetDb.spreadsheetTitle}". You can still sync manually anytime.`,
      confirmLabel: enable ? 'Enable Auto-Sync' : 'Turn Off Auto-Sync',
      onConfirm: async () => {
        try {
          await savePreferencesToSheet(accessToken, sheetDb.spreadsheetId, nextPrefs);
          let nextLogs = sheetDb.mailLogs;
          if (enable && inboxMessages.length > 0) {
            const { updatedLogs } = await syncIncomingInboxToSheet(
              accessToken,
              sheetDb.spreadsheetId,
              sheetDb.mailLogs,
              inboxMessages
            );
            nextLogs = updatedLogs;
          }
          setSheetDb((prev) =>
            prev
              ? {
                  ...prev,
                  preferences: nextPrefs,
                  mailLogs: nextLogs,
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast(
            enable
              ? 'Auto-Sync enabled — incoming Inbox emails will update your Google Sheet.'
              : 'Auto-Sync paused.'
          );
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to update Auto-Sync.', 'error');
          }
        }
      },
    });
  };

  const handleRequestCreateFolder = (name: string, query: string, color: string) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Create folder "${name}" in Google Sheet?`,
      description: `Add custom folder "${name}" (filter: ${query}) to your Custom_Folders tab in "${sheetDb.spreadsheetTitle}".`,
      confirmLabel: 'Create Folder',
      onConfirm: async () => {
        try {
          const nextFolder: CustomFolder = {
            id: `fld_${Date.now()}`,
            name,
            color,
            query,
            createdAt: new Date().toISOString(),
          };
          const updated = [...sheetDb.customFolders, nextFolder];
          await saveCustomFoldersToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, customFolders: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast(`Created folder "${name}".`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to create folder.', 'error');
          }
        }
      },
    });
  };

  const handleRequestDeleteFolder = (folder: CustomFolder) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete folder "${folder.name}"?`,
      description:
        'This removes the custom folder definition from your Google Sheet (your underlying Gmail messages will not be deleted).',
      confirmLabel: 'Delete Folder',
      destructive: true,
      onConfirm: async () => {
        try {
          const updated = sheetDb.customFolders.filter((f) => f.id !== folder.id);
          await saveCustomFoldersToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, customFolders: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          if (activeFolder === folder.id) {
            handleSelectFolder('INBOX');
          }
          showToast(`Removed folder "${folder.name}".`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to delete folder.', 'error');
          }
        }
      },
    });
  };

  const handleRequestAddContact = (contact: Omit<SheetContact, 'id' | 'updatedAt'>) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Save contact "${contact.name}" to Google Sheet?`,
      description: `Append ${contact.name} (${contact.email}) to the Contacts tab of "${sheetDb.spreadsheetTitle}".`,
      confirmLabel: 'Save Contact',
      onConfirm: async () => {
        try {
          const entry: SheetContact = {
            ...contact,
            id: `cnt_${Date.now()}`,
            updatedAt: new Date().toISOString(),
          };
          const updated = [entry, ...sheetDb.contacts];
          await saveContactsToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, contacts: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast(`Added ${contact.name} to Contacts.`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to add contact.', 'error');
          }
        }
      },
    });
  };

  const handleRequestDeleteContact = (contact: SheetContact) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete contact "${contact.name}"?`,
      description: `Remove ${contact.name} (${contact.email}) from your Google Sheet Contacts tab.`,
      confirmLabel: 'Delete Contact',
      destructive: true,
      onConfirm: async () => {
        try {
          const updated = sheetDb.contacts.filter((c) => c.id !== contact.id);
          await saveContactsToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, contacts: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast(`Deleted contact ${contact.name}.`);
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to delete contact.', 'error');
          }
        }
      },
    });
  };

  const handleRequestAddNote = (title: string, content: string) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Save note "${title}" to Google Sheet?`,
      description: `Write this note into the Notes_Tasks tab of "${sheetDb.spreadsheetTitle}".`,
      confirmLabel: 'Save Note',
      onConfirm: async () => {
        try {
          const entry: SheetNote = {
            id: `note_${Date.now()}`,
            title,
            content,
            status: 'Active',
            updatedAt: new Date().toISOString(),
          };
          const updated = [entry, ...sheetDb.notes];
          await saveNotesToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, notes: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast('Note saved to Google Sheets.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to save note.', 'error');
          }
        }
      },
    });
  };

  const handleRequestToggleNote = (note: SheetNote) => {
    if (!accessToken || !sheetDb) return;
    const nextStatus: 'Active' | 'Done' = note.status === 'Done' ? 'Active' : 'Done';
    setConfirmState({
      isOpen: true,
      title: `Mark note as ${nextStatus}?`,
      description: `Update "${note.title}" status to ${nextStatus} in your Google Sheet.`,
      confirmLabel: 'Update Note',
      onConfirm: async () => {
        try {
          const updated = sheetDb.notes.map((n) =>
            n.id === note.id ? { ...n, status: nextStatus, updatedAt: new Date().toISOString() } : n
          );
          await saveNotesToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, notes: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast('Updated note in Google Sheets.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to update note.', 'error');
          }
        }
      },
    });
  };

  const handleRequestDeleteNote = (note: SheetNote) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete note "${note.title}"?`,
      description: 'Remove this note permanently from your Notes_Tasks Google Sheet tab.',
      confirmLabel: 'Delete Note',
      destructive: true,
      onConfirm: async () => {
        try {
          const updated = sheetDb.notes.filter((n) => n.id !== note.id);
          await saveNotesToSheet(accessToken, sheetDb.spreadsheetId, updated);
          setSheetDb((prev) =>
            prev ? { ...prev, notes: updated, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast('Note deleted from Google Sheets.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to delete note.', 'error');
          }
        }
      },
    });
  };

  const handleRequestSavePrefs = (prefs: UserPreferences) => {
    if (!accessToken || !sheetDb) return;
    setConfirmState({
      isOpen: true,
      title: 'Save preferences to Google Sheet?',
      description: `Update your Box Review preferences (density, theme, signature, default view) in "${sheetDb.spreadsheetTitle}".`,
      confirmLabel: 'Save Preferences',
      onConfirm: async () => {
        try {
          await savePreferencesToSheet(accessToken, sheetDb.spreadsheetId, prefs);
          setTheme(prefs.theme);
          setSheetDb((prev) =>
            prev ? { ...prev, preferences: prefs, lastSyncedAt: new Date().toISOString() } : prev
          );
          showToast('Preferences saved to Google Sheets.');
        } catch (err: unknown) {
          if (!handleSessionError(err)) {
            showToast(err instanceof Error ? err.message : 'Failed to save preferences.', 'error');
          }
        }
      },
    });
  };

  const handleConnectCustomSheet = async (sheetIdOrUrl: string) => {
    if (!accessToken || !firebaseUser) return;
    setSheetLoading(true);
    try {
      const db = await connectCustomSpreadsheet(accessToken, firebaseUser.uid, sheetIdOrUrl);
      setSheetDb(db);
      showToast(`Connected to spreadsheet "${db.spreadsheetTitle}".`);
    } catch (err: unknown) {
      if (!handleSessionError(err)) {
        showToast(
          err instanceof Error ? err.message : 'Failed to connect spreadsheet.',
          'error'
        );
      }
    } finally {
      setSheetLoading(false);
    }
  };

  const handleDownloadAttachment = async (messageId: string, att: EmailAttachment) => {
    if (!accessToken) return;
    try {
      const url = await fetchAttachmentBlobUrl(accessToken, messageId, att.attachmentId, att.mimeType);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err: unknown) {
      if (!handleSessionError(err)) {
        showToast(err instanceof Error ? err.message : 'Failed to download attachment.', 'error');
      }
    }
  };

  const isFullyAuthenticated = Boolean(firebaseUser && accessToken);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-16 sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView(isFullyAuthenticated ? 'portal' : 'mail')}
          className="inline-flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold tracking-tight text-[#6001D2] dark:text-purple-400 font-display whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/aistudio/images_8fb266c6.jpg"
            alt="Box Review logo"
            className="h-8 w-8 rounded-lg object-cover bg-white border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <span>Box Review</span>
        </button>

        {/* Zone 2: Single-line Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
          {(
            [
              { id: 'portal', label: 'Portal' },
              { id: 'mail', label: 'Mail' },
              { id: 'sheets', label: 'Sheets DB' },
              { id: 'contacts', label: 'Contacts' },
              ...(isOwnerAdmin(firebaseUser)
                ? [
                    {
                      id: 'signins' as const,
                      label: signInSummary ? `Sign-Ins (${signInSummary.totalUsers})` : 'Sign-Ins',
                    },
                  ]
                : []),
            ] as const
          ).map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!isFullyAuthenticated && item.id === 'portal') {
                    setPreviewPortalMode(true);
                  }
                  setActiveView(item.id);
                  if (item.id === 'signins') {
                    void refreshSignInAnalytics(firebaseUser);
                  }
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#6001D2] text-[#6001D2] dark:border-purple-400 dark:text-purple-300'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Account Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {isFullyAuthenticated && firebaseUser ? (
            <div className="flex items-center gap-2.5">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-[#6001D2] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {(firebaseUser.displayName || firebaseUser.email || 'Y')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[140px] truncate">
                {firebaseUser.displayName || firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            />
          )}
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden flex items-center justify-around border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-semibold overflow-x-auto">
        {(
          [
            { id: 'portal', label: 'Portal' },
            { id: 'mail', label: 'Mail' },
            { id: 'sheets', label: 'Sheets DB' },
            { id: 'contacts', label: 'Contacts' },
            ...(isOwnerAdmin(firebaseUser)
              ? [
                  {
                    id: 'signins' as const,
                    label: signInSummary ? `Sign-Ins (${signInSummary.totalUsers})` : 'Sign-Ins',
                  },
                ]
              : []),
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (!isFullyAuthenticated && item.id === 'portal') {
                setPreviewPortalMode(true);
              }
              setActiveView(item.id);
              if (item.id === 'signins') {
                void refreshSignInAnalytics(firebaseUser);
              }
            }}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap ${
              activeView === item.id
                ? 'bg-[#6001D2]/10 text-[#6001D2] dark:text-purple-300'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      {activeView === 'privacy' || activeView === 'terms' ? (
        <LegalPagesView
          page={activeView}
          onBack={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', '/');
            }
            setActiveView(isFullyAuthenticated ? 'mail' : 'portal');
            setPreviewPortalMode(true);
          }}
          onSwitchPage={(p) => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', `/?page=${p}`);
            }
            setActiveView(p);
          }}
        />
      ) : !authResolved ? (
        <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-500">
          Initializing Box Review session...
        </div>
      ) : !isFullyAuthenticated && (activeView !== 'portal' && !previewPortalMode) ? (
        <AuthGate
          firebaseUser={firebaseUser}
          isSigningIn={isSigningIn}
          oneTapStatus={oneTapStatus}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchAccount={handleLogout}
          onBrowsePortal={() => {
            setPreviewPortalMode(true);
            setActiveView('portal');
          }}
          onOpenLegal={openLegalPage}
        />
      ) : activeView === 'portal' ? (
        <PortalHome
          isAuthenticated={isFullyAuthenticated}
          userName={firebaseUser?.displayName || firebaseUser?.email || 'Guest'}
          emails={emails}
          folderCounts={folderCounts}
          onOpenMail={() => {
            setPreviewPortalMode(false);
            setActiveView('mail');
          }}
          onSearchMail={(q) => {
            setSearchQuery(q);
            setActiveView('mail');
            loadEmails(activeFolder, q);
          }}
          onSignIn={handleGoogleSignIn}
          onOpenLegal={openLegalPage}
        />
      ) : activeView === 'sheets' || activeView === 'contacts' ? (
        <SheetsDbView
          key={activeView}
          sheetDb={sheetDb}
          loading={sheetLoading}
          emails={emails}
          initialTab={activeView === 'contacts' ? 'contacts' : 'mail_log'}
          onRefresh={() => {
            if (accessToken && sheetDb) {
              setSheetLoading(true);
              loadDatabaseState(accessToken, sheetDb.spreadsheetId)
                .then((db) => setSheetDb(db))
                .catch((err) => {
                  if (!handleSessionError(err)) {
                    showToast('Failed to reload Google Sheet.', 'error');
                  }
                })
                .finally(() => setSheetLoading(false));
            }
          }}
          onConnectSheet={handleConnectCustomSheet}
          onRequestSyncInbox={handleRequestSyncInbox}
          onRequestAddContact={handleRequestAddContact}
          onRequestDeleteContact={handleRequestDeleteContact}
          onRequestAddNote={handleRequestAddNote}
          onRequestToggleNote={handleRequestToggleNote}
          onRequestDeleteNote={handleRequestDeleteNote}
          onRequestDeleteFolder={handleRequestDeleteFolder}
          onRequestSavePrefs={handleRequestSavePrefs}
          onComposeTo={(email) => {
            setComposeInitial({ to: email });
            setComposeOpen(true);
          }}
        />
      ) : activeView === 'signins' ? (
        <SignInAnalyticsView
          isAdmin={isOwnerAdmin(firebaseUser)}
          loading={signInLoading}
          error={signInError}
          summary={signInSummary}
          myProfile={mySignInProfile}
          onRefresh={() => void refreshSignInAnalytics(firebaseUser)}
        />
      ) : (
        <MailWorkspace
          emails={emails}
          loading={mailLoading}
          loadingMore={mailLoadingMore}
          hasMore={Boolean(nextPageToken)}
          error={mailError}
          activeFolder={activeFolder}
          searchQuery={searchQuery}
          folderCounts={folderCounts}
          sheetDb={sheetDb}
          onSelectFolder={handleSelectFolder}
          onSearchChange={setSearchQuery}
          onSearchSubmit={() => loadEmails(activeFolder, searchQuery)}
          onRefresh={() => {
            loadEmails(activeFolder, searchQuery);
            loadCounts();
          }}
          onLoadMore={() => {
            if (nextPageToken) {
              loadEmails(activeFolder, searchQuery, nextPageToken, true);
            }
          }}
          onCompose={(initial) => {
            setComposeInitial(initial);
            setComposeOpen(true);
          }}
          onMarkReadUnread={handleMarkReadUnread}
          onToggleStar={handleToggleStar}
          onRequestArchive={handleRequestArchive}
          onRequestTrash={handleRequestTrash}
          onRequestSaveEmailToSheet={handleRequestSaveEmailToSheet}
          onRequestCreateFolder={handleRequestCreateFolder}
          onRequestQuickNote={handleRequestAddNote}
          onDownloadAttachment={handleDownloadAttachment}
          onOpenSheetsDb={() => setActiveView('sheets')}
          autoSyncEnabled={Boolean(sheetDb?.preferences.autoSyncInbox)}
          syncingInbox={syncingInbox}
          unsyncedInboxCount={(() => {
            if (!sheetDb) return 0;
            const logged = new Set(sheetDb.mailLogs.map((l) => l.messageId));
            return inboxMessages.filter((m) => !logged.has(m.id)).length;
          })()}
          onRequestToggleAutoSync={handleRequestToggleAutoSync}
          onRequestSyncInboxNow={handleRequestSyncInbox}
        />
      )}

      {/* Compose Email Modal */}
      <ComposeModal
        isOpen={composeOpen}
        initialValues={composeInitial}
        signature={sheetDb?.preferences.signature || 'Sent from Box Review Mail'}
        contacts={sheetDb?.contacts || []}
        onClose={() => setComposeOpen(false)}
        onRequestSend={handleRequestSendEmail}
        onRequestSaveDraft={handleRequestSaveDraft}
      />

      {/* Mandatory Explicit Confirmation Dialog */}
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(CLOSED_CONFIRM)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-2.5 text-xs font-semibold shadow-lg border ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 text-white border-slate-700 dark:bg-white dark:text-slate-900 dark:border-slate-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
