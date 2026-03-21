/**
 * web/src/__tests__/lib/contract.test.ts
 *
 * Unit tests for web/src/lib/contract.ts.
 *
 * Strategy:
 *  - vi.mock("ethers") is used to make `new ethers.Contract()` constructable
 *    via a real `function` constructor (not an arrow function). The constructed
 *    instance is controlled through a mutable ref set up with vi.hoisted().
 *  - vi.mock("@/contracts/config") injects a known test address and a minimal ABI.
 *  - All tests assert on argument forwarding to contract methods, tx.wait()
 *    being awaited, and receipt values being returned.
 *  - No real RPC or blockchain connection is ever made.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable ref accessible inside vi.mock factory closures.
// ---------------------------------------------------------------------------
const refs = vi.hoisted(() => ({
  // Populated by makeInstance() in beforeEach / per-test setup.
  getFunctionCallable: vi.fn() as ReturnType<typeof vi.fn>,
  getFunction: vi.fn() as ReturnType<typeof vi.fn>,
}));

// ---------------------------------------------------------------------------
// Mock ethers — use a named function expression so `new Contract()` works.
// The function copies the spy methods from `refs` onto `this`.
// ---------------------------------------------------------------------------
vi.mock("ethers", () => {
  // Must be a regular `function`, NOT an arrow function, to be newable.
  // eslint-disable-next-line prefer-arrow-callback
  const ContractSpy = vi.fn(function MockContract(
    this: Record<string, unknown>
  ) {
    this.getFunction = refs.getFunction;
  });

  return {
    ethers: { Contract: ContractSpy },
    Signer: class {},
    Provider: class {},
    ContractTransactionReceipt: class {},
  };
});

vi.mock("@/contracts/config", () => ({
  CONTRACT_CONFIG: {
    address: "0xTestContractAddress1234567890abcdefABCDEF",
    chainId: 31337,
    rpcUrl: "http://localhost:8545",
    adminAddress: "0xAdminAddress",
    abi: [{ type: "function", name: "getMaterial" }],
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks are in place.
// ---------------------------------------------------------------------------
import {
  getContract,
  getMaterial,
  registerActor,
  createMaterial,
} from "@/lib/contract";
import { ethers } from "ethers";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeFakeReceipt() {
  return { hash: "0xdeadbeef", blockNumber: 42, status: 1 };
}

/**
 * Wire refs so that contract.getFunction(name) returns a callable that
 * when invoked returns `resolveValue`.
 */
function setupContractCall(resolveValue: unknown) {
  refs.getFunctionCallable = vi.fn().mockResolvedValue(resolveValue);
  refs.getFunction = vi.fn().mockReturnValue(refs.getFunctionCallable);
  vi.mocked(ethers.Contract).mockClear();
}

// ---------------------------------------------------------------------------
// Default setup for each test: a simple tx whose wait() yields a receipt.
// ---------------------------------------------------------------------------
beforeEach(() => {
  const fakeReceipt = makeFakeReceipt();
  setupContractCall({ wait: vi.fn().mockResolvedValue(fakeReceipt) });
});

// =============================================================================
// describe: getContract
// =============================================================================

describe("getContract", () => {
  it("should instantiate ethers.Contract with the address from CONTRACT_CONFIG", () => {
    const fakeProvider = {} as Parameters<typeof getContract>[0];
    getContract(fakeProvider);

    expect(ethers.Contract).toHaveBeenCalledWith(
      "0xTestContractAddress1234567890abcdefABCDEF",
      [{ type: "function", name: "getMaterial" }],
      fakeProvider
    );
  });

  it("should accept a Provider and return a Contract instance", () => {
    const fakeProvider = { _isProvider: true } as Parameters<typeof getContract>[0];
    const contract = getContract(fakeProvider);

    expect(ethers.Contract).toHaveBeenCalledTimes(1);
    // The contract instance returned must expose our spy.
    expect(typeof (contract as { getFunction: unknown }).getFunction).toBe("function");
  });

  it("should accept a Signer and return a Contract instance", () => {
    const fakeSigner = { _isSigner: true } as Parameters<typeof getContract>[0];
    const contract = getContract(fakeSigner);

    expect(ethers.Contract).toHaveBeenCalledTimes(1);
    expect(typeof (contract as { getFunction: unknown }).getFunction).toBe("function");
  });
});

// =============================================================================
// describe: getMaterial
// =============================================================================

describe("getMaterial", () => {
  const MATERIAL_ID = BigInt(1);

  const RAW_MATERIAL = {
    id: BigInt(1),
    creator: "0xCreatorAddr",
    mineralType: "Cobalt",
    origin: "DRC Mine, Kolwezi",
    quantity: BigInt(500),
    unit: "kg",
    dateCreated: BigInt(1700000000),
    status: 0,
    parentIds: [] as bigint[],
    certificateIds: [] as bigint[],
    processIds: [] as bigint[],
  };

  beforeEach(() => {
    setupContractCall(RAW_MATERIAL);
  });

  it("should call contract.getFunction('getMaterial') with the correct materialId", async () => {
    const fakeProvider = {} as Parameters<typeof getContract>[0];
    await getMaterial(fakeProvider, MATERIAL_ID);

    expect(refs.getFunction).toHaveBeenCalledWith("getMaterial");
    expect(refs.getFunctionCallable).toHaveBeenCalledWith(MATERIAL_ID);
  });

  it("should return a typed IMaterial object with all fields mapped correctly", async () => {
    const fakeProvider = {} as Parameters<typeof getContract>[0];
    const result = await getMaterial(fakeProvider, MATERIAL_ID);

    expect(result.id).toBe(BigInt(1));
    expect(result.creator).toBe("0xCreatorAddr");
    expect(result.mineralType).toBe("Cobalt");
    expect(result.origin).toBe("DRC Mine, Kolwezi");
    expect(result.quantity).toBe(BigInt(500));
    expect(result.unit).toBe("kg");
    expect(result.dateCreated).toBe(BigInt(1700000000));
    expect(result.status).toBe(0);
    expect(Array.isArray(result.parentIds)).toBe(true);
    expect(Array.isArray(result.certificateIds)).toBe(true);
    expect(Array.isArray(result.processIds)).toBe(true);
  });

  it("should map parentIds as bigint array when non-empty", async () => {
    setupContractCall({ ...RAW_MATERIAL, parentIds: [BigInt(3), BigInt(7)] });

    const fakeProvider = {} as Parameters<typeof getContract>[0];
    const result = await getMaterial(fakeProvider, MATERIAL_ID);

    expect(result.parentIds).toEqual([BigInt(3), BigInt(7)]);
  });
});

// =============================================================================
// describe: registerActor
// =============================================================================

describe("registerActor", () => {
  const ACTOR_NAME = "Kolwezi Mining Co.";
  // Numeric ordinal for Extractor — avoids importing the const enum at runtime.
  const ACTOR_ROLE = 1 as never;
  const ACTOR_LOCATION = "Kolwezi, DRC";

  it("should call contract.getFunction('registerActor') with correct params", async () => {
    const fakeSigner = {} as never;
    await registerActor(fakeSigner, ACTOR_NAME, ACTOR_ROLE, ACTOR_LOCATION);

    expect(refs.getFunction).toHaveBeenCalledWith("registerActor");
    expect(refs.getFunctionCallable).toHaveBeenCalledWith(
      ACTOR_NAME,
      ACTOR_ROLE,
      ACTOR_LOCATION
    );
  });

  it("should await tx.wait() before returning the receipt", async () => {
    const fakeReceipt = makeFakeReceipt();
    const mockWait = vi.fn().mockResolvedValue(fakeReceipt);
    setupContractCall({ wait: mockWait });

    const fakeSigner = {} as never;
    await registerActor(fakeSigner, ACTOR_NAME, ACTOR_ROLE, ACTOR_LOCATION);

    expect(mockWait).toHaveBeenCalledTimes(1);
  });

  it("should return the ContractTransactionReceipt from tx.wait()", async () => {
    const fakeReceipt = makeFakeReceipt();
    const mockWait = vi.fn().mockResolvedValue(fakeReceipt);
    setupContractCall({ wait: mockWait });

    const fakeSigner = {} as never;
    const result = await registerActor(fakeSigner, ACTOR_NAME, ACTOR_ROLE, ACTOR_LOCATION);

    expect(result).toBe(fakeReceipt);
    expect(result.blockNumber).toBe(42);
    expect(result.status).toBe(1);
  });

  it("should throw if tx.wait() returns null (dropped transaction)", async () => {
    const mockWait = vi.fn().mockResolvedValue(null);
    setupContractCall({ wait: mockWait });

    const fakeSigner = {} as never;
    await expect(
      registerActor(fakeSigner, ACTOR_NAME, ACTOR_ROLE, ACTOR_LOCATION)
    ).rejects.toThrow("Transaction was submitted but no receipt was returned");
  });
});

// =============================================================================
// describe: createMaterial
// =============================================================================

describe("createMaterial", () => {
  it("should call contract.getFunction('createMaterial') with correct arguments", async () => {
    const fakeSigner = {} as never;
    await createMaterial(fakeSigner, "Cobalt", "DRC Mine", BigInt(500), "kg");

    expect(refs.getFunction).toHaveBeenCalledWith("createMaterial");
    expect(refs.getFunctionCallable).toHaveBeenCalledWith(
      "Cobalt",
      "DRC Mine",
      BigInt(500),
      "kg"
    );
  });

  it("should pass quantity as bigint", async () => {
    const fakeSigner = {} as never;
    await createMaterial(fakeSigner, "Gold", "Mali Mine", BigInt(100), "g");

    const callArgs = refs.getFunctionCallable.mock.calls[0];
    expect(typeof callArgs[2]).toBe("bigint");
  });

  it("should return a receipt after awaiting confirmation", async () => {
    const fakeReceipt = makeFakeReceipt();
    const mockWait = vi.fn().mockResolvedValue(fakeReceipt);
    setupContractCall({ wait: mockWait });

    const fakeSigner = {} as never;
    const result = await createMaterial(fakeSigner, "Cobalt", "DRC", BigInt(10), "kg");

    expect(mockWait).toHaveBeenCalledTimes(1);
    expect(result).toBe(fakeReceipt);
  });
});
