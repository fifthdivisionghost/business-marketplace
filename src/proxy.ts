import { parseDiscovery } from "./discovery-options.ts";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (["/discovery", "/api/discovery"].includes(request.nextUrl.pathname)) {
    const params = new URLSearchParams(request.nextUrl.searchParams);
    // Next's transport cache key is not a discovery filter. Validate it separately.
    const transport = params.getAll("_rsc");
    params.delete("_rsc");
    if (transport.length > 1 || transport.some(value => !/^[a-zA-Z0-9_-]{1,64}$/.test(value))
      || (request.nextUrl.pathname === "/api/discovery" && transport.length > 0) || !parseDiscovery(params)) {
      const headers = {
        "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
        "content-security-policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      };
      if (request.nextUrl.pathname === "/discovery") return new NextResponse(
        '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Invalid filters</title></head><body><main><h1>Invalid filters</h1><p>Choose the available categories, regions and bands.</p><a href="/discovery">Reset filters</a></main></body></html>',
        { status: 400, headers: { ...headers, "content-type": "text/html; charset=utf-8" } },
      );
      return NextResponse.json({ error: "Invalid request" }, { status: 400, headers });
    }
  }
  const nonce = randomBytes(16).toString("base64");
  const development = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${development ? " 'unsafe-inline'" : ""}`,
    `connect-src 'self'${development ? " ws://127.0.0.1:* ws://localhost:*" : ""}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  response.headers.set("cache-control", "no-store");
  response.headers.set("referrer-policy", "no-referrer");
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("x-frame-options", "DENY");
  response.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (request.nextUrl.protocol === "https:") response.headers.set("strict-transport-security", "max-age=31536000");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
