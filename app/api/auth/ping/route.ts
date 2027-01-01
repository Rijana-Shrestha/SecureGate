import { getActiveSession } from "@/lib/security/session";

export async function POST() {
  return new Response(null, { status: (await getActiveSession()) ? 204 : 401 });
}
