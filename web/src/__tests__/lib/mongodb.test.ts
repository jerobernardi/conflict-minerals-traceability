/**
 * web/src/__tests__/lib/mongodb.test.ts
 *
 * Unit tests for web/src/lib/mongodb.ts
 *
 * Strategy:
 *  - mongoose is mocked entirely — no real MongoDB connection is ever made.
 *  - Because mongodb.ts reads process.env.MONGODB_URI and throws at module
 *    evaluation time when the variable is absent, each test that needs a fresh
 *    module state uses vi.resetModules() + dynamic import() to force a new
 *    module evaluation cycle.
 *  - freshImport() resets the module registry and the global cache, then
 *    re-imports the SUT and the mongoose mock together so callers always hold
 *    the exact spy instance that the module under test captured.
 */

import { describe, it, expect, vi, afterEach } from "vitest";

// ---------------------------------------------------------------------------
// Mongoose mock — declared before any SUT module is loaded.
// ---------------------------------------------------------------------------
vi.mock("mongoose", () => {
  // Must be a regular `function`, NOT an arrow function, to be newable.
  // eslint-disable-next-line prefer-arrow-callback
  const Schema = vi.fn(function MockSchema(
    this: Record<string, unknown>
  ) {
    this.index = vi.fn().mockReturnThis();
  });
  Schema.Types = { ObjectId: "ObjectId" };

  return {
    default: {
      connect: vi.fn().mockResolvedValue({ connection: {} }),
      model: vi.fn().mockReturnValue({}),
      models: {},
      connection: {},
    },
    Schema,
    Document: {},
    Model: {},
  };
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TEST_URI = "mongodb://localhost:27017/test-db";

// ---------------------------------------------------------------------------
// freshImport
//
// Accepts an optional pre-seeded globalCache value. The seed is applied
// AFTER vi.resetModules() clears the module registry but BEFORE the SUT
// module is imported, so the top-level `const cached = global.mongoose ?? ...`
// line in mongodb.ts picks it up.
//
// Returns connectToDatabase and the live mongoose spy instance.
// ---------------------------------------------------------------------------
async function freshImport(
  preSeededCache?: { conn: unknown; promise: unknown } | null
) {
  vi.resetModules();

  // Apply the global cache seed (or clear it) before the module loads.
  if (preSeededCache != null) {
    (globalThis as Record<string, unknown>).mongoose = preSeededCache;
  } else {
    (globalThis as Record<string, unknown>).mongoose = undefined;
  }

  // Import SUT — it captures global.mongoose at evaluation time.
  const { connectToDatabase } = await import("@/lib/mongodb");

  // Re-import the mock to get the spy instance the SUT is using.
  const { default: mongoose } = await import("mongoose");

  // Clear any calls that happened during module evaluation.
  vi.mocked(mongoose.connect).mockClear();

  return { connectToDatabase, mongoose };
}

// ---------------------------------------------------------------------------
// Cleanup after each test
// ---------------------------------------------------------------------------

afterEach(() => {
  delete process.env.MONGODB_URI;
  (globalThis as Record<string, unknown>).mongoose = undefined;
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("connectToDatabase", () => {
  it("should throw if MONGODB_URI is not defined", async () => {
    delete process.env.MONGODB_URI;

    await expect(
      (async () => {
        vi.resetModules();
        (globalThis as Record<string, unknown>).mongoose = undefined;
        await import("@/lib/mongodb");
      })()
    ).rejects.toThrow("MONGODB_URI is not defined");
  });

  it("should call mongoose.connect with the correct URI and options on first call", async () => {
    process.env.MONGODB_URI = TEST_URI;
    const { connectToDatabase, mongoose } = await freshImport();

    const fakeConn = { readyState: 1 };
    vi.mocked(mongoose.connect).mockResolvedValue({
      connection: fakeConn,
    } as never);

    await connectToDatabase();

    expect(mongoose.connect).toHaveBeenCalledTimes(1);
    expect(mongoose.connect).toHaveBeenCalledWith(TEST_URI, {
      bufferCommands: false,
    });
  });

  it("should return cached connection on second call without calling mongoose.connect again", async () => {
    process.env.MONGODB_URI = TEST_URI;
    const { connectToDatabase, mongoose } = await freshImport();

    const fakeConn = { readyState: 1 };
    vi.mocked(mongoose.connect).mockResolvedValue({
      connection: fakeConn,
    } as never);

    // First call — creates the connection.
    await connectToDatabase();
    // Second call — must return the cached conn without a second connect().
    await connectToDatabase();

    expect(mongoose.connect).toHaveBeenCalledTimes(1);
  });

  it("should attach the resolved connection to global.mongoose.conn", async () => {
    process.env.MONGODB_URI = TEST_URI;
    const { connectToDatabase, mongoose } = await freshImport();

    const fakeConn = { readyState: 1, name: "test-db" };
    vi.mocked(mongoose.connect).mockResolvedValue({
      connection: fakeConn,
    } as never);

    await connectToDatabase();

    const cache = (globalThis as Record<string, unknown>).mongoose as
      | { conn: unknown; promise: unknown }
      | undefined;

    expect(cache).toBeDefined();
    expect(cache?.conn).toBe(fakeConn);
  });

  it("should return the mongoose.Connection resolved from connect()", async () => {
    process.env.MONGODB_URI = TEST_URI;
    const { connectToDatabase, mongoose } = await freshImport();

    const fakeConn = { readyState: 1, name: "result-db" };
    vi.mocked(mongoose.connect).mockResolvedValue({
      connection: fakeConn,
    } as never);

    const result = await connectToDatabase();

    expect(result).toBe(fakeConn);
  });

  it("should reuse a pre-populated global.mongoose.conn without calling mongoose.connect", async () => {
    process.env.MONGODB_URI = TEST_URI;

    // Pre-seed the global cache BEFORE the module is imported so that
    // `const cached = global.mongoose ?? ...` picks up the existing value.
    const preExistingConn = { readyState: 1, name: "pre-existing" };
    const { connectToDatabase, mongoose } = await freshImport({
      conn: preExistingConn,
      promise: null,
    });

    const result = await connectToDatabase();

    expect(mongoose.connect).not.toHaveBeenCalled();
    expect(result).toBe(preExistingConn);
  });
});
