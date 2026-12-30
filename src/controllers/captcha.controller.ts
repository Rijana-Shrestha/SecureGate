import { NextResponse } from "next/server";
import { clientIp } from "@/lib/security/audit";
import { consumeRateLimit } from "@/lib/security/login-rate-limit";
import { createCaptchaChallenge } from "../lib/security/captcha";

export async function getCaptcha() {
  try {
    if (process.env.NODE_ENV === "production") {
      const limit = await consumeRateLimit("captcha", await clientIp(), 20);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: "Too many CAPTCHA requests. Please wait before trying again." },
          {
            status: 429,
            headers: { "Retry-After": String(limit.retryAfterSeconds) },
          },
        );
      }
    }

    const challenge = await createCaptchaChallenge();

    return NextResponse.json(challenge, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("CAPTCHA challenge generation failed:", error);
    return NextResponse.json(
      { error: "Unable to generate CAPTCHA challenge." },
      { status: 500 },
    );
  }
}
