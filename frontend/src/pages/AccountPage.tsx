import { LogOut, Search, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EventCard } from "../components/EventCard";
import { getEventsPath, type EventFilters, type EventSummary } from "../api/events";
import { useAuth } from "../auth/useAuth";

const EMPTY_FILTERS: EventFilters = {
  name: "",
  venue: "",
  category: "",
  startDate: "",
  endDate: "",
  minPrice: "",
  maxPrice: ""
};

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function AccountPage() {
  const { session, logout, request } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [activeFilters, setActiveFilters] = useState(EMPTY_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const fetchEvents = useCallback(
    async (selectedFilters: EventFilters): Promise<EventSummary[]> => {
      const result = await request<EventSummary[]>(getEventsPath(selectedFilters));
      if (!Array.isArray(result)) {
        throw new Error("The server returned an invalid events response.");
      }
      return result;
    },
    [request]
  );

  const loadEvents = useCallback(
    async (selectedFilters: EventFilters): Promise<boolean> => {
      try {
        setEvents(await fetchEvents(selectedFilters));
        return true;
      } catch (error) {
        setLoadError(errorMessage(error));
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchEvents]
  );

  useEffect(() => {
    let active = true;
    void fetchEvents(EMPTY_FILTERS)
      .then((result) => {
        if (active) {
          setEvents(result);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(errorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchEvents]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  function handleFilterChange(key: keyof EventFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedFilters: EventFilters = {
      name: filters.name.trim(),
      venue: filters.venue.trim(),
      category: filters.category.trim(),
      startDate: filters.startDate.trim(),
      endDate: filters.endDate.trim(),
      minPrice: filters.minPrice.trim(),
      maxPrice: filters.maxPrice.trim()
    };
    setActiveFilters(selectedFilters);
    setBookingMessage("");
    setLoadError("");
    setIsLoading(true);
    void loadEvents(selectedFilters);
  }

  function handleClearFilters() {
    setFilters(EMPTY_FILTERS);
    setActiveFilters(EMPTY_FILTERS);
    setBookingMessage("");
    setLoadError("");
    setIsLoading(true);
    void loadEvents(EMPTY_FILTERS);
  }

  async function handleBook(eventId: string, tickets: number) {
    setBookingMessage("");
    await request(`/api/events/${eventId}/book`, {
      method: "POST",
      body: JSON.stringify({ tickets })
    });

    setLoadError("");
    setIsLoading(true);
    const refreshed = await loadEvents(activeFilters);
    setBookingMessage(
      refreshed
        ? "Booking confirmed. Available seats are up to date."
        : "Booking confirmed, but availability could not be refreshed. Reload before booking again."
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <span className="inline-flex items-center gap-3 font-bold tracking-tight text-slate-900">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
              <Sparkles aria-hidden="true" className="h-5 w-5" />
            </span>
            eventhub
          </span>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:inline">{session?.user.email}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#111936] via-[#24265b] to-[#5141a4] px-6 py-9 text-white shadow-lg shadow-indigo-950/10 sm:px-10 sm:py-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-200">
            YOUR EVENTHUB
          </p>
          <div className="mt-4 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Find your next event
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100 sm:text-base">
                Discover what's happening and book your place.
              </p>
            </div>
            <p className="text-sm text-indigo-100">
              Signed in as <span className="font-semibold text-white">{session?.user.email}</span>
            </p>
          </div>
        </section>

        <section
          aria-labelledby="event-search-heading"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
              <Search aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 id="event-search-heading" className="font-semibold text-slate-900">
                Search and filter
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Narrow down events by details, dates, or ticket price.
              </p>
            </div>
          </div>

          <form onSubmit={handleSearch}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm font-medium text-slate-700">
                Name
                <input
                  type="search"
                  value={filters.name}
                  onChange={(event) => handleFilterChange("name", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  placeholder="Event name"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Venue
                <input
                  type="search"
                  value={filters.venue}
                  onChange={(event) => handleFilterChange("venue", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  placeholder="Venue"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Category
                <input
                  type="search"
                  value={filters.category}
                  onChange={(event) => handleFilterChange("category", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  placeholder="Category"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                From
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(event) => handleFilterChange("startDate", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                To
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(event) => handleFilterChange("endDate", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Minimum price
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.minPrice}
                  onChange={(event) => handleFilterChange("minPrice", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  placeholder="0.00"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Maximum price
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.maxPrice}
                  onChange={(event) => handleFilterChange("maxPrice", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  placeholder="Any"
                />
              </label>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-wait disabled:opacity-60"
              >
                <Search aria-hidden="true" className="h-4 w-4" />
                {isLoading && Object.values(activeFilters).some(Boolean)
                  ? "Searching..."
                  : "Search events"}
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:opacity-60"
              >
                <X aria-hidden="true" className="h-4 w-4" />
                Clear filters
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="events-heading" className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">
                EVENT DISCOVERY
              </p>
              <h2 id="events-heading" className="mt-1 text-2xl font-semibold tracking-tight text-[#17213d]">
                Upcoming events
              </h2>
            </div>
            {!isLoading && events.length > 0 && (
              <p className="text-sm text-slate-500">
                {events.length} {events.length === 1 ? "event" : "events"} found
              </p>
            )}
          </div>

          {bookingMessage && (
            <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {bookingMessage}
            </p>
          )}
          {loadError && (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => {
                  setLoadError("");
                  setIsLoading(true);
                  void loadEvents(activeFilters);
                }}
                disabled={isLoading}
                className="font-semibold underline underline-offset-2"
              >
                Try again
              </button>
            </div>
          )}
          {isLoading && (
            <p role="status" className="mb-5 text-sm text-slate-500">
              {events.length === 0 && !Object.values(activeFilters).some(Boolean)
                ? "Loading upcoming events..."
                : "Loading events..."}
            </p>
          )}
          {!isLoading && events.length === 0 && !loadError && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h3 className="font-semibold text-slate-900">
                {Object.values(activeFilters).some(Boolean)
                  ? "No events match your search."
                  : "No upcoming events are available right now."}
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {Object.values(activeFilters).some(Boolean)
                  ? "Try adjusting or clearing your filters."
                  : "Check back soon for new events."}
              </p>
            </div>
          )}
          {events.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  now={now}
                  disabled={isLoading}
                  onBook={handleBook}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
