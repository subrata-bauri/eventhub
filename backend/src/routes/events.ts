import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getPrismaClient } from "../db.js";
import {
  isPositiveWholeNumber,
  isRecord,
  isUuid,
  MAX_INTEGER_VALUE,
  validateEventInput,
  validateEventSearch
} from "../events/validation.js";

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

function serializeEvent<T extends { ticketPrice: Prisma.Decimal }>(
  event: T
): Omit<T, "ticketPrice"> & { ticketPrice: string } {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

export const eventsRouter = Router();

eventsRouter.post("/:id/add-seats", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const seats = isRecord(request.body) ? request.body.seats : undefined;
  if (!isPositiveWholeNumber(seats)) {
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
  if (!isPositiveWholeNumber(tickets)) {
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
  const validation = validateEventSearch(request.query);
  if (!validation.success) {
    return response.status(400).json({ error: validation.error });
  }

  try {
    const events = await getPrismaClient().event.findMany({
      where: validation.where,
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
