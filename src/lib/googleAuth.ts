import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'] as const;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage/Firestore)
let cachedGmailAccessToken: string | null = null;

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testFirestoreConnection();

const createGoogleProvider = (options?: {
  loginHint?: string | null;
  includeGmailScope?: boolean;
  forceConsent?: boolean;
}) => {
  const provider = new GoogleAuthProvider();
  if (options?.includeGmailScope) {
    for (const scope of GMAIL_SCOPES) {
      provider.addScope(scope);
    }
  }
  const params: Record<string, string> = {};
  if (options?.loginHint) {
    params.login_hint = options.loginHint;
  }
  if (options?.forceConsent) {
    params.prompt = 'consent';
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: (notificationCallback?: (notification: {
            isNotDisplayed: () => boolean;
            isSkippedMoment: () => boolean;
            getNotDisplayedReason?: () => string;
          }) => void) => void;
          disableAutoSelect: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

export const initAuth = (
  onSignedIn: (user: User) => void,
  onSignedOut: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      onSignedIn(user);
    } else {
      cachedGmailAccessToken = null;
      onSignedOut();
    }
  });
};

export const googleSignIn = async (loginHint?: string | null): Promise<User> => {
  const provider = createGoogleProvider({
    loginHint,
    includeGmailScope: true,
  });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedGmailAccessToken = credential.accessToken;
  }
  return result.user;
};

export const connectGmailInbox = async (
  loginHint?: string | null
): Promise<{ user: User; accessToken: string }> => {
  const provider = createGoogleProvider({
    loginHint,
    includeGmailScope: true,
    forceConsent: true,
  });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain Gmail inbox permission token from Google Sign-In.');
  }
  cachedGmailAccessToken = credential.accessToken;
  return { user: result.user, accessToken: credential.accessToken };
};

function isFedCmAllowedInDocument(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const docAny = document as unknown as {
    featurePolicy?: { allowsFeature?: (feature: string) => boolean };
    permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
  };
  const policy = docAny.permissionsPolicy || docAny.featurePolicy;
  if (policy && typeof policy.allowsFeature === 'function') {
    try {
      if (!policy.allowsFeature('identity-credentials-get')) {
        return false;
      }
    } catch {
      return false;
    }
  }
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

export const initGoogleOneTap = (
  onOneTapFirebaseUser: (user: User) => void,
  onStatusChange?: (status: 'ready' | 'dismissed' | 'unavailable') => void
) => {
  const clientId = firebaseConfig.oAuthClientId;
  if (!clientId || typeof window === 'undefined') {
    onStatusChange?.('unavailable');
    return;
  }

  if (!isFedCmAllowedInDocument()) {
    onStatusChange?.('unavailable');
    return;
  }

  let attempts = 0;
  const tryInit = () => {
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: { credential: string }) => {
            if (!response?.credential) return;
            try {
              const cred = GoogleAuthProvider.credential(response.credential);
              const result = await signInWithCredential(auth, cred);
              onOneTapFirebaseUser(result.user);
            } catch (err) {
              console.error('Google One Tap Firebase sign-in error:', err);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: false,
          use_fedcm_for_prompt: true,
        });

        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            onStatusChange?.('dismissed');
          } else {
            onStatusChange?.('ready');
          }
        });
      } catch (err) {
        console.warn('Google One Tap initialization notice:', err);
        onStatusChange?.('unavailable');
      }
      return;
    }

    attempts += 1;
    if (attempts < 15) {
      setTimeout(tryInit, 300);
    } else {
      onStatusChange?.('unavailable');
    }
  };

  tryInit();
};

export const logout = async (): Promise<void> => {
  cachedGmailAccessToken = null;
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    // Ignore if GIS isn't initialized
  }
  await auth.signOut();
};
