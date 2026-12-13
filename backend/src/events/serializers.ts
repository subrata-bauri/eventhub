import { Prisma } from "../generated/prisma/client.js";

export const EVENT_SELECT = {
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

export const BOOKING_SELECT = {
  id: true,
  userId: true,
  eventId: true,
  ticketCount: true,
  totalPrice: true,
  currencyCode: true,
  bookedAt: true,
  status: true
} satisfies Prisma.BookingSelect;

export function serializeEvent<T extends { ticketPrice: Prisma.Decimal }>(
  event: T
): Omit<T, "ticketPrice"> & { ticketPrice: string } {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

type Booking = Prisma.BookingGetPayload<{
  select: typeof BOOKING_SELECT;
}>;

export function serializeBooking(booking: Booking) {
  return {
    ...booking,
    totalPrice: booking.totalPrice.toFixed(2)
  };
}
