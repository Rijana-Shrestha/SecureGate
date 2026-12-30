import { connection } from "next/server";
import { getCaptcha } from "../../../src/controllers/captcha.controller";

export async function GET() {
  await connection();
  return getCaptcha();
}
