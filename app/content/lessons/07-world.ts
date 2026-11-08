import { md, py, type Lesson } from "../schema";

export const apisHttp: Lesson = {
  id: "apis-http",
  stage: "world",
  order: 1,
  title: "APIs and HTTP requests",
  summary: "Call a (practice) web API, check status codes, read JSON, and handle failures.",
  minutes: 30,
  concepts: ["http-apis"],
  prerequisites: ["json", "exceptions"],
  objective: "Make GET/POST requests with requests, use query parameters, check status codes, parse JSON responses, and handle errors.",
  whyItMatters: md`
    Every hosted AI model is an HTTP API. So are weather services, CRMs, GitHub, and your company's internal
    tools. Once you can call an API and handle its responses properly, Python can talk to almost anything.
  `,
  explanation: md`
    > **Practice API notice.** In this app, \`requests\` is a *practice* version that runs inside your browser
    > and only talks to a pretend API at \`https://api.practice.dev\`. There is **no real internet access**
    > from the sandbox. The code is identical to what you'd write with the real
    > [requests](https://requests.readthedocs.io) library against a real API.

    An HTTP **request** has a method (\`GET\` to read, \`POST\` to send data), a URL, and optional parameters.
    The **response** has:

    - \`status_code\`: \`200\` OK, \`201\` created, \`400\` bad request, \`404\` not found, \`429\` too many
      requests, \`5xx\` server problem
    - \`.json()\`: the body parsed into Python dicts/lists
    - \`.ok\`: \`True\` for success codes; \`.raise_for_status()\` raises \`HTTPError\` for 4xx/5xx

    ~~~python
    import requests
    r = requests.get("https://api.practice.dev/weather", params={"city": "Paris"})
    if r.status_code == 200:
        print(r.json()["temp_c"])
    else:
        print("Failed:", r.status_code, r.json().get("error"))
    ~~~

    **Never assume success.** Check the status (or call \`raise_for_status()\`) before trusting the body.

    Practice endpoints: \`/users\`, \`/users/<id>\`, \`/posts?userId=&tag=\`, \`/weather?city=\`, \`/quotes\`,
    \`POST /posts\`, \`POST /echo\`, plus \`/flaky\` and \`/limited\` for practising retries later.
  `,
  syntax: {
    code: py`
import requests

BASE = "https://api.practice.dev"
r = requests.get(f"{BASE}/users/1")
print(r.status_code, r.ok)
user = r.json()
print(user["name"], user["city"])

r = requests.post(f"{BASE}/posts", json={"title": "Hello API", "userId": 1})
print(r.status_code, r.json())
`,
    notes: md`
      - Use \`params={...}\` instead of building query strings by hand.
      - Use \`json={...}\` to send a JSON body with POST.
    `,
  },
  example: {
    code: py`
import requests

BASE = "https://api.practice.dev"

def get_weather(city):
    r = requests.get(f"{BASE}/weather", params={"city": city})
    if r.status_code == 200:
        data = r.json()
        return f"{data['city']}: {data['temp_c']}°C, {data['condition']}"
    error = r.json().get("error", "unknown error")
    return f"Could not get weather for {city!r} ({r.status_code}): {error}"

for city in ["Paris", "Tokyo", "Atlantis", ""]:
    print(get_weather(city))
`,
    walkthrough: md`
      \`params\` adds \`?city=Paris\` to the URL. We only read \`temp_c\` after confirming \`200\`. For errors the
      API still returns JSON with an \`error\` message, which we surface to the user. Atlantis gives 404 and an
      empty city gives 400.
    `,
  },
  reverseEngineering: {
    prompt: "Look at how each city is handled.",
    questions: [
      { q: "What status codes do Atlantis and the empty string produce, and why are they different?", a: "404 (the city isn't known) and 400 (the required parameter is missing): different problems deserve different codes." },
      { q: "What would happen if we read data['temp_c'] without checking the status?", a: "For errors the body has no temp_c, so KeyError." },
      { q: "Is this code talking to the real internet?", a: "No: it's the in-browser practice API. The same code would work against a real API with real URLs." },
    ],
  },
  prediction: {
    code: py`
import requests
r = requests.get("https://api.practice.dev/users/99")
print(r.status_code, r.ok)
`,
    question: "There are only 4 users. What does this print?",
    choices: ["200 True", "404 False", "500 False", "It raises an error"],
    answer: 1,
    explanation: "Missing resources return 404; .ok is False for 4xx codes. requests doesn't raise unless you call raise_for_status().",
  },
  experiment: {
    instructions: "Explore the practice API.",
    code: py`
import requests
BASE = "https://api.practice.dev"

r = requests.get(f"{BASE}/posts", params={"tag": "history"})
print(r.url)
for post in r.json():
    print(post["id"], post["title"], post["likes"])
`,
    tryThis: [
      "Change the tag to \"ai\" or \"math\".",
      "Get /users?active=true and count the active users.",
      "Call r.raise_for_status() on /users/42 and read the HTTPError.",
      "Try requests.get(\"https://example.com\") and read the practice-sandbox message.",
    ],
  },
  exercise: {
    id: "apis-http-ex",
    title: "Popular posts report",
    instructions: md`
      Using the practice API, write \`popular_posts(min_likes)\` that:

      1. GETs \`https://api.practice.dev/posts\`
      2. if the status isn't 200, returns an empty list
      3. otherwise returns a list of strings \`"<title> (<likes>)"\` for posts with **at least** \`min_likes\`
         likes, **sorted by likes, highest first**

      Also write \`author_name(post_id)\` that fetches \`/posts/<post_id>\`, then the author via
      \`/users/<userId>\`, and returns the author's name, or \`None\` if either request fails.
    `,
    starter: py`
import requests

BASE = "https://api.practice.dev"

def popular_posts(min_likes):
    pass

def author_name(post_id):
    pass

print(popular_posts(50))
print(author_name(3))
`,
    tests: [
      { id: "popular", name: "popular_posts(50) is sorted by likes", code: py`check_equal(call("popular_posts", 50), ["Can machines think? (99)", "Debugging my first moth (63)", "Orbital math by hand (51)"])` },
      { id: "none", name: "popular_posts(1000) → []", code: py`check_equal(call("popular_posts", 1000), [])` },
      { id: "author", name: "author_name(3) → 'Alan Turing'", code: py`check_equal(call("author_name", 3), "Alan Turing")` },
      { id: "missing", name: "author_name(42) → None (404)", code: py`check(call("author_name", 42) is None, "A missing post should give None, not crash.")` },
    ],
    hints: [
      "Each function: make the request, check status_code, then work with .json(). The second function chains two requests.",
      "Filter posts with an if, then sort: sorted(posts, key=lambda p: p[\"likes\"], reverse=True). For author_name, return None as soon as a status isn't 200.",
      "r = requests.get(f\"{BASE}/posts/{post_id}\")\nif r.status_code != 200: return None\nuser_id = r.json()[\"userId\"]\nr2 = requests.get(f\"{BASE}/users/{user_id}\") ...",
    ],
    solution: {
      code: py`
import requests

BASE = "https://api.practice.dev"

def popular_posts(min_likes):
    r = requests.get(f"{BASE}/posts")
    if r.status_code != 200:
        return []
    posts = [p for p in r.json() if p["likes"] >= min_likes]
    posts = sorted(posts, key=lambda p: p["likes"], reverse=True)
    return [f"{p['title']} ({p['likes']})" for p in posts]

def author_name(post_id):
    r = requests.get(f"{BASE}/posts/{post_id}")
    if r.status_code != 200:
        return None
    r2 = requests.get(f"{BASE}/users/{r.json()['userId']}")
    if r2.status_code != 200:
        return None
    return r2.json()["name"]

print(popular_posts(50))
print(author_name(3))
`,
      explanation: "Each response is checked before its body is trusted. sorted with key= orders by likes; reverse=True puts the most liked first. author_name chains two calls and bails out early on failure.",
    },
    concepts: ["http-apis", "json"],
  },
  drill: {
    id: "drill-assume-success",
    title: "Trusting every response",
    errorType: "WrongAssumption",
    scenario: "city_temp(city) should return the temperature for a city, or None if the API can't provide it.",
    buggyCode: py`
import requests

def city_temp(city):
    r = requests.get("https://api.practice.dev/weather", params={"city": city})
    return r.json()["temp_c"]

print(city_temp("London"))
print(city_temp("Atlantis"))
`,
    tests: [
      { id: "ok", name: "city_temp('London') → 14.5", code: py`check_equal(call("city_temp", "London"), 14.5)` },
      { id: "missing", name: "city_temp('Atlantis') → None", code: py`check(call("city_temp", "Atlantis") is None, "Unknown cities should return None instead of crashing.")` },
    ],
    what: "KeyError: 'temp_c' for Atlantis. The crash looks like a dictionary problem, but the root cause is an assumption.",
    why: "The code assumes every request succeeds. For Atlantis the API returns 404 with {'error': ...}, which has no temp_c.",
    where: "Line 5: the body is used without checking r.status_code.",
    diagnose: "Print r.status_code and r.json() for the failing input. The body is an error message, not weather data.",
    fix: "Check the status first: if r.status_code != 200: return None.",
    prevent: "Always check status codes (or use raise_for_status with try/except) before reading an API response.",
    hints: [
      "The KeyError is a symptom. What does the API return for Atlantis? Print r.status_code.",
      "Error responses have a different shape. Handle them before reading temp_c.",
      "Add if r.status_code != 200: return None before the return line.",
    ],
    solution: {
      code: py`
import requests

def city_temp(city):
    r = requests.get("https://api.practice.dev/weather", params={"city": city})
    if r.status_code != 200:
        return None
    return r.json()["temp_c"]

print(city_temp("London"))
print(city_temp("Atlantis"))
`,
      explanation: "Checking the status separates success from failure before the body is used.",
    },
    concepts: ["http-apis", "reading-errors"],
  },
  explainBack: {
    prompt: "Walk through what your code should do after sending a request, before using the data.",
    keyPoints: [
      "Check the status code (200 vs 4xx/5xx) or call raise_for_status().",
      "Parse the body with .json() only when it's the shape you expect.",
      "Handle failures explicitly (return None, retry, or show the error message).",
    ],
  },
  masteryCheck: [
    { id: "ap-q1", concept: "http-apis", prompt: "What does status code 404 mean?", choices: ["Success", "Not found", "Server crashed", "Too many requests"], answer: 1, explanation: "404 means the requested resource doesn't exist." },
    { id: "ap-q2", concept: "http-apis", prompt: "How do you send query parameters with requests?", choices: ["requests.get(url + params)", "requests.get(url, params={...})", "requests.get(url, json={...})", "requests.query(url, ...)"], answer: 1, explanation: "params= builds the ?key=value part safely." },
    { id: "ap-q3", concept: "http-apis", prompt: "Which status suggests you should slow down and retry later?", choices: ["200", "400", "429", "201"], answer: 2, explanation: "429 Too Many Requests: you've hit a rate limit." },
  ],
};

export const automation: Lesson = {
  id: "automation",
  stage: "world",
  order: 2,
  title: "Automating repetitive work",
  summary: "Batch-process a folder of files and generate a report with a reusable script.",
  minutes: 30,
  concepts: ["automation", "files-paths"],
  prerequisites: ["apis-http"],
  objective: "Combine pathlib, loops, functions and error handling to process many files and produce a report.",
  whyItMatters: md`
    The payoff of learning Python is automating the boring parts: renaming 300 files, turning 50 exports into
    one summary, cleaning every CSV in a folder before feeding it to a model. This lesson combines everything
    so far into a pattern you'll reuse constantly.
  `,
  explanation: md`
    A good automation script follows a simple shape:

    1. **Find** the inputs: \`Path("inbox").glob("*.txt")\`
    2. **Process** each one with a function that does one job and returns a result
    3. **Handle** bad inputs without stopping the whole batch (\`try/except\`, collect problems)
    4. **Report**: write a summary file and print a short status
    5. **Make it reusable**: put settings (folders, patterns, thresholds) in variables or parameters,
       not scattered through the code

    Sort your file list (\`sorted(...)\`) so runs are repeatable. Keep a **dry run** option that prints what
    would happen without changing anything; it's how you avoid automating a disaster.

    Watch for early \`return\` inside loops: a \`return\` in the loop body ends the whole function after the
    first item.
  `,
  syntax: {
    code: py`
from pathlib import Path

def process(path):
    text = path.read_text(encoding="utf-8")
    return len(text.split())

results = {}
for path in sorted(Path("inbox").glob("*.txt")):
    results[path.name] = process(path)
print(results)
`,
    notes: md`
      - \`glob("*.txt")\` matches in one folder; \`rglob\` also searches subfolders.
      - \`path.stem\`, \`path.suffix\`, \`path.with_suffix(".md")\` help build output names.
    `,
  },
  example: {
    code: py`
from pathlib import Path
import json

INBOX = Path("inbox")
REPORT = Path("report.json")

def summarise(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    return {"file": path.name, "items": len(data["items"]), "status": data.get("status", "unknown")}

summaries, problems = [], []
for path in sorted(INBOX.glob("*.json")):
    try:
        summaries.append(summarise(path))
    except (json.JSONDecodeError, KeyError) as e:
        problems.append({"file": path.name, "error": type(e).__name__})

REPORT.write_text(json.dumps({"summaries": summaries, "problems": problems}, indent=2), encoding="utf-8")
print(f"Processed {len(summaries)} files, {len(problems)} problem(s). Report saved to {REPORT}.")
for p in problems:
    print("  problem:", p["file"], "->", p["error"])
`,
    files: {
      "inbox/batch_01.json": '{"status": "done", "items": [1, 2, 3]}',
      "inbox/batch_02.json": '{"status": "partial", "items": [4]}',
      "inbox/batch_03.json": '{"status": "done", "items": [5, 6]',
      "inbox/batch_04.json": '{"status": "done"}',
      "inbox/notes.txt": "not a batch file",
    },
    walkthrough: md`
      The script finds every \`.json\` file (ignoring \`notes.txt\`), summarises each with a small function, and
      records problems (one broken JSON file, one missing \`items\`) instead of crashing. A single report file
      captures everything.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the inbox files and the report.",
    questions: [
      { q: "Which two files ended up in problems, and why?", a: "batch_03.json (invalid JSON, JSONDecodeError) and batch_04.json (no items key, KeyError)." },
      { q: "Why sorted(INBOX.glob(...))?", a: "So files are processed in a consistent order every run." },
      { q: "How would you point the script at a different folder?", a: "Change the INBOX setting at the top; nothing else needs to change." },
    ],
  },
  prediction: {
    code: py`
def first_long(words):
    for w in words:
        if len(w) > 3:
            return w
    return None

print(first_long(["hi", "python", "automation"]))
`,
    question: "What does this print?",
    choices: ["python", "automation", "['python', 'automation']", "None"],
    answer: 0,
    explanation: "return exits the function at the first match. That's right for 'first', but wrong if you meant to collect all.",
  },
  experiment: {
    instructions: "A dry-run file renamer. Everything happens in the sandbox folder.",
    code: py`
from pathlib import Path

DRY_RUN = True
for name in ["Report FINAL.txt", "notes v2.txt", "IMG 001.txt"]:
    Path(name).write_text("x", encoding="utf-8")

for path in sorted(Path(".").glob("*.txt")):
    new_name = path.name.lower().replace(" ", "_")
    if DRY_RUN:
        print(f"would rename {path.name!r} -> {new_name!r}")
    else:
        path.rename(new_name)
print(sorted(p.name for p in Path(".").glob("*.txt")))
`,
    tryThis: [
      "Set DRY_RUN = False and run. Check the final listing.",
      "Also add a date prefix like 2026-01-01_ to each new name.",
      "Skip files that are already lowercase with no spaces.",
      "Count how many files would be renamed and print a summary line.",
    ],
  },
  exercise: {
    id: "automation-ex",
    title: "Word-count report for a folder",
    instructions: md`
      Write \`build_report(folder, min_words)\` that:

      1. looks at every \`.txt\` file in \`folder\` (sorted by name)
      2. counts the words in each file
      3. returns a dict with:
         - \`"counts"\`: \`{filename: word_count}\` for **every** txt file
         - \`"short"\`: sorted list of filenames with fewer than \`min_words\` words
         - \`"total"\`: total words across all files
      4. writes the same dict as JSON to \`report.json\` inside \`folder\`

      Non-txt files must be ignored.
    `,
    starter: py`
from pathlib import Path
import json

def build_report(folder, min_words):
    pass

print(build_report("docs", 5))
`,
    files: {
      "docs/a_intro.txt": "Python is a practical tool for AI work",
      "docs/b_short.txt": "Too short",
      "docs/c_empty.txt": "",
      "docs/image.png": "not text",
    },
    tests: [
      { id: "result", name: "Returns the right report", code: py`check_equal(call("build_report", "docs", 5), {"counts": {"a_intro.txt": 8, "b_short.txt": 2, "c_empty.txt": 0}, "short": ["b_short.txt", "c_empty.txt"], "total": 10})` },
      { id: "file", name: "Writes docs/report.json", code: py`
import json
call("build_report", "docs", 5)
check_equal(json.loads(read_file("docs/report.json"))["total"], 10)
` },
      { id: "threshold", name: "Respects min_words", code: py`check_equal(call("build_report", "docs", 1)["short"], ["c_empty.txt"])` },
    ],
    hints: [
      "Loop over the sorted .txt files, build the counts dict, then derive short and total from it. Write the file at the end.",
      "Path(folder).glob(\"*.txt\") finds text files; len(path.read_text(encoding=\"utf-8\").split()) counts words. Make sure the return is after the loop, not inside it.",
      "report = {\"counts\": counts, \"short\": sorted(n for n, c in counts.items() if c < min_words), \"total\": sum(counts.values())}\n(Path(folder) / \"report.json\").write_text(json.dumps(report), encoding=\"utf-8\")",
    ],
    solution: {
      code: py`
from pathlib import Path
import json

def build_report(folder, min_words):
    counts = {}
    for path in sorted(Path(folder).glob("*.txt")):
        counts[path.name] = len(path.read_text(encoding="utf-8").split())
    report = {
        "counts": counts,
        "short": sorted(name for name, c in counts.items() if c < min_words),
        "total": sum(counts.values()),
    }
    (Path(folder) / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report

print(build_report("docs", 5))
`,
      explanation: "Find (glob), process (count words), report (dict + JSON file). The return comes after the loop so every file is processed.",
    },
    concepts: ["automation", "files-paths", "json"],
  },
  drill: {
    id: "drill-early-return",
    title: "The batch that stops after one",
    errorType: "WrongReturn",
    scenario: "clean_all(names) should return a list with every name stripped and lowercased.",
    buggyCode: py`
def clean_all(names):
    cleaned = []
    for name in names:
        cleaned.append(name.strip().lower())
        return cleaned

print(clean_all(["  Ada", "ALAN ", " Grace "]))
`,
    tests: [
      { id: "all", name: "Cleans all three names", code: py`check_equal(call("clean_all", ["  Ada", "ALAN ", " Grace "]), ["ada", "alan", "grace"])` },
      { id: "empty", name: "Empty list → []", code: py`check_equal(call("clean_all", []), [])` },
    ],
    what: "No error, but only the first name is returned: ['ada'] (and an empty input returns None).",
    why: "return is indented inside the loop, so the function ends during the first iteration.",
    where: "Line 5: the return statement's indentation.",
    diagnose: "Check the indentation of return relative to the for. Anything inside the loop body runs on the first pass.",
    fix: "Dedent return cleaned so it lines up with for (runs after the loop).",
    prevent: "In collecting functions, the return belongs after the loop. Test with at least 2 items and with an empty list.",
    hints: [
      "How many items come back? When does the function stop?",
      "Look at which block the return line belongs to.",
      "Move return cleaned out of the loop (one indentation level less).",
    ],
    solution: {
      code: py`
def clean_all(names):
    cleaned = []
    for name in names:
        cleaned.append(name.strip().lower())
    return cleaned

print(clean_all(["  Ada", "ALAN ", " Grace "]))
`,
      explanation: "With return after the loop, all names are processed before the list is returned.",
    },
    concepts: ["functions", "for-loops", "automation"],
  },
  explainBack: {
    prompt: "Describe the shape of a safe, reusable automation script and why a dry run matters.",
    keyPoints: [
      "Find inputs, process each with a function, handle errors per item, report results.",
      "Keep settings at the top so the script is reusable.",
      "A dry run shows what would change before changing anything.",
    ],
  },
  masteryCheck: [
    { id: "au-q1", concept: "automation", prompt: "Why wrap per-file processing in try/except inside the loop?", choices: ["To make it faster", "So one bad file doesn't stop the whole batch", "It's required by pathlib", "To hide all errors"], answer: 1, explanation: "Handle and record the failure, then continue with the next file." },
    { id: "au-q2", concept: "files-paths", prompt: "Path(\"inbox\").glob(\"*.csv\") returns…", choices: ["All files in inbox", "CSV files in inbox (not subfolders)", "CSV files in all subfolders", "A single path"], answer: 1, explanation: "glob matches in that folder; rglob searches recursively." },
    { id: "au-q3", concept: "automation", prompt: "What's the main purpose of a DRY_RUN flag?", choices: ["Speed", "Preview changes safely before making them", "Remove water", "Skip errors"], answer: 1, explanation: "Print intended actions first; flip the flag when you're confident." },
  ],
};
