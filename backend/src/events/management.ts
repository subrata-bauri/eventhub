import { Prisma } from "../generated/prisma/client.js";
import { getPrismaClient } from "../db.js";
import { EVENT_SELECT } from "./serializers.js";
import type { EventInput } from "./validation.js";
import { MAX_INTEGER_VALUE } from "./validation.js";

type EventRecord = Prisma.EventGetPayload<{ select: typeof EVENT_SELECT }>;

type EventOperationResult<T> =
  | { success: true; value: T }
  | { success: false; reason: "NOT_FOUND" | "DUPLICATE_CODE" | "SEAT_LIMIT" };

export async function addEventSeats(
  eventId: string,
  seats: number
): Promise<EventOperationResult<EventRecord>> {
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

    return { success: true, value: event };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      const event = await getPrismaClient().event.findFirst({
        where: { id: eventId, deletedAt: null },
        select: { id: true }
      });
      return event
        ? { success: false, reason: "SEAT_LIMIT" }
        : { success: false, reason: "NOT_FOUND" };
    }

    throw error;
  }
}

export async function listUpcomingEvents() {
  return getPrismaClient().event.findMany({
    where: {
      startsAt: { gt: new Date() },
      deletedAt: null
    },
    orderBy: { startsAt: "asc" },
    select: EVENT_SELECT
  });
}

export async function searchEvents(where: Prisma.EventWhereInput) {
  return getPrismaClient().event.findMany({
    where,
    orderBy: { startsAt: "asc" },
    select: EVENT_SELECT
  });
}

export async function updateEvent(
  id: string,
  event: EventInput
): Promise<EventOperationResult<EventRecord>> {
  try {
    const updatedEvent = await getPrismaClient().event.update({
      where: { id, deletedAt: null },
      data: event,
      select: EVENT_SELECT
    });
    return { success: true, value: updatedEvent };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return { success: false, reason: "DUPLICATE_CODE" };
      }
      if (error.code === "P2025") {
        return { success: false, reason: "NOT_FOUND" };
      }
    }
    throw error;
  }
}

export async function deleteEvent(id: string): Promise<boolean> {
  const result = await getPrismaClient().event.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  });
  return result.count > 0;
}

export async function createEvent(
  event: EventInput
): Promise<EventOperationResult<EventRecord>> {
  try {
    const createdEvent = await getPrismaClient().event.create({
      data: event,
      select: EVENT_SELECT
    });
    return { success: true, value: createdEvent };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { success: false, reason: "DUPLICATE_CODE" };
    }
    throw error;
  }
}
