import { getCaptcha } from "../../../src/controllers/captcha.controller";

export async function GET() {
  return getCaptcha();
}
