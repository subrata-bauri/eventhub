import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";
import { createApp } from "../src/app.js";

type EventInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number | string;
  currencyCode: string;
  availableSeats: number;
  imageUrl?: string;
};

function makeEvent(overrides: Partial<EventInput> = {}): EventInput {
  return {
    code: `EVT-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
    name: "Community Music Festival",
    venue: "Central Park",
    category: "Music",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: "49.99",
    currencyCode: "USD",
    availableSeats: 75,
    imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a",
    ...overrides
  };
}

describe("POST /api/events", () => {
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

  it("allows an administrator to create an event", async () => {
    const event = makeEvent();
    eventCodes.add(event.code);

    const response = await request(createApp())
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(event);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      ...event,
      ticketPrice: "49.99"
    });
    expect(response.body.id).toEqual(expect.any(String));

    const savedEvent = await testPrisma.event.findUnique({
      where: { code: event.code }
    });

    it("rejects an invalid event image URL", async () => {
      const event = makeEvent({ imageUrl: "javascript:alert(1)" });
      eventCodes.add(event.code);

      const response = await request(createApp())
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(event);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: "Image URL must use HTTP or HTTPS." });
    });
    expect(savedEvent).not.toBeNull();
  });

  it("requires authentication", async () => {
    const response = await request(createApp())
      .post("/api/events")
      .send(makeEvent());

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });

  it("allows only administrators to create events", async () => {
    const response = await request(createApp())
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(makeEvent());

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Insufficient permissions." });
  });

  it("returns a conflict when the event code already exists", async () => {
    const existing = makeEvent();
    eventCodes.add(existing.code);
    await testPrisma.event.create({
      data: { ...existing, startsAt: new Date(existing.startsAt) }
    });

    const response = await request(createApp())
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEvent({ code: existing.code }));

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "An event with this code already exists."
    });
  });

  const invalidEvents = [
    {
      name: "empty event name",
      overrides: { name: "" },
      error: "Event name is required."
    },
    {
      name: "invalid date and time",
      overrides: { startsAt: "not-a-date" },
      error: "A valid event date and time are required."
    },
    {
      name: "negative ticket price",
      overrides: { ticketPrice: -1 },
      error: "Ticket price must be a nonnegative amount with at most two decimal places."
    },
    {
      name: "fractional seat count",
      overrides: { availableSeats: 1.5 },
      error: "Available seats must be a nonnegative integer."
    },
    {
      name: "invalid currency code",
      overrides: { currencyCode: "US" },
      error: "Currency code must contain three uppercase letters."
    }
  ];

  it.each(invalidEvents)("rejects an event with $name", async ({ overrides, error }) => {
    const event = makeEvent(overrides);
    eventCodes.add(event.code);

    const response = await request(createApp())
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(event);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
  });
});
