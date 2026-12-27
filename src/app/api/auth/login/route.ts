import { NextResponse } from "next/server";
import { z } from "zod";
import {
  COOKIE_NAME,
  createSessionToken,
  isAuthConfigured,
  verifyEvaluatorCredentials,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Evaluator login is not configured on this server (set EVALUATOR_EMAIL, EVALUATOR_PASSWORD, and SESSION_SECRET). Public calculator and share links remain available.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid credentials." },
      { status: 400 }
    );
  }

  if (!verifyEvaluatorCredentials(parsed.data.email, parsed.data.password)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const token = createSessionToken(parsed.data.email);
  if (!token) {
    return NextResponse.json(
      { error: "Session signing secret is missing." },
      { status: 500 }
    );
  }

  const res = NextResponse.json(
    { ok: true, user: { email: parsed.data.email } },
    { status: 200 }
  );
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
