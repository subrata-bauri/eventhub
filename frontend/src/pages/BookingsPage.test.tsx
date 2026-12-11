import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";

const fetchMock = vi.fn<typeof fetch>();
const loginResponse = {
  accessToken: "test-access-token",
  tokenType: "Bearer",
  expiresIn: 900,
  user: { id: "user-1", email: "alex@example.com", role: "USER" }
};

const confirmedBooking = {
  id: "booking-1",
  userId: "user-1",
  eventId: "event-1",
  ticketCount: 2,
  totalPrice: "90.00",
  currencyCode: "USD",
  bookedAt: "2026-12-01T10:45:00.000Z",
  status: "CONFIRMED",
  event: {
    id: "event-1",
    code: "WINTER-2027",
    name: "Winter Concert",
    venue: "Grand Hall",
    category: "Music",
    startsAt: "2027-06-15T18:00:00.000Z",
    ticketPrice: "50.00",
    currencyCode: "USD",
    availableSeats: 20
  }
};

const cancelledBooking = {
  ...confirmedBooking,
  id: "booking-2",
  eventId: "event-2",
  status: "CANCELLED",
  event: {
    ...confirmedBooking.event,
    id: "event-2",
    code: "ART-2027",
    name: "Art in the Park"
  }
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as Response;
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email address"), "alex@example.com");
  await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

async function openBookings(
  user: ReturnType<typeof userEvent.setup>,
  bookingsResponse: Response
) {
  fetchMock
    .mockResolvedValueOnce(jsonResponse(loginResponse))
    .mockResolvedValueOnce(jsonResponse([]))
    .mockResolvedValueOnce(bookingsResponse);
  renderApp();
  await signIn(user);
  await user.click(await screen.findByRole("link", { name: "My bookings" }));
  await screen.findByRole("heading", { name: "My bookings" });
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

describe("My bookings page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("displays event details, original totals, booking times, and statuses", async () => {
    const user = userEvent.setup();
    await openBookings(user, jsonResponse([confirmedBooking, cancelledBooking]));

    const confirmedCard = await screen.findByRole("article", { name: "Winter Concert" });
    const cancelledCard = screen.getByRole("article", { name: "Art in the Park" });
    expect(within(confirmedCard).getByText("WINTER-2027")).toBeInTheDocument();
    expect(within(confirmedCard).getByText("Grand Hall")).toBeInTheDocument();
    expect(within(confirmedCard).getByText("Music")).toBeInTheDocument();
    expect(within(confirmedCard).getByText("2 tickets")).toBeInTheDocument();
    expect(within(confirmedCard).getByText("$90.00")).toBeInTheDocument();
    expect(within(confirmedCard).getByText(formatDateTime(confirmedBooking.event.startsAt))).toBeInTheDocument();
    expect(within(confirmedCard).getByText(formatDateTime(confirmedBooking.bookedAt))).toBeInTheDocument();
    expect(within(confirmedCard).getByText("Confirmed")).toBeInTheDocument();
    expect(within(cancelledCard).getByText("Cancelled")).toBeInTheDocument();
  });

  it("cancels a booking and refreshes the booking list", async () => {
    const updatedBooking = { ...confirmedBooking, status: "CANCELLED" };
    const user = userEvent.setup();
    await openBookings(user, jsonResponse([confirmedBooking]));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(updatedBooking))
      .mockResolvedValueOnce(jsonResponse([updatedBooking]));

    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Booking cancelled. Your booking list is up to date."
    );
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/bookings/booking-1/cancel",
      expect.objectContaining({ method: "POST" })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      "/api/bookings/me",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
  });

  it("shows a clear error when cancellation fails", async () => {
    const user = userEvent.setup();
    await openBookings(user, jsonResponse([confirmedBooking]));
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: "Booking has already been cancelled." }, 409)
    );

    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Booking has already been cancelled."
    );
    expect(within(screen.getByRole("article", { name: "Winter Concert" }))
      .getByText("Confirmed")).toBeInTheDocument();
  });

  it("disables cancellation for cancelled bookings and events that have started", async () => {
    const startedBooking = {
      ...confirmedBooking,
      id: "booking-3",
      eventId: "event-3",
      event: {
        ...confirmedBooking.event,
        id: "event-3",
        name: "Yesterday's Concert",
        startsAt: "2026-12-10T18:00:00.000Z"
      }
    };
    const user = userEvent.setup();
    await openBookings(user, jsonResponse([cancelledBooking, startedBooking]));

    const cancelledCard = await screen.findByRole("article", { name: "Art in the Park" });
    const startedCard = screen.getByRole("article", { name: "Yesterday's Concert" });
    expect(within(cancelledCard).getByRole("button", { name: "Cancel booking" })).toBeDisabled();
    expect(within(startedCard).getByRole("button", { name: "Cancel booking" })).toBeDisabled();
  });
});
