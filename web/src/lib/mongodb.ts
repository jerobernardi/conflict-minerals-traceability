/**
 * web/src/lib/mongodb.ts
 *
 * Singleton MongoDB connection that survives Next.js hot reload in development.
 *
 * Without this singleton, each hot-reload cycle creates a new mongoose.connect()
 * call while the old connection is still alive. MongoDB's default connection limit
 * (100) is exhausted quickly in active dev sessions.
 *
 * Pattern: attach the cached connection to `global` so it is reused across
 * module re-evaluations that Next.js triggers during HMR. The cache is typed
 * via a global declaration to keep strict mode happy.
 */

import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error(
    "MONGODB_URI is not defined. Add it to .env.local — see .env.local.example"
  );
}

// ---------------------------------------------------------------------------
// Global cache declaration
// ---------------------------------------------------------------------------

/**
 * Extends NodeJS.Global with the mongoose connection cache so the object
 * survives across Next.js hot-reload module re-evaluations in development.
 * This declaration lives here (not in global.d.ts) because it is the only
 * consumer and must not pollute the global type namespace for client bundles.
 */
declare global {
  var mongoose:
    | {
        conn: mongoose.Connection | null;
        promise: Promise<mongoose.Connection> | null;
      }
    | undefined;
}

const cached = global.mongoose ?? { conn: null, promise: null };
global.mongoose = cached;

// ---------------------------------------------------------------------------
// Connection factory
// ---------------------------------------------------------------------------

/**
 * Returns the active Mongoose connection, creating it on first call.
 *
 * All API route handlers that need MongoDB must call this and await the result
 * before touching any model. Never import mongoose or call mongoose.connect()
 * anywhere else in the application.
 *
 * @returns Resolved Mongoose Connection instance.
 */
export async function connectToDatabase(): Promise<mongoose.Connection> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI!, {
        bufferCommands: false,
      })
      .then((m) => m.connection);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export default connectToDatabase;
