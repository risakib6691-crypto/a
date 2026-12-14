import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  TaskSubmission,
  WalletAccount,
  WalletTransaction,
  WebsiteTask,
  WithdrawMethod,
  WithdrawRequest,
} from '../types';
import { db } from './googleAuth';
import { handleFirestoreError, OperationType } from './signInTracker';

export const MIN_WITHDRAW_USDT = 50;

export function roundMoney(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function formatMoney(value: number): string {
  return `$${roundMoney(value).toFixed(2)}`;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toNullableIso(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  if (typeof val === 'string') return val;
  return null;
}

function isValidWebsiteUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed) && trimmed.length >= 8 && trimmed.length <= 500;
}

function mapTaskDoc(id: string, data: Record<string, unknown>): WebsiteTask {
  return {
    id: String(data.id || id),
    title: String(data.title || ''),
    websiteUrl: String(data.websiteUrl || ''),
    category: String(data.category || 'Website Review'),
    description: String(data.description || ''),
    fee: roundMoney(Number(data.fee || 0)),
    status: data.status === 'paused' ? 'paused' : 'active',
    createdBy: String(data.createdBy || ''),
    createdAt: toIsoString(data.createdAt),
  };
}

function mapSubmissionDoc(id: string, data: Record<string, unknown>): TaskSubmission {
  return {
    id: String(data.id || id),
    taskId: String(data.taskId || ''),
    taskTitle: String(data.taskTitle || ''),
    websiteUrl: String(data.websiteUrl || ''),
    fee: roundMoney(Number(data.fee || 0)),
    uid: String(data.uid || ''),
    userEmail: String(data.userEmail || ''),
    userName: String(data.userName || ''),
    proofText: String(data.proofText || ''),
    status:
      data.status === 'approved'
        ? 'approved'
        : data.status === 'rejected'
        ? 'rejected'
        : 'pending',
    reviewNote: String(data.reviewNote || ''),
    submittedAt: toIsoString(data.submittedAt),
    reviewedAt: toNullableIso(data.reviewedAt),
  };
}

function mapWalletDoc(uid: string, data: Record<string, unknown>): WalletAccount {
  return {
    uid: String(data.uid || uid),
    balance: roundMoney(Number(data.balance || 0)),
    totalEarned: roundMoney(Number(data.totalEarned || 0)),
    pendingWithdraw: roundMoney(Number(data.pendingWithdraw || 0)),
    totalWithdrawn: roundMoney(Number(data.totalWithdrawn || 0)),
    ...(typeof data.lastWithdrawRequestId === 'string' && data.lastWithdrawRequestId
      ? { lastWithdrawRequestId: data.lastWithdrawRequestId }
      : {}),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapWithdrawDoc(id: string, data: Record<string, unknown>): WithdrawRequest {
  const allowedMethods: WithdrawMethod[] = [
    'bKash',
    'Nagad',
    'Rocket',
    'PayPal',
    'Bank Transfer',
  ];
  const method = allowedMethods.includes(data.method as WithdrawMethod)
    ? (data.method as WithdrawMethod)
    : 'bKash';

  return {
    id: String(data.id || id),
    uid: String(data.uid || ''),
    userEmail: String(data.userEmail || ''),
    userName: String(data.userName || ''),
    amount: roundMoney(Number(data.amount || 0)),
    method,
    accountDetails: String(data.accountDetails || ''),
    status: data.status === 'paid' ? 'paid' : data.status === 'rejected' ? 'rejected' : 'pending',
    adminNote: String(data.adminNote || ''),
    requestedAt: toIsoString(data.requestedAt),
    processedAt: toNullableIso(data.processedAt),
  };
}

function mapTransactionDoc(id: string, data: Record<string, unknown>): WalletTransaction {
  const type =
    data.type === 'task_reward' ||
    data.type === 'referral_reward' ||
    data.type === 'withdraw_request' ||
    data.type === 'withdraw_paid' ||
    data.type === 'withdraw_refund'
      ? data.type
      : 'task_reward';

  return {
    id: String(data.id || id),
    uid: String(data.uid || ''),
    type,
    amount: roundMoney(Number(data.amount || 0)),
    description: String(data.description || ''),
    referenceId: String(data.referenceId || ''),
    createdAt: toIsoString(data.createdAt),
  };
}

// ---------------- WALLET ----------------

export async function ensureAndLoadWallet(uid: string): Promise<WalletAccount> {
  const safeUid = sanitizeDocId(uid);
  const path = `wallets/${safeUid}`;
  const ref = doc(db, 'wallets', safeUid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    return mapWalletDoc(safeUid, snap.data());
  }

  try {
    await setDoc(ref, {
      uid: safeUid,
      balance: 0,
      totalEarned: 0,
      pendingWithdraw: 0,
      totalWithdrawn: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid: safeUid,
    balance: 0,
    totalEarned: 0,
    pendingWithdraw: 0,
    totalWithdrawn: 0,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadUserWalletTransactions(uid: string): Promise<WalletTransaction[]> {
  const safeUid = sanitizeDocId(uid);
  const path = 'walletTransactions';
  try {
    const q = query(collection(db, 'walletTransactions'), where('uid', '==', safeUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapTransactionDoc(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserWithdrawals(uid: string): Promise<WithdrawRequest[]> {
  const safeUid = sanitizeDocId(uid);
  const path = 'withdrawRequests';
  try {
    const q = query(collection(db, 'withdrawRequests'), where('uid', '==', safeUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapWithdrawDoc(d.id, d.data()))
      .sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllWithdrawalsAdmin(): Promise<WithdrawRequest[]> {
  const path = 'withdrawRequests';
  try {
    const q = query(
      collection(db, 'withdrawRequests'),
      orderBy('requestedAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapWithdrawDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllWalletsAdmin(): Promise<WalletAccount[]> {
  const path = 'wallets';
  try {
    const q = query(collection(db, 'wallets'), orderBy('updatedAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapWalletDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function requestWithdrawal(params: {
  uid: string;
  userEmail: string;
  userName: string;
  amount: number;
  method: WithdrawMethod;
  accountDetails: string;
}): Promise<WithdrawRequest> {
  const safeUid = sanitizeDocId(params.uid);
  const cleanAmount = roundMoney(params.amount);
  const cleanDetails = params.accountDetails.trim().slice(0, 200);

  if (cleanAmount < MIN_WITHDRAW_USDT || cleanAmount > 100000) {
    throw new Error(
      `Minimum withdrawal is ${MIN_WITHDRAW_USDT.toFixed(2)} USDT (up to 100,000.00 USDT).`
    );
  }
  if (cleanDetails.length < 3) {
    throw new Error('Please enter valid payout account details (at least 3 characters).');
  }

  const wallet = await ensureAndLoadWallet(safeUid);
  if (wallet.balance < cleanAmount) {
    throw new Error(`Insufficient balance. Available: ${formatMoney(wallet.balance)}.`);
  }

  const reqId = sanitizeDocId(`wd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const txId = sanitizeDocId(`tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

  const nextBalance = roundMoney(wallet.balance - cleanAmount);
  const nextPending = roundMoney(wallet.pendingWithdraw + cleanAmount);

  const batch = writeBatch(db);

  batch.set(doc(db, 'withdrawRequests', reqId), {
    id: reqId,
    uid: safeUid,
    userEmail: params.userEmail.trim().slice(0, 160),
    userName: (params.userName || params.userEmail || 'User').trim().slice(0, 120),
    amount: cleanAmount,
    method: params.method,
    accountDetails: cleanDetails,
    status: 'pending',
    adminNote: '',
    requestedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'wallets', safeUid), {
    balance: nextBalance,
    pendingWithdraw: nextPending,
    lastWithdrawRequestId: reqId,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'walletTransactions', txId), {
    id: txId,
    uid: safeUid,
    type: 'withdraw_request',
    amount: cleanAmount,
    description: `Withdraw request (${params.method}: ${cleanDetails})`.slice(0, 240),
    referenceId: reqId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `withdrawRequests/${reqId}`);
  }

  return {
    id: reqId,
    uid: safeUid,
    userEmail: params.userEmail.trim().slice(0, 160),
    userName: (params.userName || params.userEmail || 'User').trim().slice(0, 120),
    amount: cleanAmount,
    method: params.method,
    accountDetails: cleanDetails,
    status: 'pending',
    adminNote: '',
    requestedAt: new Date().toISOString(),
    processedAt: null,
  };
}

export async function processWithdrawalAdmin(params: {
  request: WithdrawRequest;
  decision: 'paid' | 'rejected';
  adminNote: string;
}): Promise<void> {
  const { request, decision, adminNote } = params;
  const safeUid = sanitizeDocId(request.uid);
  const safeReqId = sanitizeDocId(request.id);
  const cleanNote = adminNote.trim().slice(0, 300);

  const walletRef = doc(db, 'wallets', safeUid);
  let walletSnap;
  try {
    walletSnap = await getDoc(walletRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `wallets/${safeUid}`);
  }
  if (!walletSnap.exists()) {
    throw new Error('User wallet record was not found.');
  }

  const wallet = mapWalletDoc(safeUid, walletSnap.data());
  const nextPending = Math.max(0, roundMoney(wallet.pendingWithdraw - request.amount));
  const nextBalance =
    decision === 'rejected' ? roundMoney(wallet.balance + request.amount) : wallet.balance;
  const nextTotalWithdrawn =
    decision === 'paid'
      ? roundMoney(wallet.totalWithdrawn + request.amount)
      : wallet.totalWithdrawn;

  const txId = sanitizeDocId(`tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const batch = writeBatch(db);

  batch.update(doc(db, 'withdrawRequests', safeReqId), {
    status: decision,
    adminNote: cleanNote,
    processedAt: serverTimestamp(),
  });

  batch.update(walletRef, {
    balance: nextBalance,
    totalEarned: wallet.totalEarned,
    pendingWithdraw: nextPending,
    totalWithdrawn: nextTotalWithdrawn,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'walletTransactions', txId), {
    id: txId,
    uid: safeUid,
    type: decision === 'paid' ? 'withdraw_paid' : 'withdraw_refund',
    amount: request.amount,
    description:
      decision === 'paid'
        ? `Payout sent via ${request.method} (${request.accountDetails})`.slice(0, 240)
        : `Withdraw rejected & refunded (${cleanNote || request.method})`.slice(0, 240),
    referenceId: safeReqId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `withdrawRequests/${safeReqId}`);
  }
}

// ---------------- WEBSITE TASKS ----------------

export async function loadActiveTasks(): Promise<WebsiteTask[]> {
  const path = 'tasks';
  try {
    const q = query(collection(db, 'tasks'), where('status', '==', 'active'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapTaskDoc(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllTasksAdmin(): Promise<WebsiteTask[]> {
  const path = 'tasks';
  try {
    const q = query(collection(db, 'tasks'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapTaskDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWebsiteTask(params: {
  title: string;
  websiteUrl: string;
  category: string;
  description: string;
  fee: number;
  createdBy: string;
}): Promise<WebsiteTask> {
  const title = params.title.trim().slice(0, 160);
  const websiteUrl = params.websiteUrl.trim().slice(0, 500);
  const category = (params.category.trim() || 'Website Review').slice(0, 60);
  const description = params.description.trim().slice(0, 1000);
  const fee = roundMoney(params.fee);
  const createdBy = sanitizeDocId(params.createdBy);

  if (title.length < 2) {
    throw new Error('Task title must be at least 2 characters.');
  }
  if (!isValidWebsiteUrl(websiteUrl)) {
    throw new Error('Website URL must start with http:// or https://.');
  }
  if (fee <= 0 || fee > 10000) {
    throw new Error('Task fee must be greater than $0.00 and up to $10,000.00.');
  }

  const id = sanitizeDocId(`tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `tasks/${id}`;

  try {
    await setDoc(doc(db, 'tasks', id), {
      id,
      title,
      websiteUrl,
      category,
      description,
      fee,
      status: 'active',
      createdBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id,
    title,
    websiteUrl,
    category,
    description,
    fee,
    status: 'active',
    createdBy,
    createdAt: new Date().toISOString(),
  };
}

export async function createWebsiteTasksBulk(params: {
  items: Array<{
    title: string;
    websiteUrl: string;
    category: string;
    description: string;
    fee: number;
    status?: 'active' | 'paused';
  }>;
  createdBy: string;
}): Promise<WebsiteTask[]> {
  const createdBy = sanitizeDocId(params.createdBy);
  if (!params.items.length) {
    throw new Error('No tasks provided to publish.');
  }
  if (params.items.length > 100) {
    throw new Error('Maximum 100 tasks can be added in a single batch.');
  }

  const batch = writeBatch(db);
  const created: WebsiteTask[] = [];
  const nowIso = new Date().toISOString();

  params.items.forEach((raw, idx) => {
    const title = raw.title.trim().slice(0, 160);
    const websiteUrl = raw.websiteUrl.trim().slice(0, 500);
    const category = (raw.category.trim() || 'Website Audit').slice(0, 60);
    const description = raw.description.trim().slice(0, 1000);
    const fee = roundMoney(raw.fee);
    const status: 'active' | 'paused' = raw.status === 'paused' ? 'paused' : 'active';

    if (title.length < 2) {
      throw new Error(`Task #${idx + 1}: title must be at least 2 characters.`);
    }
    if (!isValidWebsiteUrl(websiteUrl)) {
      throw new Error(`Task #${idx + 1}: Website URL must start with http:// or https://.`);
    }
    if (fee <= 0 || fee > 10000) {
      throw new Error(`Task #${idx + 1}: fee must be between $0.01 and $10,000.00.`);
    }

    const id = sanitizeDocId(`tsk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`);
    batch.set(doc(db, 'tasks', id), {
      id,
      title,
      websiteUrl,
      category,
      description,
      fee,
      status,
      createdBy,
      createdAt: serverTimestamp(),
    });

    created.push({
      id,
      title,
      websiteUrl,
      category,
      description,
      fee,
      status,
      createdBy,
      createdAt: nowIso,
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tasks/bulk');
  }

  return created;
}

export async function toggleTaskStatus(task: WebsiteTask): Promise<'active' | 'paused'> {
  const safeId = sanitizeDocId(task.id);
  const nextStatus: 'active' | 'paused' = task.status === 'active' ? 'paused' : 'active';
  try {
    await updateDoc(doc(db, 'tasks', safeId), {
      status: nextStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${safeId}`);
  }
  return nextStatus;
}

export async function updateWebsiteTask(params: {
  taskId: string;
  title: string;
  websiteUrl: string;
  category: string;
  description: string;
  fee: number;
  status: 'active' | 'paused';
}): Promise<void> {
  const safeId = sanitizeDocId(params.taskId);
  const title = params.title.trim().slice(0, 160);
  const websiteUrl = params.websiteUrl.trim().slice(0, 500);
  const category = (params.category.trim() || 'Website Review').slice(0, 60);
  const description = params.description.trim().slice(0, 1000);
  const fee = roundMoney(params.fee);
  const status: 'active' | 'paused' = params.status === 'paused' ? 'paused' : 'active';

  if (title.length < 2) {
    throw new Error('Task title must be at least 2 characters.');
  }
  if (!isValidWebsiteUrl(websiteUrl)) {
    throw new Error('Website URL must start with http:// or https://.');
  }
  if (fee <= 0 || fee > 10000) {
    throw new Error('Task fee must be greater than $0.00 and up to $10,000.00.');
  }

  try {
    await updateDoc(doc(db, 'tasks', safeId), {
      title,
      websiteUrl,
      category,
      description,
      fee,
      status,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${safeId}`);
  }
}

export async function deleteWebsiteTask(taskId: string): Promise<void> {
  const safeId = sanitizeDocId(taskId);
  try {
    await deleteDoc(doc(db, 'tasks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${safeId}`);
  }
}

export async function seedStarterWebsiteTasks(adminUid: string): Promise<WebsiteTask[]> {
  const safeAdminUid = sanitizeDocId(adminUid);
  const starters = [
    {
      id: 'tsk_starter_boxreview',
      title: 'Review Box Review Website & Navigation Speed',
      websiteUrl: 'https://asmedia.cyou/',
      category: 'Website Audit',
      description:
        'Visit the homepage, check layout and responsiveness on mobile/desktop, and submit your usability feedback.',
      fee: 1.5,
    },
    {
      id: 'tsk_starter_privacy',
      title: 'Verify Public Privacy Policy & Terms Accessibility',
      websiteUrl: 'https://asmedia.cyou/privacy.html',
      category: 'Compliance Check',
      description:
        'Open the Privacy Policy page, verify all links load cleanly without errors, and confirm readability.',
      fee: 1.0,
    },
    {
      id: 'tsk_starter_seo',
      title: 'Check Page Title & Search Indexing Preview',
      websiteUrl: 'https://asmedia.cyou/terms.html',
      category: 'SEO Check',
      description:
        'Visit the Terms page, verify branding and footer navigation links, and note page load speed.',
      fee: 1.25,
    },
  ];

  const batch = writeBatch(db);
  const created: WebsiteTask[] = [];

  for (const s of starters) {
    const ref = doc(db, 'tasks', s.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        ...s,
        status: 'active',
        createdBy: safeAdminUid,
        createdAt: serverTimestamp(),
      });
      created.push({
        ...s,
        status: 'active',
        createdBy: safeAdminUid,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (created.length > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tasks/seed');
    }
  }

  return created;
}

// ---------------- TASK SUBMISSIONS ----------------

export async function loadUserSubmissions(uid: string): Promise<TaskSubmission[]> {
  const safeUid = sanitizeDocId(uid);
  const path = 'taskSubmissions';
  try {
    const q = query(collection(db, 'taskSubmissions'), where('uid', '==', safeUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSubmissionDoc(d.id, d.data()))
      .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllSubmissionsAdmin(): Promise<TaskSubmission[]> {
  const path = 'taskSubmissions';
  try {
    const q = query(
      collection(db, 'taskSubmissions'),
      orderBy('submittedAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapSubmissionDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitWebsiteTask(params: {
  task: WebsiteTask;
  uid: string;
  userEmail: string;
  userName: string;
  proofText: string;
}): Promise<TaskSubmission> {
  const safeTaskId = sanitizeDocId(params.task.id);
  const safeUid = sanitizeDocId(params.uid);
  const submissionId = sanitizeDocId(`${safeTaskId}__${safeUid}`);
  const cleanProof = params.proofText.trim().slice(0, 1000);

  if (cleanProof.length < 3) {
    throw new Error('Please write a brief proof or review note (at least 3 characters).');
  }

  const ref = doc(db, 'taskSubmissions', submissionId);
  let existing;
  try {
    existing = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `taskSubmissions/${submissionId}`);
  }

  if (existing.exists()) {
    throw new Error('You have already submitted this website task.');
  }

  const fee = roundMoney(params.task.fee);
  const userEmail = params.userEmail.trim().slice(0, 160);
  const userName = (params.userName || params.userEmail || 'User').trim().slice(0, 120);

  try {
    await setDoc(ref, {
      id: submissionId,
      taskId: safeTaskId,
      taskTitle: params.task.title.slice(0, 160),
      websiteUrl: params.task.websiteUrl.slice(0, 500),
      fee,
      uid: safeUid,
      userEmail,
      userName,
      proofText: cleanProof,
      status: 'pending',
      reviewNote: '',
      submittedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `taskSubmissions/${submissionId}`);
  }

  return {
    id: submissionId,
    taskId: safeTaskId,
    taskTitle: params.task.title.slice(0, 160),
    websiteUrl: params.task.websiteUrl.slice(0, 500),
    fee,
    uid: safeUid,
    userEmail,
    userName,
    proofText: cleanProof,
    status: 'pending',
    reviewNote: '',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
  };
}

export async function reviewTaskSubmission(params: {
  submission: TaskSubmission;
  decision: 'approved' | 'rejected';
  reviewNote: string;
}): Promise<void> {
  const { submission, decision, reviewNote } = params;
  const safeSubId = sanitizeDocId(submission.id);
  const safeUid = sanitizeDocId(submission.uid);
  const cleanNote = reviewNote.trim().slice(0, 300);

  const subRef = doc(db, 'taskSubmissions', safeSubId);
  const walletRef = doc(db, 'wallets', safeUid);

  const batch = writeBatch(db);

  batch.update(subRef, {
    status: decision,
    reviewNote: cleanNote,
    reviewedAt: serverTimestamp(),
  });

  if (decision === 'approved') {
    let walletSnap;
    try {
      walletSnap = await getDoc(walletRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `wallets/${safeUid}`);
    }

    const reward = roundMoney(submission.fee);
    if (walletSnap.exists()) {
      const wallet = mapWalletDoc(safeUid, walletSnap.data());
      batch.update(walletRef, {
        balance: roundMoney(wallet.balance + reward),
        totalEarned: roundMoney(wallet.totalEarned + reward),
        pendingWithdraw: wallet.pendingWithdraw,
        totalWithdrawn: wallet.totalWithdrawn,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(walletRef, {
        uid: safeUid,
        balance: reward,
        totalEarned: reward,
        pendingWithdraw: 0,
        totalWithdrawn: 0,
        updatedAt: serverTimestamp(),
      });
    }

    const txId = sanitizeDocId(`tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    batch.set(doc(db, 'walletTransactions', txId), {
      id: txId,
      uid: safeUid,
      type: 'task_reward',
      amount: reward,
      description: `Task approved: ${submission.taskTitle}`.slice(0, 240),
      referenceId: safeSubId,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `taskSubmissions/${safeSubId}`);
  }
}
