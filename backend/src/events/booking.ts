import { Prisma } from "../generated/prisma/client.js";
import { getPrismaClient } from "../db.js";
import { BOOKING_SELECT } from "./serializers.js";

type Booking = Prisma.BookingGetPayload<{ select: typeof BOOKING_SELECT }>;

export type EventBookingResult =
  | { success: true; booking: Booking }
  | { success: false; reason: "NOT_FOUND" | "EVENT_STARTED" | "INSUFFICIENT_SEATS" };

export async function bookEvent(
  eventId: string,
  userId: string,
  tickets: number
): Promise<EventBookingResult> {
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
        return { success: false as const, reason: "NOT_FOUND" as const };
      }
      if (event.startsAt <= now) {
        return { success: false as const, reason: "EVENT_STARTED" as const };
      }
      return { success: false as const, reason: "INSUFFICIENT_SEATS" as const };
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

    return { success: true as const, booking };
  });

  return result;
}
