// Targeted review bank: fresh, short exercises per concept (different from the lesson examples).
// Served when the learner struggles with a concept or when a concept is due for spaced review.
import { md, py, type ReviewItem } from "./schema";

type R = Omit<ReviewItem, "concepts"> & { concepts?: string[] };
const r = (x: R): ReviewItem => ({ ...x, concepts: x.concepts ?? [x.concept] });

export const reviewItems: ReviewItem[] = [
  r({ id: "rv-python-basics", concept: "python-basics", title: "Receipt printer",
    instructions: md`Print exactly two lines: \`Coffee 3\` and \`Total: 3\`, where both 3s are numbers (not inside quotes).`,
    starter: py`# two print lines
`,
    tests: [
      { id: "lines", name: "Prints the two lines", code: py`check_equal(output_lines(), ["Coffee 3", "Total: 3"])` },
      { id: "numbers", name: "Uses numbers, not text, for 3", code: py`check('"Coffee 3"' not in source and "'Coffee 3'" not in source, "Pass 3 as a separate number value to print.")` },
    ],
    hints: ["One print per line of output.", "print can take several values separated by commas.", "print(\"Coffee\", 3) and print(\"Total:\", 3)"],
    solution: { code: py`
print("Coffee", 3)
print("Total:", 3)
`, explanation: "print separates its values with a space, so text and numbers can be mixed." } }),

  r({ id: "rv-reading-errors", concept: "reading-errors", title: "Fix three small errors",
    instructions: md`This program has a SyntaxError, then a NameError, then a TypeError (you'll meet them one at a time). Fix it so it prints \`Score: 10\`.`,
    starter: py`
points = 10
print("Score: " + pionts
`,
    tests: [
      { id: "runs", name: "Runs without errors", code: py`check(error is None, f"Still failing with {error and error['type']}.")` },
      { id: "out", name: "Prints 'Score: 10'", code: py`check_equal(output_lines(), ["Score: 10"])` },
    ],
    hints: ["Run it and read the last line of each traceback: the type tells you what kind of fix is needed.", "A bracket is missing, a name is misspelled, and a str is being added to an int.", "print(f\"Score: {points}\")"],
    solution: { code: py`
points = 10
print(f"Score: {points}")
`, explanation: "Closing the bracket fixes the SyntaxError, using the right name fixes the NameError, and the f-string avoids str + int." } }),

  r({ id: "rv-variables", concept: "variables", title: "Swap two values",
    instructions: md`\`first\` and \`second\` hold two model names. Swap them so \`first\` holds what \`second\` had and vice versa, without typing the names as text again.`,
    starter: py`
first = "alpha"
second = "beta"
# swap them here

print(first, second)
`,
    tests: [
      { id: "swapped", name: "Values are swapped", code: py`check_equal((get_variable("first"), get_variable("second")), ("beta", "alpha"))` },
      { id: "general", name: "Works for other values", code: py`
g, _ = run_variant(source.replace('"alpha"', '"x1"').replace('"beta"', '"y2"'))
check_equal((g["first"], g["second"]), ("y2", "x1"))
` },
    ],
    hints: ["If you assign first = second straight away, the original first value is lost.", "Use a temporary variable, or Python's tuple assignment.", "first, second = second, first"],
    solution: { code: py`
first = "alpha"
second = "beta"
first, second = second, first

print(first, second)
`, explanation: "The right side is evaluated first (a tuple of the old values), then unpacked into the two names." } }),

  r({ id: "rv-data-types", concept: "data-types", title: "Type detective",
    instructions: md`Write \`describe(value)\` returning \`"number"\` for ints and floats, \`"text"\` for strings, \`"yes/no"\` for booleans, and \`"other"\` otherwise. Careful: in Python, \`True\` is also an int!`,
    starter: py`
def describe(value):
    pass
`,
    tests: [
      { id: "basic", name: "Numbers and text", code: py`check_equal([call("describe", 3), call("describe", 2.5), call("describe", "hi")], ["number", "number", "text"])` },
      { id: "bool", name: "Booleans are yes/no, not numbers", code: py`check_equal([call("describe", True), call("describe", False), call("describe", None)], ["yes/no", "yes/no", "other"])` },
    ],
    hints: ["type(value) or isinstance(value, ...) tells you the type.", "Check for bool before int, because isinstance(True, int) is True.", "if isinstance(value, bool): return \"yes/no\"  then  if isinstance(value, (int, float)): return \"number\""],
    solution: { code: py`
def describe(value):
    if isinstance(value, bool):
        return "yes/no"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        return "text"
    return "other"
`, explanation: "bool is a subclass of int, so the bool check must come first." } }),

  r({ id: "rv-strings", concept: "strings", title: "Slugify a title",
    instructions: md`Write \`slugify(title)\` that lowercases the title, strips outer spaces, and replaces spaces with hyphens. \`"  Intro to AI  "\` → \`"intro-to-ai"\`.`,
    starter: py`
def slugify(title):
    pass
`,
    tests: [
      { id: "ex", name: "'  Intro to AI  ' → 'intro-to-ai'", code: py`check_equal(call("slugify", "  Intro to AI  "), "intro-to-ai")` },
      { id: "other", name: "'Python Basics' → 'python-basics'", code: py`check_equal(call("slugify", "Python Basics"), "python-basics")` },
    ],
    hints: ["Three string methods, chained.", "strip(), lower() and replace(old, new).", "return title.strip().lower().replace(\" \", \"-\")"],
    solution: { code: py`
def slugify(title):
    return title.strip().lower().replace(" ", "-")
`, explanation: "Each method returns a new string, so they can be chained." } }),

  r({ id: "rv-string-formatting", concept: "string-formatting", title: "Format a price table row",
    instructions: md`Write \`row(name, price)\` returning the name followed by a colon and the price with 2 decimals, e.g. \`row("tokens", 0.5)\` → \`"tokens: 0.50"\`.`,
    starter: py`
def row(name, price):
    pass
`,
    tests: [
      { id: "ex", name: "row('tokens', 0.5) → 'tokens: 0.50'", code: py`check_equal(call("row", "tokens", 0.5), "tokens: 0.50")` },
      { id: "round", name: "Rounds to 2 decimals", code: py`check_equal(call("row", "gpu", 3.14159), "gpu: 3.14")` },
    ],
    hints: ["An f-string can format numbers with a format spec after a colon.", ":.2f means two decimal places.", "return f\"{name}: {price:.2f}\""],
    solution: { code: py`
def row(name, price):
    return f"{name}: {price:.2f}"
`, explanation: "The :.2f format spec rounds and pads to exactly two decimals." } }),

  r({ id: "rv-numbers-operators", concept: "numbers-operators", title: "Pages needed",
    instructions: md`Write \`pages_needed(items, per_page)\` returning how many pages are needed to show all items (a partly full last page still counts). \`pages_needed(10, 4)\` → \`3\`.`,
    starter: py`
def pages_needed(items, per_page):
    pass
`,
    tests: [
      { id: "ex", name: "10 items, 4 per page → 3", code: py`check_equal(call("pages_needed", 10, 4), 3)` },
      { id: "exact", name: "8 items, 4 per page → 2; 0 items → 0", code: py`check_equal([call("pages_needed", 8, 4), call("pages_needed", 0, 4)], [2, 0])` },
    ],
    hints: ["// gives full pages; % tells you whether anything is left over.", "Add one page if items % per_page is not zero.", "return items // per_page + (1 if items % per_page else 0)"],
    solution: { code: py`
def pages_needed(items, per_page):
    pages = items // per_page
    if items % per_page:
        pages += 1
    return pages
`, explanation: "Floor division counts full pages; a non-zero remainder needs one more page." } }),

  r({ id: "rv-booleans", concept: "booleans", title: "Should we call the model?",
    instructions: md`Write \`should_call(cached, tokens, budget_left)\` that returns \`True\` only if the result is **not** cached **and** tokens is at most budget_left.`,
    starter: py`
def should_call(cached, tokens, budget_left):
    pass
`,
    tests: [
      { id: "yes", name: "Not cached and within budget → True", code: py`check(call("should_call", False, 100, 500) is True)` },
      { id: "no", name: "Cached or over budget → False", code: py`check_equal([call("should_call", True, 100, 500), call("should_call", False, 600, 500)], [False, False])` },
    ],
    hints: ["Two conditions must both hold.", "Use not and and.", "return not cached and tokens <= budget_left"],
    solution: { code: py`
def should_call(cached, tokens, budget_left):
    return not cached and tokens <= budget_left
`, explanation: "The expression itself is a bool, so it can be returned directly." } }),

  r({ id: "rv-input-output", concept: "input-output", title: "Average of three scores",
    instructions: md`Read three scores (one per line, may be decimals) and print \`Average: X\` with X rounded to 1 decimal place.`,
    starter: py`# read three lines of input
`,
    stdin: "7\n8.5\n9\n",
    tests: [
      { id: "ex", name: "7, 8.5, 9 → Average: 8.2", code: py`check_equal(output_lines(run_program("7\n8.5\n9\n"))[-1], "Average: 8.2")` },
      { id: "other", name: "1, 2, 3 → Average: 2.0", code: py`check_equal(output_lines(run_program("1\n2\n3\n"))[-1], "Average: 2.0")` },
    ],
    hints: ["Call input() three times and convert each value.", "float() accepts decimals; add them and divide by 3.", "print(f\"Average: {(a + b + c) / 3:.1f}\")"],
    solution: { code: py`
a = float(input())
b = float(input())
c = float(input())
print(f"Average: {(a + b + c) / 3:.1f}")
`, explanation: "Each input is converted to float before the arithmetic; :.1f formats one decimal." } }),

  r({ id: "rv-conditionals", concept: "conditionals", title: "Token size label",
    instructions: md`Write \`size_label(tokens)\`: \`"tiny"\` under 100, \`"normal"\` from 100 up to 2000, \`"large"\` above 2000, and \`"invalid"\` for negative numbers.`,
    starter: py`
def size_label(tokens):
    pass
`,
    tests: [
      { id: "ranges", name: "Labels each range", code: py`check_equal([call("size_label", t) for t in (5, 100, 2000, 2001)], ["tiny", "normal", "normal", "large"])` },
      { id: "neg", name: "Negative → invalid", code: py`check_equal(call("size_label", -1), "invalid")` },
    ],
    hints: ["Handle the invalid case first, then the ranges in order.", "Check boundaries carefully: 2000 is still normal.", "if tokens < 0: ... elif tokens < 100: ... elif tokens <= 2000: ... else: ..."],
    solution: { code: py`
def size_label(tokens):
    if tokens < 0:
        return "invalid"
    elif tokens < 100:
        return "tiny"
    elif tokens <= 2000:
        return "normal"
    else:
        return "large"
`, explanation: "Checking the invalid case first, then ranges from small to large, sends each value to exactly one branch." } }),

  r({ id: "rv-for-loops", concept: "for-loops", title: "Count questions",
    instructions: md`Write \`count_questions(messages)\` returning how many messages end with \`?\` (ignoring trailing spaces).`,
    starter: py`
def count_questions(messages):
    pass
`,
    tests: [
      { id: "ex", name: "Counts questions", code: py`check_equal(call("count_questions", ["Hi", "Why? ", "How?", "ok."]), 2)` },
      { id: "empty", name: "Empty list → 0", code: py`check_equal(call("count_questions", []), 0)` },
    ],
    hints: ["Accumulator: start at 0, add 1 for each match.", "m.strip().endswith(\"?\") checks a message.", "count = 0\nfor m in messages:\n    if m.strip().endswith(\"?\"): count += 1\nreturn count"],
    solution: { code: py`
def count_questions(messages):
    count = 0
    for m in messages:
        if m.strip().endswith("?"):
            count += 1
    return count
`, explanation: "The accumulator starts before the loop and grows for each question." } }),

  r({ id: "rv-while-loops", concept: "while-loops", title: "Halve until it fits",
    instructions: md`Write \`halvings(tokens, limit)\` returning how many times you must halve \`tokens\` (using //) until it is at most \`limit\`.`,
    starter: py`
def halvings(tokens, limit):
    pass
`,
    tests: [
      { id: "ex", name: "halvings(1000, 100) → 4", code: py`check_equal(call("halvings", 1000, 100), 4)` },
      { id: "zero", name: "Already fits → 0", code: py`check_equal(call("halvings", 50, 100), 0)` },
    ],
    hints: ["Repeat while tokens is still too big, counting each repetition.", "Inside the loop: tokens = tokens // 2 and count += 1.", "count = 0\nwhile tokens > limit:\n    tokens //= 2\n    count += 1\nreturn count"],
    solution: { code: py`
def halvings(tokens, limit):
    count = 0
    while tokens > limit:
        tokens = tokens // 2
        count += 1
    return count
`, explanation: "tokens shrinks every repetition, so the loop always ends." } }),

  r({ id: "rv-lists", concept: "lists", title: "Remove empty replies",
    instructions: md`Write \`non_empty(replies)\` returning a **new** list with only replies that aren't blank (after stripping), keeping the original order and text.`,
    starter: py`
def non_empty(replies):
    pass
`,
    tests: [
      { id: "ex", name: "Filters blanks", code: py`check_equal(call("non_empty", ["a", "  ", "", " b "]), ["a", " b "])` },
      { id: "copy", name: "Doesn't modify the input", code: py`
data = ["x", ""]
call("non_empty", data)
check_equal(data, ["x", ""])
` },
    ],
    hints: ["Create an empty result list and append the good items.", "A stripped blank string is \"\" which is falsy.", "result = []\nfor r in replies:\n    if r.strip(): result.append(r)\nreturn result"],
    solution: { code: py`
def non_empty(replies):
    result = []
    for r in replies:
        if r.strip():
            result.append(r)
    return result
`, explanation: "Building a new list keeps the caller's list unchanged." } }),

  r({ id: "rv-tuples-sets", concept: "tuples-sets", title: "Labels in common",
    instructions: md`Write \`shared_labels(a, b)\` returning a sorted list of labels that appear in **both** lists (no duplicates).`,
    starter: py`
def shared_labels(a, b):
    pass
`,
    tests: [
      { id: "ex", name: "Finds shared labels", code: py`check_equal(call("shared_labels", ["pos", "neg", "pos"], ["neg", "neu", "pos"]), ["neg", "pos"])` },
      { id: "none", name: "Nothing shared → []", code: py`check_equal(call("shared_labels", ["a"], ["b"]), [])` },
    ],
    hints: ["Sets have an operation for 'in both'.", "set(a) & set(b) is the intersection.", "return sorted(set(a) & set(b))"],
    solution: { code: py`
def shared_labels(a, b):
    return sorted(set(a) & set(b))
`, explanation: "Converting to sets removes duplicates; & keeps items in both; sorted returns a list." } }),

  r({ id: "rv-indexing-slicing", concept: "indexing-slicing", title: "Middle of a list",
    instructions: md`Write \`without_ends(items)\` returning the list without its first and last items, and \`last_n(items, n)\` returning the last n items.`,
    starter: py`
def without_ends(items):
    pass

def last_n(items, n):
    pass
`,
    tests: [
      { id: "ends", name: "without_ends([1,2,3,4]) → [2,3]", code: py`check_equal(call("without_ends", [1, 2, 3, 4]), [2, 3])` },
      { id: "last", name: "last_n([1,2,3,4], 2) → [3,4]; short lists are fine", code: py`check_equal([call("last_n", [1, 2, 3, 4], 2), call("last_n", [1], 3)], [[3, 4], [1]])` },
    ],
    hints: ["Slices with negative numbers count from the end.", "items[1:-1] skips both ends; items[-n:] takes the last n.", "Be careful: items[-0:] is the whole list, but n will be positive in the tests."],
    solution: { code: py`
def without_ends(items):
    return items[1:-1]

def last_n(items, n):
    return items[-n:]
`, explanation: "Slices never raise IndexError and negative bounds count from the end." } }),

  r({ id: "rv-dicts", concept: "dicts", title: "Invert a mapping",
    instructions: md`Write \`by_label(predictions)\` where predictions maps item id → label. Return a dict mapping each label → sorted list of ids.`,
    starter: py`
def by_label(predictions):
    pass
`,
    tests: [
      { id: "ex", name: "Groups ids by label", code: py`check_equal(call("by_label", {"a": "pos", "b": "neg", "c": "pos"}), {"pos": ["a", "c"], "neg": ["b"]})` },
      { id: "empty", name: "Empty → {}", code: py`check_equal(call("by_label", {}), {})` },
    ],
    hints: ["Loop over predictions.items() and add each id to its label's list.", "groups.setdefault(label, []) returns the list, creating it if needed.", "Sort each list at the end (or loop over sorted(predictions))."],
    solution: { code: py`
def by_label(predictions):
    groups = {}
    for item_id, label in sorted(predictions.items()):
        groups.setdefault(label, []).append(item_id)
    return groups
`, explanation: "setdefault creates an empty list for new labels; looping over sorted items keeps each list sorted." } }),

  r({ id: "rv-functions", concept: "functions", title: "Reusable cleaner",
    instructions: md`Write \`clean_label(text)\` that returns the text stripped and lowercased, then use it inside \`all_clean(labels)\` which returns the cleaned list.`,
    starter: py`
def clean_label(text):
    pass

def all_clean(labels):
    pass
`,
    tests: [
      { id: "one", name: "clean_label(' POS ') → 'pos'", code: py`check_equal(call("clean_label", " POS "), "pos")` },
      { id: "all", name: "all_clean works and reuses clean_label", code: py`
check_equal(call("all_clean", ["A ", " b"]), ["a", "b"])
check(source.count("clean_label(") >= 2, "Call clean_label inside all_clean instead of repeating the logic.")
` },
    ],
    hints: ["The first function returns a value; the second calls the first for each item.", "Use return, not print.", "return [clean_label(l) for l in labels]"],
    solution: { code: py`
def clean_label(text):
    return text.strip().lower()

def all_clean(labels):
    result = []
    for l in labels:
        result.append(clean_label(l))
    return result
`, explanation: "Small functions that return values can be reused inside other functions." } }),

  r({ id: "rv-parameters-returns", concept: "parameters-returns", title: "Clamp with defaults",
    instructions: md`Write \`clamp(value, low=0.0, high=1.0)\` returning value limited to the range [low, high]. Also return whether it was changed: return a tuple \`(clamped, changed)\`.`,
    starter: py`
def clamp(value, low=0.0, high=1.0):
    pass
`,
    tests: [
      { id: "defaults", name: "Uses default range", code: py`check_equal([call("clamp", 1.5), call("clamp", 0.3)], [(1.0, True), (0.3, False)])` },
      { id: "kw", name: "Accepts keyword arguments", code: py`check_equal(call("clamp", -5, high=10, low=-2), (-2, True))` },
    ],
    hints: ["min and max can limit a value.", "clamped = max(low, min(value, high)); changed = clamped != value.", "return clamped, changed"],
    solution: { code: py`
def clamp(value, low=0.0, high=1.0):
    clamped = max(low, min(value, high))
    return clamped, clamped != value
`, explanation: "Defaults make the common case short; returning two values produces a tuple." } }),

  r({ id: "rv-scope", concept: "scope", title: "No hidden state",
    instructions: md`\`add_item\` uses a global list. Rewrite it as \`add_item(items, item)\` that returns a **new** list with the item added, leaving the original list unchanged.`,
    starter: py`
cart = []

def add_item(item):
    cart.append(item)
`,
    tests: [
      { id: "new", name: "Returns a new list", code: py`
original = ["a"]
result = call("add_item", original, "b")
check_equal((result, original), (["a", "b"], ["a"]))
` },
      { id: "no-global", name: "Doesn't use a global cart", code: py`check("cart.append" not in source, "Don't modify the global cart; work only with the parameters.")` },
    ],
    hints: ["Take the list as a parameter and return the result.", "items + [item] creates a new list.", "def add_item(items, item):\n    return items + [item]"],
    solution: { code: py`
def add_item(items, item):
    return items + [item]
`, explanation: "The function depends only on its parameters and doesn't modify them." } }),

  r({ id: "rv-modules", concept: "modules", title: "Median with statistics",
    instructions: md`Write \`middle_latency(ms_list)\` that returns the median using the \`statistics\` module, rounded to 1 decimal.`,
    starter: py`
def middle_latency(ms_list):
    pass
`,
    tests: [
      { id: "odd", name: "Median of odd-length list", code: py`check_equal(call("middle_latency", [120, 80, 300]), 120)` },
      { id: "even", name: "Median of even-length list", code: py`check_equal(call("middle_latency", [100, 200, 150, 90]), 125.0)` },
    ],
    hints: ["import statistics at the top.", "statistics.median(list) does the work.", "return round(statistics.median(ms_list), 1)"],
    solution: { code: py`
import statistics

def middle_latency(ms_list):
    return round(statistics.median(ms_list), 1)
`, explanation: "The standard library already knows how to compute a median." } }),

  r({ id: "rv-exceptions", concept: "exceptions", title: "Safe division",
    instructions: md`Write \`safe_ratio(a, b)\` returning \`a / b\`, or \`None\` if b is zero or either value isn't a number (catch \`ZeroDivisionError\` and \`TypeError\` only).`,
    starter: py`
def safe_ratio(a, b):
    pass
`,
    tests: [
      { id: "ok", name: "safe_ratio(3, 4) → 0.75", code: py`check_equal(call("safe_ratio", 3, 4), 0.75)` },
      { id: "bad", name: "Zero and bad types → None", code: py`check_equal([call("safe_ratio", 1, 0), call("safe_ratio", "1", 2)], [None, None])` },
    ],
    hints: ["Wrap the division in try.", "You can catch two types: except (ZeroDivisionError, TypeError):", "try:\n    return a / b\nexcept (ZeroDivisionError, TypeError):\n    return None"],
    solution: { code: py`
def safe_ratio(a, b):
    try:
        return a / b
    except (ZeroDivisionError, TypeError):
        return None
`, explanation: "Only the expected error types are caught." } }),

  r({ id: "rv-files-paths", concept: "files-paths", title: "Append to a log",
    instructions: md`Write \`log(path, message)\` that appends the message plus a newline to the file (creating it if needed) and returns the number of lines now in the file.`,
    starter: py`
def log(path, message):
    pass
`,
    tests: [
      { id: "append", name: "Appends and counts lines", code: py`
check_equal([call("log", "run.log", "start"), call("log", "run.log", "end")], [1, 2])
check_equal(read_file("run.log"), "start\nend\n")
` },
      { id: "fresh", name: "Creates new files", code: py`check_equal(call("log", "other.log", "x"), 1)` },
    ],
    hints: ["Mode \"a\" appends and creates the file if missing.", "Write message + \"\\n\", then read the file back to count lines.", "with open(path, \"a\", encoding=\"utf-8\") as f: f.write(message + \"\\n\")\nwith open(path, encoding=\"utf-8\") as f: return len(f.readlines())"],
    solution: { code: py`
def log(path, message):
    with open(path, "a", encoding="utf-8") as f:
        f.write(message + "\n")
    with open(path, encoding="utf-8") as f:
        return len(f.readlines())
`, explanation: "Append mode adds to the end; reading back counts the lines." } }),

  r({ id: "rv-csv", concept: "csv", title: "Filter rows to a new CSV",
    instructions: md`\`scores.csv\` has columns \`name,score\`. Write \`passing(in_path, out_path, threshold)\` that writes only rows with score ≥ threshold to out_path (same header) and returns how many rows were written.`,
    starter: py`
import csv

def passing(in_path, out_path, threshold):
    pass
`,
    files: { "scores.csv": "name,score\nAda,91\nAlan,58\nGrace,77\n" },
    tests: [
      { id: "count", name: "Returns 2 for threshold 70", code: py`check_equal(call("passing", "scores.csv", "p.csv", 70), 2)` },
      { id: "file", name: "Writes header and passing rows", code: py`
call("passing", "scores.csv", "p2.csv", 70)
check_equal(read_file("p2.csv").replace("\r\n", "\n").strip().splitlines(), ["name,score", "Ada,91", "Grace,77"])
` },
    ],
    hints: ["DictReader to read, DictWriter to write, with the same fieldnames.", "Convert score with int() before comparing.", "writer = csv.DictWriter(out, fieldnames=reader.fieldnames); writer.writeheader()"],
    solution: { code: py`
import csv

def passing(in_path, out_path, threshold):
    count = 0
    with open(in_path, newline="", encoding="utf-8") as src, open(out_path, "w", newline="", encoding="utf-8") as dst:
        reader = csv.DictReader(src)
        writer = csv.DictWriter(dst, fieldnames=reader.fieldnames)
        writer.writeheader()
        for row in reader:
            if int(row["score"]) >= threshold:
                writer.writerow(row)
                count += 1
    return count
`, explanation: "Reusing reader.fieldnames keeps the same header; scores are converted before comparing." } }),

  r({ id: "rv-json", concept: "json", title: "Merge settings",
    instructions: md`Write \`merge_settings(defaults_json, user_json)\` that parses both JSON strings and returns a JSON string of the merged dict (user values override defaults), with keys sorted.`,
    starter: py`
import json

def merge_settings(defaults_json, user_json):
    pass
`,
    tests: [
      { id: "merge", name: "User overrides defaults", code: py`check_equal(call("merge_settings", '{"model": "a", "temp": 0.7}', '{"temp": 0.2}'), '{"model": "a", "temp": 0.2}')` },
      { id: "empty", name: "Empty user settings", code: py`check_equal(call("merge_settings", '{"b": 1, "a": 2}', '{}'), '{"a": 2, "b": 1}')` },
    ],
    hints: ["json.loads both, combine the dicts, json.dumps the result.", "merged = {**defaults, **user} or defaults.update(user).", "return json.dumps(merged, sort_keys=True)"],
    solution: { code: py`
import json

def merge_settings(defaults_json, user_json):
    merged = json.loads(defaults_json)
    merged.update(json.loads(user_json))
    return json.dumps(merged, sort_keys=True)
`, explanation: "update overwrites matching keys; sort_keys gives a stable output." } }),

  r({ id: "rv-http-apis", concept: "http-apis", title: "Active users' cities",
    instructions: md`Using the practice API, write \`active_cities()\` that GETs \`https://api.practice.dev/users\` with the query parameter \`active=true\` and returns a sorted list of their cities (or [] if the request fails).`,
    starter: py`
import requests

def active_cities():
    pass
`,
    tests: [
      { id: "cities", name: "Returns the active users' cities", code: py`check_equal(call("active_cities"), ["Hampton", "London", "Manchester"])` },
      { id: "params", name: "Uses the active query parameter", code: py`check("active" in source, "Filter with the active=true query parameter.")` },
    ],
    hints: ["requests.get(url, params={...}) then check status_code.", "params={\"active\": \"true\"}", "return sorted(u[\"city\"] for u in r.json())"],
    solution: { code: py`
import requests

def active_cities():
    r = requests.get("https://api.practice.dev/users", params={"active": "true"})
    if r.status_code != 200:
        return []
    return sorted(u["city"] for u in r.json())
`, explanation: "The server filters by the parameter; we check the status before using the body." } }),

  r({ id: "rv-automation", concept: "automation", title: "Rename by extension",
    instructions: md`Write \`plan_renames(folder)\` returning a sorted list of \`(old_name, new_name)\` tuples for every \`.TXT\` or \`.Txt\` file (any case) whose extension isn't already lowercase \`.txt\`. Don't rename anything, just plan.`,
    starter: py`
from pathlib import Path

def plan_renames(folder):
    pass
`,
    files: { "in/a.TXT": "", "in/b.txt": "", "in/c.Txt": "", "in/d.md": "" },
    tests: [
      { id: "plan", name: "Plans the right renames", code: py`check_equal(call("plan_renames", "in"), [("a.TXT", "a.txt"), ("c.Txt", "c.txt")])` },
      { id: "dry", name: "Doesn't rename files", code: py`
call("plan_renames", "in")
import os
check("a.TXT" in os.listdir("in"), "plan_renames should not rename anything (dry run).")
` },
    ],
    hints: ["Loop over sorted(Path(folder).iterdir()) and look at each path's suffix.", "path.suffix.lower() == \".txt\" and path.suffix != \".txt\" identifies files to fix; path.with_suffix(\".txt\").name is the new name.", "plan.append((p.name, p.with_suffix(\".txt\").name))"],
    solution: { code: py`
from pathlib import Path

def plan_renames(folder):
    plan = []
    for p in sorted(Path(folder).iterdir()):
        if p.suffix.lower() == ".txt" and p.suffix != ".txt":
            plan.append((p.name, p.with_suffix(".txt").name))
    return plan
`, explanation: "Planning first (a dry run) lets you check the changes before applying them." } }),

  r({ id: "rv-prompt-templates", concept: "prompt-templates", title: "Numbered context block",
    instructions: md`Write \`qa_prompt(question, docs)\` returning: \`Answer using the documents.\`, a blank line, each doc as \`[1] text\`, \`[2] text\`… on its own line, a blank line, then \`Question: <question>\`.`,
    starter: py`
def qa_prompt(question, docs):
    pass
`,
    tests: [
      { id: "ex", name: "Builds the prompt", code: py`check_equal(call("qa_prompt", "Who?", ["Ada wrote code.", "Alan broke codes."]), "Answer using the documents.\n\n[1] Ada wrote code.\n[2] Alan broke codes.\n\nQuestion: Who?")` },
      { id: "one", name: "Works with one doc", code: py`check_equal(call("qa_prompt", "Q", ["D"]), "Answer using the documents.\n\n[1] D\n\nQuestion: Q")` },
    ],
    hints: ["Build the numbered lines with enumerate, join them with newlines, then assemble the whole string.", "enumerate(docs, start=1) gives numbers starting at 1.", "block = \"\\n\".join(f\"[{i}] {d}\" for i, d in enumerate(docs, start=1))"],
    solution: { code: py`
def qa_prompt(question, docs):
    block = "\n".join(f"[{i}] {d}" for i, d in enumerate(docs, start=1))
    return f"Answer using the documents.\n\n{block}\n\nQuestion: {question}"
`, explanation: "Numbering documents lets a model (and you) cite which source an answer came from." } }),

  r({ id: "rv-parsing-ai-output", concept: "parsing-ai-output", title: "Extract a list of tags",
    instructions: md`A model was asked for a JSON list of tags but may add chatter. Write \`parse_tags(text)\` that finds the first \`[\` and last \`]\`, parses the JSON list, and returns lowercase, stripped, **unique** tags in first-seen order. Return \`[]\` if parsing fails or the result isn't a list of strings.`,
    starter: py`
import json

def parse_tags(text):
    pass
`,
    tests: [
      { id: "ex", name: "Parses tags from chatter", code: py`check_equal(call("parse_tags", 'Tags: ["AI", " python", "ai", "Data"] hope it helps'), ["ai", "python", "data"])` },
      { id: "bad", name: "Bad output → []", code: py`check_equal([call("parse_tags", "no tags"), call("parse_tags", "[1, 2]"), call("parse_tags", "[broken")], [[], [], []])` },
    ],
    hints: ["Use find/rfind for the brackets, json.loads in try/except, then validate every item is a str.", "Keep a set of seen tags to skip duplicates while preserving order.", "if not isinstance(data, list) or not all(isinstance(t, str) for t in data): return []"],
    solution: { code: py`
import json

def parse_tags(text):
    start, end = text.find("["), text.rfind("]")
    if start == -1 or end < start:
        return []
    try:
        data = json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return []
    if not isinstance(data, list) or not all(isinstance(t, str) for t in data):
        return []
    result, seen = [], set()
    for t in data:
        t = t.strip().lower()
        if t not in seen:
            seen.add(t)
            result.append(t)
    return result
`, explanation: "Extract, parse safely, validate the shape, then normalise and de-duplicate." } }),

  r({ id: "rv-ai-evaluation", concept: "ai-evaluation", title: "Exact-match and keyword scores",
    instructions: md`Write \`score(answer, expected, keywords)\` returning a dict with \`"exact"\` (1 if the stripped, lowercased answer equals expected, else 0) and \`"keywords"\`: the fraction of keywords found in the lowercased answer, rounded to 2 decimals (0.0 if no keywords).`,
    starter: py`
def score(answer, expected, keywords):
    pass
`,
    tests: [
      { id: "ex", name: "Scores an answer", code: py`check_equal(call("score", "Paris is the capital of France", "paris", ["paris", "france", "city"]), {"exact": 0, "keywords": 0.67})` },
      { id: "exact", name: "Exact match and no keywords", code: py`check_equal(call("score", " PARIS ", "paris", []), {"exact": 1, "keywords": 0.0})` },
    ],
    hints: ["Normalise the answer once.", "Count keywords with a loop or sum(k in text for k in keywords).", "round(found / len(keywords), 2) if keywords else 0.0"],
    solution: { code: py`
def score(answer, expected, keywords):
    text = answer.strip().lower()
    exact = 1 if text == expected.strip().lower() else 0
    found = sum(1 for k in keywords if k.lower() in text)
    kw = round(found / len(keywords), 2) if keywords else 0.0
    return {"exact": exact, "keywords": kw}
`, explanation: "Exact match is strict; keyword coverage gives partial credit for free-text answers." } }),

  r({ id: "rv-retry-patterns", concept: "retry-patterns", title: "Backoff schedule",
    instructions: md`Write \`backoff_schedule(attempts, base=1.0, cap=10.0)\` returning the list of waits between attempts: \`base * 2 ** i\` for i in 0..attempts-2, each capped at \`cap\`. (There's no wait after the last attempt.)`,
    starter: py`
def backoff_schedule(attempts, base=1.0, cap=10.0):
    pass
`,
    tests: [
      { id: "ex", name: "5 attempts → [1, 2, 4, 8]", code: py`check_equal(call("backoff_schedule", 5), [1.0, 2.0, 4.0, 8.0])` },
      { id: "cap", name: "Caps long waits; 1 attempt → []", code: py`check_equal([call("backoff_schedule", 6, base=2, cap=10), call("backoff_schedule", 1)], [[2, 4, 8, 10, 10], []])` },
    ],
    hints: ["attempts - 1 waits in total.", "min(base * 2 ** i, cap) caps each wait.", "return [min(base * 2 ** i, cap) for i in range(attempts - 1)]"],
    solution: { code: py`
def backoff_schedule(attempts, base=1.0, cap=10.0):
    return [min(base * 2 ** i, cap) for i in range(attempts - 1)]
`, explanation: "Exponential growth with a cap keeps waits reasonable." } }),
  // v2 additions: one targeted review item per new concept (SPEC-v2-changes.md line 5)
  r({ id: "rv-program-flow", concept: "program-flow", title: "Rectangle report",
    instructions: md`A rectangle is 3 by 4. Print exactly \`Area: 12\` then \`Perimeter: 14\`, letting Python calculate both numbers with expressions (don't type 12 or 14).`,
    starter: py`# two print statements with expressions
`,
    tests: [
      { id: "out", name: "Prints the two lines", code: py`check_equal(output_lines(), ["Area: 12", "Perimeter: 14"])` },
      { id: "expr", name: "Numbers come from expressions", code: py`check("12" not in source and "14" not in source, "Let Python calculate 12 and 14 from 3 and 4.")` },
    ],
    hints: ["Area is width times height; perimeter is 2 times (width + height).", "Brackets make the addition happen before the multiplication.", "print(\"Area:\", 3 * 4) and print(\"Perimeter:\", 2 * (3 + 4))"],
    solution: { code: py`
print("Area:", 3 * 4)
print("Perimeter:", 2 * (3 + 4))
`, explanation: "Each expression is evaluated to a value before print shows it; brackets control the order of operations." } }),

  r({ id: "rv-data-validation", concept: "data-validation", title: "Check an age field",
    instructions: md`Write \`check_age(value)\` that returns \`"ok"\` for an int (not a bool) from 0 to 130, \`"not a number"\` for anything that isn't an int (including bools, floats and strings), and \`"out of range"\` for other ints.`,
    starter: py`
def check_age(value):
    pass
`,
    tests: [
      { id: "ok", name: "Valid ages", code: py`check_equal([call("check_age", v) for v in (0, 36, 130)], ["ok", "ok", "ok"])` },
      { id: "range", name: "Out of range", code: py`check_equal([call("check_age", v) for v in (-1, 131)], ["out of range", "out of range"])` },
      { id: "type", name: "Wrong types (including True)", code: py`check_equal([call("check_age", v) for v in ("36", 36.0, True, None)], ["not a number"] * 4)` },
    ],
    hints: ["Check the type first, then the range.", "isinstance(True, int) is True, so exclude bools explicitly.", "if isinstance(value, bool) or not isinstance(value, int): return \"not a number\""],
    solution: { code: py`
def check_age(value):
    if isinstance(value, bool) or not isinstance(value, int):
        return "not a number"
    if not 0 <= value <= 130:
        return "out of range"
    return "ok"
`, explanation: "Type check first (excluding bools), then range check, so every value gets exactly one clear answer." } }),

  r({ id: "rv-command-line", concept: "command-line", title: "Reverse the arguments",
    instructions: md`Write a script that prints \`N args: ...\` with the number of command-line arguments and the arguments in reverse order, separated by spaces. \`a b c\` → \`3 args: c b a\`; no arguments → \`0 args:\`.`,
    starter: py`
import sys
`,
    argv: ["a", "b", "c"],
    tests: [
      { id: "three", name: "a b c → 3 args: c b a", code: py`check_equal(output_lines(run_program(argv=["a", "b", "c"])), ["3 args: c b a"])` },
      { id: "none", name: "No arguments → 0 args:", code: py`check_equal(output_lines(run_program(argv=[])), ["0 args:"])` },
    ],
    hints: ["The real arguments are sys.argv without its first item.", "sys.argv[1:] slices off the script name; [::-1] reverses a list.", "args = sys.argv[1:]; print(f\"{len(args)} args: {' '.join(args[::-1])}\")"],
    solution: { code: py`
import sys

args = sys.argv[1:]
print(f"{len(args)} args: {' '.join(args[::-1])}")
`, explanation: "sys.argv[0] is the script name, so the arguments are sys.argv[1:]; slicing with [::-1] reverses them." } }),

  r({ id: "rv-data-transformation", concept: "data-transformation", title: "Rename and convert",
    instructions: md`Write \`tidy(rows)\` that turns rows like \`{"Name": " ada ", "Age": "36"}\` into \`{"name": "ada", "age": 36}\` (name stripped and lower-cased, age as an int). Skip rows whose age isn't a whole number.`,
    starter: py`
def tidy(rows):
    pass
`,
    tests: [
      { id: "basic", name: "Renames, cleans and converts", code: py`check_equal(call("tidy", [{"Name": " Ada ", "Age": "36"}, {"Name": "ALAN", "Age": "41"}]), [{"name": "ada", "age": 36}, {"name": "alan", "age": 41}])` },
      { id: "skip", name: "Skips rows with a bad age", code: py`check_equal(call("tidy", [{"Name": "x", "Age": "n/a"}, {"Name": "y", "Age": " 7 "}]), [{"name": "y", "age": 7}])` },
    ],
    hints: ["Build a new list of new dicts; don't modify the input rows.", "int(\" 7 \") works (spaces are allowed) but int(\"n/a\") raises ValueError.", "try: age = int(row[\"Age\"]) except ValueError: continue"],
    solution: { code: py`
def tidy(rows):
    out = []
    for row in rows:
        try:
            age = int(row["Age"])
        except ValueError:
            continue
        out.append({"name": row["Name"].strip().lower(), "age": age})
    return out
`, explanation: "Each row is converted explicitly; rows that can't be converted are skipped deliberately rather than crashing or becoming zeros." } }),

  r({ id: "rv-ai-datasets", concept: "ai-datasets", title: "Win rate with ties",
    instructions: md`\`results\` is a list of row winners like \`["A", "B", "tie"]\`. Write \`win_rate(results, version)\` returning the fraction of rows won by \`version\`, counting a tie as half a win. Return \`0.0\` for an empty list.`,
    starter: py`
def win_rate(results, version):
    pass
`,
    tests: [
      { id: "basic", name: "['A','B','A','tie'] → A 0.625, B 0.375", code: py`
check_close(call("win_rate", ["A", "B", "A", "tie"], "A"), 0.625)
check_close(call("win_rate", ["A", "B", "A", "tie"], "B"), 0.375)
` },
      { id: "empty", name: "Empty → 0.0", code: py`check_equal(call("win_rate", [], "A"), 0.0)` },
    ],
    hints: ["Count wins and ties, then divide by the number of rows.", "results.count(version) and results.count(\"tie\") do the counting.", "return (results.count(version) + 0.5 * results.count(\"tie\")) / len(results) if results else 0.0"],
    solution: { code: py`
def win_rate(results, version):
    if not results:
        return 0.0
    return (results.count(version) + 0.5 * results.count("tie")) / len(results)
`, explanation: "Ties are shared evenly, and the empty case is handled before dividing." } }),
];
