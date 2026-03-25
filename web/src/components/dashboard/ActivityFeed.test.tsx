/**
 * web/src/components/dashboard/ActivityFeed.test.tsx
 *
 * Tests for the ActivityFeed component.
 *
 * Covers the loading skeleton, the empty state, item label rendering,
 * relative time display, and activity type variance.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ActivityFeed } from "./ActivityFeed";
import type { ActivityItem } from "@/types";

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

function makeItem(overrides?: Partial<ActivityItem>): ActivityItem {
  return {
    type: "material_created",
    label: "Cobalt batch #1 created",
    timestamp: new Date().toISOString(),
    materialId: 1,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ActivityFeed", () => {
  // -------------------------------------------------------------------------
  // Loading state
  // -------------------------------------------------------------------------

  it("renders 3 skeleton rows and hides item labels when isLoading is true", () => {
    const items: ActivityItem[] = [makeItem({ label: "Should not appear" })];
    const { container } = render(
      <ActivityFeed items={items} isLoading={true} />
    );

    // Three skeleton rows — each row contains 3 Skeleton elements (icon + label + time)
    const skeletons = container.querySelectorAll("[data-slot='skeleton']");
    // 3 rows × 3 skeletons each = 9 total
    expect(skeletons.length).toBe(9);

    // Item label must not be visible
    expect(screen.queryByText("Should not appear")).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Empty state
  // -------------------------------------------------------------------------

  it("renders 'No recent activity' when isLoading is false and items array is empty", () => {
    render(<ActivityFeed items={[]} isLoading={false} />);
    expect(screen.getByText("No recent activity")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Item rendering
  // -------------------------------------------------------------------------

  it("renders each item's label when isLoading is false", () => {
    const items: ActivityItem[] = [
      makeItem({ label: "Cobalt batch #1 created" }),
      makeItem({ label: "Transfer of material #3 received" }),
      makeItem({ label: "Certificate #5 issued for material #2" }),
    ];

    render(<ActivityFeed items={items} isLoading={false} />);

    expect(screen.getByText("Cobalt batch #1 created")).toBeInTheDocument();
    expect(
      screen.getByText("Transfer of material #3 received")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Certificate #5 issued for material #2")
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Relative time display
  // -------------------------------------------------------------------------

  describe("relative time formatting", () => {
    beforeEach(() => {
      // Pin Date.now() to a fixed point so relative calculations are stable
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-03-24T12:00:00.000Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows '1h ago' for a timestamp 1 hour in the past", () => {
      const timestamp = new Date(
        Date.now() - 60 * 60 * 1000
      ).toISOString();

      render(
        <ActivityFeed
          items={[makeItem({ label: "Hour old item", timestamp })]}
          isLoading={false}
        />
      );

      expect(screen.getByText("1h ago")).toBeInTheDocument();
    });

    it("shows '2d ago' for a timestamp 2 days in the past", () => {
      const timestamp = new Date(
        Date.now() - 2 * 24 * 60 * 60 * 1000
      ).toISOString();

      render(
        <ActivityFeed
          items={[makeItem({ label: "Two days old item", timestamp })]}
          isLoading={false}
        />
      );

      expect(screen.getByText("2d ago")).toBeInTheDocument();
    });

    it("shows 'just now' for a very recent timestamp (seconds ago)", () => {
      const timestamp = new Date(Date.now() - 5000).toISOString();

      render(
        <ActivityFeed
          items={[makeItem({ label: "Just now item", timestamp })]}
          isLoading={false}
        />
      );

      expect(screen.getByText("just now")).toBeInTheDocument();
    });
  });

  // -------------------------------------------------------------------------
  // Activity type — certificate_issued
  // -------------------------------------------------------------------------

  it("renders an item with type certificate_issued without error", () => {
    const item = makeItem({
      type: "certificate_issued",
      label: "Certificate #7 issued for material #4",
    });

    expect(() =>
      render(<ActivityFeed items={[item]} isLoading={false} />)
    ).not.toThrow();

    expect(
      screen.getByText("Certificate #7 issued for material #4")
    ).toBeInTheDocument();
  });
});
