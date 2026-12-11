import { CalendarDays, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EventSummary } from "../api/events";

type AdminEventCardProps = {
  event: EventSummary;
  disabled: boolean;
  onEdit: (event: EventSummary) => void;
  onAddSeats: (eventId: string, seats: number) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The operation failed. Please try again.";
}

export function AdminEventCard({
  event,
  disabled,
  onEdit,
  onAddSeats,
  onDelete
}: AdminEventCardProps) {
  const [seatFormOpen, setSeatFormOpen] = useState(false);
  const [seats, setSeats] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [operationError, setOperationError] = useState("");
  const titleId = `admin-event-${event.id}`;
  const seatQuantity = Number(seats);

  async function handleAddSeats(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!Number.isInteger(seatQuantity) || seatQuantity < 1 || isWorking) {
      return;
    }

    setOperationError("");
    setIsWorking(true);
    try {
      await onAddSeats(event.id, seatQuantity);
      setSeatFormOpen(false);
      setSeats("");
    } catch (error) {
      setOperationError(errorMessage(error));
    } finally {
      setIsWorking(false);
    }
  }

  async function handleDelete() {
    setOperationError("");
    setIsWorking(true);
    try {
      await onDelete(event.id);
      setConfirmingDelete(false);
    } catch (error) {
      setOperationError(errorMessage(error));
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-violet-200 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wide text-violet-700">
            {event.code}
          </p>
          <h2 id={titleId} className="mt-1 text-lg font-semibold text-[#17213d]">
            {event.name}
          </h2>
        </div>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-800">
          {event.category}
        </span>
      </div>

      <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          {event.venue}
        </p>
        <p className="flex items-start gap-2">
          <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
          {formatDateTime(event.startsAt)}
        </p>
        <p>{formatPrice(event.ticketPrice, event.currencyCode)} per ticket</p>
        <p>{event.availableSeats} available</p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          aria-label={`Edit ${event.name}`}
          disabled={disabled || isWorking}
          onClick={() => onEdit(event)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
          Edit
        </button>
        <button
          type="button"
          aria-label={`Add seats for ${event.name}`}
          disabled={disabled || isWorking}
          onClick={() => {
            setSeatFormOpen((open) => !open);
            setOperationError("");
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-violet-200 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-50"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add seats
        </button>
        <button
          type="button"
          aria-label={`Delete ${event.name}`}
          disabled={disabled || isWorking}
          onClick={() => {
            setConfirmingDelete(true);
            setOperationError("");
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          Delete
        </button>
      </div>

      {seatFormOpen && (
        <form
          aria-label={`Add seats to ${event.name}`}
          onSubmit={handleAddSeats}
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <label htmlFor={`seat-count-${event.id}`} className="block text-sm font-semibold text-slate-800">
            Seats to add for {event.name}
          </label>
          <input
            id={`seat-count-${event.id}`}
            type="number"
            min="1"
            step="1"
            required
            value={seats}
            onChange={(inputEvent) => {
              setSeats(inputEvent.target.value);
              setOperationError("");
            }}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 sm:max-w-xs"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={disabled || isWorking || !Number.isInteger(seatQuantity) || seatQuantity < 1}
              className="rounded-lg bg-violet-700 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
            >
              {isWorking ? "Adding seats..." : "Confirm seat addition"}
            </button>
            <button
              type="button"
              disabled={isWorking}
              onClick={() => setSeatFormOpen(false)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {confirmingDelete && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <p className="font-semibold text-rose-900">Delete {event.name}?</p>
          <p className="mt-1 text-sm text-rose-800">
            This event will be hidden from public listings. Existing booking history is preserved.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled || isWorking}
              onClick={() => void handleDelete()}
              className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {isWorking ? "Deleting..." : "Confirm deletion"}
            </button>
            <button
              type="button"
              disabled={isWorking}
              onClick={() => setConfirmingDelete(false)}
              className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-900"
            >
              Keep event
            </button>
          </div>
        </div>
      )}

      {operationError && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {operationError}
        </p>
      )}
    </article>
  );
}
