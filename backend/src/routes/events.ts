import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getPrismaClient } from "../db.js";

type EventInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: string;
  currencyCode: string;
  availableSeats: number;
};

type EventValidationResult =
  | { success: true; event: EventInput }
  | { success: false; error: string };

const EVENT_CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/;
const ISO_DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const DECIMAL_PRICE_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;

const EVENT_SELECT = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  ticketPrice: true,
  currencyCode: true,
  availableSeats: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.EventSelect;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function validateEventInput(body: unknown): EventValidationResult {
  if (!isRecord(body)) {
    return { success: false, error: "Request body must be a JSON object." };
  }

  if (typeof body.code !== "string") {
    return { success: false, error: "Event code is required." };
  }
  const code = body.code.trim().toUpperCase();
  if (!EVENT_CODE_PATTERN.test(code)) {
    return { success: false, error: "Event code must use 1 to 32 letters, numbers, hyphens or underscores." };
  }

  const textFields = [
    { key: "name", label: "Event name", maximumLength: 200 },
    { key: "venue", label: "Venue", maximumLength: 250 },
    { key: "category", label: "Category", maximumLength: 80 }
  ] as const;
  const textValues: Record<string, string> = {};

  for (const field of textFields) {
    const value = body[field.key];
    if (typeof value !== "string" || value.trim().length === 0) {
      return { success: false, error: `${field.label} is required.` };
    }

    const trimmedValue = value.trim();
    if (trimmedValue.length > field.maximumLength) {
      return {
        success: false,
        error: `${field.label} must be no more than ${field.maximumLength} characters.`
      };
    }

    textValues[field.key] = trimmedValue;
  }

  if (typeof body.startsAt !== "string" || !ISO_DATE_TIME_PATTERN.test(body.startsAt)) {
    return { success: false, error: "A valid event date and time are required." };
  }
  const startsAt = new Date(body.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { success: false, error: "A valid event date and time are required." };
  }

  const rawPrice =
    typeof body.ticketPrice === "number" && Number.isFinite(body.ticketPrice)
      ? String(body.ticketPrice)
      : typeof body.ticketPrice === "string"
        ? body.ticketPrice.trim()
        : "";
  if (!DECIMAL_PRICE_PATTERN.test(rawPrice)) {
    return {
      success: false,
      error: "Ticket price must be a nonnegative amount with at most two decimal places."
    };
  }

  if (
    typeof body.availableSeats !== "number" ||
    !Number.isInteger(body.availableSeats) ||
    body.availableSeats < 0 ||
    body.availableSeats > 2_147_483_647
  ) {
    return { success: false, error: "Available seats must be a nonnegative integer." };
  }

  if (typeof body.currencyCode !== "string" || !/^[A-Z]{3}$/.test(body.currencyCode.trim().toUpperCase())) {
    return { success: false, error: "Currency code must contain three uppercase letters." };
  }

  return {
    success: true,
    event: {
      code,
      name: textValues.name!,
      venue: textValues.venue!,
      category: textValues.category!,
      startsAt,
      ticketPrice: rawPrice,
      currencyCode: body.currencyCode.trim().toUpperCase(),
      availableSeats: body.availableSeats
    }
  };
}

function serializeEvent<T extends { ticketPrice: Prisma.Decimal }>(
  event: T
): Omit<T, "ticketPrice"> & { ticketPrice: string } {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

export const eventsRouter = Router();

eventsRouter.get("/search", authenticate, async (request, response, next) => {
  const { name, venue, category } = request.query;
  for (const [parameter, value] of Object.entries({ name, venue, category })) {
    if (value !== undefined && (typeof value !== "string" || value.trim().length === 0)) {
      return response.status(400).json({
        error: `${parameter.charAt(0).toUpperCase()}${parameter.slice(1)} search must be a non-empty string.`
      });
    }
  }

  try {
    const events = await getPrismaClient().event.findMany({
      where: {
        deletedAt: null,
        ...(typeof name === "string"
          ? { name: { contains: name.trim(), mode: "insensitive" } }
          : {}),
        ...(typeof venue === "string"
          ? { venue: { contains: venue.trim(), mode: "insensitive" } }
          : {}),
        ...(typeof category === "string"
          ? { category: { contains: category.trim(), mode: "insensitive" } }
          : {})
      },
      orderBy: { startsAt: "asc" },
      select: EVENT_SELECT
    });

    return response.status(200).json(events.map(serializeEvent));
  } catch (error) {
    return next(error);
  }
});

eventsRouter.get("/", authenticate, async (_request, response, next) => {
  try {
    const events = await getPrismaClient().event.findMany({
      where: {
        startsAt: { gt: new Date() },
        deletedAt: null
      },
      orderBy: { startsAt: "asc" },
      select: EVENT_SELECT
    });

    return response.status(200).json(events.map(serializeEvent));
  } catch (error) {
    return next(error);
  }
});

eventsRouter.put("/:id", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const validation = validateEventInput(request.body);
  if (!validation.success) {
    return response.status(400).json({ error: validation.error });
  }

  const id = request.params.id;
  if (!isUuid(id)) {
    return response.status(404).json({ error: "Event not found." });
  }

  try {
    const event = await getPrismaClient().event.update({
      where: { id, deletedAt: null },
      data: validation.event,
      select: EVENT_SELECT
    });

    return response.status(200).json(serializeEvent(event));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return response.status(409).json({
          error: "An event with this code already exists."
        });
      }

      if (error.code === "P2025") {
        return response.status(404).json({ error: "Event not found." });
      }
    }

    return next(error);
  }
});

eventsRouter.delete("/:id", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const id = request.params.id;
  if (!isUuid(id)) {
    return response.status(404).json({ error: "Event not found." });
  }

  try {
    const result = await getPrismaClient().event.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() }
    });

    if (result.count === 0) {
      return response.status(404).json({ error: "Event not found." });
    }

    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

eventsRouter.post("/", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const validation = validateEventInput(request.body);
  if (!validation.success) {
    return response.status(400).json({ error: validation.error });
  }

  try {
    const event = await getPrismaClient().event.create({
      data: validation.event,
      select: EVENT_SELECT
    });

    return response.status(201).json(serializeEvent(event));
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return response.status(409).json({
        error: "An event with this code already exists."
      });
    }

    return next(error);
  }
});
