import { SignJWT, jwtVerify } from "jose";

const TOKEN_ISSUER = "eventhub-api";
const TOKEN_AUDIENCE = "eventhub-client";
export const ACCESS_TOKEN_TTL_SECONDS = 900;

export type AuthRole = "USER" | "ADMIN";

export type AuthenticatedUser = {
  userId: string;
  role: AuthRole;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes.");
  }

  return new TextEncoder().encode(secret);
}

export function createAccessToken(user: { id: string; role: AuthRole }): Promise<string> {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAccessToken(token: string): Promise<AuthenticatedUser | null> {
  const secretKey = getSecretKey();
  let payload;

  try {
    ({ payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
      audience: TOKEN_AUDIENCE,
      issuer: TOKEN_ISSUER
    }));
  } catch {
    return null;
  }

  if (
    typeof payload.sub !== "string" ||
    (payload.role !== "USER" && payload.role !== "ADMIN")
  ) {
    return null;
  }

  return { userId: payload.sub, role: payload.role };
}
