/**
 * web/src/components/materials/TransferInitiationForm.test.tsx
 *
 * Unit tests for the TransferInitiationForm component.
 * requestTransfer and useWallet are mocked — no real blockchain.
 */

import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockRequestTransfer = vi.fn();
vi.mock("@/lib/contract", () => ({
  requestTransfer: (...args: unknown[]) => mockRequestTransfer(...args),
}));

const mockSigner = { getAddress: vi.fn().mockResolvedValue("0xabc") };
const mockUseWallet = vi.fn();
vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => mockUseWallet(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { TransferInitiationForm } from "./TransferInitiationForm";
import type { IMongoMaterial } from "@/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const VALID_RECIPIENT = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

function makeMaterial(overrides: Partial<IMongoMaterial> = {}): IMongoMaterial {
  return {
    id: "1",
    creator: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    mineralType: "Cobalt",
    origin: "Kolwezi, DRC",
    quantity: "500",
    unit: "kg",
    dateCreated: "1700000000",
    status: 0,
    parentIds: [],
    certificateIds: [],
    processIds: [],
    blockNumber: 1,
    transactionHash: "0xabc",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function renderForm(
  material = makeMaterial(),
  onSuccess = vi.fn()
) {
  return render(
    <TransferInitiationForm material={material} onSuccess={onSuccess} />
  );
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  recipient: string,
  quantity: string
) {
  await user.clear(screen.getByLabelText(/recipient address/i));
  await user.type(screen.getByLabelText(/recipient address/i), recipient);

  // react-hook-form registers inputs via onBlur/onChange. For type="number"
  // inputs in jsdom we set the value directly then fire both change and input
  // events so react-hook-form's internal registration picks up the new value.
  const qtyInput = screen.getByRole("spinbutton");
  await user.clear(qtyInput);
  await user.type(qtyInput, quantity);

  await user.click(
    screen.getByRole("button", { name: /request transfer/i })
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("TransferInitiationForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseWallet.mockReturnValue({ signer: mockSigner });
  });

  it("renders the recipient address field", () => {
    renderForm();
    expect(screen.getByLabelText(/recipient address/i)).toBeInTheDocument();
  });

  it("renders the quantity field with max noted in the label", () => {
    renderForm();
    expect(screen.getByText(/max 500 kg/i)).toBeInTheDocument();
  });

  it("shows validation error when recipient address is empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(
      screen.getByRole("button", { name: /request transfer/i })
    );

    await waitFor(() =>
      expect(
        screen.getByText("Recipient address is required")
      ).toBeInTheDocument()
    );
  });

  it("shows validation error when recipient address is not a valid Ethereum address", async () => {
    const user = userEvent.setup();
    renderForm();

    await fillAndSubmit(user, "not-an-address", "100");

    await waitFor(() =>
      expect(
        screen.getByText("Must be a valid Ethereum address (0x...)")
      ).toBeInTheDocument()
    );
  });

  it("shows validation error when quantity exceeds material quantity", async () => {
    const user = userEvent.setup();
    renderForm(makeMaterial({ quantity: "500" }));

    // Fill recipient via userEvent (text input, no native validation issue).
    await user.clear(screen.getByLabelText(/recipient address/i));
    await user.type(screen.getByLabelText(/recipient address/i), VALID_RECIPIENT);

    // Set quantity via fireEvent.change so the value lands in rhf state.
    // Then submit via fireEvent.submit to bypass jsdom native HTML validation:
    // max="500" causes rangeOverflow for "600", which blocks the submit event
    // and prevents react-hook-form's handler from running.
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "600" } });
    const form = screen.getByRole("spinbutton").closest("form")!;
    fireEvent.submit(form);

    await waitFor(() =>
      expect(
        screen.getByText(/Cannot exceed available quantity \(500\)/i)
      ).toBeInTheDocument()
    );
  });

  it("shows validation error when quantity is 0", async () => {
    const user = userEvent.setup();
    renderForm();

    // Fill recipient via userEvent (text input, no native validation issue).
    await user.clear(screen.getByLabelText(/recipient address/i));
    await user.type(screen.getByLabelText(/recipient address/i), VALID_RECIPIENT);

    // Set quantity to 0 via fireEvent.change. Use fireEvent.submit to bypass
    // jsdom native validation: min="1" causes rangeUnderflow for "0", blocking
    // the submit event before react-hook-form runs.
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "0" } });
    const form = screen.getByRole("spinbutton").closest("form")!;
    fireEvent.submit(form);

    await waitFor(() =>
      expect(
        screen.getByText("Quantity must be a positive whole number")
      ).toBeInTheDocument()
    );
  });

  it("calls requestTransfer with correct BigInt arguments on valid submission", async () => {
    mockRequestTransfer.mockResolvedValueOnce({ hash: "0xtransfer" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(makeMaterial({ id: "7", quantity: "500" }), onSuccess);
    await fillAndSubmit(user, VALID_RECIPIENT, "200");

    await waitFor(() =>
      expect(mockRequestTransfer).toHaveBeenCalledWith(
        mockSigner,
        BigInt(7),
        VALID_RECIPIENT,
        BigInt(200)
      )
    );
  });

  it("calls onSuccess after a successful transaction", async () => {
    mockRequestTransfer.mockResolvedValueOnce({ hash: "0xtransfer" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(makeMaterial(), onSuccess);
    await fillAndSubmit(user, VALID_RECIPIENT, "100");

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  });

  it("shows 'Wallet not connected' when signer is null", async () => {
    mockUseWallet.mockReturnValue({ signer: null });
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user, VALID_RECIPIENT, "100");

    await waitFor(() =>
      expect(
        screen.getByText(
          "Wallet not connected — please connect MetaMask first."
        )
      ).toBeInTheDocument()
    );
    expect(mockRequestTransfer).not.toHaveBeenCalled();
  });

  it("shows 'Transaction was rejected in MetaMask.' on ACTION_REJECTED", async () => {
    mockRequestTransfer.mockRejectedValueOnce(
      new Error("ACTION_REJECTED by user")
    );
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user, VALID_RECIPIENT, "100");

    await waitFor(() =>
      expect(
        screen.getByText("Transaction was rejected in MetaMask.")
      ).toBeInTheDocument()
    );
  });

  it("shows the raw error message for generic contract failures", async () => {
    mockRequestTransfer.mockRejectedValueOnce(
      new Error("TransferAlreadyPending")
    );
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user, VALID_RECIPIENT, "100");

    await waitFor(() =>
      expect(screen.getByText("TransferAlreadyPending")).toBeInTheDocument()
    );
  });

  it("allows transfer of exact available quantity", async () => {
    mockRequestTransfer.mockResolvedValueOnce({ hash: "0xtransfer" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(makeMaterial({ quantity: "500" }), onSuccess);
    await fillAndSubmit(user, VALID_RECIPIENT, "500");

    await waitFor(() => expect(mockRequestTransfer).toHaveBeenCalled());
    expect(mockRequestTransfer).toHaveBeenCalledWith(
      mockSigner,
      BigInt(1),
      VALID_RECIPIENT,
      BigInt(500)
    );
  });
});
