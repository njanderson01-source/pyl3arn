import { md, py, type Lesson } from "../schema";

const REVIEWS_CSV = `id,product,rating,review
1,keyboard,5,Love it. Works perfectly
2,mouse,2,Stopped working after a week
3,keyboard,4,Great feel but loud
4,monitor,5,Amazing colours
5,mouse,3,It's fine
`;

export const exceptions: Lesson = {
  id: "exceptions",
  stage: "data",
  order: 1,
  title: "Handling errors with try/except",
  summary: "Catch expected failures, raise your own errors, and keep programs running on bad data.",
  minutes: 30,
  concepts: ["exceptions", "reading-errors"],
  prerequisites: ["modules"],
  objective: "Use try/except/else/finally to handle specific exceptions, raise ValueError for bad input, and avoid hiding bugs.",
  whyItMatters: md`
    Real data is messy and real APIs fail. A batch job processing 1,000 model replies shouldn't crash on reply
    #417 because it isn't valid JSON. Exception handling lets you decide what happens: skip, retry, use a
    default, or stop with a clear message.
  `,
  explanation: md`
    ~~~python
    try:
        value = int(text)          # code that might fail
    except ValueError:
        value = 0                  # runs only if that error happens
    else:
        print("parsed fine")       # runs only if no error happened
    finally:
        print("always runs")       # cleanup, error or not
    ~~~

    - Catch **specific** exceptions (\`ValueError\`, \`KeyError\`, \`ZeroDivisionError\`...). A bare
      \`except:\` or \`except Exception:\` also swallows real bugs like typos.
    - Keep the \`try\` block small, so you know which line you're protecting.
    - \`except ValueError as e:\` gives you the error object; \`str(e)\` is the message.
    - **Raise** your own errors for invalid input: \`raise ValueError("temperature must be between 0 and 2")\`.
      A clear error early beats a wrong result later.

    Reading a traceback remains your superpower: the last line says *what* went wrong; the lines above say
    *where*, from the outermost call to the innermost.
  `,
  syntax: {
    code: py`
def parse_score(text):
    try:
        score = float(text)
    except ValueError:
        return None
    if not 0 <= score <= 1:
        raise ValueError(f"score out of range: {score}")
    return score

print(parse_score("0.8"), parse_score("high"))
`,
    notes: md`
      - You can catch several types: \`except (ValueError, KeyError):\`.
      - Don't use exceptions for normal control flow when a simple \`if\` works.
    `,
  },
  example: {
    code: py`
raw_scores = ["0.91", "0.75", "n/a", "", "1.4", "0.62"]

valid = []
problems = []
for i, text in enumerate(raw_scores):
    try:
        score = float(text)
        if not 0 <= score <= 1:
            raise ValueError(f"{score} is outside 0-1")
    except ValueError as e:
        problems.append(f"row {i}: {e}")
    else:
        valid.append(score)

print("Valid:", valid)
print("Problems:")
for p in problems:
    print("  -", p)
print(f"Average of valid scores: {sum(valid) / len(valid):.2f}")
`,
    walkthrough: md`
      Each row is parsed inside \`try\`. Non-numbers raise \`ValueError\` from \`float()\`; out-of-range numbers
      raise our own \`ValueError\`. Both are recorded with their row number instead of crashing. The \`else\`
      block runs only for good rows. The batch completes and reports its problems, which is exactly what you
      want in a data pipeline.
    `,
  },
  reverseEngineering: {
    prompt: "Match each problem row to the error that caused it.",
    questions: [
      { q: "Which two different sources of ValueError appear in the problems list?", a: "float() failing on 'n/a' and '' (invalid literal / could not convert), and our own raise for 1.4." },
      { q: "Why is valid.append in the else block rather than inside try?", a: "So the try only protects the risky lines, and appending happens only when no error occurred." },
      { q: "What would happen without try/except?", a: "The program would crash at row 2 ('n/a') and never process the rest." },
    ],
  },
  prediction: {
    code: py`
try:
    print("A")
    x = 1 / 0
    print("B")
except ZeroDivisionError:
    print("C")
finally:
    print("D")
`,
    question: "What does this print?",
    choices: ["A\nB\nC\nD", "A\nC\nD", "A\nC", "C\nD"],
    answer: 1,
    explanation: "A prints, then 1/0 raises; B is skipped; the except prints C; finally always prints D.",
  },
  experiment: {
    instructions: "Try different inputs and handlers.",
    code: py`
config = {"retries": "3", "timeout": "fast"}

for key in ["retries", "timeout", "model"]:
    try:
        value = int(config[key])
        print(key, "=", value)
    except ValueError:
        print(key, "is not a number:", config[key])
    except KeyError:
        print(key, "is missing")
`,
    tryThis: [
      "Remove the except KeyError block. What happens for 'model'?",
      "Replace both handlers with a bare except:. What information do you lose?",
      "Raise your own ValueError if retries is more than 5.",
      "Add a finally block that prints 'checked <key>'.",
    ],
  },
  exercise: {
    id: "exceptions-ex",
    title: "Safe temperature parser",
    instructions: md`
      Write \`parse_temperature(text)\` for an AI settings form:

      - convert \`text\` to a float (surrounding spaces allowed)
      - if it can't be converted, **raise** \`ValueError("temperature must be a number")\`
      - if it's not between 0 and 2 (inclusive), **raise** \`ValueError("temperature must be between 0 and 2")\`
      - otherwise return the float

      Then write \`safe_temperature(text, default=0.7)\` that calls \`parse_temperature\` and returns the default
      if a \`ValueError\` happens.
    `,
    starter: py`
def parse_temperature(text):
    pass

def safe_temperature(text, default=0.7):
    pass

print(parse_temperature(" 0.3 "))
print(safe_temperature("hot"))
`,
    tests: [
      { id: "ok", name: "parse_temperature(' 0.3 ') → 0.3", code: py`check_equal(call("parse_temperature", " 0.3 "), 0.3)` },
      { id: "nan", name: "Non-number raises ValueError with the right message", code: py`
fn = get_function("parse_temperature")
try:
    fn("hot")
except ValueError as e:
    check_equal(str(e), "temperature must be a number")
else:
    check(False, "parse_temperature('hot') should raise ValueError")
` },
      { id: "range", name: "Out of range raises ValueError", code: py`
fn = get_function("parse_temperature")
for bad in ("2.5", "-0.1"):
    try:
        fn(bad)
    except ValueError as e:
        check_equal(str(e), "temperature must be between 0 and 2")
    else:
        check(False, f"parse_temperature({bad!r}) should raise ValueError")
check_equal(fn("2"), 2.0, "2 is allowed (inclusive).")
` },
      { id: "safe", name: "safe_temperature falls back to the default", code: py`check_equal([call("safe_temperature", "hot"), call("safe_temperature", "9", default=1.0), call("safe_temperature", "1.5")], [0.7, 1.0, 1.5])` },
    ],
    hints: [
      "parse_temperature needs a try around the conversion, and an if for the range. safe_temperature needs a try around the call.",
      "Inside except ValueError: raise ValueError(\"temperature must be a number\"). Use 0 <= t <= 2 for the range check.",
      "def safe_temperature(text, default=0.7):\n    try:\n        return parse_temperature(text)\n    except ValueError:\n        return default",
    ],
    solution: {
      code: py`
def parse_temperature(text):
    try:
        t = float(text)
    except ValueError:
        raise ValueError("temperature must be a number")
    if not 0 <= t <= 2:
        raise ValueError("temperature must be between 0 and 2")
    return t

def safe_temperature(text, default=0.7):
    try:
        return parse_temperature(text)
    except ValueError:
        return default

print(parse_temperature(" 0.3 "))
print(safe_temperature("hot"))
`,
      explanation: "parse_temperature is strict and raises clear errors; safe_temperature decides the policy (use a default). Separating 'detect' from 'handle' is a common, clean pattern.",
    },
    concepts: ["exceptions"],
  },
  drill: {
    id: "drill-wrong-except",
    title: "Caught the wrong thing",
    errorType: "ValueError",
    scenario: "parse_ages(items) should convert each item to an int, skipping any that aren't whole numbers, and return the list of ages.",
    buggyCode: py`
def parse_ages(items):
    ages = []
    for item in items:
        try:
            ages.append(int(item))
        except TypeError:
            pass
    return ages

print(parse_ages(["34", "unknown", "28"]))
`,
    tests: [
      { id: "skip", name: "Skips 'unknown'", code: py`check_equal(call("parse_ages", ["34", "unknown", "28"]), [34, 28])` },
      { id: "all-good", name: "Converts all valid items", code: py`check_equal(call("parse_ages", ["1", "2"]), [1, 2])` },
    ],
    what: "ValueError: invalid literal for int() with base 10: 'unknown', even though there's a try/except.",
    why: "The except catches TypeError, but int('unknown') raises ValueError. An except clause only catches the types it names.",
    where: "Line 5 raises; line 6 names the wrong exception type.",
    diagnose: "Look at the last line of the traceback for the actual exception type, then compare it with what your except catches.",
    fix: "Catch ValueError: except ValueError:.",
    prevent: "Run the risky line once with bad input to see which exception it raises, then catch exactly that.",
    hints: [
      "Which exception type does the traceback show? Which type does the except catch?",
      "int() raises ValueError for text that isn't a whole number.",
      "Change except TypeError: to except ValueError:.",
    ],
    solution: {
      code: py`
def parse_ages(items):
    ages = []
    for item in items:
        try:
            ages.append(int(item))
        except ValueError:
            pass
    return ages

print(parse_ages(["34", "unknown", "28"]))
`,
      explanation: "Now the handler matches the exception int() actually raises, so bad items are skipped.",
    },
    concepts: ["exceptions", "reading-errors"],
  },
  explainBack: {
    prompt: "Why is catching a specific exception better than a bare except? When should your own code raise an error?",
    keyPoints: [
      "Specific excepts handle expected problems without hiding unrelated bugs.",
      "Bare excepts can swallow typos and logic errors.",
      "Raise a clear exception when input is invalid, instead of returning a wrong result.",
    ],
  },
  masteryCheck: [
    { id: "ex-q1", concept: "exceptions", prompt: "When does an else block after try/except run?", choices: ["Always", "Only if an exception happened", "Only if no exception happened", "Never"], answer: 2, explanation: "else runs when the try block finished without raising." },
    { id: "ex-q2", concept: "exceptions", prompt: "What does {}[\"x\"] raise?", choices: ["ValueError", "KeyError", "IndexError", "TypeError"], answer: 1, explanation: "Missing dictionary keys raise KeyError." },
    { id: "ex-q3", concept: "reading-errors", prompt: "In a multi-line traceback, which frame is the line that actually raised?", choices: ["The first one listed", "The last one listed (just above the error message)", "The middle one", "It isn't shown"], answer: 1, explanation: "Frames go from outermost call to innermost; the last is where it happened." },
  ],
};

export const filesPaths: Lesson = {
  id: "files-paths",
  stage: "data",
  order: 2,
  title: "Files and paths",
  summary: "Read and write text files safely with with-open and pathlib.",
  minutes: 25,
  concepts: ["files-paths"],
  prerequisites: ["exceptions"],
  objective: "Read files whole or line by line, write and append files, and work with paths using pathlib.",
  whyItMatters: md`
    Datasets, prompt libraries, logs, and model outputs live in files. Automating anything means reading
    inputs from files and saving results to files.
  `,
  explanation: md`
    **This sandbox** gives every run a fresh, private, in-memory folder. Lesson files (like \`notes.txt\`)
    are placed there for you; anything you write disappears after the run. Nothing touches your real device.

    ~~~python
    with open("notes.txt", encoding="utf-8") as f:   # "r" (read) is the default mode
        text = f.read()              # whole file as one string

    with open("notes.txt", encoding="utf-8") as f:
        for line in f:               # line by line (each ends with "\n")
            print(line.strip())

    with open("out.txt", "w", encoding="utf-8") as f:   # "w" overwrites, "a" appends
        f.write("result\n")          # write doesn't add newlines for you
    ~~~

    \`with\` closes the file automatically, even if an error happens. Opening a missing file raises
    \`FileNotFoundError\`.

    **pathlib** makes paths objects:

    ~~~python
    from pathlib import Path
    p = Path("data") / "prompts.txt"   # join paths with /
    p.exists(), p.name, p.suffix, p.stem
    p.read_text(), p.write_text("hi")
    Path(".").glob("*.txt")            # find files
    ~~~
  `,
  syntax: {
    code: py`
from pathlib import Path

Path("log.txt").write_text("started\n", encoding="utf-8")
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("step 1 ok\n")

for line in Path("log.txt").read_text(encoding="utf-8").splitlines():
    print(">", line)
`,
    notes: md`
      - Always pass \`encoding="utf-8"\` for text.
      - \`.strip()\` removes the trailing newline from each line.
    `,
  },
  example: {
    code: py`
from pathlib import Path

prompts_file = Path("prompts.txt")
print("Exists?", prompts_file.exists(), "| suffix:", prompts_file.suffix)

prompts = []
with open(prompts_file, encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith("#"):
            prompts.append(line)

print(f"Loaded {len(prompts)} prompts")
out = Path("results") / "summary.txt"
out.parent.mkdir(exist_ok=True)
out.write_text("\n".join(f"{i+1}. {p}" for i, p in enumerate(prompts)) + "\n", encoding="utf-8")
print(out.read_text(encoding="utf-8"))
print("Files now:", sorted(str(p) for p in Path(".").rglob("*.txt")))
`,
    files: {
      "prompts.txt": "# prompt library\nSummarise this article in 3 bullet points\n\nTranslate to French\n  Classify the sentiment  \n",
    },
    walkthrough: md`
      We read a prompt library line by line, skipping blanks and \`#\` comments and stripping spaces. Then we
      write a numbered summary into a \`results\` folder (created if needed) and read it back. \`rglob\` lists
      text files in the sandbox folder and its subfolders.
    `,
  },
  reverseEngineering: {
    prompt: "Compare prompts.txt with what was loaded.",
    questions: [
      { q: "Why are only 3 prompts loaded from 5 lines?", a: "The comment line and the blank line are skipped." },
      { q: "What would happen to the stray spaces around 'Classify the sentiment' without strip()?", a: "They would remain (plus the newline), making comparisons and output messy." },
      { q: "Why is out.parent.mkdir(exist_ok=True) needed?", a: "The results folder doesn't exist yet; writing into a missing folder raises FileNotFoundError." },
    ],
  },
  prediction: {
    code: py`
with open("a.txt", "w", encoding="utf-8") as f:
    f.write("one")
    f.write("two")
with open("a.txt", "a", encoding="utf-8") as f:
    f.write("three")
print(open("a.txt", encoding="utf-8").read())
`,
    question: "What does this print?",
    choices: ["one\ntwo\nthree", "onetwothree", "three", "onetwo"],
    answer: 1,
    explanation: "write() adds no newlines, and mode 'a' appends to the existing content.",
  },
  experiment: {
    instructions: "Experiment with modes and missing files.",
    code: py`
from pathlib import Path

Path("notes.txt").write_text("first line\n", encoding="utf-8")
with open("notes.txt", "a", encoding="utf-8") as f:
    f.write("second line\n")
print(Path("notes.txt").read_text(encoding="utf-8"))
print(Path("notes.txt").stat().st_size, "bytes")
`,
    tryThis: [
      "Change \"a\" to \"w\". What happens to the first line?",
      "Try opening \"missing.txt\" and read the FileNotFoundError.",
      "Wrap that in try/except FileNotFoundError and print a friendly message.",
      "Print Path(\"notes.txt\").stem and .suffix.",
    ],
  },
  exercise: {
    id: "files-paths-ex",
    title: "Filter a log file",
    instructions: md`
      The sandbox contains \`app.log\`. Write \`extract_errors(in_path, out_path)\` that:

      1. reads \`in_path\` line by line
      2. writes every line containing \`ERROR\` to \`out_path\`, **without** the timestamp prefix (the first 9
         characters, e.g. \`"10:00:02 "\`), one per line
      3. returns the number of error lines

      Then call \`extract_errors("app.log", "errors.txt")\` and print the count.
    `,
    starter: py`
def extract_errors(in_path, out_path):
    pass

print(extract_errors("app.log", "errors.txt"))
`,
    files: {
      "app.log": "10:00:01 INFO started\n10:00:02 ERROR model timeout\n10:00:03 INFO retrying\n10:00:04 ERROR rate limited\n10:00:05 INFO done\n",
    },
    tests: [
      { id: "count", name: "Returns 2 for app.log", code: py`check_equal(call("extract_errors", "app.log", "check1.txt"), 2)` },
      { id: "file", name: "Writes the error lines without timestamps", code: py`
call("extract_errors", "app.log", "check2.txt")
check_equal(read_file("check2.txt").splitlines(), ["ERROR model timeout", "ERROR rate limited"])
` },
      { id: "program", name: "Program creates errors.txt", code: py`check(read_file("errors.txt").strip() != "", "Call extract_errors(\"app.log\", \"errors.txt\") in your program.")` },
    ],
    hints: [
      "Open the input for reading and the output for writing (two with blocks, or one with two files). Keep a counter.",
      "line[9:] drops the timestamp. Remember write() doesn't add newlines, and lines you read already end with one.",
      "with open(in_path, encoding=\"utf-8\") as src, open(out_path, \"w\", encoding=\"utf-8\") as dst:\n    for line in src:\n        if \"ERROR\" in line:\n            dst.write(line[9:].rstrip() + \"\\n\"); count += 1",
    ],
    solution: {
      code: py`
def extract_errors(in_path, out_path):
    count = 0
    with open(in_path, encoding="utf-8") as src, open(out_path, "w", encoding="utf-8") as dst:
        for line in src:
            if "ERROR" in line:
                dst.write(line[9:].rstrip() + "\n")
                count += 1
    return count

print(extract_errors("app.log", "errors.txt"))
`,
      explanation: "Reading line by line scales to big logs. Slicing removes the timestamp; rstrip() + \"\\n\" guarantees exactly one newline per line.",
    },
    concepts: ["files-paths", "indexing-slicing"],
  },
  drill: {
    id: "drill-newline-assumption",
    title: "The name that never matches",
    errorType: "WrongAssumption",
    scenario: "is_allowed(name) should return True if name appears in allowed_models.txt (one model name per line).",
    buggyCode: py`
def is_allowed(name):
    with open("allowed_models.txt", encoding="utf-8") as f:
        for line in f:
            if line == name:
                return True
    return False

print(is_allowed("helper-1"))
`,
    files: { "allowed_models.txt": "helper-1\nhelper-2\nsearch-lite\n" },
    tests: [
      { id: "yes", name: "is_allowed('helper-1') → True", code: py`check(call("is_allowed", "helper-1") is True, "helper-1 is in the file, so this should be True.")` },
      { id: "no", name: "is_allowed('helper-9') → False", code: py`check(call("is_allowed", "helper-9") is False, "helper-9 isn't in the file.")` },
      { id: "last", name: "is_allowed('search-lite') → True", code: py`check(call("is_allowed", "search-lite") is True)` },
    ],
    what: "No error, but it always returns False, even for names that are clearly in the file.",
    why: "Each line read from a file keeps its newline: the line is 'helper-1\\n', not 'helper-1'. The code assumed lines come without it.",
    where: "Line 4, the comparison line == name.",
    diagnose: "Print the repr of each line: print(repr(line)). The \\n becomes visible.",
    fix: "Compare the stripped line: if line.strip() == name:.",
    prevent: "Strip lines as soon as you read them. Use repr() when strings 'look equal' but compare unequal.",
    hints: [
      "Print repr(line) inside the loop. Do the lines look exactly like the name?",
      "Lines read from a file end with a newline character.",
      "Use line.strip() == name.",
    ],
    solution: {
      code: py`
def is_allowed(name):
    with open("allowed_models.txt", encoding="utf-8") as f:
        for line in f:
            if line.strip() == name:
                return True
    return False

print(is_allowed("helper-1"))
`,
      explanation: "strip() removes the trailing newline (and stray spaces) so the comparison works.",
    },
    concepts: ["files-paths", "strings"],
  },
  explainBack: {
    prompt: "Why use with open(...)? What's the difference between modes 'r', 'w' and 'a'?",
    keyPoints: [
      "with closes the file automatically, even on errors.",
      "'r' reads, 'w' creates/overwrites, 'a' appends to the end.",
      "Lines read from files keep their newline; strip them.",
    ],
  },
  masteryCheck: [
    { id: "fi-q1", concept: "files-paths", prompt: "Which mode erases a file's existing content?", choices: ["\"r\"", "\"a\"", "\"w\"", "None of them"], answer: 2, explanation: "\"w\" truncates (or creates) the file." },
    { id: "fi-q2", concept: "files-paths", prompt: "What is Path(\"data/report.csv\").suffix?", choices: ["\"report\"", "\".csv\"", "\"csv\"", "\"data\""], answer: 1, explanation: "suffix includes the dot." },
    { id: "fi-q3", concept: "files-paths", prompt: "Opening a file that doesn't exist for reading raises…", choices: ["KeyError", "FileNotFoundError", "ValueError", "Nothing, it returns empty"], answer: 1, explanation: "FileNotFoundError tells you the path is wrong or missing." },
  ],
};

export const csvLesson: Lesson = {
  id: "csv",
  stage: "data",
  order: 3,
  title: "CSV data",
  summary: "Read and write spreadsheet-style data with the csv module.",
  minutes: 25,
  concepts: ["csv"],
  prerequisites: ["files-paths", "dicts"],
  objective: "Read CSV files with csv.DictReader, convert values, aggregate, and write results with csv.DictWriter.",
  whyItMatters: md`
    Evaluation sets, labelled data, survey results and exports from spreadsheets are usually CSV. Being able
    to load, clean and summarise a CSV is a daily task in applied AI.
  `,
  explanation: md`
    CSV = comma-separated values. The first row is usually the header.

    ~~~python
    import csv
    with open("reviews.csv", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)       # each row becomes a dict keyed by header
        for row in reader:
            print(row["product"], row["rating"])
    ~~~

    **Every value from a CSV is a string.** Convert before doing maths: \`int(row["rating"])\`.

    The \`csv\` module handles tricky cases (commas inside quotes) that \`line.split(",")\` gets wrong.

    Writing:

    ~~~python
    with open("out.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["product", "avg"])
        writer.writeheader()
        writer.writerow({"product": "mouse", "avg": 2.5})
    ~~~

    Pass \`newline=""\` when opening CSV files.
  `,
  syntax: {
    code: py`
import csv
with open("reviews.csv", newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
print(len(rows), rows[0]["product"], type(rows[0]["rating"]))
`,
    notes: md`
      - \`csv.reader\` gives lists; \`csv.DictReader\` gives dicts (usually clearer).
      - \`list(reader)\` loads all rows so you can loop more than once.
    `,
  },
  example: {
    code: py`
import csv

totals = {}
counts = {}
with open("reviews.csv", newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        product = row["product"]
        rating = int(row["rating"])
        totals[product] = totals.get(product, 0) + rating
        counts[product] = counts.get(product, 0) + 1

with open("averages.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["product", "reviews", "avg_rating"])
    writer.writeheader()
    for product in sorted(totals):
        writer.writerow({"product": product, "reviews": counts[product],
                         "avg_rating": round(totals[product] / counts[product], 2)})

print(open("averages.csv", encoding="utf-8").read())
`,
    files: { "reviews.csv": REVIEWS_CSV },
    walkthrough: md`
      \`DictReader\` turns each row into a dict. Ratings are converted with \`int()\`. Two dicts accumulate
      totals and counts per product, and \`DictWriter\` writes a clean summary CSV.
    `,
  },
  reverseEngineering: {
    prompt: "Open reviews.csv in the Files list and compare with the output.",
    questions: [
      { q: "What would go wrong without int() around row['rating']?", a: "totals.get(product, 0) + '5' raises TypeError (int + str), or string concatenation if the first value were a string." },
      { q: "Why does review 3 ('Great feel but loud') not break into extra columns?", a: "It has no commas; if it did, the csv module would still handle it correctly when the field is quoted." },
      { q: "Why is sorted(totals) used when writing?", a: "To write products in a predictable alphabetical order." },
    ],
  },
  prediction: {
    code: py`
import csv, io
data = io.StringIO('name,score\nAda,9\nAlan,7\n')
rows = list(csv.DictReader(data))
print(rows[1]["score"] + rows[0]["score"])
`,
    question: "What does this print?",
    choices: ["16", "79", "97", "TypeError"],
    answer: 1,
    explanation: "CSV values are strings: '7' + '9' concatenates to '79'.",
  },
  experiment: {
    instructions: "Parse CSV text with tricky quoting.",
    code: py`
import csv, io
text = 'label,text\npositive,"Great, really great"\nnegative,"Bad"\n'
for row in csv.reader(io.StringIO(text)):
    print(row)
print(text.splitlines()[1].split(","))
`,
    tryThis: [
      "Compare csv.reader's result with naive split(\",\") for the quoted row.",
      "Switch to csv.DictReader and print row[\"text\"].",
      "Add a row with an empty text and see what value you get.",
      "Write the rows back out with csv.writer to a file and print it.",
    ],
  },
  exercise: {
    id: "csv-ex",
    title: "Evaluate predictions from a CSV",
    instructions: md`
      \`predictions.csv\` has columns \`text,expected,predicted\`. Write \`evaluate(path)\` that returns a dict:

      - \`"total"\`: number of rows
      - \`"correct"\`: rows where expected equals predicted (**ignore case and surrounding spaces**)
      - \`"accuracy"\`: correct / total rounded to 2 decimals (0.0 if there are no rows)
      - \`"mistakes"\`: a list of the \`text\` values that were wrong, in file order
    `,
    starter: py`
import csv

def evaluate(path):
    pass

print(evaluate("predictions.csv"))
`,
    files: {
      "predictions.csv": "text,expected,predicted\nI love it,positive,Positive\nTerrible,negative,negative\nIt's okay,neutral,positive\nBest ever,positive, positive \nNot good,negative,neutral\n",
    },
    tests: [
      { id: "result", name: "Correct summary for predictions.csv", code: py`check_equal(call("evaluate", "predictions.csv"), {"total": 5, "correct": 3, "accuracy": 0.6, "mistakes": ["It's okay", "Not good"]})` },
      { id: "empty", name: "Header-only file → accuracy 0.0", code: py`
open("empty.csv", "w", encoding="utf-8").write("text,expected,predicted\n")
check_equal(call("evaluate", "empty.csv"), {"total": 0, "correct": 0, "accuracy": 0.0, "mistakes": []})
` },
    ],
    hints: [
      "Use csv.DictReader to loop over rows. Normalise both labels the same way before comparing.",
      "row[\"expected\"].strip().lower() == row[\"predicted\"].strip().lower(). Guard the division when total is 0.",
      "accuracy = round(correct / total, 2) if total else 0.0, then return {\"total\": total, \"correct\": correct, \"accuracy\": accuracy, \"mistakes\": mistakes}",
    ],
    solution: {
      code: py`
import csv

def evaluate(path):
    total = 0
    correct = 0
    mistakes = []
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            total += 1
            if row["expected"].strip().lower() == row["predicted"].strip().lower():
                correct += 1
            else:
                mistakes.append(row["text"])
    accuracy = round(correct / total, 2) if total else 0.0
    return {"total": total, "correct": correct, "accuracy": accuracy, "mistakes": mistakes}

print(evaluate("predictions.csv"))
`,
      explanation: "Normalising labels avoids counting ' positive ' vs 'Positive' as wrong. Guarding against division by zero handles an empty evaluation set.",
    },
    concepts: ["csv", "dicts"],
  },
  drill: {
    id: "drill-csv-strings",
    title: "Adding up text",
    errorType: "TypeError",
    scenario: "total_revenue(path) should add up the price column of sales.csv and return the total as a float.",
    buggyCode: py`
import csv

def total_revenue(path):
    total = 0
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            total += row["price"]
    return total

print(total_revenue("sales.csv"))
`,
    files: { "sales.csv": "item,price\ncredits,9.99\nplan,20.00\naddon,4.51\n" },
    tests: [
      { id: "sum", name: "total_revenue('sales.csv') → 34.5", code: py`check_close(call("total_revenue", "sales.csv"), 34.5)` },
    ],
    what: "TypeError: unsupported operand type(s) for +=: 'int' and 'str'.",
    why: "Every value read from a CSV is a string. total is an int, and Python won't add a string to it.",
    where: "Line 7, total += row[\"price\"].",
    diagnose: "print(repr(row[\"price\"])) shows '9.99' with quotes: text, not a number.",
    fix: "Convert: total += float(row[\"price\"]).",
    prevent: "Convert CSV fields to the right type as soon as you read them.",
    hints: [
      "The error names two types: which is which?",
      "What type are values from csv.DictReader?",
      "Use float(row[\"price\"]).",
    ],
    solution: {
      code: py`
import csv

def total_revenue(path):
    total = 0.0
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            total += float(row["price"])
    return total

print(total_revenue("sales.csv"))
`,
      explanation: "Converting each price to float makes the addition numeric.",
    },
    concepts: ["csv", "data-types"],
  },
  explainBack: {
    prompt: "Why is csv.DictReader better than splitting lines on commas, and what must you remember about the values it gives you?",
    keyPoints: [
      "It handles quoted fields containing commas and gives dicts keyed by the header.",
      "All values are strings and must be converted for maths.",
    ],
  },
  masteryCheck: [
    { id: "cs-q1", concept: "csv", prompt: "What type is row[\"rating\"] from csv.DictReader?", choices: ["int", "str", "float", "Depends on the value"], answer: 1, explanation: "The csv module always yields strings." },
    { id: "cs-q2", concept: "csv", prompt: "Which call writes the header row with DictWriter?", choices: ["writer.header()", "writer.writeheader()", "writer.writerow(header)", "It's automatic"], answer: 1, explanation: "writeheader() writes the fieldnames." },
    { id: "cs-q3", concept: "csv", prompt: "Why pass newline=\"\" when opening CSV files?", choices: ["To remove all newlines", "So the csv module controls line endings correctly", "It's required for JSON", "To read faster"], answer: 1, explanation: "It prevents extra blank lines/incorrect parsing of embedded newlines." },
  ],
};

export const jsonLesson: Lesson = {
  id: "json",
  stage: "data",
  order: 4,
  title: "JSON data",
  summary: "Parse and produce JSON, the language of APIs and model outputs.",
  minutes: 25,
  concepts: ["json"],
  prerequisites: ["csv"],
  objective: "Convert between JSON text and Python objects with json.loads/dumps/load/dump, and navigate nested data safely.",
  whyItMatters: md`
    Web APIs return JSON. AI models are asked to "reply in JSON". Configs and datasets are stored as JSON.
    Parsing it and safely digging into nested structures is essential.
  `,
  explanation: md`
    JSON text maps directly onto Python types:

    | JSON | Python |
    |---|---|
    | object \`{...}\` | \`dict\` |
    | array \`[...]\` | \`list\` |
    | string | \`str\` |
    | number | \`int\` / \`float\` |
    | \`true\` / \`false\` / \`null\` | \`True\` / \`False\` / \`None\` |

    ~~~python
    import json
    data = json.loads('{"name": "Ada", "tags": ["ai"]}')   # text → Python
    text = json.dumps(data, indent=2)                       # Python → text
    with open("data.json", encoding="utf-8") as f:
        data = json.load(f)                                 # file → Python
    with open("out.json", "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)                        # Python → file
    ~~~

    Invalid JSON raises \`json.JSONDecodeError\` (a kind of \`ValueError\`). JSON requires double quotes and no
    trailing commas.

    For nested data, missing keys are common: use \`.get()\` with defaults, e.g.
    \`data.get("user", {}).get("email", "unknown")\`.
  `,
  syntax: {
    code: py`
import json
reply = '{"sentiment": "positive", "scores": {"pos": 0.9, "neg": 0.1}, "flagged": false}'
data = json.loads(reply)
print(data["scores"]["pos"], data["flagged"])
print(json.dumps({"ok": True, "items": [1, 2]}))
`,
    notes: md`
      - \`loads\`/\`dumps\` work with strings ("s" for string); \`load\`/\`dump\` with files.
      - \`json.dumps(obj, indent=2)\` pretty-prints.
    `,
  },
  example: {
    code: py`
import json

with open("conversation.json", encoding="utf-8") as f:
    convo = json.load(f)

print("Model:", convo["model"])
for msg in convo["messages"]:
    role = msg["role"]
    text = msg["content"]
    tokens = msg.get("usage", {}).get("tokens", 0)
    print(f"[{role}] {text} ({tokens} tokens)")

summary = {
    "model": convo["model"],
    "turns": len(convo["messages"]),
    "total_tokens": sum(m.get("usage", {}).get("tokens", 0) for m in convo["messages"]),
}
with open("summary.json", "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)
print(open("summary.json", encoding="utf-8").read())
`,
    files: {
      "conversation.json": JSON.stringify({
        model: "helper-1",
        messages: [
          { role: "user", content: "What is Python?", usage: { tokens: 5 } },
          { role: "assistant", content: "A programming language.", usage: { tokens: 6 } },
          { role: "user", content: "Thanks!" },
        ],
      }, null, 2),
    },
    walkthrough: md`
      \`json.load\` turns the file into dicts and lists. The last message has no \`usage\`, so chained \`.get()\`
      calls with defaults avoid a KeyError. We then build a summary dict and save it with \`json.dump\`.
    `,
  },
  reverseEngineering: {
    prompt: "Look at conversation.json in the Files list.",
    questions: [
      { q: "What would msg['usage']['tokens'] do for the third message?", a: "Raise KeyError: 'usage', because that message has no usage key." },
      { q: "Why .get('usage', {}) and not .get('usage')?", a: "The default {} is a dict, so the next .get('tokens', 0) still works; None.get would raise AttributeError." },
      { q: "What Python type is convo['messages']?", a: "A list (of dicts)." },
    ],
  },
  prediction: {
    code: py`
import json
data = json.loads('{"a": null, "b": [true, 1.5]}')
print(data["a"], data["b"][0], type(data["b"][1]).__name__)
`,
    question: "What does this print?",
    choices: ["null true float", "None True float", "None True str", "Error"],
    answer: 1,
    explanation: "null becomes None, true becomes True, and 1.5 is a float.",
  },
  experiment: {
    instructions: "Break some JSON on purpose.",
    code: py`
import json
good = '{"label": "positive", "confidence": 0.93}'
print(json.loads(good))
print(json.dumps(json.loads(good), indent=2))
`,
    tryThis: [
      "Change the double quotes to single quotes and read the JSONDecodeError.",
      "Add a trailing comma after 0.93. What happens?",
      "Wrap json.loads in try/except json.JSONDecodeError.",
      "Dump a Python dict containing True and None. How do they appear in JSON?",
    ],
  },
  exercise: {
    id: "json-ex",
    title: "Extract fields from an API response",
    instructions: md`
      Write \`extract_users(json_text)\` that parses a JSON string like the one in the starter and returns a list
      of dicts, one per user, each with exactly these keys:

      - \`"name"\`: the user's name
      - \`"email"\`: the email, or \`"unknown"\` if it's missing
      - \`"city"\`: from the nested \`address\` object, or \`"unknown"\` if address or city is missing

      Keep the users in the original order.
    `,
    starter: py`
import json

def extract_users(json_text):
    pass

response = '{"users": [{"name": "Ada", "email": "ada@example.com", "address": {"city": "London"}}, {"name": "Alan", "address": {}}, {"name": "Grace", "email": "grace@example.com"}]}'
print(extract_users(response))
`,
    tests: [
      { id: "example", name: "Extracts all three users with defaults", code: py`
resp = '{"users": [{"name": "Ada", "email": "ada@example.com", "address": {"city": "London"}}, {"name": "Alan", "address": {}}, {"name": "Grace", "email": "grace@example.com"}]}'
check_equal(call("extract_users", resp), [
    {"name": "Ada", "email": "ada@example.com", "city": "London"},
    {"name": "Alan", "email": "unknown", "city": "unknown"},
    {"name": "Grace", "email": "grace@example.com", "city": "unknown"},
])
` },
      { id: "empty", name: "No users → empty list", code: py`check_equal(call("extract_users", '{"users": []}'), [])` },
    ],
    hints: [
      "json.loads turns the text into a dict. Loop over data[\"users\"] and build a new small dict for each user.",
      "Use user.get(\"email\", \"unknown\"). For the city, chain: user.get(\"address\", {}).get(\"city\", \"unknown\").",
      "result.append({\"name\": u[\"name\"], \"email\": u.get(\"email\", \"unknown\"), \"city\": u.get(\"address\", {}).get(\"city\", \"unknown\")})",
    ],
    solution: {
      code: py`
import json

def extract_users(json_text):
    data = json.loads(json_text)
    result = []
    for u in data["users"]:
        result.append({
            "name": u["name"],
            "email": u.get("email", "unknown"),
            "city": u.get("address", {}).get("city", "unknown"),
        })
    return result

response = '{"users": [{"name": "Ada", "email": "ada@example.com", "address": {"city": "London"}}, {"name": "Alan", "address": {}}, {"name": "Grace", "email": "grace@example.com"}]}'
print(extract_users(response))
`,
      explanation: "name is required so [] is fine; optional fields use .get() with defaults, including a {} default for the nested address.",
    },
    concepts: ["json", "dicts"],
  },
  drill: {
    id: "drill-json-nested-key",
    title: "Digging in the wrong place",
    errorType: "KeyError",
    scenario: "get_answer(json_text) should return the text of the first choice in a model API response.",
    buggyCode: py`
import json

def get_answer(json_text):
    data = json.loads(json_text)
    return data["text"]

resp = '{"id": "r1", "choices": [{"text": "Paris", "score": 0.98}], "usage": {"tokens": 7}}'
print(get_answer(resp))
`,
    tests: [
      { id: "answer", name: "Returns 'Paris'", code: py`check_equal(call("get_answer", '{"id": "r1", "choices": [{"text": "Paris", "score": 0.98}], "usage": {"tokens": 7}}'), "Paris")` },
      { id: "other", name: "Works for another response", code: py`check_equal(call("get_answer", '{"choices": [{"text": "42"}, {"text": "43"}]}'), "42")` },
    ],
    what: "KeyError: 'text'. There's no 'text' key at the top level of the response.",
    why: "The text is nested: inside the 'choices' list, inside its first dict. The code assumed a flat structure.",
    where: "Line 5, data[\"text\"].",
    diagnose: "Print the structure: print(data.keys()), then print(data[\"choices\"]). Walk down one level at a time.",
    fix: "Follow the nesting: data[\"choices\"][0][\"text\"].",
    prevent: "Pretty-print unfamiliar JSON with json.dumps(data, indent=2) and trace the path before writing code.",
    hints: [
      "Which keys does the top-level dict actually have?",
      "The text lives inside choices, which is a list of dicts.",
      "return data[\"choices\"][0][\"text\"]",
    ],
    solution: {
      code: py`
import json

def get_answer(json_text):
    data = json.loads(json_text)
    return data["choices"][0]["text"]

resp = '{"id": "r1", "choices": [{"text": "Paris", "score": 0.98}], "usage": {"tokens": 7}}'
print(get_answer(resp))
`,
      explanation: "Key, then index, then key: the path matches the JSON's structure.",
    },
    concepts: ["json", "dicts", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain the difference between json.loads and json.load, and how you'd safely read an optional nested field.",
    keyPoints: [
      "loads parses a string; load reads from a file object.",
      "JSON objects become dicts and arrays become lists.",
      "Chain .get() with defaults (e.g. {} for nested dicts) for optional fields.",
    ],
  },
  masteryCheck: [
    { id: "js-q1", concept: "json", prompt: "What does json.loads('[1, 2]') return?", choices: ["\"[1, 2]\"", "[1, 2] (a list)", "(1, 2)", "Error"], answer: 1, explanation: "A JSON array becomes a Python list." },
    { id: "js-q2", concept: "json", prompt: "Which is valid JSON?", choices: ["{'a': 1}", "{\"a\": 1,}", "{\"a\": 1}", "{a: 1}"], answer: 2, explanation: "JSON needs double-quoted keys and no trailing commas." },
    { id: "js-q3", concept: "json", prompt: "json.dumps({\"ok\": True}) returns…", choices: ["{\"ok\": True}", "'{\"ok\": true}'", "{'ok': 'true'}", "An error"], answer: 1, explanation: "dumps returns a string, and True becomes true." },
  ],
};
