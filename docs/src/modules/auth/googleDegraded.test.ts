/// <reference types="mocha" />

import { expect } from 'chai';
import * as jwt from 'jsonwebtoken';
import type { MongoClient } from 'mongodb';
import { __setMongoClientFactoryForTests, isDbUnavailableError } from 'docs/src/modules/db/mongodb';
import {
  __setAuthLoggerForTests,
  DEGRADED_SESSION_EXPIRES_IN_SECONDS,
  loginWithGooglePayload,
  verifyToken,
} from './authStore';

function namedError(name: string) {
  const error = new Error(name);
  error.name = name;
  return error;
}

function unreachableDb(errorName: string) {
  __setMongoClientFactoryForTests(
    () =>
      ({
        connect: async () => {
          throw namedError(errorName);
        },
        close: async () => {},
      }) as unknown as MongoClient,
  );
}

describe('Google login when MongoDB is unreachable', () => {
  let logged: unknown[][] = [];

  beforeEach(() => {
    logged = [];
    __setAuthLoggerForTests({ error: (...args: unknown[]) => logged.push(args) });
  });

  afterEach(() => {
    __setMongoClientFactoryForTests(null);
    __setAuthLoggerForTests(null);
  });

  it('issues a 1h degraded admin session for an auto-domain email', async () => {
    unreachableDb('MongoServerSelectionError');
    const result = await loginWithGooglePayload('Brian@stokd.cloud', 'Brian', 'https://pic');

    expect(result.user.role).to.equal('admin');
    expect(result.user.degraded).to.equal(true);
    expect(result.user.email).to.equal('brian@stokd.cloud');
    expect(result.user.id).to.match(/^[0-9a-f]{24}$/);

    const claims = verifyToken(result.access_token) as jwt.JwtPayload & { degraded?: boolean };
    expect(claims.degraded).to.equal(true);
    expect(claims.sub).to.equal(result.user.id);
    expect(claims.exp! - claims.iat!).to.equal(DEGRADED_SESSION_EXPIRES_IN_SECONDS);
    expect(DEGRADED_SESSION_EXPIRES_IN_SECONDS).to.equal(3600);
    expect(logged).to.have.length(1);
  });

  it("gives other users the baseline 'totally stoked' role", async () => {
    unreachableDb('MongoNetworkError');
    const result = await loginWithGooglePayload('someone@example.com', 'Someone');

    expect(result.user.role).to.equal('totally stoked');
    expect(result.user.degraded).to.equal(true);
    const claims = jwt.decode(result.access_token) as jwt.JwtPayload;
    expect(claims.exp! - claims.iat!).to.equal(3600);
  });

  it('still throws for errors that are not DB-unavailability', async () => {
    unreachableDb('MongoServerError');
    let thrown: unknown;
    try {
      await loginWithGooglePayload('someone@example.com', 'Someone');
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error)?.name).to.equal('MongoServerError');
  });

  it('classifies DB-unavailable errors', () => {
    expect(isDbUnavailableError(namedError('MongoServerSelectionError'))).to.equal(true);
    expect(isDbUnavailableError(namedError('MongoNetworkError'))).to.equal(true);
    expect(isDbUnavailableError(new Error('generic'))).to.equal(false);
  });
});
