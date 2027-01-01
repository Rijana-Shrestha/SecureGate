import { resendLoginEmailOTPController } from "@/controllers/login-email-otp.controller";

export async function POST() {
  return resendLoginEmailOTPController();
}
