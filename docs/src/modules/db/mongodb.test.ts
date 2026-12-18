/// <reference types="mocha" />

import { expect } from 'chai';
import type { MongoClient } from 'mongodb';
import {
  MONGO_CLIENT_OPTIONS,
  __setMongoClientFactoryForTests,
  getDb,
  isDbUnavailableError,
} from './mongodb';

function namedError(name: string, message = name) {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe('docs mongodb client', () => {
  afterEach(() => {
    __setMongoClientFactoryForTests(null);
  });

  it('fails fast on server selection', () => {
    expect(MONGO_CLIENT_OPTIONS.serverSelectionTimeoutMS).to.be.at.most(5000);
  });

  it('does not cache a failed connect; the next getDb retries and succeeds', async () => {
    let connects = 0;
    const db = { databaseName: 'test' };
    __setMongoClientFactoryForTests(() => {
      const client = {
        connect: async () => {
          connects += 1;
          if (connects === 1) {
            throw namedError('MongoServerSelectionError');
          }
          return client;
        },
        close: async () => {},
        db: () => db,
      };
      return client as unknown as MongoClient;
    });

    let firstError: unknown;
    try {
      await getDb();
    } catch (error) {
      firstError = error;
    }
    expect(isDbUnavailableError(firstError)).to.equal(true);

    expect(await getDb()).to.equal(db);
    expect(await getDb()).to.equal(db);
    expect(connects).to.equal(2);
  });

  it('classifies unreachable-database errors, including wrapped causes', () => {
    expect(isDbUnavailableError(namedError('MongoServerSelectionError'))).to.equal(true);
    expect(isDbUnavailableError(namedError('MongoNetworkError'))).to.equal(true);
    const wrapped = new Error('outer', { cause: namedError('MongoNetworkTimeoutError') });
    expect(isDbUnavailableError(wrapped)).to.equal(true);
    expect(isDbUnavailableError(new Error('boom'))).to.equal(false);
    expect(isDbUnavailableError(namedError('MongoServerError'))).to.equal(false);
    expect(isDbUnavailableError(undefined)).to.equal(false);
  });
});
