// Local stand-in for the AI Gateway's OpenAI-compatible endpoint, used only by e2e tests.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 3299);
let last = null;
let count = 0;
createServer((req, res) => {
  if (req.method === "GET" && req.url === "/last") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ last, count }));
  }
  if (req.method === "POST" && req.url === "/v1/chat/completions") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      count++;
      const parsed = JSON.parse(body);
      last = { auth: req.headers.authorization === "Bearer e2e-stub-key-not-a-real-secret", body: parsed };
      const user = parsed.messages.at(-1).content;
      const reply = /hint/i.test(user)
        ? "STUB TUTOR: Good question! What do you think each `print(...)` call produces? Try running just the first line."
        : "STUB TUTOR: Let's look at this together. Which line runs first?";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ model: parsed.model, choices: [{ message: { role: "assistant", content: reply } }], usage: { prompt_tokens: 900, completion_tokens: 40 } }));
    });
    return;
  }
  res.writeHead(404); res.end();
}).listen(port, "127.0.0.1", () => console.log(`tutor stub on ${port}`));
