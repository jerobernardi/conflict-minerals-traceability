import { render, screen, waitFor } from "@testing-library/react";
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

const VALID_RECIPIENT = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

const material = {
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

describe("debug", () => {
  it("debug quantity 0", async () => {
    const user = userEvent.setup();
    render(<TransferInitiationForm material={material} onSuccess={vi.fn()} />);

    await user.clear(screen.getByLabelText(/recipient address/i));
    await user.type(screen.getByLabelText(/recipient address/i), VALID_RECIPIENT);

    const qtyInput = screen.getByRole("spinbutton");
    console.log("before type, value:", (qtyInput as HTMLInputElement).value);
    await user.clear(qtyInput);
    await user.type(qtyInput, "0");
    console.log("after type 0, value:", (qtyInput as HTMLInputElement).value);
    
    await user.click(screen.getByRole("button", { name: /request transfer/i }));
    
    await new Promise(r => setTimeout(r, 500));
    console.log("body HTML snippet:", document.body.innerHTML.slice(0, 2000));
  });
});
