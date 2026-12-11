import request from "supertest";
import { jwtVerify } from "jose";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/password.js";
import { testPrisma } from "./database.js";
import { createApp } from "../src/app.js";

describe("POST /api/auth/login", () => {
  const email = "login@example.com";
  const shortPasswordEmail = "short-password-login@example.com";
  const password = "correct-horse-battery";
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET must be set to run login tests.");
  }

  beforeEach(async () => {
    await testPrisma.user.deleteMany({ where: { email } });
    await testPrisma.user.deleteMany({ where: { email: shortPasswordEmail } });
    await testPrisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(password)
      }
    });
  });

  afterEach(async () => {
    await testPrisma.user.deleteMany({
      where: { email: { in: [email, shortPasswordEmail] } }
    });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it("authenticates a user and returns a signed access token without credentials", async () => {
    const response = await request(createApp())
      .post("/api/auth/login")
      .send({ email, password });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      accessToken: expect.any(String),
      tokenType: "Bearer",
      expiresIn: 900,
      user: {
        email,
        role: "USER"
      }
    });
    expect(response.body.user.id).toEqual(expect.any(String));
    expect(response.body.user).not.toHaveProperty("passwordHash");

    const { payload, protectedHeader } = await jwtVerify(
      response.body.accessToken,
      new TextEncoder().encode(secret),
      {
        algorithms: ["HS256"],
        audience: "eventhub-client",
        issuer: "eventhub-api"
      }
    );

    expect(protectedHeader.alg).toBe("HS256");
    expect(payload.sub).toBe(response.body.user.id);
    expect(payload.role).toBe("USER");
  });

  it("authenticates an existing account with a password shorter than the registration minimum", async () => {
    await testPrisma.user.create({
      data: {
        email: shortPasswordEmail,
        passwordHash: await hashPassword("User123")
      }
    });

    const response = await request(createApp())
      .post("/api/auth/login")
      .send({ email: shortPasswordEmail, password: "User123" });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(shortPasswordEmail);
  });

  it.each([
    {
      name: "an incorrect password",
      email,
      password: "wrong-correct-horse"
    },
    {
      name: "an unknown email",
      email: "unknown@example.com",
      password
    }
  ])("returns the same error for $name", async (credentials) => {
    const response = await request(createApp())
      .post("/api/auth/login")
      .send({
        email: credentials.email,
        password: credentials.password
      });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid email or password." });
  });
});
