/**
 * web/src/components/materials/CreateMaterialForm.test.tsx
 *
 * Unit tests for the CreateMaterialForm component.
 * Contract calls and the wallet hook are mocked — no real blockchain.
 */

import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks (must be hoisted before imports)
// ---------------------------------------------------------------------------

const mockCreateMaterial = vi.fn();
vi.mock("@/lib/contract", () => ({
  createMaterial: (...args: unknown[]) => mockCreateMaterial(...args),
}));

const mockSigner = { getAddress: vi.fn().mockResolvedValue("0xabc") };
const mockUseWallet = vi.fn();
vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => mockUseWallet(),
}));

// sonner toast — silence it in tests
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { CreateMaterialForm } from "./CreateMaterialForm";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderForm(onSuccess = vi.fn()) {
  return render(<CreateMaterialForm onSuccess={onSuccess} />);
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, overrides: {
  mineralType?: string;
  origin?: string;
  quantity?: string;
  unit?: string;
} = {}) {
  const { mineralType = "Cobalt", origin = "Kolwezi, DRC", quantity = "500", unit = "kg" } =
    overrides;

  await user.clear(screen.getByLabelText(/mineral type/i));
  await user.type(screen.getByLabelText(/mineral type/i), mineralType);

  await user.clear(screen.getByLabelText(/origin/i));
  await user.type(screen.getByLabelText(/origin/i), origin);

  // Use fireEvent.change for number inputs — userEvent.type can behave
  // inconsistently with type="number" in jsdom
  fireEvent.change(screen.getByLabelText(/quantity/i), {
    target: { value: quantity },
  });

  // Unit field already has default "kg" — clear then type if different
  const unitInput = screen.getByLabelText(/unit/i);
  await user.clear(unitInput);
  await user.type(unitInput, unit);

  await user.click(screen.getByRole("button", { name: /create mineral batch/i }));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("CreateMaterialForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseWallet.mockReturnValue({ signer: mockSigner });
  });

  it("renders all required fields", () => {
    renderForm();
    expect(screen.getByLabelText(/mineral type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/origin/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quantity/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/unit/i)).toBeInTheDocument();
  });

  it("renders the submit button", () => {
    renderForm();
    expect(
      screen.getByRole("button", { name: /create mineral batch/i })
    ).toBeInTheDocument();
  });

  it("shows validation error when mineralType is empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: /create mineral batch/i }));

    await waitFor(() =>
      expect(screen.getByText("Mineral type is required")).toBeInTheDocument()
    );
  });

  it("shows validation error when origin is empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/mineral type/i), "Cobalt");
    await user.click(screen.getByRole("button", { name: /create mineral batch/i }));

    await waitFor(() =>
      expect(
        screen.getByText("Origin / mine location is required")
      ).toBeInTheDocument()
    );
  });

  it("shows validation error when quantity is 0", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/mineral type/i), "Cobalt");
    await user.type(screen.getByLabelText(/origin/i), "DRC");
    // Set invalid quantity via fireEvent.change. Then submit via fireEvent.submit
    // on the form element to bypass jsdom native HTML validation (which blocks
    // the submit event for type="number" inputs that violate min/step
    // constraints, preventing react-hook-form's handler from running).
    fireEvent.change(screen.getByLabelText(/quantity/i), {
      target: { value: "0" },
    });

    const form = screen.getByLabelText(/quantity/i).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() =>
      expect(
        screen.getByText("Quantity must be a positive whole number")
      ).toBeInTheDocument()
    );
  });

  it("shows validation error when quantity is not an integer", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/mineral type/i), "Cobalt");
    await user.type(screen.getByLabelText(/origin/i), "DRC");
    // Set non-integer quantity. Use fireEvent.submit to bypass jsdom native
    // validation (stepMismatch for 3.5 with step="1" blocks the submit event).
    fireEvent.change(screen.getByLabelText(/quantity/i), {
      target: { value: "3.5" },
    });

    const form = screen.getByLabelText(/quantity/i).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() =>
      expect(
        screen.getByText("Quantity must be a positive whole number")
      ).toBeInTheDocument()
    );
  });

  it("calls createMaterial with correct BigInt arguments on valid submission", async () => {
    const onSuccess = vi.fn();
    mockCreateMaterial.mockResolvedValueOnce({ hash: "0xabc" });
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(mockCreateMaterial).toHaveBeenCalledWith(
        mockSigner,
        "Cobalt",
        "Kolwezi, DRC",
        BigInt(500),
        "kg"
      )
    );
  });

  it("calls onSuccess after a successful transaction", async () => {
    const onSuccess = vi.fn();
    mockCreateMaterial.mockResolvedValueOnce({ hash: "0xabc" });
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user);

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  });

  it("shows 'Wallet not connected' error when signer is null", async () => {
    mockUseWallet.mockReturnValue({ signer: null });
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(
        screen.getByText(
          "Wallet not connected — please connect MetaMask first."
        )
      ).toBeInTheDocument()
    );
    expect(mockCreateMaterial).not.toHaveBeenCalled();
  });

  it("shows 'Transaction was rejected in MetaMask.' on ACTION_REJECTED error", async () => {
    mockCreateMaterial.mockRejectedValueOnce(
      new Error("MetaMask Tx Signature: User denied transaction signature. (ACTION_REJECTED)")
    );
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(
        screen.getByText("Transaction was rejected in MetaMask.")
      ).toBeInTheDocument()
    );
  });

  it("shows the error message from a generic contract failure", async () => {
    mockCreateMaterial.mockRejectedValueOnce(new Error("NotAuthorized"));
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(screen.getByText("NotAuthorized")).toBeInTheDocument()
    );
  });
});
