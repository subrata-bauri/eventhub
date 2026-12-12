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
  availableSeats: 80,
  imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a"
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
  await screen.findByRole("dialog", { name: "Create an event" });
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

  it("shows event rows and calculated event management KPIs", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);

    const table = screen.getByRole("table", { name: "Event management" });
    expect(table).toBeInTheDocument();
    expect(table).toHaveClass("block", "w-full", "lg:table", "lg:table-fixed");
    expect(table.parentElement).not.toHaveClass("overflow-x-auto");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(7);
    const row = screen.getByRole("row", { name: /Summer Music Fest.*SUMMER-27/ });
    expect(row).toBeInTheDocument();
    expect(row).toHaveClass("block", "lg:table-row");
    expect(within(row).getByText("Riverside Park")).toBeInTheDocument();
    expect(within(row).getByText("Music")).toBeInTheDocument();
    expect(within(row).getByText("$35.00")).toBeInTheDocument();
    expect(within(row).getByText("80")).toBeInTheDocument();
    expect(within(row).getByText("Category")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Summer Music Fest thumbnail" })).toHaveAttribute(
      "src",
      event.imageUrl
    );
    expect(within(row).getByRole("button", { name: "Edit Summer Music Fest" })).toHaveAttribute(
      "title",
      "Edit event"
    );
    expect(
      within(row).getByRole("button", { name: "Delete Summer Music Fest" })
    ).toHaveAttribute("title", "Delete event");
    expect(
      within(row).getByRole("button", { name: "Add seats for Summer Music Fest" })
    ).toHaveAttribute("title", "Add seats");
    expect(screen.getByText("Total Events")).toBeInTheDocument();
    expect(screen.getByText("Upcoming Events")).toBeInTheDocument();
    expect(screen.getByText("Available Seats")).toBeInTheDocument();
    expect(screen.getByText("Sold-Out Upcoming Events")).toBeInTheDocument();
    expect(screen.getByText("Total Events").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Upcoming Events").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Available Seats").parentElement).toHaveTextContent("80");
    expect(screen.getByText("Sold-Out Upcoming Events").parentElement).toHaveTextContent("0");
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/events/search",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(screen.getByRole("button", { name: "Add event" })).toBeInTheDocument();
  });

  it("calculates KPIs from past, upcoming, and sold-out events", async () => {
    const user = userEvent.setup();
    const events = [
      event,
      {
        ...event,
        id: "past-event",
        code: "PAST-26",
        name: "Past Event",
        startsAt: "2025-07-14T18:30:00.000Z",
        availableSeats: 400
      },
      {
        ...event,
        id: "sold-out-event",
        code: "SOLD-27",
        name: "Sold Out Event",
        availableSeats: 0
      }
    ];
    await openAdminPage(user, events);

    expect(screen.getByText("Total Events").parentElement).toHaveTextContent("3");
    expect(screen.getByText("Upcoming Events").parentElement).toHaveTextContent("2");
    expect(screen.getByText("Available Seats").parentElement).toHaveTextContent("80");
    expect(screen.getByText("Sold-Out Upcoming Events").parentElement).toHaveTextContent("1");
  });

  it("previews and submits an event image URL in the create modal", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await openCreateForm(user);
    await fillEventForm(user);
    const imageUrl = "https://images.unsplash.com/photo-1506157786151-b8491531f063";
    fireEvent.change(screen.getByLabelText("Image URL"), {
      target: { value: imageUrl }
    });

    expect(screen.getByRole("img", { name: "Event image preview" })).toHaveAttribute(
      "src",
      imageUrl
    );

    const createdEvent = { ...event, id: "event-2", code: "NEW-27", imageUrl };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(createdEvent, 201))
      .mockResolvedValueOnce(jsonResponse([event, createdEvent]));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("status");
    const payload = JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body)) as {
      imageUrl: string;
    };
    expect(payload.imageUrl).toBe(imageUrl);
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

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event created successfully.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /New Summer Show.*NEW-27/ })).toBeInTheDocument();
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

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An event with this code already exists."
    );
    expect(screen.getByRole("dialog", { name: "Create an event" })).toBeInTheDocument();
    expect(screen.getByLabelText("Event name")).toHaveValue("Duplicate Code Event");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("updates existing event details through the protected update endpoint", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await user.click(screen.getByRole("button", { name: "Edit Summer Music Fest" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit event details" });
    expect(within(dialog).getByLabelText("Event code")).toHaveValue("SUMMER-27");
    expect(within(dialog).getByLabelText("Event name")).toHaveValue("Summer Music Fest");
    expect(within(dialog).getByLabelText("Venue")).toHaveValue("Riverside Park");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Music");
    expect(within(dialog).getByLabelText("Image URL")).toHaveValue(event.imageUrl);
    expect(within(dialog).getByRole("img", { name: "Event image preview" })).toHaveAttribute(
      "src",
      event.imageUrl
    );
    const startsAt = new Date(event.startsAt);
    const expectedDateTime = `${startsAt.getFullYear()}-${String(
      startsAt.getMonth() + 1
    ).padStart(2, "0")}-${String(startsAt.getDate()).padStart(2, "0")}T${String(
      startsAt.getHours()
    ).padStart(2, "0")}:${String(startsAt.getMinutes()).padStart(2, "0")}`;
    expect(within(dialog).getByLabelText("Date and time")).toHaveValue(expectedDateTime);
    expect(within(dialog).getByLabelText("Ticket price")).toHaveValue(35);
    expect(within(dialog).getByLabelText("Currency code")).toHaveValue("USD");
    expect(within(dialog).getByLabelText("Available seats")).toHaveValue(80);
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Summer Music Festival");
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ...event, name: "Summer Music Festival" }))
      .mockResolvedValueOnce(jsonResponse([{ ...event, name: "Summer Music Festival" }]));

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event updated successfully.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events/event-1",
      expect.objectContaining({
        method: "PUT",
        body: expect.stringContaining('"name":"Summer Music Festival"')
      })
    );
  });

  it("closes the create dialog using Cancel or the close button", async () => {
    const user = userEvent.setup();
    await openAdminPage(user);
    await openCreateForm(user);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await openCreateForm(user);
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await openCreateForm(user);
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true })
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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
    const updatedRow = screen.getByRole("row", { name: /Summer Music Fest.*SUMMER-27/ });
    expect(within(updatedRow).getByText("105")).toBeInTheDocument();
    expect(screen.getByText("Available Seats").parentElement).toHaveTextContent("105");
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
    const row = screen.getByRole("row", { name: /Summer Music Fest.*SUMMER-27/ });

    await user.click(within(row).getByRole("button", { name: "Delete Summer Music Fest" }));

    expect(screen.getByText("Delete Summer Music Fest?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm deletion" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock
      .mockResolvedValueOnce(emptyResponse())
      .mockResolvedValueOnce(jsonResponse([]));
    await user.click(screen.getByRole("button", { name: "Confirm deletion" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event deleted successfully.");
    expect(
      screen.queryByRole("row", { name: /Summer Music Fest.*SUMMER-27/ })
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/events/event-1",
      expect.objectContaining({ method: "DELETE" })
    );
  });
});
