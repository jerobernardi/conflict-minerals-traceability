/**
 * web/src/components/materials/CreateDerivedMaterialForm.test.tsx
 *
 * Unit tests for the CreateDerivedMaterialForm component.
 * Contract calls and wallet hook are mocked — no real blockchain.
 */

import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockCreateDerivedMaterial = vi.fn();
vi.mock("@/lib/contract", () => ({
  createDerivedMaterial: (...args: unknown[]) =>
    mockCreateDerivedMaterial(...args),
}));

const mockSigner = { getAddress: vi.fn().mockResolvedValue("0xabc") };
const mockUseWallet = vi.fn();
vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => mockUseWallet(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { CreateDerivedMaterialForm } from "./CreateDerivedMaterialForm";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderForm(onSuccess = vi.fn()) {
  return render(<CreateDerivedMaterialForm onSuccess={onSuccess} />);
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  overrides: {
    mineralType?: string;
    parentIds?: string;
    quantity?: string;
    unit?: string;
  } = {}
) {
  const {
    mineralType = "Refined Cobalt",
    parentIds = "1, 2",
    quantity = "450",
    unit = "kg",
  } = overrides;

  await user.clear(screen.getByLabelText(/output mineral type/i));
  await user.type(screen.getByLabelText(/output mineral type/i), mineralType);

  await user.clear(screen.getByLabelText(/parent material ids/i));
  await user.type(screen.getByLabelText(/parent material ids/i), parentIds);

  // Use fireEvent.change for number inputs — userEvent.type can behave
  // inconsistently with type="number" in jsdom
  fireEvent.change(screen.getByLabelText(/output quantity/i), {
    target: { value: quantity },
  });

  const unitInput = screen.getByLabelText(/^unit/i);
  await user.clear(unitInput);
  await user.type(unitInput, unit);

  await user.click(
    screen.getByRole("button", { name: /create derived material/i })
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("CreateDerivedMaterialForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseWallet.mockReturnValue({ signer: mockSigner });
  });

  it("renders all required fields", () => {
    renderForm();
    expect(
      screen.getByLabelText(/output mineral type/i)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/parent material ids/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/output quantity/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^unit/i)).toBeInTheDocument();
  });

  it("shows validation error when mineralType is empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(
      screen.getByRole("button", { name: /create derived material/i })
    );

    await waitFor(() =>
      expect(screen.getByText("Mineral type is required")).toBeInTheDocument()
    );
  });

  it("shows validation error when parentIds is empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByLabelText(/output mineral type/i),
      "Refined Cobalt"
    );
    await user.click(
      screen.getByRole("button", { name: /create derived material/i })
    );

    await waitFor(() =>
      expect(
        screen.getByText("At least one parent ID is required")
      ).toBeInTheDocument()
    );
  });

  it("shows validation error for a non-numeric parent ID", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByLabelText(/output mineral type/i),
      "Refined Cobalt"
    );
    await user.type(screen.getByLabelText(/parent material ids/i), "abc");
    await user.type(screen.getByLabelText(/output quantity/i), "100");
    await user.click(
      screen.getByRole("button", { name: /create derived material/i })
    );

    await waitFor(() =>
      expect(
        screen.getByText(
          /Enter one or more positive whole-number IDs separated by commas/i
        )
      ).toBeInTheDocument()
    );
  });

  it("shows validation error for a zero parent ID", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByLabelText(/output mineral type/i),
      "Refined Cobalt"
    );
    await user.type(screen.getByLabelText(/parent material ids/i), "0");
    await user.type(screen.getByLabelText(/output quantity/i), "100");
    await user.click(
      screen.getByRole("button", { name: /create derived material/i })
    );

    await waitFor(() =>
      expect(
        screen.getByText(
          /Enter one or more positive whole-number IDs separated by commas/i
        )
      ).toBeInTheDocument()
    );
  });

  it("calls createDerivedMaterial with parsed BigInt[] parent IDs", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user, { parentIds: "1, 2, 3" });

    await waitFor(() =>
      expect(mockCreateDerivedMaterial).toHaveBeenCalledWith(
        mockSigner,
        "Refined Cobalt",
        [BigInt(1), BigInt(2), BigInt(3)],
        BigInt(450),
        "kg"
      )
    );
  });

  it("calls onSuccess after a successful transaction", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const onSuccess = vi.fn();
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
    expect(mockCreateDerivedMaterial).not.toHaveBeenCalled();
  });

  it("shows 'Transaction was rejected in MetaMask.' on user rejection", async () => {
    mockCreateDerivedMaterial.mockRejectedValueOnce(
      new Error("user rejected transaction")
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

  it("shows the contract error message on a generic failure", async () => {
    mockCreateDerivedMaterial.mockRejectedValueOnce(
      new Error("MaterialNotFound(2)")
    );
    const user = userEvent.setup();

    renderForm();
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(screen.getByText("MaterialNotFound(2)")).toBeInTheDocument()
    );
  });

  it("accepts a single parent ID without a comma", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user, { parentIds: "5" });

    await waitFor(() =>
      expect(mockCreateDerivedMaterial).toHaveBeenCalledWith(
        mockSigner,
        "Refined Cobalt",
        [BigInt(5)],
        BigInt(450),
        "kg"
      )
    );
  });
});
