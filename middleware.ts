import { NextResponse, type NextRequest } from "next/server";

/** Marks public lead-form requests so AppShell renders them without the internal sidebar and top bar. */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-public-page", "1");
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/l/:path*" };
