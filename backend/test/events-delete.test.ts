import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("DELETE /api/events/:id", () => {
  let adminToken: string;
  let userToken: string;
  const eventIds = new Set<string>();
  const userIds = new Set<string>();

  beforeAll(async () => {
    adminToken = await createAccessToken({ id: randomUUID(), role: "ADMIN" });
    userToken = await createAccessToken({ id: randomUUID(), role: "USER" });
  });

  afterEach(async () => {
    const ids = [...eventIds];
    if (ids.length > 0) {
      await testPrisma.booking.deleteMany({ where: { eventId: { in: ids } } });
      await testPrisma.event.deleteMany({ where: { id: { in: ids } } });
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

  async function createEvent() {
    const event = await testPrisma.event.create({
      data: {
        code: `DEL-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        name: "Preserved Event",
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

  it("archives an event without removing its booking history", async () => {
    const event = await createEvent();
    const user = await testPrisma.user.create({
      data: {
        email: `${randomUUID()}@example.test`,
        passwordHash: "test-hash"
      }
    });
    userIds.add(user.id);
    const booking = await testPrisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        ticketCount: 2,
        totalPrice: "90.00",
        currencyCode: "USD"
      }
    });

    const response = await request(createApp())
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(204);

    const archivedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(archivedEvent?.deletedAt).toBeInstanceOf(Date);
    const preservedBooking = await testPrisma.booking.findUnique({ where: { id: booking.id } });
    expect(preservedBooking?.eventId).toBe(event.id);
    expect(preservedBooking?.totalPrice.toFixed(2)).toBe("90.00");
  });

  it("requires authentication", async () => {
    const event = await createEvent();
    const response = await request(createApp()).delete(`/api/events/${event.id}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });

  it("allows only administrators to delete events", async () => {
    const event = await createEvent();
    const response = await request(createApp())
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Insufficient permissions." });
  });

  it("returns not found when the event does not exist", async () => {
    const response = await request(createApp())
      .delete(`/api/events/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Event not found." });
  });
});
