import { NextResponse, type NextRequest } from "next/server";

// CSRF: state-changing API requests must come from this site.
export function proxy(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  if (origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host")) return NextResponse.next();
  return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
}

export const config = { matcher: "/api/:path*" };
