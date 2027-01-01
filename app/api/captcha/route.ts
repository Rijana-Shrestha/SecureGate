import { getCaptcha } from "../../../src/controllers/captcha.controller";

import { clientIp } from "@/lib/security/audit";
import { consumeRateLimit } from "@/lib/security/login-rate-limit";
import { verifyCaptchaChallenge } from "@/lib/security/captcha";
import { verifyRecaptcha } from "@/lib/security/recaptcha";

export async function GET() {
  return getCaptcha();
}

export async function POST(request: Request) {
  if (!(await consumeRateLimit("captcha-verify", await clientIp(), 20)).allowed) {
    return Response.json({ verified: false }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const verified = (await verifyRecaptcha(body?.recaptcha)) &&
    (await verifyCaptchaChallenge(String(body?.token), body?.selectedImageIds, false));
  return Response.json({ verified });
}
