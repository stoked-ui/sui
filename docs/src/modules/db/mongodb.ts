import { MongoClient, Db, type MongoClientOptions } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/stoked-media';

/**
 * Fail fast when the cluster is unreachable (e.g. an Atlas access-list
 * rejection) instead of the 30s driver default, which outlives the API
 * Lambda / CloudFront budget and turns into an opaque timeout.
 */
export const MONGO_CLIENT_OPTIONS: MongoClientOptions = {
  appName: 'stoked-ui-docs',
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 5000,
};

type ClientFactory = () => MongoClient;

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let clientFactory: ClientFactory = () => new MongoClient(MONGODB_URI, MONGO_CLIENT_OPTIONS);
let clientPromise: Promise<MongoClient> | undefined;

function getCached(): Promise<MongoClient> | undefined {
  // In dev, keep the client on global so it survives HMR reloads.
  return process.env.NODE_ENV === 'development' ? global._mongoClientPromise : clientPromise;
}

function setCached(promise: Promise<MongoClient> | undefined) {
  if (process.env.NODE_ENV === 'development') {
    global._mongoClientPromise = promise;
  } else {
    clientPromise = promise;
  }
}

/**
 * Connects lazily and never caches a failed connection: a rejected connect is
 * dropped so the next call retries. Previously a module-load connect failure
 * stayed cached for the life of the Lambda container, so the app stayed broken
 * after the database came back until the next cold start.
 */
export function getClient(): Promise<MongoClient> {
  const cached = getCached();
  if (cached) {
    return cached;
  }

  const client = clientFactory();
  const promise = client.connect().catch((error) => {
    if (getCached() === promise) {
      setCached(undefined);
    }
    client.close().catch(() => {});
    throw error;
  });
  setCached(promise);
  return promise;
}

export async function getDb(): Promise<Db> {
  const c = await getClient();
  return c.db();
}

const DB_UNAVAILABLE_ERROR_NAMES = new Set([
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoTopologyClosedError',
  'MongoNotConnectedError',
]);

/** True when the error means the database could not be reached at all. */
export function isDbUnavailableError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const name = (current as { name?: unknown }).name;
    if (typeof name === 'string' && DB_UNAVAILABLE_ERROR_NAMES.has(name)) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Test hook: swap the client factory and clear any cached connection. */
export function __setMongoClientFactoryForTests(factory: ClientFactory | null) {
  clientFactory = factory ?? (() => new MongoClient(MONGODB_URI, MONGO_CLIENT_OPTIONS));
  setCached(undefined);
}
