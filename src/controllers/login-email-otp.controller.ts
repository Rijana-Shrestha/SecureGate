import { NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "@/lib/security/cookies";
import { getSession } from "@/lib/security/session";
import { EmailOTPRequestLimitError } from "@/lib/security/email-otp";
import {
  LoginEmailOTPError,
  sendLoginEmailOTP,
  verifyLoginEmailOTP,
} from "@/services/login-email-otp.service";
import { prisma } from "@/lib/prisma";

const verificationSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

const PENDING_SESSION_DURATION_MS = 5 * 60 * 1000;

async function getPendingEmailLogin() {
  const token = await getSessionToken();
  if (!token) return null;

  const session = await getSession(token);
  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt <= new Date() ||
    session.mfaVerifiedAt !== null ||
    !session.user.emailVerifiedAt ||
    session.user.mfaEnabled ||
    session.user.accountStatus !== "ACTIVE"
  ) {
    await clearSessionCookie();
    return null;
  }

  return { token, session };
}

function rateLimitResponse(error: EmailOTPRequestLimitError) {
  return NextResponse.json(
    { error: error.message, retryAfterSeconds: error.retryAfterSeconds },
    {
      status: 429,
      headers: { "Retry-After": String(error.retryAfterSeconds) },
    },
  );
}

export async function verifyLoginEmailOTPController(request: Request) {
  try {
    const pending = await getPendingEmailLogin();
    if (!pending) {
      return NextResponse.json(
        { error: "Your login session has expired. Please sign in again." },
        { status: 401 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const validation = verificationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Enter a valid six-digit email code." },
        { status: 400 },
      );
    }

    const result = await verifyLoginEmailOTP(
      pending.session.user.id,
      pending.session.id,
      validation.data.code,
    );
    await setSessionCookie(pending.token, result.expiresAt);

    return NextResponse.json({ authenticated: true }, { status: 200 });
  } catch (error) {
    if (error instanceof LoginEmailOTPError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    console.error("Email OTP login verification error:", error);
    return NextResponse.json(
      { error: "Unable to verify your sign-in code. Please try again." },
      { status: 500 },
    );
  }
}

export async function resendLoginEmailOTPController() {
  try {
    const pending = await getPendingEmailLogin();
    if (!pending) {
      return NextResponse.json(
        { error: "Your login session has expired. Please sign in again." },
        { status: 401 },
      );
    }

    await sendLoginEmailOTP(
      pending.session.user.id,
      pending.session.id,
      pending.session.user.email,
    );

    const expiresAt = new Date(Date.now() + PENDING_SESSION_DURATION_MS);
    const updated = await prisma.session.updateMany({
      where: {
        id: pending.session.id,
        userId: pending.session.user.id,
        revokedAt: null,
        mfaVerifiedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { expiresAt },
    });

    if (updated.count !== 1) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: "Your login session has expired. Please sign in again." },
        { status: 401 },
      );
    }

    await setSessionCookie(pending.token, expiresAt);
    return NextResponse.json(
      { message: "A new sign-in code has been sent to your email." },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof EmailOTPRequestLimitError) {
      return rateLimitResponse(error);
    }

    console.error("Email OTP login resend error:", error);
    return NextResponse.json(
      { error: "Unable to send a new sign-in code. Please try again." },
      { status: 500 },
    );
  }
}
