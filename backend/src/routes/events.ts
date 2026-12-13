import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getPrismaClient } from "../db.js";
import {
  BOOKING_SELECT,
  serializeBooking,
  serializeEvent
} from "../events/serializers.js";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent
} from "../events/management.js";
import {
  isPositiveWholeNumber,
  isRecord,
  isUuid,
  validateEventInput,
  validateEventSearch
} from "../events/validation.js";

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
    const result = await addEventSeats(eventId, seats);
    if (!result.success) {
      if (result.reason === "NOT_FOUND") {
        return response.status(404).json({ error: "Event not found." });
      }
      return response.status(409).json({
        error: "Available seats cannot exceed the supported limit."
      });
    }

    return response.status(200).json(serializeEvent(result.value));
  } catch (error) {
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

    return response.status(201).json(serializeBooking(result.booking));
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
    const events = await searchEvents(validation.where);
    return response.status(200).json(events.map(serializeEvent));
  } catch (error) {
    return next(error);
  }
});

eventsRouter.get("/", authenticate, async (_request, response, next) => {
  try {
    const events = await listUpcomingEvents();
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
    const result = await updateEvent(id, validation.event);
    if (!result.success) {
      if (result.reason === "DUPLICATE_CODE") {
        return response.status(409).json({
          error: "An event with this code already exists."
        });
      }
      return response.status(404).json({ error: "Event not found." });
    }

    return response.status(200).json(serializeEvent(result.value));
  } catch (error) {
    return next(error);
  }
});

eventsRouter.delete("/:id", authenticate, requireRole("ADMIN"), async (request, response, next) => {
  const id = request.params.id;
  if (!isUuid(id)) {
    return response.status(404).json({ error: "Event not found." });
  }

  try {
    if (!(await deleteEvent(id))) {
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
    const result = await createEvent(validation.event);
    if (!result.success) {
      return response.status(409).json({
        error: "An event with this code already exists."
      });
    }

    return response.status(201).json(serializeEvent(result.value));
  } catch (error) {
    return next(error);
  }
});
