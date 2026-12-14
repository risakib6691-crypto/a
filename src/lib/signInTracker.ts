import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { SignInAnalyticsSummary, UserSignInEvent, UserSignInProfile } from '../types';
import { auth, db } from './googleAuth';

export const OWNER_ADMIN_EMAIL = 'risakib6691@gmail.com';
export const OWNER_ADMIN_EMAILS = ['risakib6691@gmail.com', 'sakibtc85@gmail.com'];

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isOwnerAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  const normalized = user.email.toLowerCase();
  return OWNER_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized);
}

export async function checkAdminAccess(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isOwnerAdmin(user)) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

function toMillis(val: unknown): number | null {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return null;
}

const recordedSessionUids = new Set<string>();

export async function recordUserSignIn(
  user: User,
  authMethod: 'google_popup' | 'google_one_tap',
  forceEvent = true
): Promise<void> {
  if (!user.uid || !user.emailVerified) return;

  const displayName = (user.displayName || user.email?.split('@')[0] || 'Google User').slice(0, 120);
  const email = (user.email || '').slice(0, 160);
  const photoUrl = (user.photoURL || '').slice(0, 500);

  const profilePath = `signInProfiles/${user.uid}`;
  const profileRef = doc(db, 'signInProfiles', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        email,
        ...(photoUrl ? { photoUrl } : {}),
        signInCount: 1,
        firstSignInAt: serverTimestamp(),
        lastSignInAt: serverTimestamp(),
      });
      recordedSessionUids.add(user.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  } else if (forceEvent || !recordedSessionUids.has(user.uid)) {
    try {
      await updateDoc(profileRef, {
        displayName,
        email,
        ...(photoUrl ? { photoUrl } : {}),
        signInCount: increment(1),
        lastSignInAt: serverTimestamp(),
      });
      recordedSessionUids.add(user.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  } else {
    return;
  }

  // Record append-only sign-in event
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const eventPath = `signInEvents/${eventId}`;
  try {
    await setDoc(doc(db, 'signInEvents', eventId), {
      uid: user.uid,
      displayName,
      email,
      authMethod,
      signedInAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, eventPath);
  }
}

export async function ensureUserSignInRecorded(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  if (recordedSessionUids.has(user.uid)) return;
  await recordUserSignIn(user, 'google_popup', false);
}

export async function fetchMySignInProfile(uid: string): Promise<UserSignInProfile | null> {
  const path = `signInProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'signInProfiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      displayName: String(d.displayName || ''),
      email: String(d.email || ''),
      photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
      signInCount: Number(d.signInCount || 1),
      firstSignInAt: toMillis(d.firstSignInAt),
      lastSignInAt: toMillis(d.lastSignInAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOwnerSignInAnalytics(): Promise<SignInAnalyticsSummary> {
  const profilesPath = 'signInProfiles';
  const eventsPath = 'signInEvents';

  let totalUsers = 0;
  try {
    const countSnap = await getCountFromServer(collection(db, profilesPath));
    totalUsers = countSnap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, profilesPath);
  }

  let profiles: UserSignInProfile[] = [];
  try {
    const q = query(
      collection(db, profilesPath),
      orderBy('lastSignInAt', 'desc'),
      limit(500)
    );
    const snap = await getDocs(q);
    profiles = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        displayName: String(d.displayName || ''),
        email: String(d.email || ''),
        photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
        signInCount: Number(d.signInCount || 1),
        firstSignInAt: toMillis(d.firstSignInAt),
        lastSignInAt: toMillis(d.lastSignInAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, profilesPath);
  }

  let recentEvents: UserSignInEvent[] = [];
  try {
    const eq = query(
      collection(db, eventsPath),
      orderBy('signedInAt', 'desc'),
      limit(100)
    );
    const eSnap = await getDocs(eq);
    recentEvents = eSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        uid: String(d.uid || ''),
        displayName: String(d.displayName || ''),
        email: String(d.email || ''),
        authMethod: d.authMethod === 'google_one_tap' ? 'google_one_tap' : 'google_popup',
        signedInAt: toMillis(d.signedInAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, eventsPath);
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  const totalSessions = profiles.reduce((acc, p) => acc + (p.signInCount || 0), 0);
  const signedInToday = profiles.filter((p) => (p.lastSignInAt || 0) >= todayMs).length;

  return {
    totalUsers,
    totalSessions,
    signedInToday,
    profiles,
    recentEvents,
  };
}
