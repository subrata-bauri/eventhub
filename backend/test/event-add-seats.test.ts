import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("POST /api/events/:id/add-seats", () => {
  let adminToken: string;
  const eventIds: string[] = [];

  beforeAll(async () => {
    adminToken = await createAccessToken({ id: randomUUID(), role: "ADMIN" });
  });

  afterEach(async () => {
    if (eventIds.length > 0) {
      await testPrisma.event.deleteMany({ where: { id: { in: eventIds } } });
      eventIds.length = 0;
    }
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  async function createEvent(availableSeats = 10) {
    const event = await testPrisma.event.create({
      data: {
        code: `SEAT-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        name: "Seat Addition Test Event",
        venue: "Community Hall",
        category: "Music",
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        ticketPrice: "25.00",
        currencyCode: "USD",
        availableSeats
      }
    });
    eventIds.push(event.id);
    return event;
  }

  it("allows an administrator to add seats to an event", async () => {
    const event = await createEvent(10);

    const response = await request(createApp())
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: event.id,
      availableSeats: 60
    });

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(60);
  });
});
