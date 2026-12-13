import { Prisma } from "../generated/prisma/client.js";

export type EventInput = {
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

export type EventValidationResult =
  | { success: true; event: EventInput }
  | { success: false; error: string };

export type SearchValidationResult =
  | { success: true; where: Prisma.EventWhereInput }
  | { success: false; error: string };

export const MAX_INTEGER_VALUE = 2_147_483_647;

const EVENT_CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/;
const ISO_DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const DECIMAL_PRICE_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

export function isPositiveWholeNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_INTEGER_VALUE
  );
}

export function validateEventInput(body: unknown): EventValidationResult {
  if (!isRecord(body)) {
    return { success: false, error: "Request body must be a JSON object." };
  }

  if (typeof body.code !== "string") {
    return { success: false, error: "Event code is required." };
  }
  const code = body.code.trim().toUpperCase();
  if (!EVENT_CODE_PATTERN.test(code)) {
    return {
      success: false,
      error: "Event code must use 1 to 32 letters, numbers, hyphens or underscores."
    };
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
  } else if (
    body.imageUrl !== undefined &&
    body.imageUrl !== null &&
    typeof body.imageUrl !== "string"
  ) {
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

  if (
    typeof body.currencyCode !== "string" ||
    !/^[A-Z]{3}$/.test(body.currencyCode.trim().toUpperCase())
  ) {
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
    /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-](\d{2}):(\d{2}))$/.exec(
      trimmed
    );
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

export function validateEventSearch(
  query: Record<string, unknown>
): SearchValidationResult {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } = query;

  for (const [parameter, value] of Object.entries({ name, venue, category })) {
    if (value !== undefined && (typeof value !== "string" || value.trim().length === 0)) {
      return {
        success: false,
        error: `${parameter.charAt(0).toUpperCase()}${parameter.slice(1)} search must be a non-empty string.`
      };
    }
  }

  const parsedStartDate = parseSearchDate(startDate, false);
  if (!parsedStartDate.success) {
    return {
      success: false,
      error: "startDate must be a valid ISO 8601 date or date-time."
    };
  }
  const parsedEndDate = parseSearchDate(endDate, true);
  if (!parsedEndDate.success) {
    return {
      success: false,
      error: "endDate must be a valid ISO 8601 date or date-time."
    };
  }
  if (
    parsedStartDate.date &&
    parsedEndDate.date &&
    parsedStartDate.date > parsedEndDate.date
  ) {
    return { success: false, error: "startDate must be on or before endDate." };
  }

  const prices: Record<string, string> = {};
  for (const [parameter, value] of Object.entries({ minPrice, maxPrice })) {
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string" || !DECIMAL_PRICE_PATTERN.test(value.trim())) {
      return {
        success: false,
        error: `${parameter} must be a nonnegative amount with at most two decimal places.`
      };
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
    return {
      success: false,
      error: "minPrice must be less than or equal to maxPrice."
    };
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

  return { success: true, where };
}
