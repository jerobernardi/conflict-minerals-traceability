/**
 * web/src/components/materials/MaterialList.test.tsx
 *
 * Unit tests for the MaterialList component.
 * MaterialCard is rendered as part of the tree — no need to mock it here.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MaterialList } from "./MaterialList";
import type { IMongoMaterial } from "@/types";

// Mock next/link so the cards render without a router
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeMaterial(id: string, overrides: Partial<IMongoMaterial> = {}): IMongoMaterial {
  return {
    id,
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
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MaterialList", () => {
  it("renders skeleton cards when isLoading is true", () => {
    const { container } = render(
      <MaterialList materials={[]} isLoading={true} />
    );
    // 6 skeleton cards are rendered — detect by the border/rounded container divs
    const skeletons = container.querySelectorAll(".rounded-xl.border");
    expect(skeletons.length).toBe(6);
  });

  it("does not render material cards while loading", () => {
    const materials = [makeMaterial("1"), makeMaterial("2")];
    render(<MaterialList materials={materials} isLoading={true} />);
    // Material titles should not appear during loading
    expect(screen.queryAllByText("Cobalt").length).toBe(0);
  });

  it("renders the empty state when materials is empty and not loading", () => {
    render(<MaterialList materials={[]} isLoading={false} />);
    expect(screen.getByText("No materials found")).toBeInTheDocument();
    expect(
      screen.getByText(/Materials you create will appear here/i)
    ).toBeInTheDocument();
  });

  it("renders a card for each material", () => {
    const materials = [
      makeMaterial("1", { mineralType: "Cobalt" }),
      makeMaterial("2", { mineralType: "Coltan" }),
      makeMaterial("3", { mineralType: "Tantalum" }),
    ];
    render(<MaterialList materials={materials} isLoading={false} />);

    expect(screen.getByText("Cobalt")).toBeInTheDocument();
    expect(screen.getByText("Coltan")).toBeInTheDocument();
    expect(screen.getByText("Tantalum")).toBeInTheDocument();
  });

  it("does not render empty state when materials exist", () => {
    const materials = [makeMaterial("1")];
    render(<MaterialList materials={materials} isLoading={false} />);
    expect(screen.queryByText("No materials found")).not.toBeInTheDocument();
  });
});
