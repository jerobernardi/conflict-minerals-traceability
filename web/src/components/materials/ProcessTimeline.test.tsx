/**
 * web/src/components/materials/ProcessTimeline.test.tsx
 *
 * Unit tests for the ProcessTimeline component.
 * Pure rendering — no blockchain or API calls.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ProcessTimeline } from "./ProcessTimeline";
import type { IMongoProcess } from "@/types";

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeProcess(overrides: Partial<IMongoProcess> = {}): IMongoProcess {
  return {
    id: "1",
    materialId: "1",
    processType: "Extraction",
    plant: "0xabcdef1234567890abcdef1234567890abcdef12",
    plantLocation: "Kolwezi, DRC",
    timestamp: "1700000000",
    inputQuantity: "500",
    outputQuantity: "490",
    metadata: "{}",
    blockNumber: 10,
    transactionHash: "0xdeadbeef",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ProcessTimeline", () => {
  it("renders the loading skeleton when isLoading is true", () => {
    const { container } = render(
      <ProcessTimeline processes={[]} isLoading={true} />
    );
    // The skeleton renders three placeholder items
    const skeletonItems = container.querySelectorAll(".flex.gap-4");
    expect(skeletonItems.length).toBeGreaterThanOrEqual(1);
    // No process type text visible during loading
    expect(screen.queryByText("Extraction")).not.toBeInTheDocument();
  });

  it("renders the empty state message when processes is empty and not loading", () => {
    render(<ProcessTimeline processes={[]} isLoading={false} />);
    expect(
      screen.getByText("No processes recorded yet")
    ).toBeInTheDocument();
  });

  it("renders the process type for each process", () => {
    const processes = [
      makeProcess({ id: "1", processType: "Extraction" }),
      makeProcess({ id: "2", processType: "Smelting" }),
    ];
    render(<ProcessTimeline processes={processes} isLoading={false} />);

    expect(screen.getByText("Extraction")).toBeInTheDocument();
    expect(screen.getByText("Smelting")).toBeInTheDocument();
  });

  it("renders the plant location when provided", () => {
    const process = makeProcess({ plantLocation: "Lubumbashi, DRC" });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    expect(screen.getByText("Lubumbashi, DRC")).toBeInTheDocument();
  });

  it("falls back to truncated plant address when plantLocation is empty", () => {
    const process = makeProcess({
      plant: "0xabcdef1234567890abcdef1234567890abcdef12",
      plantLocation: "",
    });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    // truncateAddress: first 6 chars + "..." + last 4 chars
    // "0xabcdef..." → "0xabcd" + "..." + "ef12"
    expect(screen.getByText("0xabcd...ef12")).toBeInTheDocument();
  });

  it("renders input and output quantities in the quantity flow row", () => {
    const process = makeProcess({ inputQuantity: "500", outputQuantity: "490" });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    expect(screen.getByText(/500 in/i)).toBeInTheDocument();
    expect(screen.getByText(/490 out/i)).toBeInTheDocument();
  });

  it("renders metadata when it is not '{}'", () => {
    const process = makeProcess({
      metadata: "Certification batch A-42",
    });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    expect(
      screen.getByText("Certification batch A-42")
    ).toBeInTheDocument();
  });

  it("does not render metadata when it is '{}'", () => {
    const process = makeProcess({ metadata: "{}" });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    expect(screen.queryByText("{}")).not.toBeInTheDocument();
  });

  it("renders '—' for a zero timestamp", () => {
    const process = makeProcess({ timestamp: "0" });
    render(<ProcessTimeline processes={[process]} isLoading={false} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("renders multiple items in document order (first process appears first)", () => {
    const processes = [
      makeProcess({ id: "1", processType: "Extraction" }),
      makeProcess({ id: "2", processType: "Smelting" }),
      makeProcess({ id: "3", processType: "Refining" }),
    ];
    render(<ProcessTimeline processes={processes} isLoading={false} />);

    const labels = screen
      .getAllByText(/Extraction|Smelting|Refining/)
      .map((el) => el.textContent);

    expect(labels).toEqual(["Extraction", "Smelting", "Refining"]);
  });
});
