import { useState, type FormEvent } from "react";
import type { EventSummary } from "../api/events";
import { EventImage } from "./EventImage";

export type EventFormValues = {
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

type EventFormProps = {
  event?: EventSummary;
  error: string;
  isSaving: boolean;
  onSave: (values: EventFormValues) => Promise<void>;
  onCancel: () => void;
};

type EventFields = {
  code: string;
  name: string;
  venue: string;
  category: string;
  imageUrl: string;
  dateTime: string;
  ticketPrice: string;
  currencyCode: string;
  availableSeats: string;
};

const EMPTY_FIELDS: EventFields = {
  code: "",
  name: "",
  venue: "",
  category: "",
  imageUrl: "",
  dateTime: "",
  ticketPrice: "",
  currencyCode: "USD",
  availableSeats: "0"
};

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function eventFields(event?: EventSummary): EventFields {
  if (!event) {
    return EMPTY_FIELDS;
  }
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    imageUrl: event.imageUrl ?? "",
    dateTime: toLocalDateTime(event.startsAt),
    ticketPrice: event.ticketPrice,
    currencyCode: event.currencyCode,
    availableSeats: String(event.availableSeats)
  };
}

const inputClassName =
  "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100";

export function EventForm({ event, error, isSaving, onSave, onCancel }: EventFormProps) {
  const [fields, setFields] = useState(() => eventFields(event));
  const [dateError, setDateError] = useState("");

  function updateField(key: keyof EventFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const startsAt = new Date(fields.dateTime);
    if (!fields.dateTime || Number.isNaN(startsAt.getTime())) {
      setDateError("Enter a valid event date and time.");
      return;
    }

    setDateError("");
    await onSave({
      code: fields.code.trim().toUpperCase(),
      name: fields.name.trim(),
      venue: fields.venue.trim(),
      category: fields.category.trim(),
      imageUrl: fields.imageUrl.trim() || null,
      startsAt: startsAt.toISOString(),
      ticketPrice: fields.ticketPrice.trim(),
      currencyCode: fields.currencyCode.trim().toUpperCase(),
      availableSeats: Number(fields.availableSeats)
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
    >
      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {dateError && (
        <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {dateError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Event code
          <input
            required
            maxLength={32}
            value={fields.code}
            onChange={(inputEvent) => updateField("code", inputEvent.target.value)}
            className={inputClassName}
            placeholder="SUMMER-27"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Event name
          <input
            required
            maxLength={200}
            value={fields.name}
            onChange={(inputEvent) => updateField("name", inputEvent.target.value)}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Venue
          <input
            required
            maxLength={250}
            value={fields.venue}
            onChange={(inputEvent) => updateField("venue", inputEvent.target.value)}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Category
          <input
            required
            maxLength={80}
            value={fields.category}
            onChange={(inputEvent) => updateField("category", inputEvent.target.value)}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Date and time
          <input
            required
            type="datetime-local"
            value={fields.dateTime}
            onChange={(inputEvent) => updateField("dateTime", inputEvent.target.value)}
            className={inputClassName}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Ticket price
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={fields.ticketPrice}
            onChange={(inputEvent) => updateField("ticketPrice", inputEvent.target.value)}
            className={inputClassName}
            placeholder="0.00"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Currency code
          <input
            required
            minLength={3}
            maxLength={3}
            value={fields.currencyCode}
            onChange={(inputEvent) => updateField("currencyCode", inputEvent.target.value)}
            className={inputClassName}
            placeholder="USD"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Available seats
          <input
            required
            type="number"
            min="0"
            step="1"
            value={fields.availableSeats}
            onChange={(inputEvent) => updateField("availableSeats", inputEvent.target.value)}
            className={inputClassName}
          />
        </label>
        <div className="sm:col-span-2 lg:col-span-4">
          <label htmlFor="event-image-url" className="block text-sm font-medium text-slate-700">
            Image URL
          </label>
          <input
            id="event-image-url"
            type="url"
            maxLength={2048}
            value={fields.imageUrl}
            onChange={(inputEvent) => updateField("imageUrl", inputEvent.target.value)}
            className={inputClassName}
            placeholder="https://example.com/event-photo.jpg"
          />
          <p className="mt-1 text-xs text-slate-500">
            Use a direct image link. A default image is shown when this field is empty or the image is unavailable.
          </p>
          <EventImage
            imageUrl={fields.imageUrl || null}
            alt="Event image preview"
            className="mt-3 h-40 w-full rounded-xl border border-slate-200 object-cover sm:max-w-md"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={onCancel}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
