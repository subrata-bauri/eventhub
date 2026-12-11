import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("GET /api/bookings/me", () => {
  const userIds = new Set<string>();
  const eventIds = new Set<string>();
  const bookingIds = new Set<string>();

  afterEach(async () => {
    if (bookingIds.size > 0) {
      await testPrisma.booking.deleteMany({ where: { id: { in: [...bookingIds] } } });
      bookingIds.clear();
    }
    if (eventIds.size > 0) {
      await testPrisma.event.deleteMany({ where: { id: { in: [...eventIds] } } });
      eventIds.clear();
    }
    if (userIds.size > 0) {
      await testPrisma.user.deleteMany({ where: { id: { in: [...userIds] } } });
      userIds.clear();
    }
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  async function createUser() {
    const id = randomUUID();
    const user = await testPrisma.user.create({
      data: {
        id,
        email: `${id}@example.test`,
        passwordHash: "test-hash"
      }
    });
    userIds.add(id);
    return user;
  }

  async function createEvent(name: string) {
    const event = await testPrisma.event.create({
      data: {
        code: `MYBOOK-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        name,
        venue: "Community Hall",
        category: "Music",
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        ticketPrice: "45.00",
        currencyCode: "USD",
        availableSeats: 20
      }
    });
    eventIds.add(event.id);
    return event;
  }

  async function createBooking(userId: string, eventId: string) {
    const booking = await testPrisma.booking.create({
      data: {
        userId,
        eventId,
        ticketCount: 2,
        totalPrice: "60.00",
        currencyCode: "USD",
        bookedAt: new Date()
      }
    });
    bookingIds.add(booking.id);
    return booking;
  }

  it("returns only the authenticated user's bookings with event details and stored totals", async () => {
    const user = await createUser();
    const otherUser = await createUser();
    const event = await createEvent("My Event");
    const otherEvent = await createEvent("Another User's Event");
    const booking = await createBooking(user.id, event.id);
    await createBooking(otherUser.id, otherEvent.id);
    const token = await createAccessToken({ id: user.id, role: "USER" });

    const response = await request(createApp())
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      id: booking.id,
      userId: user.id,
      eventId: event.id,
      ticketCount: 2,
      totalPrice: "60.00",
      currencyCode: "USD",
      bookedAt: booking.bookedAt.toISOString(),
      status: "CONFIRMED",
      event: {
        id: event.id,
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt.toISOString(),
        ticketPrice: "45.00",
        currencyCode: "USD"
      }
    });
  });

  it("requires authentication", async () => {
    const response = await request(createApp()).get("/api/bookings/me");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  const userIds = new Set<string>();
  const eventIds = new Set<string>();
  const bookingIds = new Set<string>();

  afterEach(async () => {
    if (bookingIds.size > 0) {
      await testPrisma.booking.deleteMany({ where: { id: { in: [...bookingIds] } } });
      bookingIds.clear();
    }
    if (eventIds.size > 0) {
      await testPrisma.event.deleteMany({ where: { id: { in: [...eventIds] } } });
      eventIds.clear();
    }
    if (userIds.size > 0) {
      await testPrisma.user.deleteMany({ where: { id: { in: [...userIds] } } });
      userIds.clear();
    }
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  async function createUser() {
    const id = randomUUID();
    const user = await testPrisma.user.create({
      data: {
        id,
        email: `${id}@example.test`,
        passwordHash: "test-hash"
      }
    });
    userIds.add(id);
    const token = await createAccessToken({ id, role: "USER" });
    return { user, token };
  }

  async function createBooking(overrides: {
    startsAt?: Date;
    availableSeats?: number;
    ticketCount?: number;
  } = {}) {
    const { user, token } = await createUser();
    const event = await testPrisma.event.create({
      data: {
        code: `CANCEL-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        name: "Cancellation Test Event",
        venue: "Community Hall",
        category: "Music",
        startsAt: overrides.startsAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
        ticketPrice: "40.00",
        currencyCode: "USD",
        availableSeats: overrides.availableSeats ?? 8
      }
    });
    eventIds.add(event.id);
    const booking = await testPrisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        ticketCount: overrides.ticketCount ?? 2,
        totalPrice: "80.00",
        currencyCode: "USD",
        status: "CONFIRMED"
      }
    });
    bookingIds.add(booking.id);
    return { user, token, event, booking };
  }

  it("cancels the user's booking and restores its tickets to the event", async () => {
    const { token, event, booking } = await createBooking();

    const response = await request(createApp())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: booking.id,
      eventId: event.id,
      ticketCount: 2,
      totalPrice: "80.00",
      status: "CANCELLED"
    });
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CANCELLED");
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it("does not allow another user to cancel the booking", async () => {
    const { event, booking } = await createBooking();
    const otherUser = await createUser();

    const response = await request(createApp())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${otherUser.token}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Booking not found." });
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CONFIRMED");
    expect(updatedEvent?.availableSeats).toBe(8);
  });

  it("does not restore seats twice when cancellation is repeated", async () => {
    const { token, event, booking } = await createBooking();
    const cancel = () =>
      request(createApp())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set("Authorization", `Bearer ${token}`);

    const firstResponse = await cancel();
    const secondResponse = await cancel();

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body).toEqual({ error: "Booking has already been cancelled." });
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CANCELLED");
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it("does not allow cancellation after the event starts", async () => {
    const { token, event, booking } = await createBooking({
      startsAt: new Date(Date.now() - 60 * 60 * 1000)
    });

    const response = await request(createApp())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Booking cannot be cancelled after the event starts." });
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CONFIRMED");
    expect(updatedEvent?.availableSeats).toBe(8);
  });

  it("requires authentication without changing the booking or event", async () => {
    const { event, booking } = await createBooking();

    const response = await request(createApp())
      .post(`/api/bookings/${booking.id}/cancel`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CONFIRMED");
    expect(updatedEvent?.availableSeats).toBe(8);
  });

  it("returns not found for an invalid booking ID", async () => {
    const { token } = await createBooking();

    const response = await request(createApp())
      .post("/api/bookings/not-a-uuid/cancel")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Booking not found." });
  });

  it("restores seats only once for simultaneous cancellation requests", async () => {
    const { token, event, booking } = await createBooking();
    const cancel = () =>
      request(createApp())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set("Authorization", `Bearer ${token}`);

    const responses = await Promise.all([cancel(), cancel()]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: booking.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.status).toBe("CANCELLED");
    expect(updatedEvent?.availableSeats).toBe(10);
  });
});
