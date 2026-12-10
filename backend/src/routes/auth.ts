import { Prisma } from "../generated/prisma/client.js";
import { Router } from "express";
import { getPrismaClient } from "../db.js";
import { hashPassword } from "../password.js";

export const authRouter = Router();

authRouter.post("/register", async (request, response, next) => {
  try {
    const user = await getPrismaClient().user.create({
      data: {
        email: request.body.email.trim().toLowerCase(),
        passwordHash: await hashPassword(request.body.password),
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
