import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EventSummary } from "../api/events";
import { EventImage } from "./EventImage";

type AdminEventRowProps = {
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

export function AdminEventRow({
  event,
  disabled,
  onEdit,
  onAddSeats,
  onDelete
}: AdminEventRowProps) {
  const [seatFormOpen, setSeatFormOpen] = useState(false);
  const [seats, setSeats] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [operationError, setOperationError] = useState("");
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
    <>
      <tr className="mb-3 block rounded-xl border border-slate-200 bg-white align-middle lg:mb-0 lg:table-row lg:rounded-none lg:border-x-0 lg:border-b-0">
        <td className="block border-b border-slate-100 px-3 py-3 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <EventImage
              imageUrl={event.imageUrl}
              alt={`${event.name} thumbnail`}
              className="h-10 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            <div className="min-w-0">
              <p className="break-words font-semibold leading-5 text-slate-900">{event.name}</p>
              <p className="mt-0.5 break-all font-mono text-[11px] font-semibold text-violet-800">
                {event.code}
              </p>
            </div>
          </div>
        </td>
        <td className="block border-b border-slate-100 px-3 py-2.5 text-sm text-slate-600 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Category
          </span>
          <span className="break-words">{event.category}</span>
        </td>
        <td className="block border-b border-slate-100 px-3 py-2.5 text-sm text-slate-600 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Venue
          </span>
          <span className="break-words">{event.venue}</span>
        </td>
        <td className="block border-b border-slate-100 px-3 py-2.5 text-sm text-slate-600 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Date and time
          </span>
          <span className="break-words">{formatDateTime(event.startsAt)}</span>
        </td>
        <td className="block border-b border-slate-100 px-3 py-2.5 text-sm font-medium text-slate-800 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Ticket price
          </span>
          <span className="break-words">{formatPrice(event.ticketPrice, event.currencyCode)}</span>
        </td>
        <td className="block border-b border-slate-100 px-3 py-2.5 text-sm text-slate-600 lg:table-cell lg:border-0 lg:px-2 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Available seats
          </span>
          {event.availableSeats === 0 ? (
            <span className="font-medium text-rose-700">Sold out</span>
          ) : (
            <span className="break-all">{event.availableSeats.toLocaleString()}</span>
          )}
        </td>
        <td className="block px-3 py-2.5 lg:table-cell lg:px-1 lg:py-3">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 lg:hidden">
            Actions
          </span>
          <div
            role="group"
            aria-label={`Actions for ${event.name}`}
            className="flex items-center gap-1"
          >
            <button
              type="button"
              aria-label={`Edit ${event.name}`}
              title="Edit event"
              disabled={disabled || isWorking}
              onClick={() => onEdit(event)}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-violet-600 disabled:opacity-50"
            >
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Add seats for ${event.name}`}
              title="Add seats"
              disabled={disabled || isWorking}
              onClick={() => {
                setSeatFormOpen((open) => !open);
                setConfirmingDelete(false);
                setOperationError("");
              }}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-violet-200 text-violet-800 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600 disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${event.name}`}
              title="Delete event"
              disabled={disabled || isWorking}
              onClick={() => {
                setConfirmingDelete(true);
                setSeatFormOpen(false);
                setOperationError("");
              }}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-600 disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </td>
      </tr>
      {(seatFormOpen || confirmingDelete || operationError) && (
        <tr className="mb-3 block rounded-xl border border-slate-200 bg-slate-50 lg:mb-0 lg:table-row lg:border-x-0 lg:border-b-0">
          <td colSpan={7} className="block px-3 py-4 lg:table-cell lg:px-4">
            {seatFormOpen && (
              <form
                aria-label={`Add seats to ${event.name}`}
                onSubmit={handleAddSeats}
                className="flex flex-wrap items-end gap-3"
              >
                <label
                  htmlFor={`seat-count-${event.id}`}
                  className="text-sm font-semibold text-slate-800"
                >
                  Seats to add for {event.name}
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
                    className="mt-1.5 block w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  />
                </label>
                <button
                  type="submit"
                  disabled={
                    disabled ||
                    isWorking ||
                    !Number.isInteger(seatQuantity) ||
                    seatQuantity < 1
                  }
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
              </form>
            )}
            {confirmingDelete && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">Delete {event.name}?</p>
                  <p className="mt-1 text-sm text-slate-600">
                    This event will be hidden from public listings. Existing booking history is preserved.
                  </p>
                </div>
                <div className="flex gap-2">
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
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                  >
                    Keep event
                  </button>
                </div>
              </div>
            )}
            {operationError && (
              <p role="alert" className="text-sm text-rose-800">
                {operationError}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
