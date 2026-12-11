import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getPrismaClient } from "../db.js";

type EventInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  imageUrl: string | null;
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
const MAX_INTEGER_VALUE = 2_147_483_647;

const EVENT_SELECT = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  imageUrl: true,
  startsAt: true,
  ticketPrice: true,
  currencyCode: true,
  availableSeats: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.EventSelect;

const BOOKING_SELECT = {
  id: true,
  userId: true,
  eventId: true,
  ticketCount: true,
  totalPrice: true,
  currencyCode: true,
  bookedAt: true,
  status: true
} satisfies Prisma.BookingSelect;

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

  let imageUrl: string | null = null;
  if (typeof body.imageUrl === "string" && body.imageUrl.trim() !== "") {
    const candidate = body.imageUrl.trim();
    if (candidate.length > 2048) {
      return { success: false, error: "Image URL must be no more than 2048 characters." };
    }

    try {
      const parsedImageUrl = new URL(candidate);
      if (parsedImageUrl.protocol !== "http:" && parsedImageUrl.protocol !== "https:") {
        return { success: false, error: "Image URL must use HTTP or HTTPS." };
      }
      imageUrl = candidate;
    } catch {
      return { success: false, error: "Image URL must be a valid HTTP or HTTPS URL." };
    }
  } else if (body.imageUrl !== undefined && body.imageUrl !== null && typeof body.imageUrl !== "string") {
    return { success: false, error: "Image URL must be a valid HTTP or HTTPS URL." };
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
    body.availableSeats > MAX_INTEGER_VALUE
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
      imageUrl,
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

type SearchDateResult = { success: true; date?: Date } | { success: false };

function isValidDateOnly(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseSearchDate(value: unknown, endOfDay: boolean): SearchDateResult {
  if (value === undefined) {
    return { success: true };
  }
  if (typeof value !== "string") {
    return { success: false };
  }

  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    if (!isValidDateOnly(trimmed)) {
      return { success: false };
    }

    const date = new Date(`${trimmed}T00:00:00.000Z`);
    if (endOfDay) {
      date.setUTCHours(23, 59, 59, 999);
    }
    return { success: true, date };
  }

  const dateTimeMatch =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-](\d{2}):(\d{2}))$/.exec(trimmed);
  const datePart = dateTimeMatch?.[1];
  if (!dateTimeMatch || !datePart || !isValidDateOnly(datePart)) {
    return { success: false };
  }

  const [, , hour, minute, second, timezone, offsetHour, offsetMinute] = dateTimeMatch;
  if (
    Number(hour) > 23 ||
    Number(minute) > 59 ||
    Number(second) > 59 ||
    (timezone !== "Z" &&
      (offsetHour === undefined ||
        offsetMinute === undefined ||
        Number(offsetHour) > 14 ||
        Number(offsetMinute) > 59 ||
        (Number(offsetHour) === 14 && Number(offsetMinute) !== 0)))
  ) {
    return { success: false };
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? { success: false } : { success: true, date };
}

export const eventsRouter = Router();

eventsRouter.post("/:id/add-seats", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const seats = isRecord(request.body) ? request.body.seats : undefined;
  if (
    typeof seats !== "number" ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats > MAX_INTEGER_VALUE
  ) {
    return response.status(400).json({ error: "Seats must be a positive whole number." });
  }

  const eventId = request.params.id;
  if (!isUuid(eventId)) {
    return response.status(404).json({ error: "Event not found." });
  }

  try {
    const event = await getPrismaClient().event.update({
      where: {
        id: eventId,
        deletedAt: null,
        availableSeats: { lte: MAX_INTEGER_VALUE - seats }
      },
      data: { availableSeats: { increment: seats } },
      select: EVENT_SELECT
    });

    return response.status(200).json(serializeEvent(event));
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      try {
        const event = await getPrismaClient().event.findFirst({
          where: { id: eventId, deletedAt: null },
          select: { id: true }
        });
        if (!event) {
          return response.status(404).json({ error: "Event not found." });
        }
        return response.status(409).json({
          error: "Available seats cannot exceed the supported limit."
        });
      } catch (lookupError) {
        return next(lookupError);
      }
    }

    return next(error);
  }
});

eventsRouter.post("/:id/book", authenticate, async (request, response, next) => {
  const tickets = isRecord(request.body) ? request.body.tickets : undefined;
  if (
    typeof tickets !== "number" ||
    !Number.isInteger(tickets) ||
    tickets < 1 ||
    tickets > MAX_INTEGER_VALUE
  ) {
    return response.status(400).json({
      error: "Ticket quantity must be a positive whole number."
    });
  }
  if (!request.auth) {
    return response.status(401).json({ error: "Authentication token is required." });
  }
  const userId = request.auth.userId;

  const eventId = request.params.id;
  if (!isUuid(eventId)) {
    return response.status(404).json({ error: "Event not found." });
  }

  try {
    const now = new Date();
    const result = await getPrismaClient().$transaction(async (transaction) => {
      const seatUpdate = await transaction.event.updateMany({
        where: {
          id: eventId,
          deletedAt: null,
          startsAt: { gt: now },
          availableSeats: { gte: tickets }
        },
        data: { availableSeats: { decrement: tickets } }
      });

      if (seatUpdate.count === 0) {
        const event = await transaction.event.findFirst({
          where: { id: eventId, deletedAt: null },
          select: { startsAt: true, availableSeats: true }
        });
        if (!event) {
          return { error: "NOT_FOUND" as const };
        }
        if (event.startsAt <= now) {
          return { error: "EVENT_STARTED" as const };
        }
        return { error: "INSUFFICIENT_SEATS" as const };
      }

      const event = await transaction.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { ticketPrice: true, currencyCode: true }
      });
      const booking = await transaction.booking.create({
        data: {
          userId,
          eventId,
          ticketCount: tickets,
          totalPrice: event.ticketPrice.mul(tickets),
          currencyCode: event.currencyCode
        },
        select: BOOKING_SELECT
      });

      return { booking };
    });

    if ("error" in result) {
      if (result.error === "NOT_FOUND") {
        return response.status(404).json({ error: "Event not found." });
      }
      if (result.error === "EVENT_STARTED") {
        return response.status(400).json({ error: "This event has already started." });
      }
      return response.status(409).json({ error: "Not enough seats are available." });
    }

    return response.status(201).json({
      ...result.booking,
      totalPrice: result.booking.totalPrice.toFixed(2)
    });
  } catch (error) {
    return next(error);
  }
});

eventsRouter.get("/search", authenticate, async (request, response, next) => {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } = request.query;
  for (const [parameter, value] of Object.entries({ name, venue, category })) {
    if (value !== undefined && (typeof value !== "string" || value.trim().length === 0)) {
      return response.status(400).json({
        error: `${parameter.charAt(0).toUpperCase()}${parameter.slice(1)} search must be a non-empty string.`
      });
    }
  }

  const parsedStartDate = parseSearchDate(startDate, false);
  if (!parsedStartDate.success) {
    return response.status(400).json({
      error: "startDate must be a valid ISO 8601 date or date-time."
    });
  }
  const parsedEndDate = parseSearchDate(endDate, true);
  if (!parsedEndDate.success) {
    return response.status(400).json({
      error: "endDate must be a valid ISO 8601 date or date-time."
    });
  }
  if (
    parsedStartDate.date &&
    parsedEndDate.date &&
    parsedStartDate.date > parsedEndDate.date
  ) {
    return response.status(400).json({
      error: "startDate must be on or before endDate."
    });
  }

  const prices: Record<string, string> = {};
  for (const [parameter, value] of Object.entries({ minPrice, maxPrice })) {
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string" || !DECIMAL_PRICE_PATTERN.test(value.trim())) {
      return response.status(400).json({
        error: `${parameter} must be a nonnegative amount with at most two decimal places.`
      });
    }
    prices[parameter] = value.trim();
  }
  const minimumPrice = prices.minPrice;
  const maximumPrice = prices.maxPrice;
  if (
    minimumPrice !== undefined &&
    maximumPrice !== undefined &&
    new Prisma.Decimal(minimumPrice).greaterThan(maximumPrice)
  ) {
    return response.status(400).json({
      error: "minPrice must be less than or equal to maxPrice."
    });
  }

  const where: Prisma.EventWhereInput = { deletedAt: null };
  if (typeof name === "string") {
    where.name = { contains: name.trim(), mode: "insensitive" };
  }
  if (typeof venue === "string") {
    where.venue = { contains: venue.trim(), mode: "insensitive" };
  }
  if (typeof category === "string") {
    where.category = { contains: category.trim(), mode: "insensitive" };
  }
  if (parsedStartDate.date || parsedEndDate.date) {
    where.startsAt = {
      ...(parsedStartDate.date ? { gte: parsedStartDate.date } : {}),
      ...(parsedEndDate.date ? { lte: parsedEndDate.date } : {})
    };
  }
  if (minimumPrice !== undefined || maximumPrice !== undefined) {
    where.ticketPrice = {
      ...(minimumPrice !== undefined ? { gte: new Prisma.Decimal(minimumPrice) } : {}),
      ...(maximumPrice !== undefined ? { lte: new Prisma.Decimal(maximumPrice) } : {})
    };
  }

  try {
    const events = await getPrismaClient().event.findMany({
      where,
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
