import express from "express";
import request from "supertest";
import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { authenticate, requireRole } from "../src/middleware/auth.js";

const secret = process.env.JWT_SECRET;
if (!secret) {
  throw new Error("JWT_SECRET must be set to run authentication middleware tests.");
}

async function createToken(role: "USER" | "ADMIN", expiration: string | number = "15m") {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject("test-user")
    .setIssuer("eventhub-api")
    .setAudience("eventhub-client")
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(new TextEncoder().encode(secret));
}

function createProtectedApp() {
  const app = express();
  app.get("/protected", authenticate, (request, response) => {
    response.json({
      userId: request.auth?.userId,
      role: request.auth?.role
    });
  });
  app.get("/admin", authenticate, requireRole("ADMIN"), (_request, response) => {
    response.json({ access: "admin" });
  });
  app.get("/user", authenticate, requireRole("USER"), (_request, response) => {
    response.json({ access: "user" });
  });
  return app;
}

describe("authentication middleware", () => {
  it("rejects a missing bearer token", async () => {
    const response = await request(createProtectedApp()).get("/protected");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });

  it("rejects malformed tokens", async () => {
    const response = await request(createProtectedApp())
      .get("/protected")
      .set("Authorization", "Bearer not-a-jwt");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: "Invalid or expired authentication token."
    });
  });

  it("rejects expired tokens", async () => {
    const response = await request(createProtectedApp())
      .get("/protected")
      .set("Authorization", `Bearer ${await createToken("USER", Math.floor(Date.now() / 1000) - 60)}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: "Invalid or expired authentication token."
    });
  });

  it("rejects a regular user from administrator-only routes", async () => {
    const response = await request(createProtectedApp())
      .get("/admin")
      .set("Authorization", `Bearer ${await createToken("USER")}`);

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Insufficient permissions." });
  });

  it("allows administrators and regular users to access their respective roles", async () => {
    const app = createProtectedApp();
    const adminResponse = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${await createToken("ADMIN")}`);
    const userResponse = await request(app)
      .get("/user")
      .set("Authorization", `Bearer ${await createToken("USER")}`);

    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body).toEqual({ access: "admin" });
    expect(userResponse.status).toBe(200);
    expect(userResponse.body).toEqual({ access: "user" });
  });
});
