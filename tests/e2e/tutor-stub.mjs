// Local stand-ins for the AI Gateway (OpenAI-compatible + /v1/credits) and the Kimi fallback, used only by e2e tests.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 3299);
const state = { gatewayFail: false, balance: "4.00", last: null, count: 0 };
const json = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.method === "GET" && req.url === "/last") return json(res, 200, { last: state.last, count: state.count });
    if (req.method === "POST" && req.url === "/control") { Object.assign(state, JSON.parse(body || "{}")); return json(res, 200, state); }
    if (req.method === "GET" && req.url === "/v1/credits") return json(res, 200, { balance: state.balance, total_used: "1.00" });
    const isKimi = req.url === "/kimi/v1/chat/completions";
    if (req.method === "POST" && (req.url === "/v1/chat/completions" || isKimi)) {
      state.count++;
      const parsed = JSON.parse(body);
      const expected = isKimi ? "Bearer e2e-kimi-stub-not-a-real-secret" : "Bearer e2e-stub-key-not-a-real-secret";
      state.last = { provider: isKimi ? "kimi" : "gateway", auth: req.headers.authorization === expected, ua: req.headers["user-agent"], body: parsed };
      if (!isKimi && state.gatewayFail) return json(res, 500, { error: "stub failure" });
      const user = parsed.messages.at(-1).content;
      const who = isKimi ? "STUB KIMI" : "STUB TUTOR";
      const reply = /hint/i.test(user)
        ? `${who}: Good question! What do you think each \`print(...)\` call produces? Try running just the first line.`
        : `${who}: Let's look at this together. Which line runs first?`;
      return json(res, 200, { model: parsed.model, choices: [{ message: { role: "assistant", content: reply } }], usage: { prompt_tokens: 900, completion_tokens: 40 } });
    }
    res.writeHead(404); res.end();
  });
}).listen(port, "127.0.0.1", () => console.log(`tutor stub on ${port}`));
