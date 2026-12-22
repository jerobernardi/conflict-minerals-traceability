import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { Header } from "@/components/layout/Header";
import type { NavItem } from "@/types";
import { ActorRole } from "@/types";

vi.mock("@/hooks/useWallet");
vi.mock("@/hooks/useActorRole");

import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";

// ---------------------------------------------------------------------------
// Test nav items — mirrors layout.tsx NAV_ITEMS with adminOnly fix applied
// ---------------------------------------------------------------------------

const TEST_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", roles: [], requiresAuth: true },
  {
    label: "Materials",
    href: "/materials",
    roles: [ActorRole.Extractor, ActorRole.Smelter, ActorRole.Manufacturer, ActorRole.OEM],
    requiresAuth: true,
  },
  {
    label: "Transfers",
    href: "/transfers",
    roles: [
      ActorRole.Extractor,
      ActorRole.Smelter,
      ActorRole.Manufacturer,
      ActorRole.OEM,
      ActorRole.Distributor,
    ],
    requiresAuth: true,
  },
  {
    label: "Certificates",
    href: "/certificates",
    roles: [
      ActorRole.Certifier,
      ActorRole.Auditor,
      ActorRole.Extractor,
      ActorRole.Smelter,
      ActorRole.Manufacturer,
      ActorRole.OEM,
      ActorRole.Distributor,
    ],
    requiresAuth: true,
  },
  { label: "Trace", href: "/trace", roles: [], requiresAuth: true },
  {
    label: "Admin",
    href: "/admin/actors",
    roles: [],
    requiresAuth: true,
    adminOnly: true,
  },
];

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

const mockConnect = vi.fn();
const mockDisconnect = vi.fn();

const mockDisconnectedWallet = {
  isConnected: false,
  address: null,
  connect: mockConnect,
  disconnect: mockDisconnect,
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

const mockNoRole = {
  actor: null,
  role: ActorRole.None, // 0
  isAdmin: false,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

function renderHeader() {
  return render(<Header navItems={TEST_NAV_ITEMS} />);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Header", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("when not connected", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockDisconnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockNoRole);
    });

    it("should show project name MineralTrace", () => {
      renderHeader();
      expect(screen.getByText("MineralTrace")).toBeInTheDocument();
    });

    it("should show Connect Wallet button", () => {
      renderHeader();
      expect(
        screen.getByRole("button", { name: /connect wallet/i })
      ).toBeInTheDocument();
    });

    it("should not show any nav links requiring auth", () => {
      renderHeader();
      // Use exact strings to avoid matching "MineralTrace" brand link
      expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Materials" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Trace" })).not.toBeInTheDocument();
    });
  });

  describe("when connected as Extractor", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);
    });

    it("should show truncated address", () => {
      renderHeader();
      expect(screen.getByText("0xf39F...2266")).toBeInTheDocument();
    });

    it("should show Extractor role badge", () => {
      renderHeader();
      expect(screen.getByText("Extractor")).toBeInTheDocument();
    });

    it("should show Dashboard nav link", () => {
      renderHeader();
      expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    });

    it("should show Materials nav link", () => {
      renderHeader();
      expect(screen.getByRole("link", { name: /materials/i })).toBeInTheDocument();
    });

    it("should show Transfers nav link", () => {
      renderHeader();
      expect(screen.getByRole("link", { name: /transfers/i })).toBeInTheDocument();
    });

    it("should NOT show Admin nav link", () => {
      renderHeader();
      expect(screen.queryByRole("link", { name: /admin/i })).not.toBeInTheDocument();
    });
  });

  describe("when connected as Admin", () => {
    beforeEach(() => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockAdminRole);
    });

    it("should show Admin nav link", () => {
      renderHeader();
      expect(screen.getByRole("link", { name: /admin/i })).toBeInTheDocument();
    });

    it("should show Admin badge", () => {
      const { container } = renderHeader();
      // Both the nav link "Admin" and the badge "Admin" are rendered — check
      // specifically for the badge via its data-slot attribute.
      const badge = container.querySelector('[data-slot="badge"]');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent("Admin");
    });
  });

  describe("wallet interactions", () => {
    it("should call connect() when Connect Wallet clicked", async () => {
      vi.mocked(useWallet).mockReturnValue(mockDisconnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockNoRole);
      renderHeader();

      await userEvent.click(
        screen.getByRole("button", { name: /connect wallet/i })
      );
      expect(mockConnect).toHaveBeenCalledTimes(1);
    });

    it("should show loading spinner while isConnecting", () => {
      vi.mocked(useWallet).mockReturnValue({
        ...mockDisconnectedWallet,
        isConnecting: true,
      });
      vi.mocked(useActorRole).mockReturnValue(mockNoRole);
      renderHeader();

      expect(screen.getByRole("button", { name: /connecting/i })).toBeDisabled();
    });

    it("should call disconnect() from dropdown menu", async () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockExtractorRole);
      renderHeader();

      // Open the dropdown by clicking the wallet trigger (shows truncated address)
      const trigger = screen.getByText("0xf39F...2266").closest("button");
      if (!trigger) throw new Error("Wallet trigger button not found");
      await userEvent.click(trigger);

      const disconnectItem = await screen.findByText(/disconnect/i);
      await userEvent.click(disconnectItem);

      expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });
  });

  describe("address truncation", () => {
    it("should truncate 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 to 0xf39F...2266", () => {
      vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
      vi.mocked(useActorRole).mockReturnValue(mockNoRole);
      renderHeader();

      expect(screen.getByText("0xf39F...2266")).toBeInTheDocument();
    });
  });
});
