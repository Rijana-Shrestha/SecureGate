import { verifyLoginEmailOTPController } from "@/controllers/login-email-otp.controller";

export async function POST(request: Request) {
  return verifyLoginEmailOTPController(request);
}
