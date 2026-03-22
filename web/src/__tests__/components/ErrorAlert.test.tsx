import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect } from "vitest";
import { ErrorAlert } from "@/components/shared/ErrorAlert";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ErrorAlert", () => {
  it("should render error message", () => {
    render(<ErrorAlert message="Something went wrong with the request" />);

    expect(
      screen.getByText("Something went wrong with the request")
    ).toBeInTheDocument();
  });

  it("should render custom title when provided", () => {
    render(<ErrorAlert title="Network Error" message="Could not connect" />);

    expect(screen.getByText("Network Error")).toBeInTheDocument();
  });

  it("should render default title when no title provided", () => {
    render(<ErrorAlert message="Error occurred" />);

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("should show retry button when onRetry provided", () => {
    render(
      <ErrorAlert message="Failed to load" onRetry={() => undefined} />
    );

    expect(
      screen.getByRole("button", { name: /try again/i })
    ).toBeInTheDocument();
  });

  it("should not show retry button when onRetry not provided", () => {
    render(<ErrorAlert message="Failed to load" />);

    expect(
      screen.queryByRole("button", { name: /try again/i })
    ).not.toBeInTheDocument();
  });

  it("should call onRetry when retry button clicked", async () => {
    const onRetry = vi.fn();
    render(<ErrorAlert message="Failed to load" onRetry={onRetry} />);

    await userEvent.click(screen.getByRole("button", { name: /try again/i }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
