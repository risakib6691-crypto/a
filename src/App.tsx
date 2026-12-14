import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, Moon, Sun } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthGate } from './components/AuthGate';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GmailInboxView } from './components/GmailInboxView';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LegalPagesView } from './components/LegalPagesView';
import { ReferralsView } from './components/ReferralsView';
import { SignInAnalyticsView } from './components/SignInAnalyticsView';
import { TasksView } from './components/TasksView';
import { WalletView } from './components/WalletView';
import { WorkspaceDbView } from './components/WorkspaceDbView';
import {
  clearGmailAccessToken,
  connectGmailInbox,
  getGmailAccessToken,
  googleSignIn,
  initAuth,
  initGoogleOneTap,
  logout,
} from './lib/googleAuth';
import {
  detectLiveIpGeo,
  formatCurrency,
  formatCurrencyShort,
} from './lib/ipTrackingService';
import {
  checkAdminAccess,
  ensureUserSignInRecorded,
  fetchMySignInProfile,
  fetchOwnerSignInAnalytics,
  recordUserSignIn,
} from './lib/signInTracker';
import { ParsedTaskCodeItem } from './lib/taskCodeParser';
import {
  createWebsiteTask,
  createWebsiteTasksBulk,
  deleteWebsiteTask,
  ensureAndLoadWallet,
  loadActiveTasks,
  loadAllSubmissionsAdmin,
  loadAllTasksAdmin,
  loadAllWalletsAdmin,
  loadAllWithdrawalsAdmin,
  loadUserSubmissions,
  loadUserWalletTransactions,
  loadUserWithdrawals,
  processWithdrawalAdmin,
  requestWithdrawal,
  reviewTaskSubmission,
  seedStarterWebsiteTasks,
  submitWebsiteTask,
  toggleTaskStatus,
  updateWebsiteTask,
} from './lib/taskWalletService';
import {
  captureReferralCodeFromUrl,
  clearStoredPendingReferralCode,
  creditPendingReferralAdmin,
  getStoredPendingReferralCode,
  isFirestorePermissionError,
  loadAllReferralsAdmin,
  loadUserReferralData,
  redeemReferralCode,
  REFERRAL_REWARD_USDT,
} from './lib/referralService';
import {
  addContactInDb,
  addNoteInDb,
  createCustomFolderInDb,
  deleteContactFromDb,
  deleteCustomFolderFromDb,
  deleteNoteFromDb,
  loadWorkspaceDb,
  saveMailLogToDb,
  savePreferencesToDb,
  toggleNoteInDb,
} from './lib/workspaceDbService';
import {
  AppView,
  ConfirmDialogState,
  CurrencyCode,
  CustomFolder,
  GmailMessageDetail,
  ReferralCodeIndex,
  ReferralProfile,
  ReferralRecord,
  SignInAnalyticsSummary,
  TaskSubmission,
  UserPreferences,
  UserSignInProfile,
  WalletAccount,
  WalletTransaction,
  WebsiteTask,
  WithdrawMethod,
  WithdrawRequest,
  WorkspaceContact,
  WorkspaceDatabaseState,
  WorkspaceNote,
} from './types';

const CLOSED_CONFIRM: ConfirmDialogState = {
  isOpen: false,
  title: '',
  description: '',
  confirmLabel: 'Confirm',
  onConfirm: () => {},
};

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [oneTapStatus, setOneTapStatus] = useState<'idle' | 'ready' | 'dismissed' | 'unavailable'>(
    'idle'
  );

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const page = params.get('page');
      const path = window.location.pathname.toLowerCase();
      if (params.has('admin') || page === 'admin' || path === '/admin') return 'admin';
      if (page === 'privacy' || path === '/privacy') return 'privacy';
      if (page === 'terms' || path === '/terms') return 'terms';
    }
    return 'tasks';
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Firestore Workspace DB state
  const [workspaceDb, setWorkspaceDb] = useState<WorkspaceDatabaseState | null>(null);
  const [dbLoading, setDbLoading] = useState(false);

  // Firestore Sign-In Analytics state
  const [signInSummary, setSignInSummary] = useState<SignInAnalyticsSummary | null>(null);
  const [mySignInProfile, setMySignInProfile] = useState<UserSignInProfile | null>(null);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // Tasks & Wallet state
  const [tasks, setTasks] = useState<WebsiteTask[]>([]);
  const [mySubmissions, setMySubmissions] = useState<TaskSubmission[]>([]);
  const [adminSubmissions, setAdminSubmissions] = useState<TaskSubmission[]>([]);
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [allWallets, setAllWallets] = useState<WalletAccount[]>([]);
  const [myWithdrawals, setMyWithdrawals] = useState<WithdrawRequest[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawRequest[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [taskWalletLoading, setTaskWalletLoading] = useState(false);

  // Referral state
  const [pendingRefCode, setPendingRefCode] = useState<string>(
    () => captureReferralCodeFromUrl() || getStoredPendingReferralCode()
  );
  const [referralProfile, setReferralProfile] = useState<ReferralProfile | null>(null);
  const [referralCodeIndex, setReferralCodeIndex] = useState<ReferralCodeIndex | null>(null);
  const [myReferrals, setMyReferrals] = useState<ReferralRecord[]>([]);
  const [adminReferrals, setAdminReferrals] = useState<ReferralRecord[]>([]);
  const [referralLoading, setReferralLoading] = useState(false);
  const [referralRedeeming, setReferralRedeeming] = useState(false);
  const [referralError, setReferralError] = useState<string | null>(null);

  // Private Gmail Inbox state (strictly in-memory token for signed-in user only)
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(() =>
    getGmailAccessToken()
  );
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [gmailConnectError, setGmailConnectError] = useState<string | null>(null);

  // Confirmation modal
  const [confirmState, setConfirmState] = useState<ConfirmDialogState>(CLOSED_CONFIRM);

  // Background IP country detection (BD -> bKash/Nagad payout options) with USDT currency everywhere
  const currency: CurrencyCode = 'USDT';
  const [isBdCountry, setIsBdCountry] = useState(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3800);
  }, []);

  useEffect(() => {
    let active = true;
    detectLiveIpGeo()
      .then((geo) => {
        if (!active) return;
        setIsBdCountry(geo.countryCode.trim().toUpperCase() === 'BD');
      })
      .catch(() => {
        if (!active) return;
        setIsBdCountry(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const navigateView = useCallback((nextView: AppView) => {
    if (typeof window !== 'undefined') {
      if (nextView === 'admin') {
        window.history.replaceState({}, '', '/?admin');
      } else if (nextView === 'privacy' || nextView === 'terms') {
        window.history.replaceState({}, '', `/?page=${nextView}`);
      } else {
        window.history.replaceState({}, '', '/');
      }
    }
    setActiveView(nextView);
  }, []);

  const openLegalPage = useCallback(
    (page: 'privacy' | 'terms') => {
      navigateView(page);
    },
    [navigateView]
  );

  const refreshSignInAnalytics = useCallback(
    async (user: User | null, adminOverride?: boolean) => {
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
        const adminFlag =
          typeof adminOverride === 'boolean' ? adminOverride : await checkAdminAccess(user);
        if (adminFlag) {
          const summary = await fetchOwnerSignInAnalytics();
          setSignInSummary(summary);
        } else {
          setSignInSummary(null);
        }
      } catch (err: unknown) {
        setSignInError(err instanceof Error ? err.message : 'Failed to load sign-in analytics.');
      } finally {
        setSignInLoading(false);
      }
    },
    []
  );

  const refreshTaskWalletState = useCallback(
    async (user: User | null, adminOverride?: boolean) => {
      if (!user) {
        setTasks([]);
        setMySubmissions([]);
        setAdminSubmissions([]);
        setWallet(null);
        setAllWallets([]);
        setMyWithdrawals([]);
        setAdminWithdrawals([]);
        setWalletTransactions([]);
        return;
      }
      setTaskWalletLoading(true);
      try {
        const adminFlag =
          typeof adminOverride === 'boolean' ? adminOverride : await checkAdminAccess(user);
        const [walletAcc, loadedTasks, userSubs, userWithdraws, userTxs] = await Promise.all([
          ensureAndLoadWallet(user.uid),
          adminFlag ? loadAllTasksAdmin() : loadActiveTasks(),
          loadUserSubmissions(user.uid),
          loadUserWithdrawals(user.uid),
          loadUserWalletTransactions(user.uid),
        ]);
        setWallet(walletAcc);
        setTasks(loadedTasks);
        setMySubmissions(userSubs);
        setMyWithdrawals(userWithdraws);
        setWalletTransactions(userTxs);

        if (adminFlag) {
          const [allSubs, allWithdraws, walletsList] = await Promise.all([
            loadAllSubmissionsAdmin(),
            loadAllWithdrawalsAdmin(),
            loadAllWalletsAdmin(),
          ]);
          setAdminSubmissions(allSubs);
          setAdminWithdrawals(allWithdraws);
          setAllWallets(walletsList);
        } else {
          setAdminSubmissions([]);
          setAdminWithdrawals([]);
          setAllWallets([]);
        }
      } catch (err: unknown) {
        showToast(
          err instanceof Error ? err.message : 'Failed to load tasks and wallet.',
          'error'
        );
      } finally {
        setTaskWalletLoading(false);
      }
    },
    [showToast]
  );

  const refreshReferralState = useCallback(
    async (user: User | null, adminOverride?: boolean) => {
      if (!user) {
        setReferralProfile(null);
        setReferralCodeIndex(null);
        setMyReferrals([]);
        setAdminReferrals([]);
        setReferralError(null);
        return;
      }
      setReferralLoading(true);
      setReferralError(null);
      try {
        const adminFlag =
          typeof adminOverride === 'boolean' ? adminOverride : await checkAdminAccess(user);
        let data = await loadUserReferralData(user);

        // Auto-apply captured ?ref=CODE once after sign-in if account has not redeemed one yet
        const captured = captureReferralCodeFromUrl() || getStoredPendingReferralCode();
        if (
          captured &&
          !data.profile.referredByUid &&
          captured !== data.profile.code
        ) {
          try {
            await redeemReferralCode({ user, rawCode: captured });
            setPendingRefCode('');
            data = await loadUserReferralData(user);
            showToast(
              `Referral code ${captured} applied! Referrer earned ${formatCurrency(
                REFERRAL_REWARD_USDT,
                currency
              )}.`
            );
          } catch (redeemErr: unknown) {
            if (isFirestorePermissionError(redeemErr)) {
              setReferralError(
                'Referral activation requires publishing the updated firestore.rules in Firebase Console by the project owner.'
              );
            } else {
              // Invalid or self-referral code from URL: clear stale storage
              clearStoredPendingReferralCode();
              setPendingRefCode('');
            }
          }
        } else if (data.profile.referredByUid && captured) {
          clearStoredPendingReferralCode();
          setPendingRefCode('');
        }

        setReferralProfile(data.profile);
        setReferralCodeIndex(data.codeIndex);
        setMyReferrals(data.myReferrals);

        if (adminFlag) {
          const allRefs = await loadAllReferralsAdmin();
          setAdminReferrals(allRefs);
        } else {
          setAdminReferrals([]);
        }
      } catch (err: unknown) {
        if (isFirestorePermissionError(err)) {
          setReferralError(
            'Referral program database rules have not been deployed yet or permission was denied.'
          );
        } else {
          setReferralError(
            err instanceof Error ? err.message : 'Failed to load referral data.'
          );
        }
      } finally {
        setReferralLoading(false);
      }
    },
    [currency, showToast]
  );

  const syncSignedInUser = useCallback(
    async (user: User) => {
      setAdminChecking(true);
      try {
        const adminFlag = await checkAdminAccess(user);
        setIsAdmin(adminFlag);
        await ensureUserSignInRecorded(user);
        await Promise.all([
          refreshSignInAnalytics(user, adminFlag),
          refreshTaskWalletState(user, adminFlag),
          refreshReferralState(user, adminFlag),
        ]);
      } finally {
        setAdminChecking(false);
      }
    },
    [refreshReferralState, refreshSignInAnalytics, refreshTaskWalletState]
  );

  // Auth listener + Google One Tap initialization
  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setFirebaseUser(user);
        setAuthResolved(true);
        setAuthError(null);
        void syncSignedInUser(user);
      },
      () => {
        setFirebaseUser(null);
        setIsAdmin(false);
        setAdminChecking(false);
        setWorkspaceDb(null);
        setSignInSummary(null);
        setMySignInProfile(null);
        setTasks([]);
        setMySubmissions([]);
        setAdminSubmissions([]);
        setWallet(null);
        setAllWallets([]);
        setMyWithdrawals([]);
        setAdminWithdrawals([]);
        setWalletTransactions([]);
        setReferralProfile(null);
        setReferralCodeIndex(null);
        setMyReferrals([]);
        setAdminReferrals([]);
        setReferralError(null);
        setGmailAccessToken(null);
        setGmailConnectError(null);
        clearGmailAccessToken();
        setAuthResolved(true);
      }
    );

    initGoogleOneTap(
      (user) => {
        setFirebaseUser(user);
        void recordUserSignIn(user, 'google_one_tap', true).then(() => syncSignedInUser(user));
        showToast(`Signed in via Google One Tap as ${user.displayName || user.email}`);
      },
      (status) => setOneTapStatus(status)
    );

    return () => unsubscribe();
  }, [showToast, syncSignedInUser]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const user = await googleSignIn(firebaseUser?.email);
      setFirebaseUser(user);
      setGmailAccessToken(getGmailAccessToken());
      await recordUserSignIn(user, 'google_popup', true);
      await syncSignedInUser(user);
      showToast(`Welcome to Box Review, ${user.displayName || user.email}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setAuthError(message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    setGmailConnectError(null);
    try {
      const result = await connectGmailInbox(firebaseUser?.email);
      setFirebaseUser(result.user);
      setGmailAccessToken(result.accessToken);
      showToast('Gmail inbox connected privately for your account.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gmail permission was cancelled or failed.';
      setGmailConnectError(message);
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleDisconnectGmail = () => {
    clearGmailAccessToken();
    setGmailAccessToken(null);
    setGmailConnectError(null);
    showToast('Disconnected Gmail inbox session.');
  };

  const handleSwitchAccount = async () => {
    await logout();
    setFirebaseUser(null);
    setIsAdmin(false);
    setGmailAccessToken(null);
    await handleGoogleSignIn();
  };

  const handleLogout = async () => {
    await logout();
    setFirebaseUser(null);
    setIsAdmin(false);
    setAdminChecking(false);
    setWorkspaceDb(null);
    setSignInSummary(null);
    setMySignInProfile(null);
    setTasks([]);
    setMySubmissions([]);
    setAdminSubmissions([]);
    setWallet(null);
    setAllWallets([]);
    setMyWithdrawals([]);
    setAdminWithdrawals([]);
    setWalletTransactions([]);
    setReferralProfile(null);
    setReferralCodeIndex(null);
    setMyReferrals([]);
    setAdminReferrals([]);
    setReferralError(null);
    setGmailAccessToken(null);
    setGmailConnectError(null);
    navigateView('tasks');
    showToast('Signed out cleanly.');
  };

  const initWorkspaceDatabase = useCallback(async () => {
    if (!firebaseUser) return;
    setDbLoading(true);
    try {
      const db = await loadWorkspaceDb(firebaseUser.uid);
      setWorkspaceDb(db);
      if (db.preferences.theme === 'dark' || db.preferences.theme === 'light') {
        setTheme(db.preferences.theme);
      }
      if (db.preferences.defaultView) {
        const preferred = db.preferences.defaultView;
        setActiveView((prev) =>
          prev === 'privacy' || prev === 'terms' || prev === 'admin' ? prev : preferred
        );
      }
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Could not load workspace database.',
        'error'
      );
    } finally {
      setDbLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    if (firebaseUser) {
      void initWorkspaceDatabase();
    }
  }, [firebaseUser, initWorkspaceDatabase]);

  // Explicit Confirmation Handlers for Mutating / Destructive Operations
  const handleRequestCreateFolder = (name: string, query: string, color: string) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Create folder "${name}"?`,
      description: `Add custom folder "${name}" to your private workspace.`,
      confirmLabel: 'Create Folder',
      onConfirm: async () => {
        try {
          const nextFolder = await createCustomFolderInDb(firebaseUser.uid, name, query, color);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  customFolders: [...prev.customFolders, nextFolder],
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast(`Created folder "${name}".`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to create folder.', 'error');
        }
      },
    });
  };

  const handleRequestDeleteFolder = (folder: CustomFolder) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete folder "${folder.name}"?`,
      description: 'This removes the custom folder from your private workspace.',
      confirmLabel: 'Delete Folder',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteCustomFolderFromDb(firebaseUser.uid, folder.id);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  customFolders: prev.customFolders.filter((f) => f.id !== folder.id),
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast(`Removed folder "${folder.name}".`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to delete folder.', 'error');
        }
      },
    });
  };

  const handleRequestAddContact = (contact: Omit<WorkspaceContact, 'id' | 'updatedAt'>) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Save contact "${contact.name}"?`,
      description: `Save ${contact.name} (${contact.email}) to your Contacts.`,
      confirmLabel: 'Save Contact',
      onConfirm: async () => {
        try {
          const entry = await addContactInDb(firebaseUser.uid, contact);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  contacts: [entry, ...prev.contacts],
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast(`Added ${contact.name} to Contacts.`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to add contact.', 'error');
        }
      },
    });
  };

  const handleRequestDeleteContact = (contact: WorkspaceContact) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete contact "${contact.name}"?`,
      description: `Remove ${contact.name} (${contact.email}) from your Contacts.`,
      confirmLabel: 'Delete Contact',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteContactFromDb(firebaseUser.uid, contact.id);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  contacts: prev.contacts.filter((c) => c.id !== contact.id),
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast(`Deleted contact ${contact.name}.`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to delete contact.', 'error');
        }
      },
    });
  };

  const handleRequestAddNote = (title: string, content: string) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Save note "${title}"?`,
      description: 'Write this note into your private Notes & Tasks list.',
      confirmLabel: 'Save Note',
      onConfirm: async () => {
        try {
          const entry = await addNoteInDb(firebaseUser.uid, title, content);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  notes: [entry, ...prev.notes],
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast('Note saved.');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to save note.', 'error');
        }
      },
    });
  };

  const handleRequestToggleNote = (note: WorkspaceNote) => {
    if (!firebaseUser || !workspaceDb) return;
    const nextStatus: 'Active' | 'Done' = note.status === 'Done' ? 'Active' : 'Done';
    setConfirmState({
      isOpen: true,
      title: `Mark note as ${nextStatus}?`,
      description: `Update "${note.title}" status to ${nextStatus}.`,
      confirmLabel: 'Update Note',
      onConfirm: async () => {
        try {
          const updatedStatus = await toggleNoteInDb(firebaseUser.uid, note);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  notes: prev.notes.map((n) =>
                    n.id === note.id
                      ? { ...n, status: updatedStatus, updatedAt: new Date().toISOString() }
                      : n
                  ),
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast('Updated note.');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to update note.', 'error');
        }
      },
    });
  };

  const handleRequestDeleteNote = (note: WorkspaceNote) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: `Delete note "${note.title}"?`,
      description: 'Remove this note permanently from your Notes & Tasks.',
      confirmLabel: 'Delete Note',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteNoteFromDb(firebaseUser.uid, note.id);
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  notes: prev.notes.filter((n) => n.id !== note.id),
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast('Note deleted.');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to delete note.', 'error');
        }
      },
    });
  };

  const handleRequestSavePrefs = (prefs: UserPreferences) => {
    if (!firebaseUser || !workspaceDb) return;
    setConfirmState({
      isOpen: true,
      title: 'Save workspace preferences?',
      description:
        'Update your Box Review preferences (density, theme, signature, default view).',
      confirmLabel: 'Save Preferences',
      onConfirm: async () => {
        try {
          const saved = await savePreferencesToDb(firebaseUser.uid, prefs);
          setTheme(saved.theme);
          setWorkspaceDb((prev) =>
            prev
              ? { ...prev, preferences: saved, lastSyncedAt: new Date().toISOString() }
              : prev
          );
          showToast('Preferences saved.');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to save preferences.', 'error');
        }
      },
    });
  };

  // Task & Wallet Explicit Confirmation Handlers
  const handleRequestSubmitTask = (task: WebsiteTask, proofText: string) => {
    if (!firebaseUser) return;
    const rewardLabel = formatCurrency(task.fee, currency);
    setConfirmState({
      isOpen: true,
      title: `Submit task "${task.title}"?`,
      description: `Submit your completion proof for ${task.websiteUrl}. Once verified, ${rewardLabel} will be added to your Wallet.`,
      confirmLabel: `Submit (${rewardLabel})`,
      onConfirm: async () => {
        try {
          await submitWebsiteTask({
            task,
            uid: firebaseUser.uid,
            userEmail: firebaseUser.email || '',
            userName: firebaseUser.displayName || firebaseUser.email || 'User',
            proofText,
          });
          await refreshTaskWalletState(firebaseUser);
          showToast('Task submitted for verification.');
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to submit task.', 'error');
        }
      },
    });
  };

  const handleRequestCreateTask = (payload: {
    title: string;
    websiteUrl: string;
    category: string;
    description: string;
    fee: number;
  }) => {
    if (!firebaseUser) return;
    setConfirmState({
      isOpen: true,
      title: `Publish website task "${payload.title}"?`,
      description: `Website: ${payload.websiteUrl} · Reward: ${formatCurrency(payload.fee, currency)}.`,
      confirmLabel: 'Publish Task',
      onConfirm: async () => {
        try {
          await createWebsiteTask({
            ...payload,
            createdBy: firebaseUser.uid,
          });
          await refreshTaskWalletState(firebaseUser, isAdmin);
          showToast(`Published task "${payload.title}".`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to create task.', 'error');
        }
      },
    });
  };

  const handleRequestCreateTasksBulk = (items: ParsedTaskCodeItem[]) => {
    if (!firebaseUser || items.length === 0) return;
    const summaryTitles = items.slice(0, 3).map((t) => t.title).join(', ');
    const more = items.length > 3 ? ` (+${items.length - 3} more)` : '';
    setConfirmState({
      isOpen: true,
      title: `Publish ${items.length} task${items.length === 1 ? '' : 's'} from code?`,
      description: `Tasks: ${summaryTitles}${more}.`,
      confirmLabel: `Publish ${items.length} Task${items.length === 1 ? '' : 's'}`,
      onConfirm: async () => {
        try {
          const created = await createWebsiteTasksBulk({
            items,
            createdBy: firebaseUser.uid,
          });
          await refreshTaskWalletState(firebaseUser, isAdmin);
          showToast(`Published ${created.length} task${created.length === 1 ? '' : 's'} from code.`);
        } catch (err: unknown) {
          showToast(
            err instanceof Error ? err.message : 'Failed to publish tasks from code.',
            'error'
          );
        }
      },
    });
  };

  const handleRequestSeedTasks = () => {
    if (!firebaseUser) return;
    setConfirmState({
      isOpen: true,
      title: 'Load starter website tasks?',
      description: 'Adds 3 starter Box Review website audit tasks with task fees.',
      confirmLabel: 'Load Starter Tasks',
      onConfirm: async () => {
        try {
          const created = await seedStarterWebsiteTasks(firebaseUser.uid);
          await refreshTaskWalletState(firebaseUser);
          showToast(
            created.length > 0
              ? `Loaded ${created.length} starter website tasks.`
              : 'Starter tasks are already present.'
          );
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to load starter tasks.', 'error');
        }
      },
    });
  };

  const handleRequestToggleTaskStatus = (task: WebsiteTask) => {
    if (!firebaseUser) return;
    const nextLabel = task.status === 'active' ? 'Pause' : 'Activate';
    setConfirmState({
      isOpen: true,
      title: `${nextLabel} task "${task.title}"?`,
      description:
        task.status === 'active'
          ? 'Paused tasks are hidden from users until reactivated.'
          : 'Active tasks become visible to signed-in users.',
      confirmLabel: `${nextLabel} Task`,
      onConfirm: async () => {
        try {
          await toggleTaskStatus(task);
          await refreshTaskWalletState(firebaseUser, isAdmin);
          showToast(`Task ${nextLabel.toLowerCase()}d.`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to update task.', 'error');
        }
      },
    });
  };

  const handleRequestUpdateTask = (
    task: WebsiteTask,
    updates: {
      title: string;
      websiteUrl: string;
      category: string;
      description: string;
      fee: number;
      status: 'active' | 'paused';
    }
  ) => {
    if (!firebaseUser) return;
    setConfirmState({
      isOpen: true,
      title: `Save changes to "${updates.title}"?`,
      description: `Reward: ${formatCurrency(updates.fee, currency)} (${updates.fee.toFixed(2)} USDT) · Status: ${updates.status}.`,
      confirmLabel: 'Save Changes',
      onConfirm: async () => {
        try {
          await updateWebsiteTask({
            taskId: task.id,
            ...updates,
          });
          await refreshTaskWalletState(firebaseUser, isAdmin);
          showToast(`Updated task "${updates.title}".`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to update task.', 'error');
        }
      },
    });
  };

  const handleRequestDeleteTask = (task: WebsiteTask) => {
    if (!firebaseUser) return;
    setConfirmState({
      isOpen: true,
      title: `Delete task "${task.title}"?`,
      description: 'Removes this website task from the active task catalog.',
      confirmLabel: 'Delete Task',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteWebsiteTask(task.id);
          await refreshTaskWalletState(firebaseUser);
          showToast(`Deleted task "${task.title}".`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to delete task.', 'error');
        }
      },
    });
  };

  const handleRequestReviewSubmission = (
    submission: TaskSubmission,
    decision: 'approved' | 'rejected',
    reviewNote: string
  ) => {
    if (!firebaseUser) return;
    const rewardLabel = formatCurrency(submission.fee, currency);
    setConfirmState({
      isOpen: true,
      title:
        decision === 'approved'
          ? `Approve & pay ${rewardLabel} to ${submission.userName}?`
          : `Reject submission from ${submission.userName}?`,
      description:
        decision === 'approved'
          ? `Credits ${rewardLabel} directly into ${submission.userEmail}'s Wallet.`
          : `Marks submission as rejected without crediting the wallet.`,
      confirmLabel: decision === 'approved' ? `Approve & Add ${rewardLabel}` : 'Reject',
      destructive: decision === 'rejected',
      onConfirm: async () => {
        try {
          await reviewTaskSubmission({ submission, decision, reviewNote });
          await refreshTaskWalletState(firebaseUser);
          showToast(
            decision === 'approved'
              ? `Approved & added ${rewardLabel} to wallet.`
              : 'Submission rejected.'
          );
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to review submission.', 'error');
        }
      },
    });
  };

  const handleRequestWithdraw = (payload: {
    amount: number;
    method: WithdrawMethod;
    accountDetails: string;
  }) => {
    if (!firebaseUser) return;
    const amountLabel = formatCurrency(payload.amount, currency);
    setConfirmState({
      isOpen: true,
      title: `Withdraw ${amountLabel} via ${payload.method}?`,
      description: `Funds will be held from your available balance and sent to ${payload.accountDetails} after review.`,
      confirmLabel: `Confirm Withdraw (${amountLabel})`,
      onConfirm: async () => {
        try {
          await requestWithdrawal({
            uid: firebaseUser.uid,
            userEmail: firebaseUser.email || '',
            userName: firebaseUser.displayName || firebaseUser.email || 'User',
            amount: payload.amount,
            method: payload.method,
            accountDetails: payload.accountDetails,
          });
          await refreshTaskWalletState(firebaseUser);
          showToast(`Withdraw request for ${amountLabel} submitted.`);
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to submit withdrawal.', 'error');
        }
      },
    });
  };

  const handleRequestProcessWithdrawal = (
    request: WithdrawRequest,
    decision: 'paid' | 'rejected',
    adminNote: string
  ) => {
    if (!firebaseUser) return;
    const amountLabel = formatCurrency(request.amount, currency);
    setConfirmState({
      isOpen: true,
      title:
        decision === 'paid'
          ? `Mark ${amountLabel} withdrawal as Paid?`
          : `Reject & refund ${amountLabel} to ${request.userName}?`,
      description:
        decision === 'paid'
          ? `Confirm payout sent via ${request.method} (${request.accountDetails}).`
          : `Returns ${amountLabel} back to ${request.userEmail}'s available wallet balance.`,
      confirmLabel: decision === 'paid' ? 'Mark Paid' : 'Reject & Refund',
      destructive: decision === 'rejected',
      onConfirm: async () => {
        try {
          await processWithdrawalAdmin({ request, decision, adminNote });
          await refreshTaskWalletState(firebaseUser);
          showToast(
            decision === 'paid'
              ? `Marked ${amountLabel} payout as paid.`
              : `Rejected withdrawal and refunded ${amountLabel}.`
          );
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to process withdrawal.', 'error');
        }
      },
    });
  };

  const handleRedeemReferralCode = async (rawCode: string) => {
    if (!firebaseUser) return;
    setReferralRedeeming(true);
    try {
      await redeemReferralCode({ user: firebaseUser, rawCode });
      setPendingRefCode('');
      await Promise.all([
        refreshReferralState(firebaseUser, isAdmin),
        refreshTaskWalletState(firebaseUser, isAdmin),
      ]);
      showToast(
        `Referral code ${rawCode} applied! Referrer earned ${formatCurrency(
          REFERRAL_REWARD_USDT,
          currency
        )}.`
      );
    } catch (err: unknown) {
      if (isFirestorePermissionError(err)) {
        showToast(
          'Firestore rules update must be published by the Firebase project owner first.',
          'error'
        );
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to apply referral code.', 'error');
      }
    } finally {
      setReferralRedeeming(false);
    }
  };

  const handleRequestCreditReferral = (record: ReferralRecord) => {
    if (!firebaseUser) return;
    const rewardLabel = formatCurrency(record.rewardAmount || REFERRAL_REWARD_USDT, currency);
    setConfirmState({
      isOpen: true,
      title: `Credit ${rewardLabel} referral reward?`,
      description: `Credits ${rewardLabel} for code ${record.referrerCode} (referred ${record.referredName}).`,
      confirmLabel: `Credit ${rewardLabel}`,
      onConfirm: async () => {
        try {
          await creditPendingReferralAdmin(record);
          await Promise.all([
            refreshReferralState(firebaseUser, isAdmin),
            refreshTaskWalletState(firebaseUser, isAdmin),
          ]);
          showToast(`Credited ${rewardLabel} referral reward.`);
        } catch (err: unknown) {
          showToast(
            err instanceof Error ? err.message : 'Failed to credit referral reward.',
            'error'
          );
        }
      },
    });
  };

  const handleRequestSaveMailLog = (
    message: GmailMessageDetail,
    folderName: string,
    note: string
  ) => {
    if (!firebaseUser) return;
    setConfirmState({
      isOpen: true,
      title: `Save email "${message.subject.slice(0, 60)}" to your private archive?`,
      description:
        'Stores a private summary of this email in your personal workspace archive (visible only to you).',
      confirmLabel: 'Save to Private Archive',
      onConfirm: async () => {
        try {
          const entry = await saveMailLogToDb(firebaseUser.uid, {
            messageId: message.id,
            threadId: message.threadId,
            from: message.from,
            to: message.to,
            subject: message.subject,
            folder: folderName,
            starred: message.isStarred,
            snippet: message.snippet || message.bodyText.slice(0, 260),
            notes: note,
          });
          setWorkspaceDb((prev) =>
            prev
              ? {
                  ...prev,
                  mailLogs: [
                    entry,
                    ...prev.mailLogs.filter((m) => m.messageId !== entry.messageId),
                  ],
                  lastSyncedAt: new Date().toISOString(),
                }
              : prev
          );
          showToast('Saved email to your private archive.');
        } catch (err: unknown) {
          showToast(
            err instanceof Error ? err.message : 'Failed to save email to private archive.',
            'error'
          );
        }
      },
    });
  };

  const pendingAdminBadgeCount =
    adminWithdrawals.filter((w) => w.status === 'pending').length +
    adminSubmissions.filter((s) => s.status === 'pending').length;

  const navItems = [
    { id: 'tasks' as const, label: 'Tasks' },
    { id: 'mail' as const, label: 'Inbox' },
    {
      id: 'wallet' as const,
      label:
        firebaseUser && wallet
          ? `Wallet (${formatCurrencyShort(wallet.balance, currency)})`
          : 'Wallet',
    },
    {
      id: 'referrals' as const,
      label: myReferrals.length > 0 ? `Referrals (${myReferrals.length})` : 'Referrals',
    },
    { id: 'database' as const, label: 'Workspace' },
    { id: 'contacts' as const, label: 'Contacts' },
    ...(isAdmin
      ? [
          {
            id: 'admin' as const,
            label:
              pendingAdminBadgeCount > 0 ? `Admin (${pendingAdminBadgeCount})` : 'Admin',
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F4F7] dark:bg-[#0E1621] text-[#1C2733] dark:text-[#F5F5F5]">
      {/* Strict 3-Zone Top Bar Contract — Telegram Header Style */}
      <header className="h-16 sticky top-0 z-30 border-b border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigateView('tasks')}
          className="inline-flex items-center gap-2.5 text-lg sm:text-xl font-extrabold tracking-tight text-[#1C2733] dark:text-[#F5F5F5] font-display whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/aistudio/images_8fb266c6.jpg"
            alt="Box Review"
            className="h-9 w-9 rounded-full bg-white p-0.5 object-contain border border-[#DFE5EC] dark:border-[#2B3948] shadow-xs shrink-0"
          />
          <span>Box Review</span>
        </button>

        {/* Zone 2: Single-line Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigateView(item.id);
                  if (item.id === 'admin') {
                    void refreshSignInAnalytics(firebaseUser, isAdmin);
                    void refreshTaskWalletState(firebaseUser, isAdmin);
                  }
                }}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#3390EC] text-[#3390EC] dark:border-[#6AB2F2] dark:text-[#6AB2F2]'
                    : 'border-transparent text-[#707579] dark:text-[#7F91A4] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]'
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
            className="p-2 rounded-full text-[#707579] hover:bg-[#F1F4F7] dark:text-[#7F91A4] dark:hover:bg-[#242F3D] transition-colors"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {firebaseUser ? (
            <div className="flex items-center gap-2.5">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {(firebaseUser.displayName || firebaseUser.email || 'B')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] max-w-[140px] truncate">
                {firebaseUser.displayName || firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] text-xs font-medium text-[#707579] dark:text-[#AAB8C5] hover:bg-[#F1F4F7] dark:hover:bg-[#242F3D] whitespace-nowrap shrink-0"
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
      <div className="md:hidden flex items-center justify-around border-b border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] px-2 py-1.5 text-xs font-semibold overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              navigateView(item.id);
              if (item.id === 'admin') {
                void refreshSignInAnalytics(firebaseUser, isAdmin);
                void refreshTaskWalletState(firebaseUser, isAdmin);
              }
            }}
            className={`px-3 py-1.5 rounded-full whitespace-nowrap ${
              activeView === item.id
                ? 'bg-[#3390EC]/12 text-[#3390EC] dark:bg-[#2B5278]/60 dark:text-[#6AB2F2]'
                : 'text-[#707579] dark:text-[#7F91A4]'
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
          onBack={() => navigateView('tasks')}
          onSwitchPage={(p) => navigateView(p)}
        />
      ) : !authResolved ? (
        <div className="flex-1 flex items-center justify-center p-10 text-sm text-[#707579] dark:text-[#7F91A4]">
          Initializing Box Review session...
        </div>
      ) : activeView === 'admin' ? (
        <AdminDashboardView
          firebaseUser={firebaseUser}
          isAdmin={isAdmin}
          adminChecking={adminChecking}
          isSigningIn={isSigningIn}
          authError={authError}
          loading={taskWalletLoading || signInLoading || referralLoading}
          currency={currency}
          tasks={tasks}
          adminSubmissions={adminSubmissions}
          adminWithdrawals={adminWithdrawals}
          adminReferrals={adminReferrals}
          allWallets={allWallets}
          signInSummary={signInSummary}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchAccount={() => void handleSwitchAccount()}
          onExitAdmin={() => navigateView('tasks')}
          onRefreshAll={() => {
            void refreshSignInAnalytics(firebaseUser, isAdmin);
            void refreshTaskWalletState(firebaseUser, isAdmin);
            void refreshReferralState(firebaseUser, isAdmin);
          }}
          onRequestCreateTask={handleRequestCreateTask}
          onRequestCreateTasksBulk={handleRequestCreateTasksBulk}
          onRequestUpdateTask={handleRequestUpdateTask}
          onRequestSeedTasks={handleRequestSeedTasks}
          onRequestToggleTaskStatus={handleRequestToggleTaskStatus}
          onRequestDeleteTask={handleRequestDeleteTask}
          onRequestReviewSubmission={handleRequestReviewSubmission}
          onRequestProcessWithdrawal={handleRequestProcessWithdrawal}
          onRequestCreditReferral={handleRequestCreditReferral}
        />
      ) : !firebaseUser ? (
        <AuthGate
          firebaseUser={firebaseUser}
          isSigningIn={isSigningIn}
          oneTapStatus={oneTapStatus}
          authError={authError}
          pendingRefCode={pendingRefCode}
          onGoogleSignIn={handleGoogleSignIn}
          onOpenLegal={openLegalPage}
        />
      ) : activeView === 'tasks' ? (
        <TasksView
          isAdmin={isAdmin}
          loading={taskWalletLoading}
          currency={currency}
          tasks={tasks}
          mySubmissions={mySubmissions}
          adminSubmissions={adminSubmissions}
          walletBalance={wallet?.balance ?? 0}
          onRefresh={() => void refreshTaskWalletState(firebaseUser, isAdmin)}
          onOpenWallet={() => navigateView('wallet')}
          onRequestSubmitTask={handleRequestSubmitTask}
          onRequestCreateTask={handleRequestCreateTask}
          onRequestSeedTasks={handleRequestSeedTasks}
          onRequestToggleTaskStatus={handleRequestToggleTaskStatus}
          onRequestDeleteTask={handleRequestDeleteTask}
          onRequestReviewSubmission={handleRequestReviewSubmission}
        />
      ) : activeView === 'mail' ? (
        <GmailInboxView
          userEmail={firebaseUser.email || ''}
          gmailAccessToken={gmailAccessToken}
          connectingGmail={connectingGmail}
          gmailConnectError={gmailConnectError}
          customFolders={workspaceDb?.customFolders || []}
          savedMessageIds={
            new Set((workspaceDb?.mailLogs || []).map((m) => m.messageId))
          }
          onConnectGmail={() => void handleConnectGmail()}
          onDisconnectGmail={handleDisconnectGmail}
          onTokenExpired={() => {
            clearGmailAccessToken();
            setGmailAccessToken(null);
            setGmailConnectError('Your Gmail session expired. Please allow access again.');
          }}
          onRequestSaveMailLog={handleRequestSaveMailLog}
        />
      ) : activeView === 'wallet' ? (
        <WalletView
          isAdmin={isAdmin}
          loading={taskWalletLoading}
          currency={currency}
          isBdCountry={isBdCountry}
          wallet={wallet}
          myWithdrawals={myWithdrawals}
          adminWithdrawals={adminWithdrawals}
          transactions={walletTransactions}
          onRefresh={() => void refreshTaskWalletState(firebaseUser, isAdmin)}
          onOpenTasks={() => navigateView('tasks')}
          onRequestWithdraw={handleRequestWithdraw}
          onRequestProcessWithdrawal={handleRequestProcessWithdrawal}
        />
      ) : activeView === 'referrals' ? (
        <ReferralsView
          loading={referralLoading}
          redeeming={referralRedeeming}
          currency={currency}
          profile={referralProfile}
          codeIndex={referralCodeIndex}
          myReferrals={myReferrals}
          pendingRefCode={pendingRefCode}
          referralError={referralError}
          onRefresh={() => void refreshReferralState(firebaseUser, isAdmin)}
          onOpenWallet={() => navigateView('wallet')}
          onRedeemCode={handleRedeemReferralCode}
        />
      ) : activeView === 'signins' ? (
        <SignInAnalyticsView
          isAdmin={isAdmin}
          loading={signInLoading}
          error={signInError}
          summary={signInSummary}
          myProfile={mySignInProfile}
          onRefresh={() => void refreshSignInAnalytics(firebaseUser, isAdmin)}
        />
      ) : (
        <WorkspaceDbView
          key={activeView}
          workspaceDb={workspaceDb}
          loading={dbLoading}
          initialTab={activeView === 'contacts' ? 'contacts' : 'notes'}
          onRefresh={() => {
            if (firebaseUser) {
              setDbLoading(true);
              loadWorkspaceDb(firebaseUser.uid)
                .then((db) => setWorkspaceDb(db))
                .catch((err) => {
                  showToast(
                    err instanceof Error ? err.message : 'Failed to reload workspace database.',
                    'error'
                  );
                })
                .finally(() => setDbLoading(false));
            }
          }}
          onRequestAddContact={handleRequestAddContact}
          onRequestDeleteContact={handleRequestDeleteContact}
          onRequestAddNote={handleRequestAddNote}
          onRequestToggleNote={handleRequestToggleNote}
          onRequestDeleteNote={handleRequestDeleteNote}
          onRequestCreateFolder={handleRequestCreateFolder}
          onRequestDeleteFolder={handleRequestDeleteFolder}
          onRequestSavePrefs={handleRequestSavePrefs}
        />
      )}

      {firebaseUser && activeView !== 'privacy' && activeView !== 'terms' && (
        <footer className="mt-auto border-t border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B]">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#707579] dark:text-[#7F91A4]">
            <div>
              Box Review ·{' '}
              <span className="font-medium text-[#1C2733] dark:text-[#F5F5F5]">asmedia.cyou</span>
            </div>
            <div className="flex items-center gap-3">
              <a
                href="/privacy.html"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalPage('privacy');
                }}
                className="font-medium text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/terms.html"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalPage('terms');
                }}
                className="font-medium text-[#3390EC] dark:text-[#6AB2F2] hover:underline"
              >
                Terms of Service
              </a>
            </div>
          </div>
        </footer>
      )}

      {/* Mandatory Explicit Confirmation Dialog */}
      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(CLOSED_CONFIRM)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-lg border ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-[#17212B] text-white border-[#2B3948] dark:bg-[#242F3D] dark:text-[#F5F5F5] dark:border-[#3390EC]/40'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
