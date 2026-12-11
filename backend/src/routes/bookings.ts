import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { getPrismaClient } from "../db.js";
import { authenticate } from "../middleware/auth.js";

const BOOKING_WITH_EVENT_SELECT = {
  id: true,
  userId: true,
  eventId: true,
  ticketCount: true,
  totalPrice: true,
  currencyCode: true,
  bookedAt: true,
  status: true,
  event: {
    select: {
      id: true,
      code: true,
      name: true,
      venue: true,
      category: true,
      imageUrl: true,
      startsAt: true,
      ticketPrice: true,
      currencyCode: true,
      availableSeats: true
    }
  }
} satisfies Prisma.BookingSelect;

type BookingWithEvent = Prisma.BookingGetPayload<{
  select: typeof BOOKING_WITH_EVENT_SELECT;
}>;

class SeatRestoreLimitError extends Error {}

const MAX_INTEGER_VALUE = 2_147_483_647;

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function serializeBooking(booking: BookingWithEvent) {
  return {
    ...booking,
    totalPrice: booking.totalPrice.toFixed(2),
    event: {
      ...booking.event,
      ticketPrice: booking.event.ticketPrice.toFixed(2)
    }
  };
}

export const bookingsRouter = Router();

bookingsRouter.get("/me", authenticate, async (request, response, next) => {
  if (!request.auth) {
    return response.status(401).json({ error: "Authentication token is required." });
  }

  try {
    const bookings = await getPrismaClient().booking.findMany({
      where: { userId: request.auth.userId },
      orderBy: { bookedAt: "desc" },
      select: BOOKING_WITH_EVENT_SELECT
    });

    return response.status(200).json(bookings.map(serializeBooking));
  } catch (error) {
    return next(error);
  }
});

bookingsRouter.post("/:id/cancel", authenticate, async (request, response, next) => {
  const bookingId = request.params.id;
  if (!isUuid(bookingId)) {
    return response.status(404).json({ error: "Booking not found." });
  }
  if (!request.auth) {
    return response.status(401).json({ error: "Authentication token is required." });
  }
  const userId = request.auth.userId;

  try {
    const now = new Date();
    const result = await getPrismaClient().$transaction(async (transaction) => {
      const cancellation = await transaction.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: "CONFIRMED",
          event: { is: { startsAt: { gt: now } } }
        },
        data: { status: "CANCELLED" }
      });

      if (cancellation.count === 0) {
        const booking = await transaction.booking.findFirst({
          where: { id: bookingId, userId },
          select: {
            status: true,
            event: { select: { startsAt: true } }
          }
        });
        if (!booking) {
          return { error: "NOT_FOUND" as const };
        }
        if (booking.status === "CANCELLED") {
          return { error: "ALREADY_CANCELLED" as const };
        }
        if (booking.event.startsAt <= now) {
          return { error: "EVENT_STARTED" as const };
        }
        return { error: "NOT_CANCELLABLE" as const };
      }

      const booking = await transaction.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { eventId: true, ticketCount: true }
      });
      const seatRestoration = await transaction.event.updateMany({
        where: {
          id: booking.eventId,
          availableSeats: { lte: MAX_INTEGER_VALUE - booking.ticketCount }
        },
        data: { availableSeats: { increment: booking.ticketCount } }
      });
      if (seatRestoration.count === 0) {
        throw new SeatRestoreLimitError();
      }

      const cancelledBooking = await transaction.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: BOOKING_WITH_EVENT_SELECT
      });
      return { booking: cancelledBooking };
    });

    if ("error" in result) {
      if (result.error === "NOT_FOUND") {
        return response.status(404).json({ error: "Booking not found." });
      }
      if (result.error === "ALREADY_CANCELLED") {
        return response.status(409).json({ error: "Booking has already been cancelled." });
      }
      if (result.error === "EVENT_STARTED") {
        return response.status(400).json({
          error: "Booking cannot be cancelled after the event starts."
        });
      }
      return response.status(409).json({ error: "Booking cannot be cancelled." });
    }

    return response.status(200).json(serializeBooking(result.booking));
  } catch (error) {
    if (error instanceof SeatRestoreLimitError) {
      return response.status(409).json({ error: "Available seats cannot be restored." });
    }
    return next(error);
  }
});
