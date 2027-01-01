import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyLoginCredentials, LoginError } from "@/services/login.service";

import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/security/session";
import { createPendingRegistrationToken } from "@/lib/security/pending-registration-token";
import { EmailOTPRequestLimitError } from "@/lib/security/email-otp";
import { sendLoginEmailOTP } from "@/services/login-email-otp.service";

import {
  setSessionCookie,
  clearSessionCookie,
  setPendingRegistrationCookie,
  clearPendingRegistrationCookie,
} from "@/lib/security/cookies";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username or email."),
  password: z.string().min(1, "Enter your password."),
});

const MFA_PENDING_SESSION_DURATION = 5 * 60 * 1000;

function maskEmail(email: string) {
  const [localPart, domain] = email.split("@");
  return `${localPart.slice(0, 1)}***@${domain}`;
}

export async function loginUser(request: Request) {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 },
      );
    }

    const validation = loginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Please enter your username/email and password." },
        { status: 400 },
      );
    }

    const result = await verifyLoginCredentials(
      validation.data.identifier,
      validation.data.password,
    );

    // Continue an unfinished registration.
    if (result.type === "pending-registration") {
      const { token, tokenHash } = createPendingRegistrationToken();

      await prisma.pendingRegistration.update({
        where: { id: result.id },
        data: { registrationTokenHash: tokenHash },
      });

      // Do not allow an old authenticated session to remain active.
      await clearSessionCookie();

      await setPendingRegistrationCookie(token, result.expiresAt);

      return NextResponse.json(
        {
          message: "Please continue completing your registration.",
          registrationPending: true,
          nextStep: result.emailVerified ? "mfa" : "email-verification",
          redirectTo: result.emailVerified
            ? "/setup-mfa"
            : `/verify-email?email=${encodeURIComponent(result.email)}`,
        },
        { status: 200 },
      );
    }

    // Continue normal login for an existing account.
    await clearPendingRegistrationCookie();

    const session = await createSession(
      result.id,
      request.headers.get("user-agent") ?? undefined,
      MFA_PENDING_SESSION_DURATION,
    );

    if (!result.mfaEnabled) {
      try {
        await sendLoginEmailOTP(result.id, session.id, result.email);
      } catch (error) {
        await prisma.session.updateMany({
          where: { id: session.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await clearSessionCookie();
        throw error;
      }

      await setSessionCookie(session.token, session.expiresAt);
      return NextResponse.json(
        {
          message: "A sign-in verification code was sent to your email.",
          requiresEmailOTP: true,
          emailHint: maskEmail(result.email),
        },
        { status: 200 },
      );
    }

    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.json(
      {
        message: "Password verified. Please enter your authenticator code.",
        requiresMFA: true,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof EmailOTPRequestLimitError) {
      return NextResponse.json(
        {
          error: error.message,
          retryAfterSeconds: error.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }

    if (error instanceof LoginError) {
      const isRateLimited = error.retryAfterSeconds > 0;
      return NextResponse.json(
        {
          error: error.message,
          ...(isRateLimited
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
        },
        {
          status: isRateLimited ? 429 : 401,
          ...(isRateLimited
            ? { headers: { "Retry-After": String(error.retryAfterSeconds) } }
            : {}),
        },
      );
    }

    console.error("Login error:", error);

    return NextResponse.json(
      { error: "Unable to log in. Please try again." },
      { status: 500 },
    );
  }
}
