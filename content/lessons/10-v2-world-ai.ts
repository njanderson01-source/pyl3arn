// v2 curriculum additions (SPEC-v2-changes.md line 5): practical automation "command-line workflows,
// data transformation" and AI workflows "prompt/output datasets, comparing outputs, simple scoring".
import { md, py, type Lesson } from "../schema";

export const commandLine: Lesson = {
  id: "command-line",
  stage: "world",
  order: 3,
  title: "Command-line scripts",
  summary: "Turn a script into a reusable tool: read command-line arguments with sys.argv and argparse.",
  minutes: 25,
  concepts: ["command-line"],
  prerequisites: ["automation"],
  objective: "Read arguments with sys.argv, build a command-line interface with argparse (positional arguments, options, defaults, types), and handle missing arguments cleanly.",
  whyItMatters: md`
    A script with hard-coded file names and settings has to be edited every time you use it. A **command-line
    tool** takes its inputs when you run it (\`python clean.py data.csv --limit 100\`), so the same script works
    on any file, from a terminal, a scheduled job or another program. Most practical AI utilities (batch
    evaluators, dataset cleaners, prompt runners) are small command-line tools.
  `,
  explanation: md`
    When you run \`python main.py report.csv --limit 5\`, Python puts the words after \`python\` into the list
    **\`sys.argv\`**: \`["main.py", "report.csv", "--limit", "5"]\`. Item 0 is the script name; your arguments
    start at index 1, and **they're always strings**.

    > In this app there's no real terminal: the **Arguments** box under the editor plays the role of the words
    > after \`python main.py\`. The code is exactly what you'd run on your own computer.

    Reading \`sys.argv\` by hand gets messy fast. The standard-library module **\`argparse\`** does the work:

    - \`parser.add_argument("path")\` defines a **positional** (required) argument
    - \`parser.add_argument("--limit", type=int, default=10)\` defines an **option** with a type and default
    - \`action="store_true"\` makes a **flag** that's \`True\` when present
    - \`nargs="+"\` accepts one or more values as a list
    - \`args = parser.parse_args()\` reads \`sys.argv\`, converts types, and gives you \`args.path\`, \`args.limit\`

    If required arguments are missing or a type is wrong, argparse prints a **usage message** and exits with
    code 2, and \`--help\` prints help generated from your definitions. You get a friendly interface for free.
  `,
  syntax: {
    code: py`
import argparse

parser = argparse.ArgumentParser(description="Greet people")
parser.add_argument("names", nargs="+", help="who to greet")
parser.add_argument("--greeting", default="Hello")
parser.add_argument("--shout", action="store_true")
args = parser.parse_args()

for name in args.names:
    text = f"{args.greeting}, {name}!"
    print(text.upper() if args.shout else text)
`,
    notes: md`
      - Options start with \`--\`; their attribute name drops the dashes (\`--max-len\` → \`args.max_len\`).
      - \`type=int\` converts the string for you and reports an error if it isn't a number.
      - Put \`parse_args()\` near the top; everything after it can trust \`args\`.
    `,
  },
  example: {
    code: py`
import sys
import argparse

print("sys.argv is:", sys.argv)

parser = argparse.ArgumentParser(description="Estimate tokens for some text")
parser.add_argument("words", nargs="+")
parser.add_argument("--per-word", type=float, default=1.3)
args = parser.parse_args()

count = len(args.words)
print(f"{count} words ≈ {round(count * args.per_word)} tokens")
`,
    argv: ["Summarize", "this", "support", "ticket", "--per-word", "1.5"],
    walkthrough: md`
      The Arguments box holds \`Summarize this support ticket --per-word 1.5\`. \`sys.argv\` shows the raw list of
      strings. argparse collects the four words into \`args.words\` (a list), and converts \`"1.5"\` into the float
      \`1.5\` for \`args.per_word\`. Change the arguments and run again: no code edits needed.
    `,
  },
  reverseEngineering: {
    prompt: "Run the example, then answer.",
    questions: [
      { q: "Why is \"main.py\" the first item of sys.argv?", a: "sys.argv[0] is always the script name; the real arguments start at index 1." },
      { q: "What type is args.per_word, and who converted it?", a: "A float: argparse converted the string \"1.5\" because of type=float." },
      { q: "What happens if you remove --per-word 1.5 from the arguments?", a: "The default 1.3 is used." },
    ],
  },
  prediction: {
    code: py`
import sys
print(len(sys.argv))
print(sys.argv[1] + sys.argv[2])
`,
    argv: ["4", "2"],
    question: "The arguments are 4 2. What does this print?",
    choices: ["2\n6", "3\n42", "2\n42", "3\n6"],
    answer: 1,
    explanation: "sys.argv is [\"main.py\", \"4\", \"2\"] (3 items), and arguments are strings, so + joins them into \"42\".",
  },
  experiment: {
    instructions: md`Run this tool, then change the **Arguments** box (not the code) to explore how argparse behaves.`,
    code: py`
import argparse

parser = argparse.ArgumentParser(description="Repeat a word")
parser.add_argument("word")
parser.add_argument("--times", type=int, default=2)
parser.add_argument("--upper", action="store_true")
args = parser.parse_args()

word = args.word.upper() if args.upper else args.word
print(" ".join([word] * args.times))
`,
    argv: ["hello", "--times", "3"],
    tryThis: [
      "Add --upper to the arguments.",
      "Change the arguments to just --help. Where does the help text come from?",
      "Try --times many. What does argparse say?",
      "Clear the arguments completely and run. Why does it stop?",
    ],
  },
  exercise: {
    id: "command-line-ex",
    title: "A slug maker tool",
    instructions: md`
      Write a command-line tool with **argparse** that turns a title into a URL/file-name "slug":

      - positional \`words\`: one or more words (\`nargs="+"\`)
      - option \`--sep\` (default \`-\`): the separator
      - option \`--max\` (int, default \`0\`): if above 0, cut the slug to at most this many characters, then
        remove any separator left at the end

      Each word is lower-cased and keeps only letters and digits (\`ch.isalnum()\`); words that end up empty are
      dropped. Print the slug.

      | arguments | output |
      |---|---|
      | \`Hello World\` | \`hello-world\` |
      | \`Python for AI! --sep _\` | \`python_for_ai\` |
      | \`A long title here --max 8\` | \`a-long-t\` |
      | \`Big news --max 4\` | \`big\` |

      With no arguments at all, argparse should stop with its usage error (that's automatic with a required positional).
    `,
    starter: py`
import argparse

# 1. create the parser and add the arguments
# 2. build and print the slug
`,
    argv: ["Hello", "World"],
    tests: [
      { id: "basic", name: "Hello World → hello-world", code: py`check_equal(output_lines(run_program(argv=["Hello", "World"])), ["hello-world"])` },
      { id: "sep", name: "--sep changes the separator and punctuation is removed", code: py`check_equal(output_lines(run_program(argv=["Python", "for", "AI!", "--sep", "_"])), ["python_for_ai"])` },
      { id: "max", name: "--max cuts the slug and trims a trailing separator", code: py`
check_equal(output_lines(run_program(argv=["A", "long", "title", "here", "--max", "8"])), ["a-long-t"])
check_equal(output_lines(run_program(argv=["Big", "news", "--max", "4"])), ["big"])
` },
      { id: "empty-words", name: "Words with no letters or digits are dropped", code: py`check_equal(output_lines(run_program(argv=["Q&A", "!!!", "2026"])), ["qa-2026"])` },
      { id: "argparse", name: "Uses argparse and requires at least one word", code: py`
check("argparse" in source and "parse_args" in source, "Use argparse and call parser.parse_args().")
try:
    run_program(argv=[])
    stopped = False
except TestFailure as e:
    stopped = "SystemExit" in str(e)
check(stopped, "With no arguments the tool should stop with argparse's usage error (make words a required positional with nargs=\"+\").")
` },
    ],
    hints: [
      "Define the parser and three arguments, call parse_args(), then clean each word, join the non-empty ones with args.sep, and apply --max last.",
      "Clean a word with \"\".join(ch for ch in word.lower() if ch.isalnum()). For --max: if args.max > 0: slug = slug[:args.max].rstrip(args.sep).",
      "parser.add_argument(\"words\", nargs=\"+\"); parser.add_argument(\"--sep\", default=\"-\"); parser.add_argument(\"--max\", type=int, default=0).",
    ],
    solution: {
      code: py`
import argparse

parser = argparse.ArgumentParser(description="Make a slug from a title")
parser.add_argument("words", nargs="+", help="the title words")
parser.add_argument("--sep", default="-", help="separator between words")
parser.add_argument("--max", type=int, default=0, help="maximum length (0 = no limit)")
args = parser.parse_args()

cleaned = []
for word in args.words:
    part = "".join(ch for ch in word.lower() if ch.isalnum())
    if part:
        cleaned.append(part)

slug = args.sep.join(cleaned)
if args.max > 0:
    slug = slug[:args.max].rstrip(args.sep)
print(slug)
`,
      explanation: "argparse turns the arguments into args.words (a list), args.sep and args.max (already an int). Each word is cleaned, empty ones are skipped, and the length limit is applied last so a cut never leaves a dangling separator.",
    },
    concepts: ["command-line"],
  },
  drill: {
    id: "drill-argv-index",
    title: "The tool that crashes without arguments",
    errorType: "IndexError",
    scenario: "`python main.py NAME` should print `Hello, NAME!`. Run with no arguments, it should print `Usage: python main.py NAME` instead of crashing.",
    buggyCode: py`
import sys

name = sys.argv[1]
print(f"Hello, {name}!")
`,
    argv: [],
    tests: [
      { id: "name", name: "With a name it greets", code: py`check_equal(output_lines(run_program(argv=["Ada"])), ["Hello, Ada!"])` },
      { id: "usage", name: "Without a name it prints the usage line", code: py`check_equal(output_lines(run_program(argv=[])), ["Usage: python main.py NAME"])` },
    ],
    what: "IndexError: list index out of range. The code asked for a position in a list that doesn't exist.",
    why: "With no arguments, sys.argv is just [\"main.py\"], so index 1 doesn't exist. The code assumes the user always supplies a name.",
    where: "Line 3, sys.argv[1].",
    diagnose: "Print sys.argv to see the real list for this run, and ask what it looks like when the user forgets the argument.",
    fix: "Check len(sys.argv) < 2 first and print the usage line; otherwise greet. (Or switch to argparse, which does this for you.)",
    prevent: "Never assume command-line arguments exist; check them (or use argparse) and give a clear usage message.",
    hints: [
      "Run it with an empty Arguments box and read the error. Which list and which index?",
      "sys.argv always contains the script name at index 0. How long is it when there are no arguments?",
      "if len(sys.argv) < 2: print(\"Usage: python main.py NAME\") else: print(f\"Hello, {sys.argv[1]}!\")",
    ],
    solution: { code: py`
import sys

if len(sys.argv) < 2:
    print("Usage: python main.py NAME")
else:
    name = sys.argv[1]
    print(f"Hello, {name}!")
`, explanation: "Checking the length of sys.argv before indexing handles the missing argument and tells the user how to run the tool." },
    concepts: ["command-line", "indexing-slicing"],
  },
  explainBack: {
    prompt: "Explain what sys.argv contains when you run a script with arguments, and what argparse adds on top.",
    keyPoints: [
      "sys.argv is a list of strings: the script name, then each argument.",
      "Arguments are always text; numbers must be converted.",
      "argparse defines positional arguments, options and flags, converts types, applies defaults and generates usage/help.",
      "Missing required arguments produce a usage error instead of a crash.",
    ],
  },
  masteryCheck: [
    { id: "cl-q1", concept: "command-line", prompt: "You run python main.py data.csv 5. What is sys.argv[2]?", choices: ["5 (an int)", "\"5\" (a string)", "\"data.csv\"", "IndexError"], answer: 1, explanation: "Index 0 is main.py, 1 is data.csv, 2 is \"5\"; arguments are always strings." },
    { id: "cl-q2", concept: "command-line", prompt: "Which argparse definition creates an on/off flag?", choices: ["add_argument(\"--verbose\", type=bool)", "add_argument(\"--verbose\", action=\"store_true\")", "add_argument(\"verbose\")", "add_argument(\"--verbose\", nargs=\"+\")"], answer: 1, explanation: "store_true makes args.verbose True when the flag is present, False otherwise." },
    { id: "cl-q3", concept: "command-line", prompt: "What does argparse do if a required positional argument is missing?", choices: ["Uses None silently", "Prints a usage error and exits", "Raises IndexError", "Asks with input()"], answer: 1, explanation: "It prints usage information and exits with status 2." },
    { id: "cl-q4", concept: "command-line", prompt: "An option is defined as --max-len. How do you read it?", choices: ["args[\"max-len\"]", "args.max-len", "args.max_len", "args.maxlen"], answer: 2, explanation: "Dashes become underscores in the attribute name." },
  ],
};

export const dataTransformation: Lesson = {
  id: "data-transformation",
  stage: "world",
  order: 4,
  title: "Data transformation scripts",
  summary: "Read raw data, clean and reshape it, and write a tidy result: the extract → transform → write pattern.",
  minutes: 30,
  concepts: ["data-transformation"],
  prerequisites: ["command-line"],
  objective: "Write a small pipeline that reads CSV rows, cleans and converts fields, filters and aggregates, and writes JSON, with the transformation kept in pure, testable functions.",
  whyItMatters: md`
    Much of practical AI work is getting data into the right shape: turning a messy export into clean records,
    renaming fields, converting text to numbers, dropping rows you can't trust, and summarising. Doing it in a
    script (instead of by hand in a spreadsheet) makes it **repeatable**: next month's export takes one command.
  `,
  explanation: md`
    A transformation script usually has three steps:

    1. **Extract**: read the raw data (\`csv.DictReader\` gives one dict of **strings** per row).
    2. **Transform**: clean and reshape each row: strip spaces, fix capitalisation, convert \`"19.99"\` to
       \`19.99\`, rename keys, filter out rows that don't belong, then aggregate (totals, counts, groups).
    3. **Write** (load): save the result, e.g. with \`json.dump\`.

    Keep step 2 in **pure functions** (\`transform(rows) → records\`) that take data and return new data without
    reading or writing files. Pure functions are easy to test with a few hand-made rows, and the file handling
    stays in a thin \`main()\`.

    Two rules that prevent silent mistakes:

    - **Convert types explicitly.** CSV values are text: \`"10" < "9"\` is True for strings!
    - **Decide what happens to bad rows** (skip and count them, or stop) instead of letting them crash the
      script or quietly become zeros.
  `,
  syntax: {
    code: py`
import csv, json

def clean(row):
    return {"name": row["name"].strip().title(), "amount": float(row["amount"])}

with open("in.csv", newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

records = [clean(r) for r in rows]

with open("out.json", "w", encoding="utf-8") as f:
    json.dump(records, f, indent=2)
`,
    notes: md`
      - \`str.strip().title()\` tidies names; \`float()\`/\`int()\` convert numbers.
      - \`round(x, 2)\` keeps money readable (floats can't represent every decimal exactly).
      - \`dict.get(key, 0) + value\` is the classic pattern for totals per group.
    `,
  },
  example: {
    code: py`
import csv

with open("data/sales.csv", newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

print("raw first row:", rows[0])

totals = {}
skipped = 0
for row in rows:
    region = row["region"].strip().lower()
    try:
        units = int(row["units"])
    except ValueError:
        skipped += 1
        continue
    totals[region] = totals.get(region, 0) + units

print("units per region:", totals)
print("rows skipped:", skipped)
`,
    files: { "data/sales.csv": "region,units\nNorth,5\n north ,3\nSouth,x\nsouth,4\n" },
    walkthrough: md`
      The raw row shows every value is a string. Each row's region is normalised (\`" north "\` and \`"North"\` become
      the same key), units are converted to int, and a row that can't be converted is **counted and skipped**
      rather than crashing the script or being treated as 0. Totals are built with \`dict.get(key, 0) + units\`.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the example's data file and output.",
    questions: [
      { q: "Why are 'North' and ' north ' added together?", a: "The region is stripped and lower-cased before being used as the key, so both become \"north\"." },
      { q: "What would go wrong without int(row[\"units\"])?", a: "The values are strings, so + would join text (\"53\") or fail when added to the 0 start value." },
      { q: "Why count skipped rows instead of silently ignoring them?", a: "So you know data was dropped and can check whether the result is still trustworthy." },
    ],
  },
  prediction: {
    code: py`
amounts = ["9", "10", "2"]
print(max(amounts))
print(max(float(a) for a in amounts))
`,
    question: "What does this print?",
    choices: ["10\n10.0", "9\n10.0", "9\n10", "2\n10.0"],
    answer: 1,
    explanation: "Strings compare character by character, so \"9\" is the 'largest'. Converted to numbers, the max is 10.0.",
  },
  experiment: {
    instructions: md`Run this pipeline, then change the data file contents in the code and see how each step reacts.`,
    code: py`
import csv, io, json

raw = "email,plan\n ADA@EXAMPLE.COM ,pro\nalan@example.com,FREE\n,pro\n"

def transform(rows):
    out = []
    for row in rows:
        email = row["email"].strip().lower()
        if not email:
            continue
        out.append({"email": email, "plan": row["plan"].strip().lower()})
    return out

rows = list(csv.DictReader(io.StringIO(raw)))
print(json.dumps(transform(rows), indent=2))
`,
    tryThis: [
      "Add a row with a plan of ' Pro ' and check it's cleaned.",
      "Count how many rows were dropped and print it.",
      "Add a summary: how many users are on each plan?",
    ],
  },
  exercise: {
    id: "data-transformation-ex",
    title: "Orders CSV → clean JSON",
    instructions: md`
      \`data/orders.csv\` has the columns \`order_id, customer, amount, status\`. Write:

      1. \`transform(rows)\`: takes the list of row dicts (all strings) and returns a list of clean records
         \`{"id": int, "customer": str, "amount": float}\`, **only** for rows whose status (ignoring spaces and
         case) is \`paid\`. Customer names are stripped and title-cased; amounts are rounded to 2 decimals. Rows
         whose amount isn't a number are skipped.
      2. \`summarize(records)\`: returns \`{customer: total_amount}\` with totals rounded to 2 decimals, with
         customers in alphabetical order.
      3. \`main(src, dst)\`: reads the CSV at \`src\`, writes \`{"orders": records, "totals": totals}\` as JSON to
         \`dst\`, and returns the number of orders written.
    `,
    starter: py`
import csv
import json

def transform(rows):
    pass

def summarize(records):
    pass

def main(src, dst):
    pass

print(main("data/orders.csv", "data/clean.json"))
`,
    files: {
      "data/orders.csv": "order_id,customer,amount,status\n1, ada lovelace ,19.99,paid\n2,Alan Turing,5,PENDING\n3,ada lovelace,10.01, Paid\n4,grace hopper,abc,paid\n5,Grace Hopper,7.5,paid\n",
    },
    tests: [
      { id: "transform", name: "transform keeps paid rows and cleans them", code: py`
rows = [
    {"order_id": "1", "customer": " ada lovelace ", "amount": "19.99", "status": "paid"},
    {"order_id": "2", "customer": "Alan Turing", "amount": "5", "status": "PENDING"},
    {"order_id": "3", "customer": "ada lovelace", "amount": "10.01", "status": " Paid"},
]
check_equal(call("transform", rows), [
    {"id": 1, "customer": "Ada Lovelace", "amount": 19.99},
    {"id": 3, "customer": "Ada Lovelace", "amount": 10.01},
])
` },
      { id: "bad-amount", name: "Rows with a non-numeric amount are skipped", code: py`
rows = [{"order_id": "4", "customer": "grace", "amount": "abc", "status": "paid"}, {"order_id": "5", "customer": "grace", "amount": "7.25", "status": "paid"}]
check_equal(call("transform", rows), [{"id": 5, "customer": "Grace", "amount": 7.25}])
` },
      { id: "summarize", name: "summarize totals per customer, alphabetically", code: py`
records = [{"id": 1, "customer": "Zed", "amount": 1.1}, {"id": 2, "customer": "Ada", "amount": 2.2}, {"id": 3, "customer": "Zed", "amount": 2.2}]
result = call("summarize", records)
check_equal(result, {"Ada": 2.2, "Zed": 3.3})
check_equal(list(result), ["Ada", "Zed"], "Customers should be in alphabetical order.")
check_equal(call("summarize", []), {})
` },
      { id: "main", name: "main writes the JSON file and returns the count", code: py`
import json
check_equal(call("main", "data/orders.csv", "data/clean.json"), 3)
data = json.loads(read_file("data/clean.json"))
check_equal(data["orders"], [
    {"id": 1, "customer": "Ada Lovelace", "amount": 19.99},
    {"id": 3, "customer": "Ada Lovelace", "amount": 10.01},
    {"id": 5, "customer": "Grace Hopper", "amount": 7.5},
])
check_equal(data["totals"], {"Ada Lovelace": 30.0, "Grace Hopper": 7.5})
` },
    ],
    hints: [
      "Build it in three pieces: transform works on a list of dicts (no files), summarize works on the clean records, and main only reads, calls the two functions, and writes.",
      "In transform: skip unless row[\"status\"].strip().lower() == \"paid\"; convert with try: amount = round(float(row[\"amount\"]), 2) except ValueError: continue. In summarize, add up per customer, then rebuild the dict with sorted(totals).",
      "main: with open(src, newline=\"\", encoding=\"utf-8\") as f: rows = list(csv.DictReader(f)); records = transform(rows); then json.dump({\"orders\": records, \"totals\": summarize(records)}, out_file, indent=2) and return len(records).",
    ],
    solution: {
      code: py`
import csv
import json

def transform(rows):
    records = []
    for row in rows:
        if row["status"].strip().lower() != "paid":
            continue
        try:
            amount = round(float(row["amount"]), 2)
        except ValueError:
            continue
        records.append({
            "id": int(row["order_id"]),
            "customer": row["customer"].strip().title(),
            "amount": amount,
        })
    return records

def summarize(records):
    totals = {}
    for rec in records:
        totals[rec["customer"]] = totals.get(rec["customer"], 0) + rec["amount"]
    return {name: round(totals[name], 2) for name in sorted(totals)}

def main(src, dst):
    with open(src, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    records = transform(rows)
    with open(dst, "w", encoding="utf-8") as f:
        json.dump({"orders": records, "totals": summarize(records)}, f, indent=2)
    return len(records)

print(main("data/orders.csv", "data/clean.json"))
`,
      explanation: "transform and summarize are pure functions, so they're tested with small hand-made rows; main is a thin layer that reads, calls them, and writes. Types are converted explicitly, unpaid and unparseable rows are filtered out on purpose, and totals are rounded after adding to avoid float noise.",
    },
    concepts: ["data-transformation", "csv", "json"],
  },
  drill: {
    id: "drill-sort-as-text",
    title: "The top orders that weren't",
    errorType: "IncorrectDataHandling",
    scenario: "top_orders(rows, n) should return the order ids of the n largest orders by amount. The rows come straight from csv.DictReader, so every value is a string. It runs, but picks the wrong orders.",
    buggyCode: py`
def top_orders(rows, n):
    ranked = sorted(rows, key=lambda row: row["amount"], reverse=True)
    return [row["id"] for row in ranked[:n]]

rows = [{"id": "a", "amount": "9.50"}, {"id": "b", "amount": "120.00"}, {"id": "c", "amount": "35.10"}]
print(top_orders(rows, 2))
`,
    tests: [
      { id: "top2", name: "Picks the two largest amounts", code: py`check_equal(call("top_orders", [{"id": "a", "amount": "9.50"}, {"id": "b", "amount": "120.00"}, {"id": "c", "amount": "35.10"}], 2), ["b", "c"])` },
      { id: "top1", name: "Compares numbers, not text", code: py`check_equal(call("top_orders", [{"id": "x", "amount": "5"}, {"id": "y", "amount": "40"}], 1), ["y"])` },
    ],
    what: "Incorrect data handling: numbers stored as text are compared as text, so the order is alphabetical, not numeric.",
    why: "Strings are compared character by character: \"9.50\" > \"35.10\" > \"120.00\" because '9' > '3' > '1'. The data was never converted from CSV text to numbers.",
    where: "Line 2: the sort key uses row[\"amount\"] (a string).",
    diagnose: "Print the sorted amounts. Does the order match what you'd expect for numbers? Check type(row[\"amount\"]).",
    fix: "Convert inside the key: key=lambda row: float(row[\"amount\"]).",
    prevent: "Convert CSV/JSON text values to numbers as soon as you read them (or in the key), and test with values of different lengths like 9 and 120.",
    hints: [
      "It runs, so the problem is the data. What type is row[\"amount\"]?",
      "How does Python compare \"9.50\" and \"120.00\" as strings?",
      "Change the sort key to float(row[\"amount\"]).",
    ],
    solution: { code: py`
def top_orders(rows, n):
    ranked = sorted(rows, key=lambda row: float(row["amount"]), reverse=True)
    return [row["id"] for row in ranked[:n]]

rows = [{"id": "a", "amount": "9.50"}, {"id": "b", "amount": "120.00"}, {"id": "c", "amount": "35.10"}]
print(top_orders(rows, 2))
`, explanation: "Converting the amount to a float in the sort key makes the comparison numeric, so 120.00 ranks first." },
    concepts: ["data-transformation", "csv"],
  },
  explainBack: {
    prompt: "Describe the steps of a data transformation script and two mistakes that silently corrupt the result.",
    keyPoints: [
      "Extract (read), transform (clean, convert, filter, aggregate), write.",
      "Keep transformations in pure functions that are easy to test; keep file I/O in main.",
      "CSV values are strings: convert types before comparing or adding.",
      "Decide explicitly what happens to bad rows instead of crashing or treating them as zero.",
    ],
  },
  masteryCheck: [
    { id: "dt-q1", concept: "data-transformation", prompt: "What does max([\"9\", \"10\"]) return?", choices: ["\"10\"", "\"9\"", "10", "An error"], answer: 1, explanation: "Strings compare character by character, and \"9\" > \"1\"." },
    { id: "dt-q2", concept: "data-transformation", prompt: "Why keep transform(rows) free of file reading and writing?", choices: ["It's required by csv", "It's easier to test with small hand-made data", "Files are slow", "JSON needs it"], answer: 1, explanation: "Pure functions can be tested directly; file handling stays in a thin main()." },
    { id: "dt-q3", concept: "data-transformation", prompt: "Which pattern builds totals per group?", choices: ["totals[key] = value", "totals[key] += value (always)", "totals[key] = totals.get(key, 0) + value", "totals.append(value)"], answer: 2, explanation: "get(key, 0) supplies 0 the first time a key is seen." },
    { id: "dt-q4", concept: "data-transformation", prompt: "A row's amount is \"abc\". What's the most sensible default behaviour for a report script?", choices: ["Treat it as 0", "Skip it and count/report the skipped rows", "Crash the whole script silently", "Replace it with the average"], answer: 1, explanation: "Skip and report so the result stays honest and you know data was dropped." },
  ],
};

export const aiDatasets: Lesson = {
  id: "ai-datasets",
  stage: "ai",
  order: 5,
  title: "Prompt/output datasets and comparing outputs",
  summary: "Store prompts and model outputs as a dataset, score outputs with simple rules, and compare two prompt versions fairly.",
  minutes: 30,
  concepts: ["ai-datasets"],
  prerequisites: ["evaluating-ai"],
  objective: "Load a JSONL dataset of prompts and outputs, write a simple rule-based scoring function, and compare two prompt versions with totals and win/tie counts.",
  whyItMatters: md`
    "Is the new prompt better?" is a question you'll ask constantly. Eyeballing two or three answers is
    misleading. Instead, keep a small **dataset** of inputs with the outputs each prompt version produced, score
    every output the same way, and compare. Not every task has one correct label (summaries, replies, extraction),
    so a **simple rubric** (required facts present, length limit respected, valid format) is often the practical
    first step.
  `,
  explanation: md`
    **JSONL** (JSON Lines) is the usual format for AI datasets: one JSON object per line. Load it by reading the
    file line by line, skipping blank lines, and calling \`json.loads\` on each.

    A **prompt/output dataset** row might look like:
    \`{"id": 1, "input": "...", "keywords": ["refund", "30 days"], "A": "output from prompt A", "B": "output from prompt B"}\`

    A **simple scoring function** turns an output into a number using transparent rules, for example:

    - +1 for each required keyword present (case-insensitive: compare \`.lower()\` versions)
    - −1 if the output is longer than a word limit
    - never below 0

    To **compare outputs**, score both versions on every row, then report **totals** and **wins / losses / ties**
    per row. Wins show *how often* one version is better; totals show *by how much*. Look at the rows where the
    versions disagree: that's where you learn what to change.

    Keep it honest: rule-based scores are rough, small datasets are noisy, and a scorer can be gamed (an output
    that lists keywords scores well without being useful). Read some outputs yourself.
  `,
  syntax: {
    code: py`
import json

rows = []
for line in open("data/eval.jsonl", encoding="utf-8"):
    if line.strip():
        rows.append(json.loads(line))

def score(output, keywords):
    text = output.lower()
    return sum(1 for kw in keywords if kw.lower() in text)
`,
    notes: md`
      - Blank lines in JSONL are common; skip them before \`json.loads\`.
      - Lower-case both sides for case-insensitive matching.
      - \`len(text.split())\` is a quick word count.
    `,
  },
  example: {
    code: py`
import json

def load_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                rows.append(json.loads(line))
    return rows

def score(output, keywords):
    text = output.lower()
    return sum(1 for kw in keywords if kw.lower() in text)

rows = load_jsonl("data/replies.jsonl")
for row in rows:
    a = score(row["A"], row["keywords"])
    b = score(row["B"], row["keywords"])
    winner = "A" if a > b else "B" if b > a else "tie"
    print(f"row {row['id']}: A={a} B={b} -> {winner}")
`,
    files: {
      "data/replies.jsonl": '{"id": 1, "keywords": ["sorry", "refund"], "A": "Sorry! A refund is on its way.", "B": "We have processed your request."}\n\n{"id": 2, "keywords": ["tracking"], "A": "It ships soon.", "B": "Here is your tracking link."}\n{"id": 3, "keywords": ["password"], "A": "Reset your password in Settings.", "B": "Go to Settings to change the password."}\n',
    },
    walkthrough: md`
      \`load_jsonl\` reads one JSON object per non-blank line. For each row both outputs are scored with the same
      rule (keywords found, case-insensitive), and the row's winner is printed. Row 3 is a tie: both outputs
      mention the password. A per-row view shows *where* each prompt does better.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the dataset and output.",
    questions: [
      { q: "Why does \"Sorry!\" count for the keyword \"sorry\"?", a: "Both the output and keyword are lower-cased, and \"sorry\" is a substring of \"sorry!\"." },
      { q: "What would happen without the if line.strip() check?", a: "json.loads(\"\\n\") on the blank line would raise JSONDecodeError." },
      { q: "Why print per-row winners instead of only a total?", a: "Totals hide where versions differ; per-row results show which inputs each prompt handles better." },
    ],
  },
  prediction: {
    code: py`
keywords = ["Refund", "30 days"]
output = "refunds are possible within 30 Days"
print(sum(1 for kw in keywords if kw in output))
print(sum(1 for kw in keywords if kw.lower() in output.lower()))
`,
    question: "What does this print?",
    choices: ["2\n2", "0\n2", "1\n2", "0\n1"],
    answer: 1,
    explanation: "Case-sensitive: \"Refund\" isn't in the text (it has \"refund\") and \"30 days\" isn't (it has \"30 Days\"), so 0. Lower-casing both sides finds both: 2.",
  },
  experiment: {
    instructions: md`Run the comparison, then tweak the scoring rule and see how the "winner" changes. That's why rubrics must be chosen deliberately.`,
    code: py`
outputs = {
    "A": "Refunds within 30 days. Contact support.",
    "B": "Refund refund refund 30 days 30 days!!!",
}
keywords = ["refund", "30 days", "support"]

def score(text, max_words=10):
    t = text.lower()
    points = sum(1 for kw in keywords if kw in t)
    if len(t.split()) > max_words:
        points -= 1
    return max(points, 0)

for version, text in outputs.items():
    print(version, score(text))
`,
    tryThis: [
      "Lower max_words to 5. Which version wins now?",
      "Change the rule to count every occurrence (text.count(kw)). Why does B suddenly look great, and is it actually better?",
      "Add a rule: −1 if the output contains '!!!'.",
    ],
  },
  exercise: {
    id: "ai-datasets-ex",
    title: "Compare two prompt versions",
    instructions: md`
      \`data/eval.jsonl\` holds one row per input, with \`keywords\` and the outputs of prompt versions \`"A"\` and \`"B"\`. Write:

      1. \`load_jsonl(path)\`: returns the list of row dicts, skipping blank lines.
      2. \`score_output(output, keywords, max_words)\`: +1 for each keyword found (case-insensitive), −1 if the
         output has more than \`max_words\` words (\`len(output.split())\`), never below 0.
      3. \`compare(rows, max_words)\`: returns
         \`{"A": total_A, "B": total_B, "wins": {"A": n, "B": n, "tie": n}}\`, where each row is won by the version with the higher score.

      Then print \`compare(load_jsonl("data/eval.jsonl"), 12)\`.
    `,
    starter: py`
import json

def load_jsonl(path):
    pass

def score_output(output, keywords, max_words):
    pass

def compare(rows, max_words):
    pass

print(compare(load_jsonl("data/eval.jsonl"), 12))
`,
    files: {
      "data/eval.jsonl": [
        '{"id": 1, "keywords": ["refund", "30 days"], "A": "Refunds are available within 30 days.", "B": "You can get your money back."}',
        '{"id": 2, "keywords": ["free", "shipping"], "A": "Shipping is free over $50.", "B": "Free shipping on orders over $50, delivered in 3-5 business days with tracking and insurance included always."}',
        "",
        '{"id": 3, "keywords": ["9am", "5pm"], "A": "Support is open on weekdays.", "B": "Support runs 9am to 5pm."}',
        '{"id": 4, "keywords": ["password"], "A": "Reset your password in Settings.", "B": "Go to Settings to reset the password."}',
        "",
      ].join("\n"),
    },
    tests: [
      { id: "load", name: "load_jsonl reads 4 rows and skips blank lines", code: py`
rows = call("load_jsonl", "data/eval.jsonl")
check_equal(len(rows), 4)
check_equal([r["id"] for r in rows], [1, 2, 3, 4])
` },
      { id: "score", name: "score_output counts keywords case-insensitively", code: py`
check_equal(call("score_output", "Refunds within 30 DAYS", ["refund", "30 days"], 10), 2)
check_equal(call("score_output", "Nothing relevant", ["refund"], 10), 0)
` },
      { id: "length", name: "score_output applies the length penalty but never goes below 0", code: py`
check_equal(call("score_output", "refund " + "word " * 12, ["refund"], 10), 0)
check_equal(call("score_output", "refund 30 days " + "word " * 12, ["refund", "30 days"], 10), 1)
check_equal(call("score_output", "one two three four five six", [], 5), 0)
` },
      { id: "compare", name: "compare totals scores and counts wins and ties", code: py`
rows = [
    {"keywords": ["a"], "A": "a", "B": "b"},
    {"keywords": ["b"], "A": "x", "B": "b"},
    {"keywords": ["c"], "A": "c", "B": "c"},
]
check_equal(call("compare", rows, 10), {"A": 2, "B": 2, "wins": {"A": 1, "B": 1, "tie": 1}})
check_equal(call("compare", [], 10), {"A": 0, "B": 0, "wins": {"A": 0, "B": 0, "tie": 0}})
` },
      { id: "dataset", name: "Correct result on data/eval.jsonl", code: py`check_equal(call("compare", call("load_jsonl", "data/eval.jsonl"), 12), {"A": 5, "B": 4, "wins": {"A": 2, "B": 1, "tie": 1}})` },
    ],
    hints: [
      "Three small functions: read lines into dicts; score one output; loop over rows scoring A and B, adding to totals and to the right win counter.",
      "score_output: text = output.lower(); points = number of keywords whose .lower() is in text; subtract 1 if len(output.split()) > max_words; return max(points, 0). Make sure compare returns after the loop, not inside it.",
      "In compare: result = {\"A\": 0, \"B\": 0, \"wins\": {\"A\": 0, \"B\": 0, \"tie\": 0}}; for each row compute a and b, add them, then winner = \"A\" if a > b else \"B\" if b > a else \"tie\"; result[\"wins\"][winner] += 1.",
    ],
    solution: {
      code: py`
import json

def load_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                rows.append(json.loads(line))
    return rows

def score_output(output, keywords, max_words):
    text = output.lower()
    points = sum(1 for kw in keywords if kw.lower() in text)
    if len(output.split()) > max_words:
        points -= 1
    return max(points, 0)

def compare(rows, max_words):
    result = {"A": 0, "B": 0, "wins": {"A": 0, "B": 0, "tie": 0}}
    for row in rows:
        a = score_output(row["A"], row["keywords"], max_words)
        b = score_output(row["B"], row["keywords"], max_words)
        result["A"] += a
        result["B"] += b
        winner = "A" if a > b else "B" if b > a else "tie"
        result["wins"][winner] += 1
    return result

print(compare(load_jsonl("data/eval.jsonl"), 12))
`,
      explanation: "Every output is scored by the same transparent rule, so the comparison is fair. Totals show how much better a version is overall; win/tie counts show how often. On this dataset A wins 2 rows, B wins 1 (the long B answer on row 2 lost a point for length), and row 4 is a tie.",
    },
    concepts: ["ai-datasets"],
  },
  drill: {
    id: "drill-compare-early-return",
    title: "Only the first row counted",
    errorType: "WrongReturn",
    scenario: "count_wins(rows) should return how many rows version A won (score_a > score_b) across the whole dataset. It always seems to return 0 or 1.",
    buggyCode: py`
def count_wins(rows):
    wins = 0
    for row in rows:
        if row["score_a"] > row["score_b"]:
            wins += 1
        return wins

rows = [{"score_a": 1, "score_b": 2}, {"score_a": 3, "score_b": 1}, {"score_a": 2, "score_b": 0}]
print(count_wins(rows))
`,
    tests: [
      { id: "all", name: "Counts wins across all rows", code: py`check_equal(call("count_wins", [{"score_a": 1, "score_b": 2}, {"score_a": 3, "score_b": 1}, {"score_a": 2, "score_b": 0}]), 2)` },
      { id: "empty", name: "Empty dataset → 0", code: py`check_equal(call("count_wins", []), 0)` },
    ],
    what: "Wrong return: the function returns a value too early (or returns the wrong thing), so part of the work never happens.",
    why: "return wins is indented inside the for loop, so the function exits after the first row. With an empty list the loop never runs and the function returns None.",
    where: "Line 6: the return statement's indentation.",
    diagnose: "Add print(row) inside the loop: how many rows are printed before the function returns?",
    fix: "Dedent return wins so it runs after the loop has finished.",
    prevent: "After writing a loop that accumulates a result, check the return is at the function's indentation level, not the loop's. Test with a dataset where the answer depends on later rows.",
    hints: [
      "How many times does the loop body run before the function returns?",
      "Look at the indentation of the return line. Which block is it part of?",
      "Move return wins four spaces left so it lines up with for.",
    ],
    solution: { code: py`
def count_wins(rows):
    wins = 0
    for row in rows:
        if row["score_a"] > row["score_b"]:
            wins += 1
    return wins

rows = [{"score_a": 1, "score_b": 2}, {"score_a": 3, "score_b": 1}, {"score_a": 2, "score_b": 0}]
print(count_wins(rows))
`, explanation: "With return after the loop, every row is checked before the total is returned, and an empty dataset returns 0." },
    concepts: ["ai-datasets", "for-loops"],
  },
  explainBack: {
    prompt: "Explain how you would decide whether prompt B is better than prompt A using a dataset, and the limits of rule-based scoring.",
    keyPoints: [
      "Store inputs with each version's outputs in a dataset (e.g. JSONL, one object per line).",
      "Score every output with the same transparent rules (keywords, length, format).",
      "Compare totals and per-row wins/ties, and inspect rows where versions disagree.",
      "Rule-based scores are rough and can be gamed; small datasets are noisy, so read outputs too.",
    ],
  },
  masteryCheck: [
    { id: "ad-q1", concept: "ai-datasets", prompt: "What is JSONL?", choices: ["JSON with comments", "One JSON object per line", "A zipped JSON file", "JSON that only holds lists"], answer: 1, explanation: "JSON Lines stores one record per line, which is easy to append to and stream." },
    { id: "ad-q2", concept: "ai-datasets", prompt: "Prompt A wins 6 rows, B wins 3, 1 tie; but B's total score is higher. What should you do?", choices: ["Pick A, wins are all that matter", "Pick B, totals are all that matter", "Look at the rows: B may win big on a few while A wins narrowly on many", "Average the two numbers"], answer: 2, explanation: "Wins show how often, totals show how much; inspect the disagreements before deciding." },
    { id: "ad-q3", concept: "ai-datasets", prompt: "Why lower-case both the keyword and the output before checking?", choices: ["It's faster", "So 'Refund' and 'refund' match", "JSON requires it", "To shorten the text"], answer: 1, explanation: "Case-insensitive matching avoids missing keywords because of capitalisation." },
    { id: "ad-q4", concept: "ai-datasets", prompt: "An output lists every keyword but doesn't answer the question. What does this show?", choices: ["The scorer is perfect", "Rule-based scores can be gamed; also read outputs", "Keywords should be removed", "JSONL is the wrong format"], answer: 1, explanation: "Simple rubrics are useful but rough; human spot-checks remain important." },
  ],
};
