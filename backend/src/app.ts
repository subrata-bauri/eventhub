import express from "express";
import type { ErrorRequestHandler } from "express";
import { authRouter } from "./routes/auth.js";
import { bookingsRouter } from "./routes/bookings.js";
import { eventsRouter } from "./routes/events.js";

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.parse.failed") {
      return response.status(400).json({ error: "Request body must be valid JSON." });
    }

    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "Request body is too large." });
    }
  }

  console.error(error);
  return response.status(500).json({ error: "Internal server error." });
};

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/bookings", bookingsRouter);
  app.use(errorHandler);

  return app;
}
