import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("POST /api/auth/register", () => {
  it("creates a regular user and does not return credentials", async () => {
    const response = await request(createApp())
      .post("/api/auth/register")
      .send({
        email: "attendee@example.com",
        password: "correct-horse-battery"
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      email: "attendee@example.com",
      role: "USER"
    });
    expect(response.body.id).toEqual(expect.any(String));
    expect(response.body).not.toHaveProperty("passwordHash");
  });
});
