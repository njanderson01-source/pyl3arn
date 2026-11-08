// Forwards /coding/v1/* to https://api.kimi.com and records ONE example exchange with credentials removed.
import http from "node:http";
import { writeFileSync } from "node:fs";
const PORT = Number(process.argv[2] ?? 3399);
const OUT = process.argv[3] ?? "/workspace/pytutor/example-kimi-request.json";
const UPSTREAM = process.argv[4] ?? "https://api.kimi.com";
const REDACT = /^(authorization|x-api-key|cookie)$/i;
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !/^(host|content-length|connection)$/i.test(k)));
    const started = Date.now();
    try {
      const up = await fetch(`${UPSTREAM}${req.url}`, { method: req.method, headers, body: body || undefined });
      const text = await up.text();
      res.writeHead(up.status, { "content-type": up.headers.get("content-type") ?? "application/json" });
      res.end(text);
      let parsedReq, parsedRes;
      try { parsedReq = JSON.parse(body); } catch { parsedReq = body; }
      try { parsedRes = JSON.parse(text); } catch { parsedRes = text; }
      const safeHeaders = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, REDACT.test(k) ? "[REDACTED]" : v]));
      if (req.url.endsWith("/chat/completions")) writeFileSync(OUT, JSON.stringify({
        note: "One real exchange between the Python for AI Tutor server and Kimi (Moonshot Open Platform), recorded locally. Authorization header redacted; the tutor access code is never sent upstream.",
        recordedAt: new Date().toISOString(),
        latencyMs: Date.now() - started,
        request: { method: req.method, url: `${UPSTREAM}${req.url}`, headers: safeHeaders, body: parsedReq },
        response: { status: up.status, body: parsedRes },
      }, null, 2));
      console.log(`recorded ${req.method} ${req.url} -> ${up.status}`);
    } catch (e) {
      res.writeHead(502); res.end("{}"); console.log("proxy error", e instanceof Error ? e.message : "unknown");
    }
  });
}).listen(PORT, "127.0.0.1", () => console.log(`proxy on ${PORT}`));
