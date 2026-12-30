import { NextResponse } from "next/server";

import { getSessionToken, clearSessionCookie } from "@/lib/security/cookies";
import { getSession, revokeSession } from "@/lib/security/session";
import { audit } from "@/lib/security/audit";

export async function POST() {
  try {
    const token = await getSessionToken();

    // Revoke the current session in the database.
    if (token) {
      const session = await getSession(token);
      if (session?.mfaVerifiedAt) await audit("LOGOUT", session.userId);
      await revokeSession(token);
    }

    // Remove the authentication cookie from the browser.
    await clearSessionCookie();

    return NextResponse.json(
      { message: "Logged out successfully." },
      { status: 200 },
    );
  } catch (error) {
    console.error("Logout error:", error);

    return NextResponse.json(
      { error: "Unable to log out. Please try again." },
      { status: 500 },
    );
  }
}
