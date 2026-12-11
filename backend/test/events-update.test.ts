import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

type EventInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  currencyCode: string;
  availableSeats: number;
  imageUrl?: string;
};

function makeEvent(overrides: Partial<EventInput> = {}): EventInput {
  return {
    code: `UPD-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
    name: "Original Event",
    venue: "Original Venue",
    category: "Music",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: "25.00",
    currencyCode: "USD",
    availableSeats: 40,
    imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a",
    ...overrides
  };
}

describe("PUT /api/events/:id", () => {
  let adminToken: string;
  let userToken: string;
  const eventCodes = new Set<string>();

  beforeAll(async () => {
    adminToken = await createAccessToken({ id: randomUUID(), role: "ADMIN" });
    userToken = await createAccessToken({ id: randomUUID(), role: "USER" });
  });

  afterEach(async () => {
    if (eventCodes.size > 0) {
      await testPrisma.event.deleteMany({
        where: { code: { in: [...eventCodes] } }
      });
      eventCodes.clear();
    }
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  async function createExistingEvent(overrides: Partial<EventInput> = {}) {
    const event = makeEvent(overrides);
    eventCodes.add(event.code);
    return testPrisma.event.create({
      data: { ...event, startsAt: new Date(event.startsAt) }
    });
  }

  it("allows administrators to update an event without changing its code", async () => {
    const existing = await createExistingEvent();
    const update = makeEvent({
      code: existing.code,
      name: "Updated Event",
      venue: "Updated Venue",
      ticketPrice: "35.50",
      availableSeats: 25
    });

    it("updates and returns the event image URL", async () => {
      const existing = await createExistingEvent();
      const imageUrl = "https://images.unsplash.com/photo-1506157786151-b8491531f063";

      const response = await request(createApp())
        .put(`/api/events/${existing.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send(makeEvent({ code: existing.code, imageUrl }));

      expect(response.status).toBe(200);
      expect(response.body.imageUrl).toBe(imageUrl);
      const savedEvent = await testPrisma.event.findUnique({ where: { id: existing.id } });
      expect(savedEvent?.imageUrl).toBe(imageUrl);
    });

    const response = await request(createApp())
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(update);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      ...update,
      ticketPrice: "35.50",
      id: existing.id
    });

    const savedEvent = await testPrisma.event.findUnique({ where: { id: existing.id } });
    expect(savedEvent?.name).toBe("Updated Event");
  });

  it("requires authentication", async () => {
    const existing = await createExistingEvent();
    const response = await request(createApp())
      .put(`/api/events/${existing.id}`)
      .send(makeEvent({ code: existing.code }));

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });

  it("allows only administrators to update events", async () => {
    const existing = await createExistingEvent();
    const response = await request(createApp())
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send(makeEvent({ code: existing.code }));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Insufficient permissions." });
  });

  it("returns a conflict when an event is updated to another event's code", async () => {
    const existing = await createExistingEvent();
    const other = await createExistingEvent();
    const response = await request(createApp())
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEvent({ code: other.code }));

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: "An event with this code already exists." });
  });

  it("rejects invalid event details", async () => {
    const existing = await createExistingEvent();
    const response = await request(createApp())
      .put(`/api/events/${existing.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEvent({ code: existing.code, name: "" }));

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Event name is required." });
  });

  it("returns not found when the event does not exist", async () => {
    const response = await request(createApp())
      .put(`/api/events/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEvent());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Event not found." });
  });
});
