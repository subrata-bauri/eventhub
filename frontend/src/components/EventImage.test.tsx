import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventImage } from "./EventImage";

describe("EventImage", () => {
  it("uses the local fallback when no image URL is provided", () => {
    render(<EventImage imageUrl={null} alt="Sample event" className="event-image" />);

    expect(screen.getByRole("img", { name: "Sample event" })).toHaveAttribute(
      "src",
      "/eventhub-event-fallback.svg"
    );
  });

  it("falls back when the event image fails and keeps an accessible placeholder if fallback fails", () => {
    render(
      <EventImage
        imageUrl="https://example.test/event.jpg"
        alt="Sample event"
        className="event-image"
      />
    );
    const image = screen.getByRole("img", { name: "Sample event" });

    fireEvent.error(image);

    expect(screen.getByRole("img", { name: "Sample event" })).toHaveAttribute(
      "src",
      "/eventhub-event-fallback.svg"
    );

    fireEvent.error(screen.getByRole("img", { name: "Sample event" }));
    expect(screen.getByRole("img", { name: "Sample event" })).toHaveClass("bg-slate-200");
  });
});
