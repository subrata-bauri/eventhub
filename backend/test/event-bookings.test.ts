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
});
