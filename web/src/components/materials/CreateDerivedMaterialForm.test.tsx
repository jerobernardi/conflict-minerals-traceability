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

const mockUseMaterials = vi.fn();
vi.mock("@/hooks/useMaterials", () => ({
  useMaterials: () => mockUseMaterials(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { CreateDerivedMaterialForm } from "./CreateDerivedMaterialForm";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Materials offered as parents. */
const OWNED_MATERIALS = [1, 2, 3, 5].map((id) => ({
  id: String(id),
  mineralType: "Cobalt",
  quantity: "100",
  unit: id === 5 ? "g" : "kg",
}));

function parentCheckbox(id: string) {
  return screen.getByRole("checkbox", { name: new RegExp(`^#${id} `) });
}

function renderForm(onSuccess = vi.fn()) {
  return render(<CreateDerivedMaterialForm onSuccess={onSuccess} />);
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  overrides: {
    mineralType?: string;
    parentIds?: string[];
    quantity?: string;
    unit?: string;
  } = {}
) {
  const {
    mineralType = "Refined Cobalt",
    parentIds = ["1", "2"],
    quantity = "450",
    unit = "kg",
  } = overrides;

  await user.clear(screen.getByLabelText(/output mineral type/i));
  await user.type(screen.getByLabelText(/output mineral type/i), mineralType);

  for (const id of parentIds) {
    await user.click(parentCheckbox(id));
  }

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
    mockUseWallet.mockReturnValue({ signer: mockSigner, address: "0xabc" });
    mockUseMaterials.mockReturnValue({ materials: OWNED_MATERIALS, isLoading: false });
  });

  it("renders all required fields", () => {
    renderForm();
    expect(
      screen.getByLabelText(/output mineral type/i)
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(OWNED_MATERIALS.length);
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

  it("shows validation error when no parent is selected", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user, { parentIds: [] });

    await waitFor(() =>
      expect(
        screen.getByText("Select at least one parent material.")
      ).toBeInTheDocument()
    );
    expect(mockCreateDerivedMaterial).not.toHaveBeenCalled();
  });

  it("explains that materials are needed when the actor owns none", () => {
    mockUseMaterials.mockReturnValue({ materials: [], isLoading: false });
    renderForm();

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByText(/no materials found/i)).toBeInTheDocument();
  });

  it("takes the unit from the first selected parent", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(parentCheckbox("5"));

    expect(screen.getByLabelText(/^unit/i)).toHaveValue("g");
  });

  it("does not send a parent that was deselected", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const user = userEvent.setup();
    renderForm();
    await user.click(parentCheckbox("3"));
    await user.click(parentCheckbox("3"));
    await fillAndSubmit(user, { parentIds: ["1"] });

    await waitFor(() =>
      expect(mockCreateDerivedMaterial).toHaveBeenCalledWith(
        mockSigner,
        "Refined Cobalt",
        [BigInt(1)],
        BigInt(450),
        "kg"
      )
    );
  });

  it("calls createDerivedMaterial with parsed BigInt[] parent IDs", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user, { parentIds: ["1", "2", "3"] });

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
    mockUseWallet.mockReturnValue({ signer: null, address: null });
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

  it("accepts a single parent", async () => {
    mockCreateDerivedMaterial.mockResolvedValueOnce({ hash: "0xdef" });
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    renderForm(onSuccess);
    await fillAndSubmit(user, { parentIds: ["5"] });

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
