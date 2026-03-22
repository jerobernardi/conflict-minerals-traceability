import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ConnectWallet } from "@/components/shared/ConnectWallet";

vi.mock("@/hooks/useWallet");

import { useWallet } from "@/hooks/useWallet";

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

const mockConnect = vi.fn();

const mockIdleWallet = {
  isConnected: false,
  address: null,
  connect: mockConnect,
  disconnect: vi.fn(),
  isConnecting: false,
  error: null,
  provider: null,
  signer: null,
  chainId: null,
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ConnectWallet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render connect button", () => {
    vi.mocked(useWallet).mockReturnValue(mockIdleWallet);
    render(<ConnectWallet />);

    expect(
      screen.getByRole("button", { name: /connect metamask/i })
    ).toBeInTheDocument();
  });

  it("should call connect() when button clicked", async () => {
    vi.mocked(useWallet).mockReturnValue(mockIdleWallet);
    render(<ConnectWallet />);

    await userEvent.click(screen.getByRole("button", { name: /connect metamask/i }));

    expect(mockConnect).toHaveBeenCalledTimes(1);
  });

  it("should show loading state while isConnecting", () => {
    vi.mocked(useWallet).mockReturnValue({
      ...mockIdleWallet,
      isConnecting: true,
    });
    render(<ConnectWallet />);

    expect(screen.getByRole("button", { name: /connecting/i })).toBeInTheDocument();
  });

  it("should disable button while isConnecting", () => {
    vi.mocked(useWallet).mockReturnValue({
      ...mockIdleWallet,
      isConnecting: true,
    });
    render(<ConnectWallet />);

    expect(screen.getByRole("button", { name: /connecting/i })).toBeDisabled();
  });

  it("should show error message when connection error exists", () => {
    vi.mocked(useWallet).mockReturnValue({
      ...mockIdleWallet,
      error: "User rejected the request",
    });
    render(<ConnectWallet />);

    expect(screen.getByText("User rejected the request")).toBeInTheDocument();
  });
});
