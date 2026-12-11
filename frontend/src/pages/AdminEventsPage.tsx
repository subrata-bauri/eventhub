import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "../components/AppHeader";
import { AdminEventRow } from "../components/AdminEventRow";
import { EventForm, type EventFormValues } from "../components/EventForm";
import { Modal } from "../components/Modal";
import type { EventSummary } from "../api/events";
import { useAuth } from "../auth/useAuth";

type EventEditor =
  | { type: "create" }
  | { type: "edit"; event: EventSummary };

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function AdminEventsPage() {
  const { request } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [editor, setEditor] = useState<EventEditor | null>(null);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [pendingEventId, setPendingEventId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchEvents = useCallback(async (): Promise<EventSummary[]> => {
    const result = await request<EventSummary[]>("/api/events/search");
    if (!Array.isArray(result)) {
      throw new Error("The server returned an invalid events response.");
    }
    return result;
  }, [request]);

  const loadEvents = useCallback(async (): Promise<boolean> => {
    try {
      setEvents(await fetchEvents());
      return true;
    } catch (error) {
      setLoadError(errorMessage(error));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [fetchEvents]);

  const upcomingEvents = events.filter((event) => new Date(event.startsAt).getTime() > now);
  const metrics = [
    { label: "Total Events", value: events.length },
    { label: "Upcoming Events", value: upcomingEvents.length },
    {
      label: "Available Seats",
      value: upcomingEvents.reduce((total, event) => total + event.availableSeats, 0)
    },
    {
      label: "Sold-Out Upcoming Events",
      value: upcomingEvents.filter((event) => event.availableSeats === 0).length
    }
  ];

  useEffect(() => {
    let active = true;
    void fetchEvents()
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

  function openCreateForm() {
    setFormError("");
    setSuccessMessage("");
    setEditor({ type: "create" });
  }

  function openEditForm(event: EventSummary) {
    setFormError("");
    setSuccessMessage("");
    setEditor({ type: "edit", event });
  }

  function closeEditor() {
    if (isSaving) {
      return;
    }
    setEditor(null);
    setFormError("");
  }

  async function saveEvent(values: EventFormValues) {
    if (!editor) {
      return;
    }

    setFormError("");
    setSuccessMessage("");
    setIsSaving(true);
    try {
      if (editor.type === "create") {
        await request("/api/events", {
          method: "POST",
          body: JSON.stringify(values)
        });
      } else {
        await request(`/api/events/${editor.event.id}`, {
          method: "PUT",
          body: JSON.stringify(values)
        });
      }

      const message =
        editor.type === "create"
          ? "Event created successfully."
          : "Event updated successfully.";
      setEditor(null);
      setIsLoading(true);
      const refreshed = await loadEvents();
      setSuccessMessage(
        refreshed
          ? message
          : `${message} The event list could not be refreshed.`
      );
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function addSeats(eventId: string, seats: number) {
    setPendingEventId(eventId);
    setSuccessMessage("");
    try {
      await request(`/api/events/${eventId}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats })
      });
      setIsLoading(true);
      const refreshed = await loadEvents();
      setSuccessMessage(
        refreshed
          ? "Seats added successfully."
          : "Seats added successfully, but the event list could not be refreshed."
      );
    } finally {
      setPendingEventId(null);
    }
  }

  async function deleteEvent(eventId: string) {
    setPendingEventId(eventId);
    setSuccessMessage("");
    try {
      await request<void>(`/api/events/${eventId}`, { method: "DELETE" });
      setIsLoading(true);
      const refreshed = await loadEvents();
      setSuccessMessage(
        refreshed
          ? "Event deleted successfully."
          : "Event deleted successfully, but the event list could not be refreshed."
      );
    } finally {
      setPendingEventId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb]">
      <AppHeader />
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <section className="overflow-hidden rounded-2xl bg-[#17213d] px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">
            EVENTHUB ADMIN
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            Manage events
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            Create events, update details, and keep ticket availability accurate.
          </p>
        </section>

        <section aria-labelledby="admin-events-heading" className="mt-9">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">
                EVENT MANAGEMENT
              </p>
              <h2
                id="admin-events-heading"
                className="mt-1 text-2xl font-semibold tracking-tight text-[#17213d]"
              >
                Existing events
              </h2>
            </div>
            <button
              type="button"
              disabled={isSaving || editor !== null}
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Add event
            </button>
          </div>

          {!isLoading && (!loadError || events.length > 0) && (
            <section
              aria-label="Event metrics"
              className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
              {metrics.map((metric) => (
                <dl
                  key={metric.label}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-5"
                >
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {metric.label}
                  </dt>
                  <dd className="mt-2 text-2xl font-semibold tracking-tight text-[#17213d]">
                    {metric.value.toLocaleString()}
                  </dd>
                </dl>
              ))}
            </section>
          )}

          {successMessage && (
            <p
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
            >
              {successMessage}
            </p>
          )}
          {loadError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => {
                  setLoadError("");
                  setIsLoading(true);
                  void loadEvents();
                }}
                disabled={isLoading}
                className="font-semibold underline underline-offset-2"
              >
                Try again
              </button>
            </div>
          )}
          {editor && (
            <Modal
              title={editor.type === "edit" ? "Edit event details" : "Create an event"}
              description="Enter the event details shown to customers."
              closeDisabled={isSaving}
              onClose={closeEditor}
            >
              <EventForm
                key={editor.type === "edit" ? editor.event.id : "new-event"}
                event={editor.type === "edit" ? editor.event : undefined}
                error={formError}
                isSaving={isSaving}
                onSave={saveEvent}
                onCancel={closeEditor}
              />
            </Modal>
          )}
          {isLoading && (
            <p role="status" className="mb-5 text-sm text-slate-500">
              Loading events...
            </p>
          )}
          {!isLoading && events.length === 0 && !loadError && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h3 className="font-semibold text-slate-900">No events have been added yet.</h3>
              <p className="mt-2 text-sm text-slate-500">
                Create an event to make it available to customers.
              </p>
            </div>
          )}
          {events.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table
                aria-label="Event management"
                className="w-full min-w-[1160px] border-collapse text-left text-sm"
              >
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Image
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Event code
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Name
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Category
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Venue
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Date and time
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Ticket price
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Available seats
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <AdminEventRow
                      key={event.id}
                      event={event}
                      disabled={isLoading || pendingEventId !== null || isSaving || editor !== null}
                      onEdit={openEditForm}
                      onAddSeats={addSeats}
                      onDelete={deleteEvent}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
