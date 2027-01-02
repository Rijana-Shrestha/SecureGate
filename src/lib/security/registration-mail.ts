import "server-only";

import { prisma } from "@/lib/prisma";
import { sendAlreadyRegisteredEmail, sendVerificationOTP } from "@/lib/email";

// The screen behaves the same for every email address. Only the inbox owner
// learns that an account exists: they get a notice instead of a code.
export async function sendRegistrationEmail(email: string, otp: string) {
  const account = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (account) return sendAlreadyRegisteredEmail(email);
  return sendVerificationOTP(email, otp);
}
