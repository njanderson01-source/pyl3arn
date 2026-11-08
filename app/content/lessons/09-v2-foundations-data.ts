// v2 curriculum additions (SPEC-v2-changes.md line 5): foundations "what programs are, statements,
// expressions, values, basic program flow" and data handling "structured data + validation".
import { md, py, type Lesson } from "../schema";

export const statementsExpressions: Lesson = {
  id: "statements-expressions",
  stage: "foundations",
  order: 2,
  title: "Statements, expressions and values",
  summary: "What a program is made of: statements that do things, expressions that produce values, and the order they run in.",
  minutes: 15,
  concepts: ["program-flow"],
  prerequisites: ["first-program"],
  objective: "Tell statements from expressions, predict the value an expression produces, and trace a program's flow line by line.",
  whyItMatters: md`
    When code does something unexpected, the fix almost always starts with two questions: *what value did this
    expression produce?* and *which line ran when?* AI scripts are long chains of small expressions (building a
    prompt, counting tokens, computing a score), so being able to trace them in your head is the core debugging skill.
  `,
  explanation: md`
    A **program** is a sequence of **statements**. A statement is one complete instruction, usually one line:
    \`print("hi")\` is a statement. Python runs statements **one after another, top to bottom** (this order is the
    program's **flow**). Later lessons add statements that choose (\`if\`) or repeat (\`for\`), but the default is
    always: next line.

    An **expression** is a piece of code that Python **evaluates to a value**:

    - \`42\`, \`"hello"\` and \`4.5\` are the simplest expressions: they *are* values
    - \`24 * 60\` evaluates to the value \`1440\`
    - \`"AI" + "!"\` evaluates to the value \`"AI!"\`

    Expressions live *inside* statements. In \`print(24 * 60)\`, Python first evaluates the expression \`24 * 60\`
    to \`1440\`, then the \`print\` statement shows that value.

    Every value has a **type**: \`1440\` is a whole number, \`4.5\` a decimal number, \`"hello"\` text. The type decides
    what an operator does: \`2 + 3\` adds numbers, \`"2" + "3"\` joins text into \`"23"\`, and mixing them
    (\`"2" + 3\`) is a \`TypeError\`.

    (In the next lesson you'll meet the **assignment statement** \`name = value\`, which stores a value so later
    statements can use it.)
  `,
  syntax: {
    code: py`
print(24 * 60)          # statement containing the expression 24 * 60
print("AI" + "!")       # + joins text
print("Half:", 9 / 2)   # / always gives a decimal number
print(2 + 3 * 4)        # * happens before +
print((2 + 3) * 4)      # brackets change the order
`,
    notes: md`
      - A statement *does* something; an expression *is worth* something.
      - Python evaluates the innermost / highest-priority parts of an expression first, like maths.
      - Values of different types behave differently with the same operator.
    `,
  },
  example: {
    code: py`
print("Planning a study week")
print("Days:", 7)
print("Minutes per day:", 25)
print("Minutes per week:", 7 * 25)
print("Hours per week:", 7 * 25 / 60)
print("Done planning")
`,
    walkthrough: md`
      Python runs the six statements in order. Lines 2–3 print plain values. On line 4 the expression \`7 * 25\`
      is evaluated to \`175\` *before* printing. Line 5 evaluates left to right: \`7 * 25\` is \`175\`, then
      \`175 / 60\` is about \`2.9166\`. The last line runs only after everything above it.
    `,
  },
  reverseEngineering: {
    prompt: "Read the example and its output, then answer.",
    questions: [
      { q: "Which parts of line 4 are values, and which part is an expression that needs evaluating?", a: "\"Minutes per week:\" is a text value; 7 * 25 is an expression that Python evaluates to 175 before print runs." },
      { q: "Why does line 5 print a decimal number?", a: "Division with / always produces a decimal (float) value, even when the inputs are whole numbers." },
      { q: "What would happen to the output if you moved the last line to the top?", a: "\"Done planning\" would be printed first, because statements run top to bottom in the order they're written." },
    ],
  },
  prediction: {
    code: py`
print(2 + 3)
print("2 + 3")
print("2" + "3")
`,
    question: "What will this program print?",
    choices: ["5\n5\n5", "5\n2 + 3\n23", "5\n2 + 3\n5", "2 + 3\n2 + 3\n23"],
    answer: 1,
    explanation: "Line 1 is a number expression (5). Line 2 is a text value, printed as-is. Line 3 joins two text values into \"23\".",
  },
  experiment: {
    instructions: md`Run this, then change the expressions and predict each result *before* you run again.`,
    code: py`
print("Tokens in 3 prompts of 250:", 3 * 250)
print("Cost at 0.002 per 1000 tokens:", 3 * 250 / 1000 * 0.002)
print("Ha" * 3)
print("Line", 4, "runs after line", 3)
`,
    tryThis: [
      "Change 3 * 250 to 3 + 250. What changes, and why?",
      "Try print(\"Ha\" + 3). Read the error type: which two types did you mix?",
      "Add brackets to line 2 so the division happens last. Does the value change?",
      "Swap lines 1 and 4. Does the output order follow the code order?",
    ],
  },
  exercise: {
    id: "statements-expressions-ex",
    title: "Let Python do the arithmetic",
    instructions: md`
      Write a program that prints exactly these three lines:

      1. \`Minutes in a day: 1440\`
      2. \`Seconds in an hour: 3600\`
      3. \`Done\`

      Don't type the numbers 1440 or 3600 yourself: make Python calculate them with **expressions**
      (for example from 24 and 60).
    `,
    starter: py`
# Print the three lines. Let Python calculate the numbers.
`,
    tests: [
      { id: "lines", name: "Prints the three lines in order", code: py`check_equal(output_lines(), ["Minutes in a day: 1440", "Seconds in an hour: 3600", "Done"])` },
      { id: "expressions", name: "Calculates the numbers with expressions", code: py`
check("1440" not in source and "3600" not in source, "Don't type 1440 or 3600; write an expression such as 24 * 60 instead.")
check("*" in source, "Use the * operator to multiply.")
` },
    ],
    hints: [
      "Each line comes from one print statement. The numbers should come from expressions that Python evaluates.",
      "There are 24 hours of 60 minutes in a day, and 60 minutes of 60 seconds in an hour. print can show text and a value separated by a comma.",
      "print(\"Minutes in a day:\", 24 * 60) is the first line. Build the second the same way, then print(\"Done\").",
    ],
    solution: {
      code: py`
# Python evaluates each expression before printing it
print("Minutes in a day:", 24 * 60)
print("Seconds in an hour:", 60 * 60)
print("Done")
`,
      explanation: "24 * 60 and 60 * 60 are expressions; Python evaluates them to 1440 and 3600, then each print statement shows the text and the value. The statements run in order, so Done comes last.",
    },
    concepts: ["program-flow"],
  },
  drill: {
    id: "drill-text-plus-number",
    title: "Text plus a number",
    errorType: "TypeError",
    scenario: "This program should print `Total minutes: 150` (the value of 6 * 25).",
    buggyCode: py`
print("Total minutes: " + 6 * 25)
`,
    tests: [
      { id: "runs", name: "Runs without errors", code: py`check(error is None, f"Still stops with {error and error['type']}.")` },
      { id: "out", name: "Prints 'Total minutes: 150'", code: py`check_equal(output_lines(), ["Total minutes: 150"])` },
    ],
    what: "A TypeError means an operation was used on a type of value that doesn't support it.",
    why: "Python evaluates 6 * 25 to the number 150, then tries \"Total minutes: \" + 150. + can join two texts or add two numbers, but not a text and a number.",
    where: "Line 1. The message says it can only concatenate str (not \"int\") to str, naming the two types involved.",
    diagnose: "Evaluate the expression step by step: what is the value (and type) on each side of the + at the moment it runs?",
    fix: "Give print two separate values instead of joining them: print(\"Total minutes:\", 6 * 25).",
    prevent: "When you mix text and numbers in output, pass them to print separated by commas (or use an f-string, coming soon).",
    hints: [
      "Read the error type and message. Which two types does it mention?",
      "6 * 25 is evaluated first and becomes the number 150. What happens when you + a text and a number?",
      "Use a comma instead of +: print(\"Total minutes:\", 6 * 25). print adds the space.",
    ],
    solution: { code: py`
print("Total minutes:", 6 * 25)
`, explanation: "Passing the text and the number as two separate values lets print display both, with a space between them." },
    concepts: ["program-flow", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain the difference between a statement and an expression, and describe the order in which Python runs a program.",
    keyPoints: [
      "A statement is a complete instruction (it does something), like print(...).",
      "An expression is evaluated to a value, like 24 * 60 → 1440; expressions sit inside statements.",
      "Statements run one at a time from top to bottom unless code changes the flow.",
      "The type of the values decides what an operator does (2 + 3 vs \"2\" + \"3\").",
    ],
  },
  masteryCheck: [
    { id: "se-q1", concept: "program-flow", prompt: "Which of these is an expression that Python evaluates to a value?", choices: ["print(\"hi\")", "3 * 7", "# note", "Nothing here is an expression"], answer: 1, explanation: "3 * 7 evaluates to 21. print(...) is a statement; # starts a comment." },
    { id: "se-q2", concept: "program-flow", prompt: "What does this print?", code: "print(10 - 2 * 3)", choices: ["24", "4", "10 - 2 * 3", "Error"], answer: 1, explanation: "* is evaluated before -, so it's 10 - 6 = 4." },
    { id: "se-q3", concept: "program-flow", prompt: "What does this print?", code: "print(\"B\")\nprint(\"A\")\nprint(\"B\" + \"A\")", choices: ["B\nA\nBA", "A\nB\nBA", "BA\nB\nA", "B\nA\nB A"], answer: 0, explanation: "Statements run top to bottom, and + joins the two texts with no space." },
    { id: "se-q4", concept: "program-flow", prompt: "Why does print(\"Age: \" + 30) fail?", choices: ["print can't show numbers", "+ can't join text and a number (TypeError)", "30 is too big", "Missing quotes around print"], answer: 1, explanation: "Mixing a str and an int with + raises TypeError; pass them as separate values instead." },
  ],
};

export const dataValidation: Lesson = {
  id: "data-validation",
  stage: "data",
  order: 5,
  title: "Validating structured data",
  summary: "Check records for missing fields, wrong types and impossible values, and report problems instead of crashing or silently using bad data.",
  minutes: 30,
  concepts: ["data-validation"],
  prerequisites: ["json"],
  objective: "Validate dict records (required keys, types, allowed values, ranges), collect clear error messages, and separate valid from invalid records.",
  whyItMatters: md`
    Real data is messy: a CSV export with a blank column, an API that sometimes returns \`"score": "high"\`, a
    labelled dataset with a typo in one label. If you feed that straight into a report or a model evaluation, you
    either crash halfway or, worse, get **wrong numbers that look right**. Validating data at the boundary (right
    after loading it) is how practical AI scripts stay trustworthy.
  `,
  explanation: md`
    **Structured data** is data with a known shape, like a list of dicts where each dict should have the same keys.
    **Validation** means checking each record against rules before you use it:

    1. **Required keys**: is \`"text"\` present? (\`"text" in record\`)
    2. **Types**: is \`record["id"]\` an int? (\`isinstance(value, int)\`). Careful: \`True\` counts as an int in
       Python, so exclude bools explicitly when it matters.
    3. **Allowed values**: is the label one of a known set? (\`label in {"positive", "negative"}\`)
    4. **Ranges**: is a score between 0 and 1? (\`0 <= score <= 1\`)

    A good validator **doesn't stop at the first problem** and doesn't crash: it returns a list of readable
    messages such as \`"label: missing"\`, so you can fix the data in one pass. An empty list means the record is valid.

    Then you **split** the data: keep valid records for processing, and report invalid ones with their position
    (index) so a human can find them. Never quietly "fix" bad data by guessing (for example treating a missing
    score as 0); that silently changes your results.
  `,
  syntax: {
    code: py`
record = {"id": 7, "text": "Great app", "label": "positive"}

problems = []
if "text" not in record:
    problems.append("text: missing")
if not isinstance(record.get("id"), int) or isinstance(record.get("id"), bool):
    problems.append("id: must be an integer")
if record.get("label") not in {"positive", "negative", "neutral"}:
    problems.append("label: not allowed")
print(problems)   # [] means valid
`,
    notes: md`
      - \`isinstance(value, (int, float))\` accepts either type.
      - \`record.get(key)\` returns \`None\` for missing keys instead of raising \`KeyError\`.
      - Collect messages in a list; decide what to do with them afterwards.
    `,
  },
  example: {
    code: py`
import json

raw = '[{"id": 1, "text": "Love it", "label": "positive"}, {"id": 2, "label": "angry"}, {"id": "3", "text": "Meh", "label": "neutral"}]'
records = json.loads(raw)
LABELS = {"positive", "negative", "neutral"}

for index, rec in enumerate(records):
    problems = []
    if not isinstance(rec.get("id"), int):
        problems.append("id: must be an integer")
    if "text" not in rec:
        problems.append("text: missing")
    if rec.get("label") not in LABELS:
        problems.append("label: not allowed")
    status = "OK" if not problems else "; ".join(problems)
    print(index, status)
`,
    walkthrough: md`
      The JSON text is parsed into a list of three dicts. For each record (with its index from \`enumerate\`) we run
      every rule and collect messages. Record 0 passes. Record 1 has no \`"text"\` and an unknown label, and **both**
      problems are reported. Record 2's id is the text \`"3"\`, not the number 3: exactly the kind of problem that
      would slip through without validation.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the example's output.",
    questions: [
      { q: "Why is record 2 reported even though its id looks like 3?", a: "Its id is the string \"3\" (in quotes in the JSON), and the rule requires an int." },
      { q: "Why does record 1 show two messages instead of stopping at the first?", a: "The loop checks every rule and appends each problem to the list before reporting." },
      { q: "What would happen if we skipped validation and computed len(rec[\"text\"]) for every record?", a: "Record 1 would raise KeyError: 'text' and the whole script would stop." },
    ],
  },
  prediction: {
    code: py`
rec = {"score": True}
print(isinstance(rec["score"], int))
print(isinstance(rec["score"], bool))
print("label" in rec)
`,
    question: "What does this print?",
    choices: ["False\nTrue\nFalse", "True\nTrue\nFalse", "True\nFalse\nFalse", "False\nTrue\nTrue"],
    answer: 1,
    explanation: "In Python bool is a subtype of int, so isinstance(True, int) is True. That's why validators exclude bools explicitly. \"label\" isn't a key, so the last line is False.",
  },
  experiment: {
    instructions: md`Run the validator, then add your own broken records and see which rules catch them.`,
    code: py`
def check(rec):
    problems = []
    if not isinstance(rec.get("price"), (int, float)) or isinstance(rec.get("price"), bool):
        problems.append("price: must be a number")
    elif rec["price"] < 0:
        problems.append("price: must not be negative")
    if not str(rec.get("name", "")).strip():
        problems.append("name: missing")
    return problems

print(check({"name": "Pen", "price": 1.5}))
print(check({"name": "  ", "price": -2}))
print(check({"price": "free"}))
`,
    tryThis: [
      "Add a record with price True. Which message appears, and why is the bool check needed?",
      "Add a rule: price must be at most 1000.",
      "What does check({}) return? Is every problem reported?",
    ],
  },
  exercise: {
    id: "data-validation-ex",
    title: "Validate a labelled dataset",
    instructions: md`
      Write \`validate_record(record)\` that returns a **list of problem messages** (empty if valid), checking in this order:

      | field | rule | message if broken |
      |---|---|---|
      | (whole record) | must be a dict; if not, return only this message | \`not an object\` |
      | \`id\` | required | \`id: missing\` |
      | \`id\` | an int (not a bool) | \`id: must be an integer\` |
      | \`text\` | required | \`text: missing\` |
      | \`text\` | a string that isn't empty/blank | \`text: must be a non-empty string\` |
      | \`label\` | required | \`label: missing\` |
      | \`label\` | one of positive, negative, neutral | \`label: must be one of negative, neutral, positive\` |
      | \`score\` | optional; if present, a number (not a bool) from 0 to 1 | \`score: must be a number between 0 and 1\` |

      Then write \`split_valid(records)\` returning a tuple \`(valid, problems)\`: \`valid\` is the list of valid
      records in their original order, \`problems\` is a dict \`{index: [messages]}\` for the invalid ones.
    `,
    starter: py`
LABELS = {"positive", "negative", "neutral"}

def validate_record(record):
    pass

def split_valid(records):
    pass

data = [
    {"id": 1, "text": "Works great", "label": "positive", "score": 0.9},
    {"id": 2, "text": "  ", "label": "negative"},
    {"id": "3", "label": "happy", "score": 7},
]
print(split_valid(data))
`,
    tests: [
      { id: "valid", name: "A valid record has no problems", code: py`
check_equal(call("validate_record", {"id": 1, "text": "ok", "label": "neutral"}), [])
check_equal(call("validate_record", {"id": 2, "text": "ok", "label": "negative", "score": 0}), [])
` },
      { id: "missing", name: "Reports every missing field, in order", code: py`check_equal(call("validate_record", {}), ["id: missing", "text: missing", "label: missing"])` },
      { id: "types", name: "Rejects wrong types (including bools)", code: py`
check_equal(call("validate_record", {"id": "3", "text": 5, "label": "happy"}), ["id: must be an integer", "text: must be a non-empty string", "label: must be one of negative, neutral, positive"])
check_equal(call("validate_record", {"id": True, "text": "x", "label": "positive"}), ["id: must be an integer"])
check_equal(call("validate_record", {"id": 1, "text": "   ", "label": "positive"}), ["text: must be a non-empty string"])
` },
      { id: "score", name: "Checks the optional score", code: py`
msg = ["score: must be a number between 0 and 1"]
base = {"id": 1, "text": "x", "label": "positive"}
check_equal(call("validate_record", {**base, "score": 1.5}), msg)
check_equal(call("validate_record", {**base, "score": "0.5"}), msg)
check_equal(call("validate_record", {**base, "score": False}), msg)
check_equal(call("validate_record", {**base, "score": 1}), [])
` },
      { id: "not-dict", name: "Non-dict records don't crash", code: py`
check_equal(call("validate_record", ["id", 1]), ["not an object"])
check_equal(call("validate_record", None), ["not an object"])
` },
      { id: "split", name: "split_valid separates valid and invalid records", code: py`
good1 = {"id": 1, "text": "a", "label": "positive"}
good2 = {"id": 4, "text": "b", "label": "negative"}
valid, problems = call("split_valid", [good1, {"id": 2}, "oops", good2])
check_equal(valid, [good1, good2])
check_equal(problems, {1: ["text: missing", "label: missing"], 2: ["not an object"]})
check_equal(call("split_valid", []), ([], {}))
` },
    ],
    hints: [
      "Start with an empty list, run each rule in the table's order, append a message when a rule fails, and return the list. Check 'missing' before checking the type.",
      "Use if/elif per field: if \"id\" not in record → missing; elif not isinstance(record[\"id\"], int) or isinstance(record[\"id\"], bool) → wrong type. For score, only check when \"score\" in record.",
      "For split_valid, loop with for index, rec in enumerate(records): errors = validate_record(rec); if errors: problems[index] = errors, else valid.append(rec). Return valid, problems.",
    ],
    solution: {
      code: py`
LABELS = {"positive", "negative", "neutral"}

def validate_record(record):
    if not isinstance(record, dict):
        return ["not an object"]
    problems = []
    if "id" not in record:
        problems.append("id: missing")
    elif not isinstance(record["id"], int) or isinstance(record["id"], bool):
        problems.append("id: must be an integer")
    if "text" not in record:
        problems.append("text: missing")
    elif not isinstance(record["text"], str) or not record["text"].strip():
        problems.append("text: must be a non-empty string")
    if "label" not in record:
        problems.append("label: missing")
    elif not isinstance(record["label"], str) or record["label"] not in LABELS:
        problems.append("label: must be one of negative, neutral, positive")
    if "score" in record:
        score = record["score"]
        if isinstance(score, bool) or not isinstance(score, (int, float)) or not 0 <= score <= 1:
            problems.append("score: must be a number between 0 and 1")
    return problems

def split_valid(records):
    valid = []
    problems = {}
    for index, rec in enumerate(records):
        errors = validate_record(rec)
        if errors:
            problems[index] = errors
        else:
            valid.append(rec)
    return valid, problems

data = [
    {"id": 1, "text": "Works great", "label": "positive", "score": 0.9},
    {"id": 2, "text": "  ", "label": "negative"},
    {"id": "3", "label": "happy", "score": 7},
]
print(split_valid(data))
`,
      explanation: "Each field is checked with if/elif so a missing key is reported once and its type is only checked when it exists. Bools are excluded explicitly because True is an int in Python. split_valid never guesses: invalid records are kept aside with their index and messages.",
    },
    concepts: ["data-validation"],
  },
  drill: {
    id: "drill-missing-as-zero",
    title: "The average that looked fine",
    errorType: "IncorrectDataHandling",
    scenario: "average_score(records) should return the average of the scores that are present (records without a score are skipped), or None if no record has a score. It runs without errors, but the numbers are wrong.",
    buggyCode: py`
def average_score(records):
    total = 0
    for rec in records:
        total += rec.get("score", 0)
    return total / len(records)

print(average_score([{"score": 1.0}, {"text": "no score"}, {"score": 0.5}]))
`,
    tests: [
      { id: "skip", name: "Skips records without a score", code: py`check_close(call("average_score", [{"score": 1.0}, {"text": "no score"}, {"score": 0.5}]), 0.75)` },
      { id: "all", name: "Averages when every record has a score", code: py`check_close(call("average_score", [{"score": 0.2}, {"score": 0.4}]), 0.3)` },
      { id: "none", name: "Returns None when there are no scores", code: py`
check(call("average_score", []) is None, "An empty list should give None, not crash.")
check(call("average_score", [{"text": "a"}]) is None, "No scores at all should give None.")
` },
    ],
    what: "Incorrect data handling: the program runs, but it treats missing data as if it were real data, so the result is silently wrong.",
    why: "rec.get(\"score\", 0) turns a missing score into 0, and len(records) counts records that had no score. The missing value drags the average down (0.5 instead of 0.75). With no records it also divides by zero.",
    where: "Line 4 (the default 0) and line 5 (dividing by the number of records instead of the number of scores).",
    diagnose: "Work it out by hand for the sample data and compare. Ask: what does my code do with a record that has no score? Is 'missing' the same as 'zero' here?",
    fix: "Collect only the scores that exist (if \"score\" in rec), then divide by how many you collected; return None if there are none.",
    prevent: "Decide explicitly how missing data should be treated, and never let a default value like 0 stand in for 'unknown' in a calculation. Test with a record that's missing the field.",
    hints: [
      "The code runs, so look at the logic. What value does a record without a score contribute to the total?",
      "Missing isn't zero here. Also, which count should you divide by: all records, or only records with a score?",
      "scores = [rec[\"score\"] for rec in records if \"score\" in rec]; if not scores: return None; return sum(scores) / len(scores)",
    ],
    solution: { code: py`
def average_score(records):
    scores = []
    for rec in records:
        if "score" in rec:
            scores.append(rec["score"])
    if not scores:
        return None
    return sum(scores) / len(scores)

print(average_score([{"score": 1.0}, {"text": "no score"}, {"score": 0.5}]))
`, explanation: "Only real scores are averaged, and the divisor is the number of scores. When nothing is known, the function says so (None) instead of inventing a number." },
    concepts: ["data-validation", "dicts"],
  },
  explainBack: {
    prompt: "Explain how you'd validate a list of records loaded from JSON before using them, and why you shouldn't fill in missing values with defaults.",
    keyPoints: [
      "Check required keys, types, allowed values and ranges for each record.",
      "Collect all problems as readable messages instead of stopping or crashing at the first one.",
      "Keep valid records and report invalid ones with their index so they can be fixed.",
      "Guessing (e.g. missing = 0) silently changes results; missing data must be handled explicitly.",
    ],
  },
  masteryCheck: [
    { id: "dv-q1", concept: "data-validation", prompt: "What does isinstance(True, int) return?", choices: ["False", "True", "It raises TypeError", "None"], answer: 1, explanation: "bool is a subclass of int, so validators must exclude bools explicitly when they need a real integer." },
    { id: "dv-q2", concept: "data-validation", prompt: "A record is missing its \"score\". What's the most honest way to compute an average score?", choices: ["Treat it as 0", "Treat it as 1", "Skip it and divide by the number of scores present", "Crash with KeyError"], answer: 2, explanation: "Missing isn't zero; skip it and count only real values (and report how many were missing)." },
    { id: "dv-q3", concept: "data-validation", prompt: "Why should a validator return a list of messages rather than raising on the first problem?", choices: ["It's faster", "So all problems in a record can be fixed in one pass", "Lists use less memory", "Raising is not allowed in Python"], answer: 1, explanation: "Reporting everything at once makes fixing data much quicker." },
    { id: "dv-q4", concept: "data-validation", prompt: "Which check safely tests for a required key without crashing?", choices: ["record[\"text\"]", "\"text\" in record", "record.text", "len(record) > 0"], answer: 1, explanation: "The in operator checks keys; record[\"text\"] raises KeyError if it's missing." },
  ],
};
