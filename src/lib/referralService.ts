import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ReferralCodeIndex, ReferralProfile, ReferralRecord } from '../types';
import { db } from './googleAuth';
import { handleFirestoreError, OperationType } from './signInTracker';
import { ensureAndLoadWallet, roundMoney } from './taskWalletService';

export const REFERRAL_REWARD_USDT = 1.5;
const PENDING_REF_STORAGE_KEY = 'boxreview_pending_ref_code';

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function normalizeReferralCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function captureReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('ref') || params.get('referral') || '';
    const normalized = normalizeReferralCode(raw);
    if (normalized.length >= 4) {
      window.localStorage.setItem(PENDING_REF_STORAGE_KEY, normalized);
      return normalized;
    }
  } catch {
    // Ignore storage access issues
  }
  return null;
}

export function getStoredPendingReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeReferralCode(window.localStorage.getItem(PENDING_REF_STORAGE_KEY) || '');
  } catch {
    return '';
  }
}

export function clearStoredPendingReferralCode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_REF_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isFirestorePermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied') ||
    msg.includes('PERMISSION_DENIED')
  );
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

function generateCandidateCode(uid: string, salt = ''): string {
  const input = `${uid}:${salt}`;
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 = (h2 * 33) ^ ch;
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  let combined = ((h1 >>> 0) * 4294967296 + (h2 >>> 0)) >>> 0;
  let extra = h2 >>> 0;
  for (let i = 0; i < 6; i += 1) {
    const idx = (combined + extra + i * 7) % alphabet.length;
    suffix += alphabet[idx];
    combined = Math.floor(combined / alphabet.length);
    extra = (extra * 13 + 5) >>> 0;
  }
  return `BR${suffix}`;
}

function mapReferralProfile(uid: string, data: Record<string, unknown>): ReferralProfile {
  return {
    uid: String(data.uid || uid),
    code: normalizeReferralCode(String(data.code || '')),
    referredByUid: String(data.referredByUid || ''),
    referredByCode: normalizeReferralCode(String(data.referredByCode || '')),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapReferralCodeIndex(code: string, data: Record<string, unknown>): ReferralCodeIndex {
  return {
    code: normalizeReferralCode(String(data.code || code)),
    ownerUid: String(data.ownerUid || ''),
    ownerName: String(data.ownerName || 'Box Review Member'),
    referralCount: Math.max(0, Math.floor(Number(data.referralCount || 0))),
    totalReferralEarned: roundMoney(Number(data.totalReferralEarned || 0)),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapReferralRecord(id: string, data: Record<string, unknown>): ReferralRecord {
  return {
    id: String(data.id || id),
    referrerUid: String(data.referrerUid || ''),
    referrerCode: normalizeReferralCode(String(data.referrerCode || '')),
    referredUid: String(data.referredUid || ''),
    referredName: String(data.referredName || 'Member'),
    rewardAmount: roundMoney(Number(data.rewardAmount || REFERRAL_REWARD_USDT)),
    status: data.status === 'pending' ? 'pending' : 'credited',
    txId: String(data.txId || ''),
    createdAt: toIsoString(data.createdAt),
    creditedAt: toNullableIso(data.creditedAt),
  };
}

export async function ensureUserReferralCode(user: User): Promise<{
  profile: ReferralProfile;
  codeIndex: ReferralCodeIndex;
}> {
  const safeUid = sanitizeDocId(user.uid);
  const profileRef = doc(db, 'referralProfiles', safeUid);

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `referralProfiles/${safeUid}`);
  }

  if (profileSnap.exists()) {
    const profile = mapReferralProfile(safeUid, profileSnap.data());
    const codeRef = doc(db, 'referralCodes', profile.code);
    let codeSnap;
    try {
      codeSnap = await getDoc(codeRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `referralCodes/${profile.code}`);
    }
    if (codeSnap.exists()) {
      return {
        profile,
        codeIndex: mapReferralCodeIndex(profile.code, codeSnap.data()),
      };
    }
  }

  // Ensure the user's wallet exists first so incoming referrals can atomically credit it
  await ensureAndLoadWallet(safeUid);

  const ownerName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    'Box Review Member'
  )
    .trim()
    .slice(0, 120);

  let chosenCode = '';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateCandidateCode(
      safeUid,
      attempt === 0 ? '' : `${attempt}_${Math.random().toString(36).slice(2, 6)}`
    );
    let existingCodeSnap;
    try {
      existingCodeSnap = await getDoc(doc(db, 'referralCodes', candidate));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `referralCodes/${candidate}`);
    }
    if (!existingCodeSnap.exists()) {
      chosenCode = candidate;
      break;
    }
    if (existingCodeSnap.data()?.ownerUid === safeUid) {
      chosenCode = candidate;
      break;
    }
  }

  if (!chosenCode) {
    chosenCode = normalizeReferralCode(`BR${Date.now().toString(36).slice(-6)}`);
  }

  const batch = writeBatch(db);
  const codeRef = doc(db, 'referralCodes', chosenCode);

  batch.set(codeRef, {
    code: chosenCode,
    ownerUid: safeUid,
    ownerName,
    referralCount: 0,
    totalReferralEarned: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(profileRef, {
    uid: safeUid,
    code: chosenCode,
    referredByUid: '',
    referredByCode: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `referralProfiles/${safeUid}`);
  }

  const nowIso = new Date().toISOString();
  return {
    profile: {
      uid: safeUid,
      code: chosenCode,
      referredByUid: '',
      referredByCode: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    codeIndex: {
      code: chosenCode,
      ownerUid: safeUid,
      ownerName,
      referralCount: 0,
      totalReferralEarned: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function loadUserReferralData(user: User): Promise<{
  profile: ReferralProfile;
  codeIndex: ReferralCodeIndex;
  myReferrals: ReferralRecord[];
}> {
  const safeUid = sanitizeDocId(user.uid);
  const { profile, codeIndex } = await ensureUserReferralCode(user);

  let myReferrals: ReferralRecord[] = [];
  try {
    const q = query(
      collection(db, 'referrals'),
      where('referrerUid', '==', safeUid),
      limit(100)
    );
    const snap = await getDocs(q);
    myReferrals = snap.docs
      .map((d) => mapReferralRecord(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }

  return { profile, codeIndex, myReferrals };
}

export async function loadAllReferralsAdmin(): Promise<ReferralRecord[]> {
  try {
    const q = query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReferralRecord(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }
}

export async function lookupReferralCodeOwner(
  rawCode: string
): Promise<ReferralCodeIndex | null> {
  const code = normalizeReferralCode(rawCode);
  if (code.length < 4) return null;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    if (!snap.exists()) return null;
    return mapReferralCodeIndex(code, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `referralCodes/${code}`);
  }
}

export async function redeemReferralCode(params: {
  user: User;
  rawCode: string;
}): Promise<ReferralRecord> {
  const safeUid = sanitizeDocId(params.user.uid);
  const code = normalizeReferralCode(params.rawCode);

  if (code.length < 4 || code.length > 24) {
    throw new Error('Please enter a valid referral code (at least 4 characters).');
  }

  const { profile } = await ensureUserReferralCode(params.user);

  if (profile.referredByUid) {
    throw new Error(`You already used referral code ${profile.referredByCode}.`);
  }
  if (profile.code === code) {
    throw new Error('You cannot use your own referral code.');
  }

  const referralRef = doc(db, 'referrals', safeUid);
  let existingReferralSnap;
  try {
    existingReferralSnap = await getDoc(referralRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `referrals/${safeUid}`);
  }
  if (existingReferralSnap.exists()) {
    throw new Error('A referral code has already been redeemed on this account.');
  }

  const codeRef = doc(db, 'referralCodes', code);
  let codeSnap;
  try {
    codeSnap = await getDoc(codeRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `referralCodes/${code}`);
  }
  if (!codeSnap.exists()) {
    throw new Error(`Referral code "${code}" was not found.`);
  }

  const codeIndex = mapReferralCodeIndex(code, codeSnap.data());
  if (!codeIndex.ownerUid || codeIndex.ownerUid === safeUid) {
    throw new Error('You cannot use your own referral code.');
  }

  const referredName = (
    params.user.displayName ||
    params.user.email?.split('@')[0] ||
    'Box Review Member'
  )
    .trim()
    .slice(0, 120);

  const txId = sanitizeDocId(`tx_ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const batch = writeBatch(db);

  batch.set(referralRef, {
    id: safeUid,
    referrerUid: codeIndex.ownerUid,
    referrerCode: code,
    referredUid: safeUid,
    referredName,
    rewardAmount: REFERRAL_REWARD_USDT,
    status: 'credited',
    txId,
    createdAt: serverTimestamp(),
    creditedAt: serverTimestamp(),
  });

  batch.update(codeRef, {
    referralCount: increment(1),
    totalReferralEarned: increment(REFERRAL_REWARD_USDT),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'referralProfiles', safeUid), {
    referredByUid: codeIndex.ownerUid,
    referredByCode: code,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'wallets', codeIndex.ownerUid), {
    balance: increment(REFERRAL_REWARD_USDT),
    totalEarned: increment(REFERRAL_REWARD_USDT),
    lastReferralId: safeUid,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'walletTransactions', txId), {
    id: txId,
    uid: codeIndex.ownerUid,
    type: 'referral_reward',
    amount: REFERRAL_REWARD_USDT,
    description: `Referral reward (${REFERRAL_REWARD_USDT.toFixed(2)} USDT) from ${referredName}`.slice(
      0,
      240
    ),
    referenceId: safeUid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `referrals/${safeUid}`);
  }

  clearStoredPendingReferralCode();

  const nowIso = new Date().toISOString();
  return {
    id: safeUid,
    referrerUid: codeIndex.ownerUid,
    referrerCode: code,
    referredUid: safeUid,
    referredName,
    rewardAmount: REFERRAL_REWARD_USDT,
    status: 'credited',
    txId,
    createdAt: nowIso,
    creditedAt: nowIso,
  };
}

export async function creditPendingReferralAdmin(record: ReferralRecord): Promise<void> {
  if (record.status === 'credited') return;
  const safeReferredUid = sanitizeDocId(record.referredUid);
  const safeReferrerUid = sanitizeDocId(record.referrerUid);
  const safeCode = normalizeReferralCode(record.referrerCode);
  const txId = sanitizeDocId(record.txId || `tx_ref_${Date.now()}`);

  const batch = writeBatch(db);
  batch.update(doc(db, 'referrals', safeReferredUid), {
    status: 'credited',
    creditedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'referralCodes', safeCode), {
    referralCount: increment(1),
    totalReferralEarned: increment(REFERRAL_REWARD_USDT),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'wallets', safeReferrerUid), {
    balance: increment(REFERRAL_REWARD_USDT),
    totalEarned: increment(REFERRAL_REWARD_USDT),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'walletTransactions', txId), {
    id: txId,
    uid: safeReferrerUid,
    type: 'referral_reward',
    amount: REFERRAL_REWARD_USDT,
    description: `Referral reward (${REFERRAL_REWARD_USDT.toFixed(2)} USDT) from ${record.referredName}`.slice(
      0,
      240
    ),
    referenceId: safeReferredUid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `referrals/${safeReferredUid}`);
  }
}
