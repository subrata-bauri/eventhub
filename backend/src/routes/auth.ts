import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { getPrismaClient } from "../db.js";
import { hashPassword, verifyPassword } from "../password.js";
import { ACCESS_TOKEN_TTL_SECONDS, createAccessToken } from "../tokens.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

type RegistrationInput = {
  email: string;
  password: string;
};

type ValidationResult =
  | { success: true; input: RegistrationInput }
  | { success: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateRegistrationInput(body: unknown): ValidationResult {
  if (!isRecord(body)) {
    return { success: false, error: "Request body must be a JSON object." };
  }

  if (Object.keys(body).some((key) => key !== "email" && key !== "password")) {
    return {
      success: false,
      error: "Only email and password may be provided."
    };
  }

  if (typeof body.email !== "string") {
    return { success: false, error: "A valid email address is required." };
  }

  const email = body.email.trim().toLowerCase();
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return { success: false, error: "A valid email address is required." };
  }

  if (typeof body.password !== "string" || body.password.trim().length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    };
  }

  if (body.password.length > MAX_PASSWORD_LENGTH) {
    return {
      success: false,
      error: `Password must be no more than ${MAX_PASSWORD_LENGTH} characters.`
    };
  }

  return { success: true, input: { email, password: body.password } };
}

function validateLoginInput(body: unknown): ValidationResult {
  if (
    !isRecord(body) ||
    Object.keys(body).some((key) => key !== "email" && key !== "password") ||
    typeof body.email !== "string" ||
    typeof body.password !== "string"
  ) {
    return { success: false, error: "Email and password are required." };
  }

  const email = body.email.trim().toLowerCase();
  if (
    email.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(email) ||
    body.password.length === 0 ||
    body.password.length > MAX_PASSWORD_LENGTH
  ) {
    return { success: false, error: "Email and password are required." };
  }

  return { success: true, input: { email, password: body.password } };
}

export const authRouter = Router();

authRouter.post("/register", async (request, response, next) => {
  const validation = validateRegistrationInput(request.body);
  if (!validation.success) {
    return response.status(400).json({ error: validation.error });
  }

  try {
    const user = await getPrismaClient().user.create({
      data: {
        email: validation.input.email,
        passwordHash: await hashPassword(validation.input.password),
        role: "USER"
      },
      select: {
        id: true,
        email: true,
        role: true
      }
    });

    return response.status(201).json(user);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return response.status(409).json({
        error: "An account with this email already exists."
      });
    }

    return next(error);
  }
});

authRouter.post("/login", async (request, response, next) => {
  const validation = validateLoginInput(request.body);
  if (!validation.success) {
    return response.status(400).json({
      error: "Email and password are required."
    });
  }

  try {
    const user = await getPrismaClient().user.findUnique({
      where: { email: validation.input.email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: true
      }
    });
    const passwordMatches = await verifyPassword(
      validation.input.password,
      user?.passwordHash ?? null
    );

    if (!user || !passwordMatches) {
      return response.status(401).json({ error: "Invalid email or password." });
    }

    const accessToken = await createAccessToken(user);

    return response.status(200).json({
      accessToken,
      tokenType: "Bearer",
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
});
