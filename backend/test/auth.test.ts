import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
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

  describe("duplicate email", () => {
    const duplicateEmail = "existing@example.com";
    const emailVariants = [
      duplicateEmail,
      duplicateEmail.toUpperCase(),
      ` ${duplicateEmail.toUpperCase()} `
    ];

    beforeEach(async () => {
      await testPrisma.user.deleteMany({ where: { email: { in: emailVariants } } });
      await testPrisma.user.create({
        data: { email: duplicateEmail, passwordHash: "existing-hash" }
      });
    });

    afterEach(async () => {
      await testPrisma.user.deleteMany({ where: { email: { in: emailVariants } } });
    });

    it("returns a conflict instead of creating a second account", async () => {
      const response = await request(createApp())
        .post("/api/auth/register")
        .send({
          email: duplicateEmail,
          password: "correct-horse-battery"
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: "An account with this email already exists."
      });
    });

    it("normalizes email casing and surrounding whitespace", async () => {
      const response = await request(createApp())
        .post("/api/auth/register")
        .send({
          email: ` ${duplicateEmail.toUpperCase()} `,
          password: "correct-horse-battery"
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: "An account with this email already exists."
      });
    });
  });

  describe("invalid input", () => {
    const invalidEmail = "not-an-email";
    const validEmail = "invalid-registration@example.com";
    const invalidInputs = [
      {
        name: "malformed email",
        body: { email: invalidEmail, password },
        error: "A valid email address is required."
      },
      {
        name: "missing email",
        body: { password },
        error: "A valid email address is required."
      },
      {
        name: "missing password",
        body: { email: validEmail },
        error: "Password must be at least 12 characters."
      },
      {
        name: "short password",
        body: { email: validEmail, password: "short" },
        error: "Password must be at least 12 characters."
      },
      {
        name: "overlong password",
        body: { email: validEmail, password: "x".repeat(129) },
        error: "Password must be no more than 128 characters."
      }
    ];

    afterEach(async () => {
      await testPrisma.user.deleteMany({
        where: { email: { in: [invalidEmail, validEmail] } }
      });
    });

    it.each(invalidInputs)("returns a clear validation error for $name", async ({ body, error }) => {
      const response = await request(createApp())
        .post("/api/auth/register")
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error });
    });

    it("rejects a non-object request body", async () => {
      const response = await request(createApp())
        .post("/api/auth/register")
        .send([]);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Request body must be a JSON object."
      });
    });
  });

  describe("role assignment", () => {
    const email = "role-manipulation@example.com";

    afterEach(async () => {
      await testPrisma.user.deleteMany({ where: { email } });
    });

    it("rejects client-supplied roles", async () => {
      const response = await request(createApp())
        .post("/api/auth/register")
        .send({
          email,
          password,
          role: "ADMIN"
        });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Only email and password may be provided."
      });
    });
  });
});
