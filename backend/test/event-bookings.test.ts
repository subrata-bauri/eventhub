import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("POST /api/events/:id/book", () => {
  let userId: string;
  let userToken: string;
  const eventIds = new Set<string>();
  const extraUserIds = new Set<string>();

  beforeAll(async () => {
    userId = randomUUID();
    await testPrisma.user.create({
      data: {
        id: userId,
        email: `${userId}@example.test`,
        passwordHash: "test-hash"
      }
    });
    userToken = await createAccessToken({ id: userId, role: "USER" });
  });

  afterEach(async () => {
    const ids = [...eventIds];
    if (ids.length > 0) {
      await testPrisma.booking.deleteMany({ where: { eventId: { in: ids } } });
      await testPrisma.event.deleteMany({ where: { id: { in: ids } } });
      eventIds.clear();
    }
    if (extraUserIds.size > 0) {
      await testPrisma.user.deleteMany({ where: { id: { in: [...extraUserIds] } } });
      extraUserIds.clear();
    }
  });

  afterAll(async () => {
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.$disconnect();
  });

  async function createEvent(overrides: {
    startsAt?: Date;
    ticketPrice?: string;
    availableSeats?: number;
  } = {}) {
    const event = await testPrisma.event.create({
      data: {
        code: `BOOK-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        name: "Booking Test Event",
        venue: "Community Hall",
        category: "Music",
        startsAt: overrides.startsAt ?? new Date(Date.now() + 60 * 60 * 1000),
        ticketPrice: overrides.ticketPrice ?? "12.50",
        currencyCode: "USD",
        availableSeats: overrides.availableSeats ?? 10
      }
    });
    eventIds.add(event.id);
    return event;
  }

  async function createUser() {
    const id = randomUUID();
    await testPrisma.user.create({
      data: {
        id,
        email: `${id}@example.test`,
        passwordHash: "test-hash"
      }
    });
    extraUserIds.add(id);
    return id;
  }

  it("creates a confirmed booking and reduces the available seats", async () => {
    const event = await createEvent();

    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: expect.any(String),
      userId,
      eventId: event.id,
      ticketCount: 2,
      totalPrice: "25.00",
      currencyCode: "USD",
      status: "CONFIRMED",
      bookedAt: expect.any(String)
    });

    const [savedBooking, updatedEvent] = await Promise.all([
      testPrisma.booking.findUnique({ where: { id: response.body.id } }),
      testPrisma.event.findUnique({ where: { id: event.id } })
    ]);
    expect(savedBooking?.userId).toBe(userId);
    expect(savedBooking?.eventId).toBe(event.id);
    expect(savedBooking?.ticketCount).toBe(2);
    expect(savedBooking?.totalPrice.toFixed(2)).toBe("25.00");
    expect(savedBooking?.status).toBe("CONFIRMED");
    expect(updatedEvent?.availableSeats).toBe(8);
  });

  it.each([0, -1, 1.5, "2", null])("rejects invalid ticket quantity %s without changing seats", async (tickets) => {
    const event = await createEvent({ availableSeats: 5 });

    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Ticket quantity must be a positive whole number." });
    const [updatedEvent, bookings] = await Promise.all([
      testPrisma.event.findUnique({ where: { id: event.id } }),
      testPrisma.booking.findMany({ where: { eventId: event.id } })
    ]);
    expect(updatedEvent?.availableSeats).toBe(5);
    expect(bookings).toHaveLength(0);
  });

  it("rejects bookings larger than available seats without changing the event", async () => {
    const event = await createEvent({ availableSeats: 1 });

    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: "Not enough seats are available." });
    const [updatedEvent, bookings] = await Promise.all([
      testPrisma.event.findUnique({ where: { id: event.id } }),
      testPrisma.booking.findMany({ where: { eventId: event.id } })
    ]);
    expect(updatedEvent?.availableSeats).toBe(1);
    expect(bookings).toHaveLength(0);
  });

  it("rejects bookings for events that have already started", async () => {
    const event = await createEvent({
      startsAt: new Date(Date.now() - 60 * 60 * 1000),
      availableSeats: 5
    });

    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "This event has already started." });
    const [updatedEvent, bookings] = await Promise.all([
      testPrisma.event.findUnique({ where: { id: event.id } }),
      testPrisma.booking.findMany({ where: { eventId: event.id } })
    ]);
    expect(updatedEvent?.availableSeats).toBe(5);
    expect(bookings).toHaveLength(0);
  });

  it("returns not found for a nonexistent event", async () => {
    const response = await request(createApp())
      .post(`/api/events/${randomUUID()}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Event not found." });
  });

  it("requires authentication and leaves the available seats unchanged", async () => {
    const event = await createEvent({ availableSeats: 5 });

    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(5);
  });

  it("keeps the booked total unchanged if the event price changes later", async () => {
    const event = await createEvent({ ticketPrice: "12.50" });
    const response = await request(createApp())
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    await testPrisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: "20.00" }
    });

    const booking = await testPrisma.booking.findUnique({ where: { id: response.body.id } });
    expect(booking?.totalPrice.toFixed(2)).toBe("25.00");
  });

  it("allows only one user to book the last available seat concurrently", async () => {
    const event = await createEvent({ availableSeats: 1 });
    const secondUserId = await createUser();
    const secondUserToken = await createAccessToken({ id: secondUserId, role: "USER" });
    const makeBooking = (token: string) =>
      request(createApp())
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${token}`)
        .send({ tickets: 1 });

    const responses = await Promise.all([makeBooking(userToken), makeBooking(secondUserToken)]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const [updatedEvent, bookings] = await Promise.all([
      testPrisma.event.findUnique({ where: { id: event.id } }),
      testPrisma.booking.findMany({ where: { eventId: event.id } })
    ]);
    expect(updatedEvent?.availableSeats).toBe(0);
    expect(bookings).toHaveLength(1);
    expect(bookings[0]?.ticketCount).toBe(1);
  });
});
