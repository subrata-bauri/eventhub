import type { RequestHandler } from "express";
import type { AuthRole, AuthenticatedUser } from "../tokens.js";
import { verifyAccessToken } from "../tokens.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}

export const authenticate: RequestHandler = async (request, response, next) => {
  const authorization = request.get("authorization");
  if (!authorization) {
    return response.status(401).json({ error: "Authentication token is required." });
  }

  const [scheme, token, ...extraParts] = authorization.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || extraParts.length > 0) {
    return response.status(401).json({
      error: "Invalid or expired authentication token."
    });
  }

  const authenticatedUser = await verifyAccessToken(token);
  if (!authenticatedUser) {
    return response.status(401).json({
      error: "Invalid or expired authentication token."
    });
  }

  request.auth = authenticatedUser;
  return next();
};

export function requireRole(role: AuthRole): RequestHandler {
  return (request, response, next) => {
    if (!request.auth) {
      return response.status(401).json({ error: "Authentication token is required." });
    }

    if (request.auth.role !== role) {
      return response.status(403).json({ error: "Insufficient permissions." });
    }

    return next();
  };
}
