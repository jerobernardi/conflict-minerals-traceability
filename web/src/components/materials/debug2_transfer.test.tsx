import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";

const mockRequestTransfer = vi.fn();
vi.mock("@/lib/contract", () => ({
  requestTransfer: (...args: unknown[]) => mockRequestTransfer(...args),
}));

const mockSigner = { getAddress: vi.fn().mockResolvedValue("0xabc") };
vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({ signer: mockSigner }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { TransferInitiationForm } from "@/components/materials/TransferInitiationForm";
import type { IMongoMaterial } from "@/types";

const VALID_RECIPIENT = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

const material: IMongoMaterial = {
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
};

describe("debug transfer", () => {
  it("shows error for quantity 600 exceeding 500", async () => {
    const user = userEvent.setup();
    render(<TransferInitiationForm material={material} onSuccess={vi.fn()} />);

    const recipientInput = screen.getByLabelText(/recipient address/i);
    await user.type(recipientInput, VALID_RECIPIENT);
    
    const qtyInput = screen.getByRole("spinbutton");
    await user.type(qtyInput, "600");
    
    console.log("Recipient value:", (recipientInput as HTMLInputElement).value);
    console.log("Qty value:", (qtyInput as HTMLInputElement).value);
    
    await user.click(screen.getByRole("button", { name: /request transfer/i }));
    
    // Wait a bit and check what's in the DOM
    await act(async () => { await new Promise(r => setTimeout(r, 2000)); });
    
    const allText = document.body.innerText;
    console.log("All text in body:", allText);
    
    expect(screen.queryByText(/Recipient address is required/i)).not.toBeInTheDocument();
  });
});
