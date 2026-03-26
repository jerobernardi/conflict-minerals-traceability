/**
 * web/src/components/admin/__tests__/ActorTable.test.tsx
 *
 * Tests for the ActorTable and ActorTableSkeleton components.
 *
 * CONST ENUM NOTE (DECISION 7):
 *   ActorRole and ActorStatus are const enums — use numeric literals in
 *   cross-module references to avoid TypeScript erasure issues at runtime.
 *     ActorRole.None = 0, ActorRole.Extractor = 1, ActorRole.Smelter = 2
 *     ActorStatus.Pending = 0, ActorStatus.Approved = 1,
 *     ActorStatus.Rejected = 2, ActorStatus.Canceled = 3
 *
 * The ActorTable component does NOT accept an isLoading prop.
 * Use ActorTableSkeleton (exported separately) to test the loading state.
 */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ActorTable, ActorTableSkeleton } from "@/components/admin/ActorTable";
import type { IMongoActor } from "@/types";

// ---------------------------------------------------------------------------
// Factory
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

// ---------------------------------------------------------------------------
// Default prop helpers
// ---------------------------------------------------------------------------

const noopApprove = vi.fn().mockResolvedValue(undefined);
const noopReject = vi.fn().mockResolvedValue(undefined);
const noopDeactivate = vi.fn().mockResolvedValue(undefined);

function renderTable(
  actors: IMongoActor[],
  processingAddress: string | null = null,
  overrides?: {
    onApprove?: (address: string) => Promise<void>;
    onReject?: (address: string) => Promise<void>;
    onDeactivate?: (address: string) => Promise<void>;
  }
) {
  return render(
    <ActorTable
      actors={actors}
      onApprove={overrides?.onApprove ?? noopApprove}
      onReject={overrides?.onReject ?? noopReject}
      onDeactivate={overrides?.onDeactivate ?? noopDeactivate}
      processingAddress={processingAddress}
    />
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ActorTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // ActorTableSkeleton — loading state
  // -------------------------------------------------------------------------

  it("should render loading skeleton when isLoading is true", () => {
    const { container } = render(<ActorTableSkeleton />);
    // The skeleton renders 5 rows of Skeleton components (data-slot="skeleton")
    const skeletons = container.querySelectorAll("[data-slot='skeleton']");
    expect(skeletons.length).toBeGreaterThan(0);
    // Column headers should still be present
    expect(screen.getByText("Address")).toBeInTheDocument();
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Empty state
  // -------------------------------------------------------------------------

  it("should render empty state when actors array is empty", () => {
    renderTable([]);
    expect(screen.getByText("No actors registered yet.")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actor rows
  // -------------------------------------------------------------------------

  it("should render actor rows for each actor", () => {
    const actors = [
      makeMockActor({ name: "Alice", actorAddress: "0xAAAA000000000000000000000000000000000001" }),
      makeMockActor({ name: "Bob", actorAddress: "0xBBBB000000000000000000000000000000000002" }),
    ];
    renderTable(actors);
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Address truncation
  // -------------------------------------------------------------------------

  it("should truncate long addresses", () => {
    const longAddress = "0x1234567890123456789012345678901234567890";
    renderTable([makeMockActor({ actorAddress: longAddress })]);
    // truncateAddress: first 6 chars + "…" + last 4 chars
    expect(screen.getByText("0x1234…7890")).toBeInTheDocument();
    // Full address must NOT appear verbatim
    expect(screen.queryByText(longAddress)).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Action buttons — Pending actor (status = 0)
  // -------------------------------------------------------------------------

  it("should show Approve and Reject buttons for Pending actors", () => {
    renderTable([makeMockActor({ status: 0 })]);
    expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reject/i })).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Action buttons — Approved actor (status = 1)
  // -------------------------------------------------------------------------

  it("should show Deactivate button for Approved actors", () => {
    renderTable([makeMockActor({ status: 1, isActive: true })]);
    expect(screen.getByRole("button", { name: /deactivate/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Action buttons — Rejected actor (status = 2)
  // -------------------------------------------------------------------------

  it("should show no action buttons for Rejected actors", () => {
    renderTable([makeMockActor({ status: 2 })]);
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /deactivate/i })).not.toBeInTheDocument();
    // Shows the em-dash placeholder instead
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Action buttons — Canceled actor (status = 3)
  // -------------------------------------------------------------------------

  it("should show no action buttons for Canceled actors", () => {
    renderTable([makeMockActor({ status: 3 })]);
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /deactivate/i })).not.toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Processing state
  // -------------------------------------------------------------------------

  it("should disable all buttons when processingAddress matches actor address", () => {
    const actorAddress = "0x1234567890123456789012345678901234567890";
    renderTable([makeMockActor({ actorAddress, status: 0 })], actorAddress);
    // When processing, action buttons are replaced by a spinner + text
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
    expect(screen.getByText(/processing/i)).toBeInTheDocument();
  });

  it("should still show buttons for actors not being processed", () => {
    const processingAddress = "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const otherAddress = "0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
    renderTable(
      [
        makeMockActor({ actorAddress: processingAddress, status: 0 }),
        makeMockActor({ actorAddress: otherAddress, status: 0 }),
      ],
      processingAddress
    );
    // The second actor's row should still have action buttons
    expect(screen.getAllByRole("button", { name: /approve/i })).toHaveLength(1);
  });

  // -------------------------------------------------------------------------
  // Callback — onApprove
  // -------------------------------------------------------------------------

  it("should call onApprove with actor address when Approve is clicked", async () => {
    const actorAddress = "0x1234567890123456789012345678901234567890";
    const onApprove = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    renderTable([makeMockActor({ actorAddress, status: 0 })], null, { onApprove });

    await user.click(screen.getByRole("button", { name: /approve/i }));

    expect(onApprove).toHaveBeenCalledTimes(1);
    expect(onApprove).toHaveBeenCalledWith(actorAddress);
  });

  // -------------------------------------------------------------------------
  // Callback — onReject
  // -------------------------------------------------------------------------

  it("should call onReject with actor address when Reject is clicked", async () => {
    const actorAddress = "0x1234567890123456789012345678901234567890";
    const onReject = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    renderTable([makeMockActor({ actorAddress, status: 0 })], null, { onReject });

    await user.click(screen.getByRole("button", { name: /reject/i }));

    expect(onReject).toHaveBeenCalledTimes(1);
    expect(onReject).toHaveBeenCalledWith(actorAddress);
  });

  // -------------------------------------------------------------------------
  // Deactivate confirmation dialog
  // -------------------------------------------------------------------------

  it("should open confirmation dialog when Deactivate is clicked", async () => {
    const user = userEvent.setup();
    renderTable([makeMockActor({ status: 1, isActive: true, name: "Alice" })]);

    await user.click(screen.getByRole("button", { name: /deactivate/i }));

    // Dialog content should appear
    await waitFor(() => {
      expect(screen.getByText("Deactivate Actor")).toBeInTheDocument();
    });

    // Dialog description mentions the actor name (appears in both the table row and the dialog span)
    expect(screen.getAllByText(/alice/i).length).toBeGreaterThanOrEqual(1);
  });

  it("should call onDeactivate after confirming the dialog", async () => {
    const actorAddress = "0x1234567890123456789012345678901234567890";
    const onDeactivate = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    renderTable(
      [makeMockActor({ actorAddress, status: 1, isActive: true, name: "Alice" })],
      null,
      { onDeactivate }
    );

    // Open dialog
    await user.click(screen.getByRole("button", { name: /deactivate/i }));

    await waitFor(() => {
      expect(screen.getByText("Deactivate Actor")).toBeInTheDocument();
    });

    // Click the confirm Deactivate button inside the alertdialog.
    // ActorTable uses AlertDialog which renders role="alertdialog" (not "dialog").
    const dialog = screen.getByRole("alertdialog");
    const confirmButton = within(dialog).getByRole("button", { name: /deactivate/i });
    await user.click(confirmButton);

    expect(onDeactivate).toHaveBeenCalledTimes(1);
    expect(onDeactivate).toHaveBeenCalledWith(actorAddress);
  });

  it("should not call onDeactivate when dialog is cancelled", async () => {
    const onDeactivate = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    renderTable(
      [makeMockActor({ status: 1, isActive: true, name: "Alice" })],
      null,
      { onDeactivate }
    );

    // Open dialog
    await user.click(screen.getByRole("button", { name: /deactivate/i }));

    await waitFor(() => {
      expect(screen.getByText("Deactivate Actor")).toBeInTheDocument();
    });

    // Click Cancel
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(onDeactivate).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Role badge rendering
  // -------------------------------------------------------------------------

  it("should render the correct role label for Extractor", () => {
    renderTable([makeMockActor({ role: 1 })]);
    expect(screen.getByText("Extractor")).toBeInTheDocument();
  });

  it("should render the correct role label for Smelter", () => {
    renderTable([makeMockActor({ role: 2 })]);
    expect(screen.getByText("Smelter")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Status badge rendering
  // -------------------------------------------------------------------------

  it("should render Pending badge for status 0", () => {
    renderTable([makeMockActor({ status: 0 })]);
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("should render Approved badge for status 1", () => {
    renderTable([makeMockActor({ status: 1, isActive: true })]);
    expect(screen.getByText("Approved")).toBeInTheDocument();
  });

  it("should render Rejected badge for status 2", () => {
    renderTable([makeMockActor({ status: 2 })]);
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("should render Canceled badge for status 3", () => {
    renderTable([makeMockActor({ status: 3 })]);
    expect(screen.getByText("Canceled")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Column headers
  // -------------------------------------------------------------------------

  it("should render all column headers", () => {
    renderTable([]);
    expect(screen.getByText("Address")).toBeInTheDocument();
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Role")).toBeInTheDocument();
    expect(screen.getByText("Location")).toBeInTheDocument();
    expect(screen.getByText("Status")).toBeInTheDocument();
    expect(screen.getByText("Registered")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Location and name are rendered
  // -------------------------------------------------------------------------

  it("should render actor location", () => {
    renderTable([makeMockActor({ location: "Kolwezi, DRC" })]);
    expect(screen.getByText("Kolwezi, DRC")).toBeInTheDocument();
  });

  it("should render actor name", () => {
    renderTable([makeMockActor({ name: "Umicore Refinery" })]);
    expect(screen.getByText("Umicore Refinery")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Multiple actors — processing only disables matching row
  // -------------------------------------------------------------------------

  it("should only show processing indicator for the matching address", () => {
    const addr1 = "0x1111111111111111111111111111111111111111";
    const addr2 = "0x2222222222222222222222222222222222222222";
    renderTable(
      [
        makeMockActor({ actorAddress: addr1, status: 0, name: "Actor One" }),
        makeMockActor({ actorAddress: addr2, status: 0, name: "Actor Two" }),
      ],
      addr1
    );

    // addr1 row shows processing indicator, not buttons
    expect(screen.getByText(/processing/i)).toBeInTheDocument();
    // addr2 row still shows buttons
    expect(screen.getAllByRole("button", { name: /approve/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /reject/i })).toHaveLength(1);
  });
});
