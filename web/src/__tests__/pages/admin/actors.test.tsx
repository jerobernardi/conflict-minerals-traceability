/**
 * web/src/__tests__/pages/admin/actors.test.tsx
 *
 * Tests for web/src/app/admin/actors/page.tsx — AdminActorsPage.
 *
 * Architecture:
 *   - AdminActorsPage reads useActorRole().isAdmin to guard access.
 *   - It renders RoleGuard with allowedRoles=[]. RoleGuard internally calls
 *     both useWallet and useActorRole, so both hooks must be mocked.
 *   - AdminActorsContent calls useWallet().signer, fetch, and contract functions
 *     from @/lib/contract.
 *
 * CONST ENUM NOTE (DECISION 7):
 *   ActorRole and ActorStatus are const enums — use numeric literals.
 *     ActorRole.None = 0, ActorRole.Extractor = 1
 *     ActorStatus.Pending = 0, ActorStatus.Approved = 1
 */

import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before imports that depend on them
// ---------------------------------------------------------------------------

vi.mock("@/hooks/useWallet");
vi.mock("@/hooks/useActorRole");
vi.mock("@/lib/contract", () => ({
  approveActor: vi.fn(),
  rejectActor: vi.fn(),
  deactivateActor: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
  Toaster: () => null,
}));

// Mock heavy Shadcn Dialog so portal rendering does not require body mount tricks.
// The dialog is exercised only through its trigger (Deactivate button) — we
// want to test that clicking "Deactivate" opens it, so we render a simplified
// version that shows its children whenever open=true.
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({
    open,
    children,
  }: {
    open: boolean;
    onOpenChange?: (v: boolean) => void;
    children: React.ReactNode;
  }) => (open ? <div role="dialog">{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-content">{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

// ---------------------------------------------------------------------------
// Import mocked modules after vi.mock declarations
// ---------------------------------------------------------------------------

import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { approveActor, rejectActor, deactivateActor } from "@/lib/contract";
import { toast } from "sonner";
import AdminActorsPage from "@/app/admin/actors/page";
import type { IMongoActor } from "@/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeMockActor(overrides?: Partial<IMongoActor>): IMongoActor {
  return {
    actorAddress: "0x1234567890123456789012345678901234567890",
    name: "Test Extractor",
    role: 1, // ActorRole.Extractor
    location: "DRC",
    isActive: false,
    isCertifiedIssuer: false,
    status: 0, // ActorStatus.Pending
    blockNumber: 1,
    transactionHash: "0xabc",
    indexedAt: new Date("2024-01-15T00:00:00.000Z"),
    ...overrides,
  };
}

const mockSigner = { getAddress: vi.fn().mockResolvedValue("0xadmin") };

const mockConnectedWallet = {
  isConnected: true,
  address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  signer: mockSigner,
  provider: {},
  chainId: 31337,
  connect: vi.fn(),
  disconnect: vi.fn(),
  isConnecting: false,
  error: null,
};

const mockAdminRole = {
  actor: null,
  role: 0, // ActorRole.None
  isAdmin: true,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

const mockNonAdminRole = {
  actor: {
    actorAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    name: "Some Actor",
    role: 1, // ActorRole.Extractor
    location: "DRC",
    isActive: true,
    isCertifiedIssuer: false,
    status: 1,
  },
  role: 1, // ActorRole.Extractor
  isAdmin: false,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

const mockLoadingRole = {
  actor: null,
  role: 0,
  isAdmin: false,
  isLoading: true,
  error: null,
  refetch: vi.fn(),
};

// ---------------------------------------------------------------------------
// Fetch helper — returns a mock actor list response
// ---------------------------------------------------------------------------

function mockFetchSuccess(actors: IMongoActor[] = [makeMockActor()]) {
  vi.mocked(global.fetch).mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        data: actors,
        error: null,
      }),
  } as Response);
}

function mockFetchError() {
  vi.mocked(global.fetch).mockResolvedValue({
    ok: false,
    json: () =>
      Promise.resolve({
        data: null,
        error: "Internal server error",
      }),
  } as Response);
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn());
  // Default: successful empty list
  mockFetchSuccess([]);
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("AdminActorsPage", () => {
  // -------------------------------------------------------------------------
  // Access control
  // -------------------------------------------------------------------------

  describe("access control", () => {
    it("should show access denied for non-admin", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockNonAdminRole);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText("Access Restricted")).toBeInTheDocument();
      });
    });

    it("should render actor table for admin", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
      mockFetchSuccess([]);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText("Actor Management")).toBeInTheDocument();
      });
    });

    it("should show skeleton while role is loading", () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockLoadingRole);

      const { container } = render(<AdminActorsPage />);

      // Role-loading skeleton renders before any content
      const skeletons = container.querySelectorAll("[data-slot='skeleton']");
      expect(skeletons.length).toBeGreaterThan(0);
      expect(screen.queryByText("Actor Management")).not.toBeInTheDocument();
    });
  });

  // -------------------------------------------------------------------------
  // Data fetching
  // -------------------------------------------------------------------------

  describe("data fetching", () => {
    it("should fetch actors from /api/actors on mount", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
      mockFetchSuccess([]);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(vi.mocked(global.fetch)).toHaveBeenCalledWith("/api/actors");
      });
    });

    it("should show loading state while fetching", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);

      // Delay the fetch to keep loading state visible
      vi.mocked(global.fetch).mockImplementation(
        () => new Promise(() => {}) // never resolves
      );

      const { container } = render(<AdminActorsPage />);

      // While isLoading=true the page renders ActorTableSkeleton
      await waitFor(() => {
        const skeletons = container.querySelectorAll("[data-slot='skeleton']");
        expect(skeletons.length).toBeGreaterThan(0);
      });
    });

    it("should show error state when fetch fails", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);

      vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Network error"));

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load actors")).toBeInTheDocument();
      });
    });

    it("should show actors after successful fetch", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
      mockFetchSuccess([makeMockActor({ name: "Kolwezi Mining Co." })]);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText("Kolwezi Mining Co.")).toBeInTheDocument();
      });
    });

    it("should show empty table after fetch returns empty list", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
      mockFetchSuccess([]);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText("No actors registered yet.")).toBeInTheDocument();
      });
    });

    it("should show error message from json.error field", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            data: null,
            error: "Database unavailable",
          }),
      } as Response);

      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByText(/database unavailable/i)).toBeInTheDocument();
      });
    });
  });

  // -------------------------------------------------------------------------
  // Approve flow
  // -------------------------------------------------------------------------

  describe("approve flow", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
    });

    it("should call approveActor with correct address", async () => {
      const actorAddress = "0x1234567890123456789012345678901234567890";
      vi.mocked(approveActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof approveActor>>
      );
      mockFetchSuccess([makeMockActor({ actorAddress, status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /approve/i }));

      await waitFor(() => {
        expect(approveActor).toHaveBeenCalledWith(mockSigner, actorAddress);
      });
    });

    it("should trigger sync and re-fetch after approval", async () => {
      vi.mocked(approveActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof approveActor>>
      );
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      // Reset mock count after initial mount fetch
      vi.mocked(global.fetch).mockClear();
      mockFetchSuccess([]);

      await user.click(screen.getByRole("button", { name: /approve/i }));

      await waitFor(() => {
        // /api/sync is called, then /api/actors is re-fetched
        const calls = vi.mocked(global.fetch).mock.calls.map((c) => c[0]);
        expect(calls).toContain("/api/sync");
        expect(calls).toContain("/api/actors");
      });
    });

    it("should show success toast after approval", async () => {
      vi.mocked(approveActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof approveActor>>
      );
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /approve/i }));

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Actor approved");
      });
    });

    it("should show error toast on approval failure", async () => {
      vi.mocked(approveActor).mockRejectedValue(new Error("Transaction rejected"));
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /approve/i }));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Transaction rejected");
      });
    });

    it("should clear processingAddress after approval", async () => {
      const actorAddress = "0x1234567890123456789012345678901234567890";
      vi.mocked(approveActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof approveActor>>
      );
      mockFetchSuccess([makeMockActor({ actorAddress, status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /approve/i }));

      // After the action completes, "Processing…" text must be gone
      await waitFor(() => {
        expect(screen.queryByText(/processing/i)).not.toBeInTheDocument();
      });
    });

    it("should show error toast when wallet is not connected", async () => {
      // isConnected: true so the admin page renders, but signer is null
      // to trigger the "Wallet not connected" guard inside handleApprove.
      vi.mocked(useWallet).mockReturnValue({
        ...mockConnectedWallet,
        signer: null,
        isConnected: true,
      });
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /approve/i }));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Wallet not connected");
      });
    });
  });

  // -------------------------------------------------------------------------
  // Reject flow
  // -------------------------------------------------------------------------

  describe("reject flow", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
    });

    it("should call rejectActor with correct address", async () => {
      const actorAddress = "0x1234567890123456789012345678901234567890";
      vi.mocked(rejectActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof rejectActor>>
      );
      mockFetchSuccess([makeMockActor({ actorAddress, status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reject/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /reject/i }));

      await waitFor(() => {
        expect(rejectActor).toHaveBeenCalledWith(mockSigner, actorAddress);
      });
    });

    it("should show success toast after rejection", async () => {
      vi.mocked(rejectActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof rejectActor>>
      );
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reject/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /reject/i }));

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Actor rejected");
      });
    });

    it("should show error toast on rejection failure", async () => {
      vi.mocked(rejectActor).mockRejectedValue(new Error("User denied"));
      mockFetchSuccess([makeMockActor({ status: 0 })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reject/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /reject/i }));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("User denied");
      });
    });
  });

  // -------------------------------------------------------------------------
  // Deactivate flow
  // -------------------------------------------------------------------------

  describe("deactivate flow", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
    });

    it("should show confirmation dialog before deactivating", async () => {
      mockFetchSuccess([makeMockActor({ status: 1, isActive: true, name: "Alice" })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /deactivate/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /deactivate/i }));

      await waitFor(() => {
        expect(screen.getByText("Deactivate Actor")).toBeInTheDocument();
        // ActorTable uses AlertDialog which renders role="alertdialog"
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      });

      // deactivateActor must NOT have been called yet — we only opened the dialog
      expect(deactivateActor).not.toHaveBeenCalled();
    });

    it("should call deactivateActor only after confirmation", async () => {
      const actorAddress = "0x1234567890123456789012345678901234567890";
      vi.mocked(deactivateActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof deactivateActor>>
      );
      mockFetchSuccess([
        makeMockActor({ actorAddress, status: 1, isActive: true, name: "Alice" }),
      ]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /deactivate/i })).toBeInTheDocument();
      });

      // Click the trigger button
      await user.click(screen.getByRole("button", { name: /deactivate/i }));

      await waitFor(() => {
        // ActorTable uses AlertDialog which renders role="alertdialog"
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      });

      // Confirm by clicking the destructive Deactivate button inside the dialog
      const deactivateButtons = screen.getAllByRole("button", { name: /deactivate/i });
      // The second Deactivate button is the confirmation button inside the dialog
      await user.click(deactivateButtons[deactivateButtons.length - 1]);

      await waitFor(() => {
        expect(deactivateActor).toHaveBeenCalledWith(mockSigner, actorAddress);
      });
    });

    it("should not deactivate when dialog is cancelled", async () => {
      vi.mocked(deactivateActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof deactivateActor>>
      );
      mockFetchSuccess([
        makeMockActor({ status: 1, isActive: true, name: "Alice" }),
      ]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /deactivate/i })).toBeInTheDocument();
      });

      // Open dialog
      await user.click(screen.getByRole("button", { name: /deactivate/i }));

      await waitFor(() => {
        // ActorTable uses AlertDialog which renders role="alertdialog"
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      });

      // Click Cancel
      await user.click(screen.getByRole("button", { name: /cancel/i }));

      // Dialog should close
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      });

      // deactivateActor must never have been called
      expect(deactivateActor).not.toHaveBeenCalled();
    });

    it("should show success toast after deactivation", async () => {
      vi.mocked(deactivateActor).mockResolvedValue(
        {} as Awaited<ReturnType<typeof deactivateActor>>
      );
      mockFetchSuccess([makeMockActor({ status: 1, isActive: true, name: "Alice" })]);

      const user = userEvent.setup();
      render(<AdminActorsPage />);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /deactivate/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /deactivate/i }));

      await waitFor(() => {
        // ActorTable uses AlertDialog which renders role="alertdialog"
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      });

      const deactivateButtons = screen.getAllByRole("button", { name: /deactivate/i });
      await user.click(deactivateButtons[deactivateButtons.length - 1]);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Actor deactivated");
      });
    });
  });

  // -------------------------------------------------------------------------
  // Stats
  // -------------------------------------------------------------------------

  describe("stats computation", () => {
    it("should display correct counts based on returned actors", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
      mockFetchSuccess([
        makeMockActor({ status: 0 }), // pending
        makeMockActor({ actorAddress: "0x2222222222222222222222222222222222222222", status: 1 }), // approved
        makeMockActor({ actorAddress: "0x3333333333333333333333333333333333333333", status: 2 }), // rejected
      ]);

      render(<AdminActorsPage />);

      await waitFor(() => {
        // total = 3
        expect(screen.getByText("3")).toBeInTheDocument();
      });
    });
  });
});
