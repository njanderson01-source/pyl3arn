import { md, py, type Project } from "../schema";

const M1 = py`
import requests

BASE = "https://api.practice.dev"

def get_json(path, params=None):
    r = requests.get(BASE + path, params=params)
    if r.status_code == 200:
        return r.json(), None
    try:
        message = r.json().get("error", "unknown error")
    except ValueError:
        message = "unknown error"
    return None, f"{r.status_code}: {message}"
`;
const M2 = py`

def user_summary(user_id):
    user, err = get_json(f"/users/{user_id}")
    if err:
        return None
    posts, err = get_json("/posts", params={"userId": user_id})
    if err:
        posts = []
    top = None
    for p in posts:
        if top is None or p["likes"] > top["likes"]:
            top = p
    return {
        "name": user["name"],
        "city": user["city"],
        "post_count": len(posts),
        "total_likes": sum(p["likes"] for p in posts),
        "top_post": top["title"] if top else None,
    }
`;
const M3_HEADER = py`

def get_json_with_retry(path, max_attempts=4, sleep=None):
    for attempt in range(max_attempts):
        r = requests.get(BASE + path)
        if r.status_code in (429, 503) and attempt < max_attempts - 1:
            wait = float(r.headers.get("Retry-After", 1))
            if sleep is not None:
                sleep(wait)
            continue
        if r.status_code == 200:
            return r.json(), None
        return None, f"{r.status_code}"
    return None, "gave up"
`;
const M3_EXP = M3_HEADER.replace(`            wait = float(r.headers.get("Retry-After", 1))`, `            wait = 0.5 * 2 ** attempt`);

export const apiClient: Project = {
  id: "api-client",
  order: 4,
  title: "API Client",
  summary: "Build a small, robust client for the practice API: errors, combined data, and retries.",
  brief: md`
    You'll write the kind of wrapper every team builds around an external API: one function that handles
    status codes consistently, a higher-level function that combines several calls, and a retry layer for
    rate limits. **This uses the in-browser practice API; there is no real network access.**
  `,
  concepts: ["http-apis", "json", "functions", "retry-patterns"],
  prerequisites: ["apis-http"],
  milestones: [
    {
      id: "ac-m1",
      title: "A consistent get_json",
      instructions: md`
        Write \`get_json(path, params=None)\` that GETs \`BASE + path\` and returns a tuple:

        - \`(data, None)\` on status 200
        - \`(None, "<status>: <error message>")\` otherwise, using the \`"error"\` field from the JSON body
          (or \`"unknown error"\` if there isn't one)
      `,
      starter: py`
import requests

BASE = "https://api.practice.dev"

def get_json(path, params=None):
    pass
`,
      tests: [
        { id: "ok", name: "Success returns (data, None)", code: py`
data, err = call("get_json", "/users/2")
check_equal((data["name"], err), ("Alan Turing", None))
` },
        { id: "err", name: "Errors return (None, message)", code: py`
check_equal(call("get_json", "/users/77"), (None, "404: No user with id 77"))
check_equal(call("get_json", "/weather"), (None, "400: Missing required query parameter 'city'."))
` },
        { id: "params", name: "Passes params through", code: py`check_equal(call("get_json", "/weather", {"city": "Paris"})[0]["condition"], "sunny")` },
      ],
      hints: [
        "One request, then two branches based on status_code.",
        "Error bodies look like {\"error\": \"...\"}; use .get(\"error\", \"unknown error\").",
        "return None, f\"{r.status_code}: {message}\"",
      ],
      solution: { code: M1, explanation: "Returning (data, error) gives every caller the same simple way to check for failure." },
    },
    {
      id: "ac-m2",
      title: "Combine several calls",
      instructions: md`
        Add \`user_summary(user_id)\` that uses \`get_json\` to fetch the user and their posts
        (\`/posts\` with \`userId\`), returning \`{"name", "city", "post_count", "total_likes", "top_post"}\`
        (\`top_post\` is the title of the most-liked post, or None). Return \`None\` if the user doesn't exist.
      `,
      starter: py`

def user_summary(user_id):
    pass
`,
      tests: [
        { id: "ada", name: "Summary for user 1", code: py`check_equal(call("user_summary", 1), {"name": "Ada Lovelace", "city": "London", "post_count": 2, "total_likes": 59, "top_post": "Notes on the Analytical Engine"})` },
        { id: "missing", name: "Missing user → None", code: py`check(call("user_summary", 99) is None)` },
        { id: "reuse", name: "Uses get_json", code: py`check(source.count("get_json(") >= 3, "Build user_summary on top of get_json.")` },
      ],
      hints: [
        "Two get_json calls: one for the user, one for posts with params={\"userId\": user_id}.",
        "Track the most-liked post in a loop (or use max with key=). Sum likes with sum(...).",
        "top_post = top[\"title\"] if top else None",
      ],
      solution: { code: M1 + M2, explanation: "The higher-level function reads cleanly because get_json already handles status codes." },
    },
    {
      id: "ac-m3",
      title: "Retry rate limits",
      instructions: md`
        Add \`get_json_with_retry(path, max_attempts=4, sleep=None)\`: on 429 or 503, wait and retry (call
        \`sleep(seconds)\` if given); on 200 return \`(data, None)\`; on any other status return
        \`(None, "<status>")\` immediately; if every attempt fails return \`(None, "gave up")\` or the last status.
        Test it with \`/limited\` (429 twice) and \`/flaky\` (503 twice).

        **Decision:** how long to wait between attempts?
      `,
      starter: py`

def get_json_with_retry(path, max_attempts=4, sleep=None):
    pass
`,
      decision: {
        id: "backoff",
        question: "How should the client decide how long to wait?",
        options: [
          { id: "header", label: "Use the server's Retry-After header", tradeoff: "Respects what the server asks for, but not every API sends it." },
          { id: "exponential", label: "Exponential backoff: 0.5, 1, 2… seconds", tradeoff: "Works with any API, but may wait longer or shorter than the server needs." },
        ],
      },
      tests: [
        { id: "limited", name: "Recovers from rate limits with your wait strategy", code: py`
import requests as _r
_r._calls.clear()
waits = []
data, err = call("get_json_with_retry", "/limited", sleep=waits.append)
check_equal((data["status"], err), ("ok", None))
if decisions.get("backoff") == "exponential":
    check_equal(waits, [0.5, 1.0], "Exponential backoff: 0.5 then 1.0 seconds.")
else:
    check_equal(waits, [1.0, 1.0], "The practice API sends Retry-After: 1.")
` },
        { id: "no-retry-404", name: "Doesn't retry a 404", code: py`
waits = []
check_equal(call("get_json_with_retry", "/users/99", sleep=waits.append), (None, "404"))
check_equal(waits, [], "A 404 won't fix itself; don't wait or retry.")
` },
        { id: "gives-up", name: "Gives up after max_attempts", code: py`
import requests as _r
_r._calls.clear()
data, err = call("get_json_with_retry", "/flaky", max_attempts=2)
check(data is None, "With only 2 attempts, /flaky (fails twice) should not succeed.")
` },
      ],
      hints: [
        "Loop over range(max_attempts). Decide per response: success, retryable, or give up now.",
        "r.headers.get(\"Retry-After\") is a string; convert with float(). For exponential: 0.5 * 2 ** attempt. Don't wait after the last attempt.",
        "if r.status_code in (429, 503) and attempt < max_attempts - 1: sleep(wait); continue",
      ],
      solution: { code: M1 + M2 + M3_HEADER, explanation: "Retry only temporary failures, honour Retry-After, and stop after a fixed number of attempts." },
      altSolutions: { exponential: { code: M1 + M2 + M3_EXP, explanation: "Same loop, but the wait doubles each attempt regardless of headers." } },
    },
  ],
  reflection: "Your client now handles errors and rate limits. What would you log so that you could debug a failure a week later?",
};
