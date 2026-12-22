import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { RoleGuard } from "@/components/shared/RoleGuard";
import { ActorRole } from "@/types";

vi.mock("@/hooks/useWallet");
vi.mock("@/hooks/useActorRole");

import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

const mockDisconnectedWallet = {
  isConnected: false,
  address: null,
  connect: vi.fn(),
  disconnect: vi.fn(),
  isConnecting: false,
  error: null,
  provider: null,
  signer: null,
  chainId: null,
};

const mockConnectedWallet = {
  ...mockDisconnectedWallet,
  isConnected: true,
  address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  chainId: 31337,
};

const mockExtractorRole = {
  actor: {
    actorAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    name: "Test Actor",
    role: ActorRole.Extractor,
    location: "DRC",
    isActive: true,
    isCertifiedIssuer: false,
    status: 1, // ActorStatus.Approved
  },
  role: ActorRole.Extractor, // 1
  isAdmin: false,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

const mockAdminRole = {
  actor: null,
  role: ActorRole.None, // 0
  isAdmin: true,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

const mockLoadingRole = {
  actor: null,
  role: ActorRole.None,
  isAdmin: false,
  isLoading: true,
  error: null,
  refetch: vi.fn(),
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("RoleGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render children when role is in allowedRoles", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);

    render(
      <RoleGuard allowedRoles={[ActorRole.Extractor]}>
        <div>Protected Content</div>
      </RoleGuard>
    );

    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("should render access denied when role not in allowedRoles", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);

    render(
      <RoleGuard allowedRoles={[ActorRole.Certifier]}>
        <div>Protected Content</div>
      </RoleGuard>
    );

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
  });

  it("should render ConnectWallet when requiresAuth and not connected", () => {
    vi.mocked(useWallet).mockReturnValue(mockDisconnectedWallet);
    vi.mocked(useActorRole).mockReturnValue({
      ...mockExtractorRole,
      isLoading: false,
    });

    render(
      <RoleGuard allowedRoles={[]} requiresAuth={true}>
        <div>Protected Content</div>
      </RoleGuard>
    );

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    expect(screen.getByText(/connect your wallet/i)).toBeInTheDocument();
  });

  it("should render custom fallback when provided", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);

    render(
      <RoleGuard
        allowedRoles={[ActorRole.Certifier]}
        fallback={<div>Custom Fallback</div>}
      >
        <div>Protected Content</div>
      </RoleGuard>
    );

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    expect(screen.getByText("Custom Fallback")).toBeInTheDocument();
  });

  it("should render children when allowedRoles is empty array (visible to all authenticated)", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);

    render(
      <RoleGuard allowedRoles={[]}>
        <div>Open Content</div>
      </RoleGuard>
    );

    expect(screen.getByText("Open Content")).toBeInTheDocument();
  });

  it("should render skeleton while actor role is loading", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockLoadingRole);

    const { container } = render(
      <RoleGuard allowedRoles={[]}>
        <div>Protected Content</div>
      </RoleGuard>
    );

    // Children are not rendered while loading
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    // Skeleton elements are rendered (data-slot="skeleton" or animate-pulse class)
    expect(container.querySelector("[data-slot='skeleton']")).toBeInTheDocument();
  });

  it("should render children for admin regardless of allowedRoles", () => {
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
    vi.mocked(useActorRole).mockReturnValue(mockAdminRole);

    render(
      <RoleGuard allowedRoles={[ActorRole.Certifier]}>
        <div>Admin Bypass Content</div>
      </RoleGuard>
    );

    // Admin bypasses role restriction — role is None (0) which is not in
    // [Certifier], but isAdmin=true so children are rendered.
    expect(screen.getByText("Admin Bypass Content")).toBeInTheDocument();
  });
});
