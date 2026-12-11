import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("POST /api/events/:id/add-seats", () => {
  let adminToken: string;
  let userToken: string;
  const eventIds: string[] = [];

  beforeAll(async () => {
    adminToken = await createAccessToken({ id: randomUUID(), role: "ADMIN" });
    userToken = await createAccessToken({ id: randomUUID(), role: "USER" });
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

  it.each([0, -1, 1.5, "50", null])("rejects invalid seat quantity %s without changing seats", async (seats) => {
    const event = await createEvent(10);

    const response = await request(createApp())
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Seats must be a positive whole number." });
    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it("returns not found for a nonexistent event", async () => {
    const response = await request(createApp())
      .post(`/api/events/${randomUUID()}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Event not found." });
  });

  it("requires authentication and leaves seats unchanged", async () => {
    const event = await createEvent(10);

    const response = await request(createApp())
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 5 });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it("allows only administrators to add seats and leaves seats unchanged", async () => {
    const event = await createEvent(10);

    const response = await request(createApp())
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 5 });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Insufficient permissions." });
    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it("does not allow additions beyond the database seat-count limit", async () => {
    const event = await createEvent(2_147_483_647);

    const response = await request(createApp())
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "Available seats cannot exceed the supported limit."
    });
    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(2_147_483_647);
  });
});
