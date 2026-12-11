import { CalendarDays, MapPin, Ticket, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EventSummary } from "../api/events";
import { EventImage } from "./EventImage";

type EventCardProps = {
  event: EventSummary;
  now: number;
  disabled: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
};

function formatPrice(amount: string, currencyCode: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(amount));
}

function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "We couldn't complete your booking. Please try again.";
}

export function EventCard({ event, now, disabled, onBook }: EventCardProps) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [ticketCount, setTicketCount] = useState("1");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");

  const hasStarted = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.availableSeats === 0;
  const quantity = Number(ticketCount);
  const validQuantity =
    !disabled &&
    !soldOut &&
    !hasStarted &&
    Number.isInteger(quantity) &&
    quantity > 0 &&
    quantity <= event.availableSeats;
  const titleId = `event-title-${event.id}`;
  const ticketPrice = Number(event.ticketPrice);

  function handleOpenBooking() {
    setBookingError("");
    setTicketCount("1");
    setBookingOpen(true);
  }

  async function handleConfirmBooking(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!validQuantity || isSubmitting) {
      return;
    }

    setBookingError("");
    setIsSubmitting(true);
    try {
      await onBook(event.id, quantity);
      setBookingOpen(false);
    } catch (error) {
      setBookingError(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article
      aria-labelledby={titleId}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-violet-200"
    >
      <EventImage
        imageUrl={event.imageUrl}
        alt={event.name}
        className="h-48 w-full object-cover"
      />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-800">
          {event.category}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold tracking-wide text-slate-600">
          {event.code}
        </span>
      </div>

      <h3 id={titleId} className="mt-4 text-xl font-semibold leading-snug text-[#17213d]">
        {event.name}
      </h3>

      <div className="mt-4 space-y-3 text-sm text-slate-600">
        <p className="flex items-start gap-2.5">
          <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          <span>{event.venue}</span>
        </p>
        <p className="flex items-start gap-2.5">
          <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          <span>{formatEventDate(event.startsAt)}</span>
        </p>
        <p className="flex items-center gap-2.5">
          <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-violet-700" />
          <span>{event.availableSeats} available</span>
        </p>
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Ticket price</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {formatPrice(event.ticketPrice, event.currencyCode)}
          </p>
        </div>
        <Ticket aria-hidden="true" className="mb-1 h-5 w-5 text-violet-700" />
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={disabled || isSubmitting || soldOut || hasStarted}
          onClick={handleOpenBooking}
          className="w-full rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          Book tickets
        </button>
        {soldOut && <p className="mt-2 text-center text-xs font-medium text-slate-500">Sold out</p>}
        {!soldOut && hasStarted && (
          <p className="mt-2 text-center text-xs font-medium text-slate-500">Event has started</p>
        )}

        {bookingOpen && (
          <form
            aria-label={`Book ${event.name}`}
            onSubmit={handleConfirmBooking}
            className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <label htmlFor={`ticket-count-${event.id}`} className="block text-sm font-semibold text-slate-800">
              Number of tickets
            </label>
            <input
              id={`ticket-count-${event.id}`}
              aria-label={`Tickets for ${event.name}`}
              type="number"
              min="1"
              max={event.availableSeats}
              step="1"
              value={ticketCount}
              onChange={(inputEvent) => {
                setTicketCount(inputEvent.target.value);
                setBookingError("");
              }}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Total: {validQuantity ? formatPrice((ticketPrice * quantity).toFixed(2), event.currencyCode) : "—"}
            </p>
            {bookingError && (
              <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {bookingError}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                disabled={!validQuantity || isSubmitting}
                className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Booking..." : "Confirm booking"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setBookingOpen(false)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
      </div>
    </article>
  );
}
