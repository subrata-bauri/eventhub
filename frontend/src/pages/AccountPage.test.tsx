import { render, screen, waitFor, within } from "@testing-library/react";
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

const event = {
  id: "event-1",
  code: "JAZZ-2027",
  name: "Rooftop Jazz Night",
  venue: "Skyline Hall",
  category: "Concert",
  startsAt: "2027-05-20T19:30:00.000Z",
  ticketPrice: "40.00",
  currencyCode: "USD",
  availableSeats: 18,
  imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a"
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

describe("Event dashboard", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads real upcoming events and shows their details", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockResolvedValueOnce(jsonResponse([event]));
    const user = userEvent.setup();
    renderApp();
    await signIn(user);

    expect(await screen.findByRole("heading", { name: "Rooftop Jazz Night" })).toBeInTheDocument();
    expect(screen.getByText("JAZZ-2027")).toBeInTheDocument();
    expect(screen.getByText("Skyline Hall")).toBeInTheDocument();
    expect(screen.getByText("Concert")).toBeInTheDocument();
    const formattedStart = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(new Date(event.startsAt));
    expect(screen.getByText(formattedStart)).toBeInTheDocument();
    expect(screen.getByText("$40.00")).toBeInTheDocument();
    expect(screen.getByText("18 available")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rooftop Jazz Night" })).toHaveAttribute(
      "src",
      event.imageUrl
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/events",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
  });

  it("sends combined search filters to the backend and shows empty results", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]));
    const user = userEvent.setup();
    renderApp();
    await signIn(user);
    await screen.findByRole("heading", { name: "Rooftop Jazz Night" });

    await user.type(screen.getByLabelText("Name"), "Jazz");
    await user.type(screen.getByLabelText("Venue"), "Skyline");
    await user.type(screen.getByLabelText("Category"), "Concert");
    await user.type(screen.getByLabelText("From"), "2027-05-01");
    await user.type(screen.getByLabelText("To"), "2027-05-31");
    await user.type(screen.getByLabelText("Minimum price"), "20");
    await user.type(screen.getByLabelText("Maximum price"), "60");
    await user.click(screen.getByRole("button", { name: "Search events" }));

    expect(await screen.findByText("No events match your search.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/events/search?name=Jazz&venue=Skyline&category=Concert&startDate=2027-05-01&endDate=2027-05-31&minPrice=20&maxPrice=60",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
  });

  it("books the selected ticket quantity and refreshes available seats", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(
        jsonResponse({ id: "booking-1", ticketCount: 3, totalPrice: "120.00", status: "CONFIRMED" }, 201)
      )
      .mockResolvedValueOnce(jsonResponse([{ ...event, availableSeats: 15 }]));
    const user = userEvent.setup();
    renderApp();
    await signIn(user);
    await screen.findByRole("heading", { name: "Rooftop Jazz Night" });

    await user.click(screen.getByRole("button", { name: "Book tickets" }));
    const quantity = screen.getByLabelText("Tickets for Rooftop Jazz Night");
    await user.clear(quantity);
    await user.type(quantity, "3");
    expect(screen.getByText("Total: $120.00")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText(/Booking confirmed/)).toBeInTheDocument();
    expect(await screen.findByText("15 available")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/events/event-1/book",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ tickets: 3 })
      })
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
  });

  it("disables booking for sold-out and already-started events", async () => {
    const soldOutEvent = {
      ...event,
      id: "event-2",
      code: "SOLD-OUT",
      name: "Late Night Jazz",
      availableSeats: 0
    };
    const startedEvent = {
      ...event,
      id: "event-3",
      code: "PAST-EVENT",
      name: "Yesterday's Show",
      startsAt: "2026-12-10T19:30:00.000Z"
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockResolvedValueOnce(jsonResponse([soldOutEvent, startedEvent]));
    const user = userEvent.setup();
    renderApp();
    await signIn(user);

    const soldOutCard = await screen.findByRole("article", { name: "Late Night Jazz" });
    const startedCard = screen.getByRole("article", { name: "Yesterday's Show" });
    expect(within(soldOutCard).getByRole("button", { name: "Book tickets" })).toBeDisabled();
    expect(within(startedCard).getByRole("button", { name: "Book tickets" })).toBeDisabled();
  });

  it("shows a clear booking error and keeps the event available", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse({ error: "Not enough seats are available." }, 409));
    const user = userEvent.setup();
    renderApp();
    await signIn(user);
    await screen.findByRole("heading", { name: "Rooftop Jazz Night" });
    await user.click(screen.getByRole("button", { name: "Book tickets" }));
    await user.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Not enough seats are available.");
    expect(screen.getByText("18 available")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("shows loading feedback while events are being fetched", async () => {
    let resolveEvents: (response: Response) => void = () => undefined;
    fetchMock
      .mockResolvedValueOnce(jsonResponse(loginResponse))
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          resolveEvents = resolve;
        })
      );
    const user = userEvent.setup();
    renderApp();
    await signIn(user);

    expect(await screen.findByRole("status")).toHaveTextContent("Loading upcoming events");
    resolveEvents(jsonResponse([]));
    expect(await screen.findByText("No upcoming events are available right now.")).toBeInTheDocument();
  });
});
