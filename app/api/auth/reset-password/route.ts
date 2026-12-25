import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resetPasswordController } from "@/controllers/password-reset.controller";

export async function POST(request: Request) {
  return resetPasswordController(request);
}

// Lets the strength meter check the name and email. Needs a valid, unused reset token.
export async function GET(request: Request) {
  const token = request.headers.get("x-reset-token") ?? "";
  const select = { select: { username: true, email: true } };
  const reset = await prisma.passwordReset.findFirst({
    where: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: select, pendingRegistration: select },
  });
  const owner = reset?.user ?? reset?.pendingRegistration;
  return Response.json({
    identity: owner ? [owner.username, owner.email] : [],
  });
}
