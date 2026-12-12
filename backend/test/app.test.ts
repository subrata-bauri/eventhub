import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";

describe("GET /health", () => {
  it("returns an OK status", async () => {
    const response = await request(createApp()).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("CORS", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows the configured frontend origin", async () => {
    vi.stubEnv("FRONTEND_URL", "https://eventhub.vercel.app");

    const response = await request(createApp())
      .get("/health")
      .set("Origin", "https://eventhub.vercel.app");

    expect(response.headers["access-control-allow-origin"]).toBe(
      "https://eventhub.vercel.app"
    );
  });

  it("allows the local Vite origin", async () => {
    vi.stubEnv("FRONTEND_URL", "https://eventhub.vercel.app");

    const response = await request(createApp())
      .get("/health")
      .set("Origin", "http://localhost:5173");

    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );
  });

  it("allows required methods and headers in preflight requests", async () => {
    vi.stubEnv("FRONTEND_URL", "https://eventhub.vercel.app");

    const response = await request(createApp())
      .options("/api/events")
      .set("Origin", "https://eventhub.vercel.app")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "https://eventhub.vercel.app"
    );
    const allowedMethods =
      response.headers["access-control-allow-methods"]?.split(",") ?? [];
    for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"]) {
      expect(allowedMethods).toContain(method);
    }
    const allowedHeaders =
      response.headers["access-control-allow-headers"]?.toLowerCase() ?? "";
    expect(allowedHeaders).toContain("authorization");
    expect(allowedHeaders).toContain("content-type");
  });

  it("does not allow unconfigured origins", async () => {
    vi.stubEnv("FRONTEND_URL", "https://eventhub.vercel.app");

    const response = await request(createApp())
      .get("/health")
      .set("Origin", "https://untrusted.example");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
