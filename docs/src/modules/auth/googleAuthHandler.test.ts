/// <reference types="mocha" />

import { expect } from 'chai';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { AuthResult } from './authStore';
import { createGoogleAuthHandler } from './googleAuthHandler';

function fakeRes() {
  const state: { status?: number; body?: any } = {};
  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(body: unknown) {
      state.body = body;
      return res;
    },
  };
  return { res: res as unknown as NextApiResponse, state };
}

const req = { method: 'POST', body: { token: 'id-token' } } as NextApiRequest;
const authResult = { access_token: 't', user: { id: '1' } } as AuthResult;

const logger = { warn: () => {}, error: () => {} };

describe('POST /api/auth/google handler', () => {
  it('returns 401 Invalid Google token only when verification fails', async () => {
    const handler = createGoogleAuthHandler({
      logger,
      getClientId: () => 'client',
      verifyIdToken: async () => {
        throw new Error('Wrong recipient');
      },
    });
    const { res, state } = fakeRes();
    await handler(req, res);
    expect(state.status).to.equal(401);
    expect(state.body.message).to.equal('Invalid Google token');
  });

  it('returns 503 (not 401) when sign-in fails after verification', async () => {
    const handler = createGoogleAuthHandler({
      logger,
      getClientId: () => 'client',
      verifyIdToken: async () => ({ email: 'a@b.com', name: 'A' }) as any,
      login: async () => {
        throw new Error('jwt sign failed');
      },
    });
    const { res, state } = fakeRes();
    await handler(req, res);
    expect(state.status).to.equal(503);
    expect(state.body.message).to.not.equal('Invalid Google token');
  });

  it('returns 200 and sets the session on success', async () => {
    let sessionSet = false;
    const handler = createGoogleAuthHandler({
      getClientId: () => 'client',
      verifyIdToken: async () => ({ email: 'a@b.com' }) as any,
      login: async () => authResult,
      setSession: () => {
        sessionSet = true;
      },
    });
    const { res, state } = fakeRes();
    await handler(req, res);
    expect(state.status).to.equal(200);
    expect(state.body).to.equal(authResult);
    expect(sessionSet).to.equal(true);
  });
});
