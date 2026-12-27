import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "cloudwise_session";

function getSessionSecret(): string | null {
  return process.env.SESSION_SECRET || null;
}

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.EVALUATOR_EMAIL &&
      process.env.EVALUATOR_PASSWORD &&
      process.env.SESSION_SECRET
  );
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(email: string): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payload = {
    email,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(
  token: string
): { email: string; exp: number } | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expectedSig = signPayload(payloadB64, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { email?: string; exp?: number };
    if (!parsed.email || !parsed.exp || parsed.exp < Date.now()) return null;
    return { email: parsed.email, exp: parsed.exp };
  } catch {
    return null;
  }
}

export async function getCurrentSessionUser(): Promise<{
  email: string;
} | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  return { email: verified.email };
}

export function verifyEvaluatorCredentials(
  email: string,
  password: string
): boolean {
  const expectedEmail = process.env.EVALUATOR_EMAIL;
  const expectedPassword = process.env.EVALUATOR_PASSWORD;
  if (!expectedEmail || !expectedPassword) return false;

  const emailMatch = email.trim().toLowerCase() === expectedEmail.trim().toLowerCase();
  const passA = Buffer.from(password);
  const passB = Buffer.from(expectedPassword);
  const passMatch =
    passA.length === passB.length && crypto.timingSafeEqual(passA, passB);

  return emailMatch && passMatch;
}

export { COOKIE_NAME };
