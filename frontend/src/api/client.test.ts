import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ ok: true })
  } as Response;
}

describe("API base URL", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(jsonResponse());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("sends API requests to the configured backend origin", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://eventhub-api.onrender.com/");
    vi.resetModules();
    const { apiRequest } = await import("./client");

    await apiRequest("/api/events");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://eventhub-api.onrender.com/api/events"
    );
  });

  it("keeps API requests relative when the base URL is empty", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    vi.resetModules();
    const { apiRequest } = await import("./client");

    await apiRequest("/api/events");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/events");
  });
});
