import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";

const fetchMock = vi.fn<typeof fetch>();
const adminLogin = {
  accessToken: "admin-access-token",
  tokenType: "Bearer",
  expiresIn: 900,
  user: { id: "admin-1", email: "admin@example.com", role: "ADMIN" }
};
const regularLogin = {
  ...adminLogin,
  user: { id: "user-1", email: "user@example.com", role: "USER" }
};
const event = {
  id: "event-1",
  code: "SUMMER-27",
  name: "Summer Music Fest",
  venue: "Riverside Park",
  category: "Music",
  startsAt: "2027-07-14T18:30:00.000Z",
  ticketPrice: "35.00",
  currencyCode: "USD",
  availableSeats: 80
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as Response;
}

function emptyResponse(status = 204): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => null
  } as Response;
}

function renderApp(initialPath = "/login", children?: ReactNode) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <App />
        {children}
      </AuthProvider>
    </MemoryRouter>
  );
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email address"), "admin@example.com");
  await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

async function openAdminPage(
  user: ReturnType<typeof userEvent.setup>,
  events: unknown[] = [event]
) {
  fetchMock
    .mockResolvedValueOnce(jsonResponse(adminLogin))
    .mockResolvedValueOnce(jsonResponse(events))
    .mockResolvedValueOnce(jsonResponse(events));
  renderApp();
  await signIn(user);
  await screen.findByRole("heading", { name: "Find your next event" });
  await user.click(screen.getByRole("link", { name: "Manage events" }));
  await screen.findByRole("heading", { name: "Manage events" });
}

async function openCreateForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Add event" }));
}

async function fillEventForm(
  user: ReturnType<typeof userEvent.setup>,
  values = {
    code: "NEW-27",
    name: "New Summer Show",
    venue: "City Arena",
    category: "Concert",
    dateTime: "2027-08-21T19:00",
    price: "42.50",
    currency: "USD",
    seats: "150"
  }
) {
  await user.type(screen.getByLabelText("Event code"), values.code);
  await user.type(screen.getByLabelText("Event name"), values.name);
  await user.type(screen.getByLabelText("Venue"), values.venue);
  await user.type(screen.getByLabelText("Category"), values.category);
  fireEvent.change(screen.getByLabelText("Date and time"), {
    target: { value: values.dateTime }
  });
  await user.type(screen.getByLabelText("Ticket price"), values.price);
  await user.type(screen.getByLabelText("Currency code"), values.currency);
  await user.type(screen.getByLabelText("Available seats"), values.seats);
}

describe("Administrator event management", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps administrator navigation and direct routes unavailable to regular users", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(regularLogin))
      .mockResolvedValueOnce(jsonResponse([]));
    const user = userEvent.setup();
    renderApp("/app/admin", <Link to="/app/admin">Open admin URL</Link>);
    await signIn(user);

    expect(await screen.findByRole("heading", { name: "Find your next event" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Manage events" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Open admin URL" }));
    expect(await screen.findByRole("heading", { name: "Find your next event" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Manage events" })).not.toBeInTheDocument();
  });

  it("lets administrators view existing events through the existing search endpoint", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);

    expect(screen.getByRole("article", { name: "Summer Music Fest" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/events/search",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(screen.getByRole("button", { name: "Add event" })).toBeInTheDocument();
  });

  it("creates an event with validated details and refreshes the list", async () => {
    const createdEvent = {
      ...event,
      id: "event-2",
      code: "NEW-27",
      name: "New Summer Show",
      venue: "City Arena",
      category: "Concert",
      startsAt: new Date("2027-08-21T19:00").toISOString(),
      ticketPrice: "42.50",
      availableSeats: 150
    };
    const user = userEvent.setup();
    await openAdminPage(user);
    await openCreateForm(user);
    await fillEventForm(user);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(createdEvent, 201))
      .mockResolvedValueOnce(jsonResponse([event, createdEvent]));

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event created successfully.");
    expect(screen.getByRole("article", { name: "New Summer Show" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events",
      expect.objectContaining({ method: "POST" })
    );
    const payload = JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body)) as {
      code: string;
      startsAt: string;
      availableSeats: number;
    };
    expect(payload).toMatchObject({
      code: "NEW-27",
      startsAt: createdEvent.startsAt,
      availableSeats: 150
    });
  });

  it("shows a clear validation message when an event code is already taken", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await openCreateForm(user);
    await fillEventForm(user, {
      code: "SUMMER-27",
      name: "Duplicate Code Event",
      venue: "City Arena",
      category: "Concert",
      dateTime: "2027-08-21T19:00",
      price: "42.50",
      currency: "USD",
      seats: "150"
    });
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: "An event with this code already exists." }, 409)
    );

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An event with this code already exists."
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("updates existing event details through the protected update endpoint", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await user.click(screen.getByRole("button", { name: "Edit Summer Music Fest" }));
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Summer Music Festival");
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ...event, name: "Summer Music Festival" }))
      .mockResolvedValueOnce(jsonResponse([{ ...event, name: "Summer Music Festival" }]));

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event updated successfully.");
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events/event-1",
      expect.objectContaining({
        method: "PUT",
        body: expect.stringContaining('"name":"Summer Music Festival"')
      })
    );
  });

  it("adds seats using the existing endpoint and refreshes the event", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await user.click(screen.getByRole("button", { name: "Add seats for Summer Music Fest" }));
    await user.type(screen.getByLabelText("Seats to add for Summer Music Fest"), "25");
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ...event, availableSeats: 105 }))
      .mockResolvedValueOnce(jsonResponse([{ ...event, availableSeats: 105 }]));

    await user.click(screen.getByRole("button", { name: "Confirm seat addition" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Seats added successfully.");
    expect(screen.getByText("105 available")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events/event-1/add-seats",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ seats: 25 })
      })
    );
  });

  it("requires confirmation before deleting an event", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    const card = screen.getByRole("article", { name: "Summer Music Fest" });

    await user.click(within(card).getByRole("button", { name: "Delete Summer Music Fest" }));

    expect(screen.getByText("Delete Summer Music Fest?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm deletion" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock
      .mockResolvedValueOnce(emptyResponse())
      .mockResolvedValueOnce(jsonResponse([]));
    await user.click(screen.getByRole("button", { name: "Confirm deletion" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event deleted successfully.");
    expect(screen.queryByRole("article", { name: "Summer Music Fest" })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events/event-1",
      expect.objectContaining({ method: "DELETE" })
    );
  });
});
