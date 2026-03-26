/**
 * web/src/__tests__/api/upload.test.ts
 *
 * Unit tests for POST /api/upload — web/src/app/api/upload/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/pinata") replaces uploadToPinata so no real IPFS
 *    upload ever occurs. The route.ts uses raw fetch via lib/pinata, not
 *    the @pinata/sdk package.
 *  - crypto.subtle.digest is mocked via vi.stubGlobal so we can control the
 *    exact hash output without touching real file data.
 *  - Request bodies are constructed with real FormData so the route's
 *    `request.formData()` call works without a special Next.js environment.
 *  - File objects are constructed via the global File API (available in
 *    jsdom / Node 20).
 *  - The route reads the form field as "file" (not "document") and delegates
 *    IPFS upload to uploadToPinata from @/lib/pinata.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable ref for the uploadToPinata spy.
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  uploadToPinata: vi.fn<(file: File, name: string) => Promise<string>>(),
}));

// ---------------------------------------------------------------------------
// Mock @/lib/pinata
// The route does: import { uploadToPinata } from "@/lib/pinata"
// We replace that export with a controllable spy.
// ---------------------------------------------------------------------------

vi.mock("@/lib/pinata", () => ({
  uploadToPinata: refs.uploadToPinata,
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { POST } from "@/app/api/upload/route";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Creates a minimal File object with the given type and content.
 * Uses the global File constructor available in Node 20 / jsdom.
 */
function makeFile(content: string, type: string, name = "test.pdf"): File {
  return new File([content], name, { type });
}

/**
 * Builds a NextRequest with a multipart FormData body.
 * The route reads the "file" field from the form (not "document").
 */
function makeUploadRequest(file: File): NextRequest {
  const formData = new FormData();
  formData.append("file", file);
  return new NextRequest("http://localhost:3000/api/upload", {
    method: "POST",
    body: formData,
  });
}

/**
 * Converts a hex string like "aabbcc" to a Uint8Array.
 * Used to fake crypto.subtle.digest output.
 */
function hexToUint8Array(hex: string): Uint8Array {
  const pairs = hex.match(/.{2}/g) ?? [];
  return new Uint8Array(pairs.map((b) => parseInt(b, 16)));
}

// ---------------------------------------------------------------------------
// Default setup: crypto.subtle.digest returns a fixed 32-byte hash,
// uploadToPinata returns a fixed CID.
// ---------------------------------------------------------------------------

const FAKE_HASH_HEX = "a".repeat(64); // 32 bytes of 0xaa
const FAKE_IPFS_HASH = "QmFakeHashABC123";
const FAKE_IPFS_URI = "ipfs://" + FAKE_IPFS_HASH;

beforeEach(() => {
  vi.clearAllMocks();

  // Stub crypto.subtle.digest to return a predictable ArrayBuffer.
  const fakeHashBytes = hexToUint8Array(FAKE_HASH_HEX);
  vi.stubGlobal("crypto", {
    subtle: {
      digest: vi.fn().mockResolvedValue(fakeHashBytes.buffer),
    },
  });

  // Default uploadToPinata response — already prefixed with ipfs://
  refs.uploadToPinata.mockResolvedValue(FAKE_IPFS_URI);
});

// =============================================================================
// POST /api/upload
// =============================================================================

describe("POST /api/upload", () => {
  // -------------------------------------------------------------------------
  // Validation — missing file
  // -------------------------------------------------------------------------

  it("should return 400 when no file is provided in the form", async () => {
    const formData = new FormData();
    // Intentionally omit the "file" field.
    const request = new NextRequest("http://localhost:3000/api/upload", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    // The route error message references the field name "file"
    expect(body.error).toContain("file");
  });

  // -------------------------------------------------------------------------
  // Validation — wrong MIME type
  // -------------------------------------------------------------------------

  it("should return 400 when the file is not application/pdf", async () => {
    const file = makeFile("not a pdf", "text/plain", "doc.txt");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    expect(body.error).toContain("text/plain");
  });

  it("should return 400 for image/png MIME type", async () => {
    const file = makeFile("fake png data", "image/png", "image.png");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("image/png");
  });

  // -------------------------------------------------------------------------
  // SHA-256 hash computation
  // -------------------------------------------------------------------------

  it("should call crypto.subtle.digest with SHA-256 and the file buffer", async () => {
    const file = makeFile("%PDF-1.4 test content", "application/pdf");
    const request = makeUploadRequest(file);

    await POST(request);

    // Use expect.anything() for the buffer argument — jsdom returns an ArrayBuffer
    // from a different realm so expect.any(ArrayBuffer) fails cross-realm instanceof.
    expect(crypto.subtle.digest).toHaveBeenCalledWith("SHA-256", expect.anything());
    // Verify the first argument is exactly the string "SHA-256"
    const firstArg = (crypto.subtle.digest as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(firstArg).toBe("SHA-256");
  });

  it("should return documentHash as lowercase hex string", async () => {
    const file = makeFile("%PDF-1.4 test", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.documentHash).toBe(FAKE_HASH_HEX);
    // Must be lowercase hex only
    expect(body.data.documentHash).toMatch(/^[0-9a-f]+$/);
  });

  it("should produce a 64-character hex string for a 32-byte SHA-256 digest", async () => {
    const file = makeFile("%PDF-1.4 hello", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(body.data.documentHash).toHaveLength(64);
  });

  // -------------------------------------------------------------------------
  // Pinata upload via uploadToPinata
  // -------------------------------------------------------------------------

  it("should call uploadToPinata and return the CID prefixed with ipfs://", async () => {
    const file = makeFile("%PDF-1.4 certificate", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(refs.uploadToPinata).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(body.data.cid).toBe(FAKE_IPFS_URI);
  });

  it("should return the CID string as-is from uploadToPinata", async () => {
    const differentCID = "ipfs://QmAnotherCID987";
    refs.uploadToPinata.mockResolvedValue(differentCID);

    const file = makeFile("%PDF-1.4 another", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(body.data.cid).toBe(differentCID);
    expect(body.data.cid.startsWith("ipfs://")).toBe(true);
  });

  it("should pass the file and its name to uploadToPinata", async () => {
    const file = makeFile("%PDF-1.4 content", "application/pdf", "conflict-free-cert.pdf");
    const request = makeUploadRequest(file);

    await POST(request);

    expect(refs.uploadToPinata).toHaveBeenCalledTimes(1);
    const [passedFile, passedName] = refs.uploadToPinata.mock.calls[0];
    // The file argument must be a File/Blob
    expect(passedFile).toBeTruthy();
    // The name must be a non-empty string
    expect(typeof passedName).toBe("string");
    expect(passedName).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 500 on uploadToPinata failure
  // -------------------------------------------------------------------------

  it("should return 500 when uploadToPinata throws an Error", async () => {
    refs.uploadToPinata.mockRejectedValue(new Error("Pinata service unavailable"));

    const file = makeFile("%PDF-1.4 doc", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Pinata service unavailable");
  });

  it("should return 500 with fallback message when a non-Error failure occurs", async () => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    refs.uploadToPinata.mockRejectedValue("string error");

    const file = makeFile("%PDF-1.4 doc", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Failed to upload document to IPFS");
  });

  // -------------------------------------------------------------------------
  // Full happy-path response shape
  // -------------------------------------------------------------------------

  it("should return success response with both cid and documentHash fields", async () => {
    const file = makeFile("%PDF-1.4 full test", "application/pdf");
    const request = makeUploadRequest(file);

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveProperty("cid");
    expect(body.data).toHaveProperty("documentHash");
    expect(typeof body.data.cid).toBe("string");
    expect(typeof body.data.documentHash).toBe("string");
  });
});
