export type EventSummary = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  imageUrl: string | null;
  startsAt: string;
  ticketPrice: string;
  currencyCode: string;
  availableSeats: number;
};

export type EventFilters = {
  name: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
};

export function getEventsPath(filters: EventFilters): string {
  const searchParams = new URLSearchParams();
  const parameterNames = [
    "name",
    "venue",
    "category",
    "startDate",
    "endDate",
    "minPrice",
    "maxPrice"
  ] as const;

  for (const parameter of parameterNames) {
    const value = filters[parameter].trim();
    if (value) {
      searchParams.set(parameter, value);
    }
  }

  const query = searchParams.toString();
  return query ? `/api/events/search?${query}` : "/api/events";
}
