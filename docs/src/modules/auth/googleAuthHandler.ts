import type { NextApiRequest, NextApiResponse } from 'next';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { type AuthResult, loginWithGooglePayload } from 'docs/src/modules/auth/authStore';
import { setAuthSession } from 'docs/src/modules/auth/session';

export interface GoogleAuthHandlerDeps {
  getClientId: () => string | undefined;
  verifyIdToken: (token: string, clientId: string) => Promise<TokenPayload | undefined>;
  login: (email: string, name: string, picture?: string) => Promise<AuthResult>;
  setSession: (res: NextApiResponse, result: AuthResult) => void;
  logger: Pick<Console, 'warn' | 'error'>;
}

const defaultDeps: GoogleAuthHandlerDeps = {
  getClientId: () => process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  verifyIdToken: async (token, clientId) => {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken: token, audience: clientId });
    return ticket.getPayload();
  },
  login: loginWithGooglePayload,
  setSession: setAuthSession,
  logger: console,
};

/**
 * POST /api/auth/google. Only a failed Google ID-token verification is a 401;
 * anything after verification (DB, JWT, cookies) is a server-side failure and
 * returns 503 so it is never mistaken for a bad token.
 */
export function createGoogleAuthHandler(overrides: Partial<GoogleAuthHandlerDeps> = {}) {
  const deps: GoogleAuthHandlerDeps = { ...defaultDeps, ...overrides };

  return async function googleAuthHandler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
      return res.status(405).json({ message: 'Method not allowed' });
    }

    const { token } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Token is required' });
    }

    const clientId = deps.getClientId();
    if (!clientId) {
      return res.status(500).json({ message: 'Google login is not configured' });
    }

    let payload: TokenPayload | undefined;
    try {
      payload = await deps.verifyIdToken(token, clientId);
    } catch (error) {
      deps.logger.warn('[auth/google] Google ID token verification failed', error);
      return res.status(401).json({ message: 'Invalid Google token' });
    }

    if (!payload || !payload.email) {
      return res.status(401).json({ message: 'Google token missing email' });
    }

    try {
      const name = payload.name || payload.email.split('@')[0];
      const result = await deps.login(payload.email, name, payload.picture);
      deps.setSession(res, result);
      return res.status(200).json(result);
    } catch (error) {
      deps.logger.error('[auth/google] Sign-in failed after Google verification', error);
      return res.status(503).json({ message: 'Sign-in is temporarily unavailable. Please try again shortly.' });
    }
  };
}
