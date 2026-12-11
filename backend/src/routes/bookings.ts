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
