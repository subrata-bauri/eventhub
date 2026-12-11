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
});
