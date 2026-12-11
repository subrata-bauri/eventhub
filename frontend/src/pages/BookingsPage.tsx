import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { BookingSummary } from "../api/bookings";
import { AppHeader } from "../components/AppHeader";
import { BookingCard } from "../components/BookingCard";
import { useAuth } from "../auth/useAuth";

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function BookingsPage() {
  const { request } = useAuth();
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cancellationMessage, setCancellationMessage] = useState("");
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const fetchBookings = useCallback(async (): Promise<BookingSummary[]> => {
    const result = await request<BookingSummary[]>("/api/bookings/me");
    if (!Array.isArray(result)) {
      throw new Error("The server returned an invalid bookings response.");
    }
    return result;
  }, [request]);

  const loadBookings = useCallback(async (): Promise<boolean> => {
    try {
      setBookings(await fetchBookings());
      return true;
    } catch (error) {
      setLoadError(errorMessage(error));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [fetchBookings]);

  useEffect(() => {
    let active = true;
    void fetchBookings()
      .then((result) => {
        if (active) {
          setBookings(result);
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
  }, [fetchBookings]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleCancel(bookingId: string) {
    setPendingBookingId(bookingId);
    setCancellationMessage("");
    setLoadError("");

    try {
      await request(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
      setBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId ? { ...booking, status: "CANCELLED" } : booking
        )
      );
      setIsLoading(true);
      const refreshed = await loadBookings();
      setCancellationMessage(
        refreshed
          ? "Booking cancelled. Your booking list is up to date."
          : "Booking cancelled, but your bookings could not be refreshed."
      );
    } finally {
      setPendingBookingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc]">
      <AppHeader />
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#111936] via-[#24265b] to-[#5141a4] px-6 py-9 text-white shadow-lg shadow-indigo-950/10 sm:px-10 sm:py-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-200">
            YOUR EVENTHUB
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            My bookings
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100 sm:text-base">
            Keep track of your tickets and manage bookings before event day.
          </p>
        </section>

        <section aria-labelledby="bookings-heading" className="mt-9">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">
              BOOKING HISTORY
            </p>
            <h2 id="bookings-heading" className="mt-1 text-2xl font-semibold tracking-tight text-[#17213d]">
              Your tickets
            </h2>
          </div>

          {cancellationMessage && (
            <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {cancellationMessage}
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
                  void loadBookings();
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
              Loading your bookings...
            </p>
          )}
          {!isLoading && bookings.length === 0 && !loadError && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h3 className="font-semibold text-slate-900">You don't have any bookings yet.</h3>
              <p className="mt-2 text-sm text-slate-500">
                Find an event and your tickets will appear here.
              </p>
              <Link
                to="/app"
                className="mt-5 inline-flex rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
              >
                Browse events
              </Link>
            </div>
          )}
          {bookings.length > 0 && (
            <div className="space-y-4">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  now={now}
                  disabled={isLoading || pendingBookingId !== null}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
