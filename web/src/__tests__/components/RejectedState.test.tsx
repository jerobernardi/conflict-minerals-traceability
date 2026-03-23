/**
 * web/src/__tests__/components/RejectedState.test.tsx
 *
 * Tests for web/src/components/actors/RejectedState.tsx
 *
 * RejectedState is a purely presentational component with a single prop:
 * onRequestAgain. No hooks, no async behaviour, no external dependencies.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { RejectedState } from "@/components/actors/RejectedState";

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const mockOnRequestAgain = vi.fn();

function renderRejected(onRequestAgain = mockOnRequestAgain) {
  return render(<RejectedState onRequestAgain={onRequestAgain} />);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("RejectedState", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Content rendering
  // -------------------------------------------------------------------------

  it("should show the rejection heading", () => {
    renderRejected();
    expect(
      screen.getByRole("heading", { name: /registration rejected/i })
    ).toBeInTheDocument();
  });

  it("should show a descriptive rejection message", () => {
    renderRejected();
    expect(
      screen.getByText(/not approved by the admin/i)
    ).toBeInTheDocument();
  });

  it("should show re-registration guidance text", () => {
    renderRejected();
    expect(
      screen.getByText(/submit a new registration request/i)
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Submit New Registration button
  // -------------------------------------------------------------------------

  it("should show Submit New Registration button", () => {
    renderRejected();
    expect(
      screen.getByRole("button", { name: /submit new registration/i })
    ).toBeInTheDocument();
  });

  it("should render the button as enabled", () => {
    renderRejected();
    expect(
      screen.getByRole("button", { name: /submit new registration/i })
    ).not.toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // onRequestAgain interaction
  // -------------------------------------------------------------------------

  it("should call onRequestAgain when Submit New Registration is clicked", async () => {
    const user = userEvent.setup();
    renderRejected();

    await user.click(
      screen.getByRole("button", { name: /submit new registration/i })
    );

    expect(mockOnRequestAgain).toHaveBeenCalledTimes(1);
  });

  it("should call onRequestAgain only once per click", async () => {
    const user = userEvent.setup();
    renderRejected();

    const button = screen.getByRole("button", { name: /submit new registration/i });
    await user.click(button);

    expect(mockOnRequestAgain).toHaveBeenCalledTimes(1);
  });

  it("should call a fresh onRequestAgain prop on each render", async () => {
    const firstCallback = vi.fn();
    const secondCallback = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(<RejectedState onRequestAgain={firstCallback} />);
    await user.click(
      screen.getByRole("button", { name: /submit new registration/i })
    );
    expect(firstCallback).toHaveBeenCalledTimes(1);
    expect(secondCallback).not.toHaveBeenCalled();

    rerender(<RejectedState onRequestAgain={secondCallback} />);
    await user.click(
      screen.getByRole("button", { name: /submit new registration/i })
    );
    expect(secondCallback).toHaveBeenCalledTimes(1);
  });
});
