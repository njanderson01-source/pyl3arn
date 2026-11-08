// Redeems the access code (from env) and asks one real contextual tutor question. Prints no secrets.
const BASE = process.argv[2] ?? "http://127.0.0.1:3300";
const h = { "content-type": "application/json", origin: BASE, "sec-fetch-site": "same-origin" };
const code = process.env.TUTOR_ACCESS_CODE ?? "";
const wrong = await fetch(`${BASE}/api/tutor/access`, { method: "POST", headers: h, body: JSON.stringify({ code: "not-the-code" }) });
console.log("wrong code ->", wrong.status);
const a = await fetch(`${BASE}/api/tutor/access`, { method: "POST", headers: h, body: JSON.stringify({ code }) });
const { token } = await a.json();
console.log("right code ->", a.status, token ? "token issued" : "no token");
const body = {
  contextKey: "ex:first-program-ex", itemId: "first-program-ex", lessonId: "first-program", mode: "free",
  message: "My exercise fails with this error. Why?",
  code: '# Introduce myself\nprint("Hello, I am learning Python.")\nprint(goal)\n',
  output: "Hello, I am learning Python.\n",
  error: 'Traceback (most recent call last):\n  File "main.py", line 3, in <module>\n    print(goal)\nNameError: name \'goal\' is not defined',
  learner: { hintsUnlocked: 0, attempts: [{ passed: false, testsPassed: 1, testsTotal: 5, errorType: "NameError", failing: ["second line mentions your goal"] }], lessonsCompleted: 0 },
};
const t0 = Date.now();
const r = await fetch(`${BASE}/api/tutor`, { method: "POST", headers: { ...h, authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
const j = await r.json();
console.log("ask ->", r.status, "servedBy:", j.servedBy, "model:", j.model, "ms:", Date.now() - t0, "status:", JSON.stringify(j.status));
console.log("REPLY:\n" + (j.reply ?? "(none)"));
