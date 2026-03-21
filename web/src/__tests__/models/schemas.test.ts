/**
 * web/src/__tests__/models/schemas.test.ts
 *
 * Unit tests for the five Mongoose models and the models barrel export.
 *
 * Strategy:
 *  - mongoose is mocked entirely so no real MongoDB connection is ever made.
 *  - Schema must be mocked as a real constructor function (not an arrow
 *    function) because the model files call `new Schema(...)`.
 *  - mongoose.model() returns `{}` by default. The singleton guard in each
 *    model file (`mongoose.models.X ?? mongoose.model(...)`) always falls
 *    through to mongoose.model() in the mock because `mongoose.models` is
 *    an empty object.
 *  - The model names passed to mongoose.model() are captured in a beforeAll
 *    snapshot so that no mockClear() call in individual describe blocks can
 *    interfere with the registration call assertions.
 */

import { describe, it, expect, vi, beforeAll } from "vitest";

// ---------------------------------------------------------------------------
// Mongoose mock — declared before any SUT module is loaded.
// ---------------------------------------------------------------------------
vi.mock("mongoose", () => {
  // Must be a regular `function`, NOT an arrow function, to be newable with `new Schema(...)`.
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
// Imports — loaded after the mock is in place.
// ---------------------------------------------------------------------------
import { MaterialModel } from "@/models/Material";
import { ProcessModel } from "@/models/Process";
import { CertificateModel } from "@/models/Certificate";
import { ActorModel } from "@/models/Actor";
import { TransferModel } from "@/models/Transfer";
import mongoose from "mongoose";

// ---------------------------------------------------------------------------
// Capture the model names registered during module load ONCE, before any
// describe block can call mockClear() and wipe the call history.
// ---------------------------------------------------------------------------
let registeredNamesSnapshot: string[] = [];

beforeAll(() => {
  registeredNamesSnapshot = vi
    .mocked(mongoose.model)
    .mock.calls.map((call) => call[0] as string);
});

// ---------------------------------------------------------------------------
// MaterialModel
// ---------------------------------------------------------------------------

describe("MaterialModel", () => {
  it("should be defined", () => {
    expect(MaterialModel).toBeDefined();
  });

  it("should export a non-null value (mongoose Model shape)", () => {
    expect(MaterialModel).not.toBeNull();
    expect(typeof MaterialModel).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// ProcessModel
// ---------------------------------------------------------------------------

describe("ProcessModel", () => {
  it("should be defined", () => {
    expect(ProcessModel).toBeDefined();
  });

  it("should export a non-null value (mongoose Model shape)", () => {
    expect(ProcessModel).not.toBeNull();
    expect(typeof ProcessModel).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// CertificateModel
// ---------------------------------------------------------------------------

describe("CertificateModel", () => {
  it("should be defined", () => {
    expect(CertificateModel).toBeDefined();
  });

  it("should export a non-null value (mongoose Model shape)", () => {
    expect(CertificateModel).not.toBeNull();
    expect(typeof CertificateModel).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// ActorModel
// ---------------------------------------------------------------------------

describe("ActorModel", () => {
  it("should be defined", () => {
    expect(ActorModel).toBeDefined();
  });

  it("should export a non-null value (mongoose Model shape)", () => {
    expect(ActorModel).not.toBeNull();
    expect(typeof ActorModel).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// TransferModel
// ---------------------------------------------------------------------------

describe("TransferModel", () => {
  it("should be defined", () => {
    expect(TransferModel).toBeDefined();
  });

  it("should export a non-null value (mongoose Model shape)", () => {
    expect(TransferModel).not.toBeNull();
    expect(typeof TransferModel).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// Barrel export — @/models/index.ts
// ---------------------------------------------------------------------------

describe("models barrel export", () => {
  it("should export all five models from @/models", async () => {
    const models = await import("@/models");

    // type-only re-exports erase at runtime; filter to defined values only.
    const valueKeys = Object.keys(models).filter(
      (key) => models[key as keyof typeof models] !== undefined
    );

    // Expected: MaterialModel, ProcessModel, CertificateModel, ActorModel, TransferModel, SyncStateModel
    expect(valueKeys).toHaveLength(6);
  });

  it("should export MaterialModel from @/models", async () => {
    const { MaterialModel: m } = await import("@/models");
    expect(m).toBeDefined();
  });

  it("should export ProcessModel from @/models", async () => {
    const { ProcessModel: m } = await import("@/models");
    expect(m).toBeDefined();
  });

  it("should export CertificateModel from @/models", async () => {
    const { CertificateModel: m } = await import("@/models");
    expect(m).toBeDefined();
  });

  it("should export ActorModel from @/models", async () => {
    const { ActorModel: m } = await import("@/models");
    expect(m).toBeDefined();
  });

  it("should export TransferModel from @/models", async () => {
    const { TransferModel: m } = await import("@/models");
    expect(m).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// mongoose.model() registration call verification
//
// Uses the snapshot captured in beforeAll() — immune to mockClear() calls
// that may run in other describe blocks.
// ---------------------------------------------------------------------------

describe("mongoose.model registration calls", () => {
  it("should have called mongoose.model() with 'Material' during module load", () => {
    expect(registeredNamesSnapshot).toContain("Material");
  });

  it("should have called mongoose.model() with 'Process' during module load", () => {
    expect(registeredNamesSnapshot).toContain("Process");
  });

  it("should have called mongoose.model() with 'Certificate' during module load", () => {
    expect(registeredNamesSnapshot).toContain("Certificate");
  });

  it("should have called mongoose.model() with 'Actor' during module load", () => {
    expect(registeredNamesSnapshot).toContain("Actor");
  });

  it("should have called mongoose.model() with 'Transfer' during module load", () => {
    expect(registeredNamesSnapshot).toContain("Transfer");
  });

  it("should have called mongoose.model() exactly five times (one per directly imported model)", () => {
    // SyncState is in the barrel but loaded via dynamic import in a separate describe block.
    // Only the 5 statically imported models register within this test's beforeAll snapshot.
    expect(registeredNamesSnapshot).toHaveLength(5);
  });
});
