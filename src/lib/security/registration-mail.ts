import "server-only";

import { prisma } from "@/lib/prisma";
import { sendAlreadyRegisteredEmail, sendVerificationOTP } from "@/lib/email";

export async function sendRegistrationEmail(email: string, otp: string) {
  const account = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (account) return sendAlreadyRegisteredEmail(email);
  return sendVerificationOTP(email, otp);
}
