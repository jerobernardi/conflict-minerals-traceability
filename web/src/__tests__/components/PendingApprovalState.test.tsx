/**
 * web/src/__tests__/components/PendingApprovalState.test.tsx
 *
 * Tests for web/src/components/actors/PendingApprovalState.tsx
 *
 * CONST ENUM NOTE (DECISION 7): ActorRole is a const enum — numeric literals
 * are used for cross-module references.
 *   1 = Extractor, 2 = Smelter
 *
 * REFRESH TIMING NOTE: The component uses a 1500ms setTimeout to re-enable
 * the button after clicking Check Status. Tests that assert on loading state
 * use vi.useFakeTimers() so they don't actually wait 1.5 seconds, and tests
 * that check the button label after the delay advance the timer manually.
 */

import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { PendingApprovalState } from "@/components/actors/PendingApprovalState";

// ---------------------------------------------------------------------------
// No module-level mocks required — PendingApprovalState has no hook deps
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const mockOnRefresh = vi.fn();

/** ActorRoleLabel values that the component renders via ActorRoleLabel[role] */
const EXTRACTOR_ROLE_LABEL = "Extractor"; // ActorRole.Extractor = 1
const SMELTER_ROLE_LABEL = "Smelter";   // ActorRole.Smelter = 2

function renderPending({
  actorName = "Example Mining Co.",
  role = 1, // ActorRole.Extractor
  onRefresh = mockOnRefresh,
}: Partial<{
  actorName: string;
  role: number;
  onRefresh: () => void;
}> = {}) {
  return render(
    <PendingApprovalState
      actorName={actorName}
      role={role as import("@/types").ActorRole}
      onRefresh={onRefresh}
    />
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PendingApprovalState", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // -------------------------------------------------------------------------
  // Content rendering
  // -------------------------------------------------------------------------

  it("should show the actor name", () => {
    renderPending({ actorName: "Example Mining Co." });
    expect(screen.getByText("Example Mining Co.")).toBeInTheDocument();
  });

  it("should show the role label for Extractor", () => {
    renderPending({ role: 1 }); // ActorRole.Extractor
    expect(screen.getByText(EXTRACTOR_ROLE_LABEL)).toBeInTheDocument();
  });

  it("should show the role label for Smelter", () => {
    renderPending({ role: 2 }); // ActorRole.Smelter
    expect(screen.getByText(SMELTER_ROLE_LABEL)).toBeInTheDocument();
  });

  it("should show Registration Pending heading", () => {
    renderPending();
    expect(
      screen.getByRole("heading", { name: /registration pending/i })
    ).toBeInTheDocument();
  });

  it("should show a descriptive awaiting approval message", () => {
    renderPending();
    expect(
      screen.getByText(/awaiting admin approval/i)
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Check Status button — default state
  // -------------------------------------------------------------------------

  it("should show Check Status button", () => {
    renderPending();
    expect(
      screen.getByRole("button", { name: /check status/i })
    ).toBeInTheDocument();
  });

  it("should render the Check Status button as enabled by default", () => {
    renderPending();
    expect(
      screen.getByRole("button", { name: /check status/i })
    ).not.toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // onRefresh interaction
  // -------------------------------------------------------------------------

  it("should call onRefresh when Check Status is clicked", async () => {
    const user = userEvent.setup();
    renderPending();

    await user.click(screen.getByRole("button", { name: /check status/i }));

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Loading / refreshing state
  // Uses fireEvent.click to avoid userEvent's own internal timer deadlock
  // when vi.useFakeTimers() is active.
  // -------------------------------------------------------------------------

  it("should show loading state immediately after clicking Check Status", async () => {
    vi.useFakeTimers();
    renderPending();

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /check status/i }));
    });

    // After click, before the 1500ms timeout, the button should show "Checking..."
    expect(screen.getByText(/checking/i)).toBeInTheDocument();
  });

  it("should disable the button while refreshing", async () => {
    vi.useFakeTimers();
    renderPending();

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /check status/i }));
    });

    expect(
      screen.getByRole("button", { name: /checking/i })
    ).toBeDisabled();
  });

  it("should re-enable the button after the 1500ms refresh delay", async () => {
    vi.useFakeTimers();
    renderPending();

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /check status/i }));
    });

    // Advance past the 1500ms setTimeout
    act(() => {
      vi.advanceTimersByTime(1600);
    });

    expect(
      screen.getByRole("button", { name: /check status/i })
    ).not.toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // Prop variants
  // -------------------------------------------------------------------------

  it("should render different actor names correctly", () => {
    const { rerender } = renderPending({ actorName: "Example Smelting Works" });
    expect(screen.getByText("Example Smelting Works")).toBeInTheDocument();

    rerender(
      <PendingApprovalState
        actorName="Example Battery Cells"
        role={3 as import("@/types").ActorRole} // Manufacturer
        onRefresh={mockOnRefresh}
      />
    );
    expect(screen.getByText("Example Battery Cells")).toBeInTheDocument();
  });
});
