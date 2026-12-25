export interface AuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isGuest?: boolean;
}

export const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/youtube.readonly',
];

const DEFAULT_GOOGLE_CLIENT_ID =
  '261398294480-0ugqcs3k2f5avkrqsfvo8q2os5afv95q.apps.googleusercontent.com';

const SESSION_KEY = 'usic_google_oauth_session_v2';
const LEGACY_WEBVIEW_KEY = 'usic_webview_session';
// Google OAuth access tokens typically live 60 minutes; expire slightly early to avoid 401s.
const TOKEN_TTL_MS = 55 * 60 * 1000;

interface StoredOAuthSession {
  user: AuthUser;
  accessToken: string;
  issuedAt: number;
  expiresAt: number;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            include_granted_scopes?: boolean;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let cachedSession: StoredOAuthSession | null = null;

function getClientId(): string {
  const fromEnv = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return fromEnv || DEFAULT_GOOGLE_CLIENT_ID;
}

export function hasOAuthClientId(): boolean {
  return Boolean(getClientId());
}

function purgeLegacyFakeSession() {
  try {
    localStorage.removeItem(LEGACY_WEBVIEW_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readStoredSession(): StoredOAuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOAuthSession>;
    if (!parsed.accessToken || !parsed.user?.uid || !parsed.expiresAt) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      user: parsed.user,
      accessToken: parsed.accessToken,
      issuedAt: parsed.issuedAt ?? Date.now(),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredOAuthSession) {
  cachedSession = session;
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

function ensureGsiLoaded(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="accounts.google.com/gsi/client"]'
    );
    const timeout = window.setTimeout(() => {
      reject(new Error('Google Sign-In script timed out. Check your connection or ad blocker.'));
    }, 10000);

    const handleLoad = () => {
      window.clearTimeout(timeout);
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        reject(new Error('Google Sign-In failed to initialize.'));
      }
    };

    const handleError = () => {
      window.clearTimeout(timeout);
      reject(new Error('Could not load Google Sign-In. Check your connection or ad blocker.'));
    };

    if (existing) {
      existing.addEventListener('load', handleLoad, { once: true });
      existing.addEventListener('error', handleError, { once: true });
      // Poll briefly in case the async script already finished loading right before listeners attached
      const poll = window.setInterval(() => {
        if (window.google?.accounts?.oauth2) {
          window.clearInterval(poll);
          window.clearTimeout(timeout);
          resolve();
        }
      }, 100);
      window.setTimeout(() => window.clearInterval(poll), 10000);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = handleLoad;
    script.onerror = handleError;
    document.head.appendChild(script);
  });
}

async function fetchGoogleProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return {
      uid: `google-${Date.now()}`,
      displayName: 'YouTube Music Account',
      email: null,
      photoURL: null,
    };
  }
  const info = (await res.json()) as {
    sub?: string;
    name?: string;
    email?: string;
    picture?: string;
  };
  return {
    uid: info.sub || `google-${Date.now()}`,
    displayName: info.name || 'YouTube Music Account',
    email: info.email || null,
    photoURL: info.picture || null,
  };
}

export const initAuth = (
  onAuthSuccess?: (user: AuthUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  purgeLegacyFakeSession();

  const restored = readStoredSession();
  if (restored) {
    cachedSession = restored;
    onAuthSuccess?.(restored.user, restored.accessToken);
  } else {
    cachedSession = null;
    onAuthFailure?.();
  }

  return () => {};
};

export const googleSignIn = async (forceConsent = false): Promise<{
  user: AuthUser;
  accessToken: string;
}> => {
  purgeLegacyFakeSession();
  const clientId = getClientId();
  if (!clientId) {
    throw new Error('Google OAuth client ID is not configured (set VITE_GOOGLE_CLIENT_ID).');
  }

  await ensureGsiLoaded();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Sign-In is unavailable in this browser.');
  }

  const tokenResponse = await new Promise<GoogleTokenResponse>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      prompt: forceConsent ? 'consent select_account' : 'select_account',
      include_granted_scopes: true,
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        if (!resp.access_token) {
          reject(new Error('Google sign-in did not return an access token.'));
          return;
        }
        resolve(resp);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Sign-in window was closed before finishing.'));
          return;
        }
        if (err?.type === 'popup_failed_to_open') {
          reject(new Error('Pop-up was blocked by your browser. Allow pop-ups and try again.'));
          return;
        }
        reject(new Error(err?.message || 'Google sign-in was cancelled or blocked.'));
      },
    });
    client.requestAccessToken({
      prompt: forceConsent ? 'consent select_account' : 'select_account',
    });
  });

  const accessToken = tokenResponse.access_token!;
  const expiresInMs = tokenResponse.expires_in
    ? Math.max(60_000, (tokenResponse.expires_in - 120) * 1000)
    : TOKEN_TTL_MS;
  const user = await fetchGoogleProfile(accessToken);
  const now = Date.now();

  saveStoredSession({
    user,
    accessToken,
    issuedAt: now,
    expiresAt: now + expiresInMs,
  });

  return { user, accessToken };
};

export const getAuthErrorMessage = (err: unknown): string => {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Could not complete Google sign-in. Please allow pop-ups and try again.';
};

export const getAccessToken = (): string | null => {
  if (cachedSession && Date.now() < cachedSession.expiresAt) {
    return cachedSession.accessToken;
  }
  const restored = readStoredSession();
  if (restored) {
    cachedSession = restored;
    return restored.accessToken;
  }
  return null;
};

export const getSessionMeta = () => ({
  issuedAt: cachedSession?.issuedAt ?? null,
  expiresAt: cachedSession?.expiresAt ?? null,
});

export const clearAccessToken = () => {
  cachedSession = null;
  purgeLegacyFakeSession();
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const logout = async () => {
  const token = cachedSession?.accessToken;
  clearAccessToken();
  if (token && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(token);
    } catch {
      // Ignore revoke errors
    }
  }
};
