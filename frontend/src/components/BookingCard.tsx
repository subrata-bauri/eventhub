import { CalendarDays, CheckCircle2, Clock3, MapPin, Ticket, XCircle } from "lucide-react";
import { useState } from "react";
import type { BookingSummary } from "../api/bookings";

type BookingCardProps = {
  booking: BookingSummary;
  now: number;
  disabled: boolean;
  onCancel: (bookingId: string) => Promise<void>;
};

function formatPrice(amount: string, currencyCode: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(amount));
}

function formatDateTime(value: string): string {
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
    : "We couldn't cancel this booking. Please try again.";
}

export function BookingCard({ booking, now, disabled, onCancel }: BookingCardProps) {
  const [cancellationError, setCancellationError] = useState("");
  const hasStarted = new Date(booking.event.startsAt).getTime() <= now;
  const canCancel = booking.status === "CONFIRMED" && !hasStarted;
  const titleId = `booking-title-${booking.id}`;

  async function handleCancel() {
    setCancellationError("");
    try {
      await onCancel(booking.id);
    } catch (error) {
      setCancellationError(getErrorMessage(error));
    }
  }

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold tracking-wide text-violet-700">
            {booking.event.code}
          </p>
          <h2 id={titleId} className="mt-1 text-xl font-semibold leading-snug text-[#17213d]">
            {booking.event.name}
          </h2>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            booking.status === "CONFIRMED"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {booking.status === "CONFIRMED" ? (
            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          {booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-violet-700" />
          {booking.event.venue}
        </p>
        <p className="flex items-center gap-2">
          <span className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-800">
            {booking.event.category}
          </span>
        </p>
      </div>

      <div className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex gap-2.5">
          <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          <div>
            <p className="text-xs font-medium text-slate-500">Event date</p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {formatDateTime(booking.event.startsAt)}
            </p>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Ticket aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          <div>
            <p className="text-xs font-medium text-slate-500">Tickets</p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {booking.ticketCount} {booking.ticketCount === 1 ? "ticket" : "tickets"}
            </p>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          <div>
            <p className="text-xs font-medium text-slate-500">Booked on</p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {formatDateTime(booking.bookedAt)}
            </p>
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">Original total</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {formatPrice(booking.totalPrice, booking.currencyCode)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {booking.status === "CANCELLED"
            ? "This booking has already been cancelled."
            : hasStarted
              ? "Cancellation is unavailable after the event starts."
              : "You can cancel before the event starts."}
        </p>
        <button
          type="button"
          disabled={!canCancel || disabled}
          onClick={() => void handleCancel()}
          className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
        >
          Cancel booking
        </button>
      </div>
      {cancellationError && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {cancellationError}
        </p>
      )}
    </article>
  );
}
