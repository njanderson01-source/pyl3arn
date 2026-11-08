import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request Content-Security-Policy.
 * - Pages: nonce-based script-src ('strict-dynamic'); connections only to this origin.
 * - The Python worker script gets its own, much stricter policy: it may only load the Pyodide runtime and the
 *   practice-module sources. It cannot reach /api or any other host, even if learner code escapes the Python-level blocks.
 */
export function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const origin = `${proto}://${host}`;
  const isDev = process.env.NODE_ENV === "development";

  if (request.nextUrl.pathname === "/runner-worker.js") {
    const csp = [
      "default-src 'none'",
      `script-src ${origin}/pyodide/ 'wasm-unsafe-eval'`,
      `connect-src ${origin}/pyodide/ ${origin}/py/`,
    ].join("; ");
    const res = NextResponse.next();
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("Cache-Control", "no-cache");
    return res;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(process.env.VERCEL ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [
    "/runner-worker.js",
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|icons/|brand/|pyodide/|py/|manifest.webmanifest|robots.txt|sw.js).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
