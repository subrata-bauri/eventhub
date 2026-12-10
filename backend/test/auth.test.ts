import request from "supertest";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { testPrisma } from "./database.js";

describe("POST /api/auth/register", () => {
  const email = "attendee@example.com";
  const password = "correct-horse-battery";

  afterEach(async () => {
    await testPrisma.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it("creates a regular user and does not return credentials", async () => {
    const response = await request(createApp())
      .post("/api/auth/register")
      .send({ email, password });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      email,
      role: "USER"
    });
    expect(response.body.id).toEqual(expect.any(String));
    expect(response.body).not.toHaveProperty("passwordHash");

    const savedUser = await testPrisma.user.findUnique({ where: { email } });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.passwordHash).not.toBe(password);
    expect(savedUser?.passwordHash).toMatch(/^scrypt\$32768\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  });
});
