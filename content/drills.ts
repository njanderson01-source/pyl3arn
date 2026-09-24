// Extra debugging drills (not tied to a single lesson), shown in the Debugging Gym.
// v2 addition: "incorrect data handling" drills (SPEC-v2-changes.md line 5: data handling + validation).
import { py, type Drill } from "./schema";

export const extraDrills: Drill[] = [
  {
    id: "drill-duplicate-emails",
    title: "Duplicates that weren't removed",
    errorType: "IncorrectDataHandling",
    scenario: "count_unique_emails(rows) should count distinct email addresses. The same person can appear with different capitalisation or stray spaces (e.g. ' Ada@Example.com' and 'ada@example.com' are the same address).",
    buggyCode: py`
def count_unique_emails(rows):
    seen = set()
    for row in rows:
        seen.add(row["email"])
    return len(seen)

rows = [{"email": " Ada@Example.com"}, {"email": "ada@example.com"}, {"email": "alan@example.com "}]
print(count_unique_emails(rows))
`,
    tests: [
      { id: "normalised", name: "Treats case and spaces as the same address", code: py`check_equal(call("count_unique_emails", [{"email": " Ada@Example.com"}, {"email": "ada@example.com"}, {"email": "alan@example.com "}]), 2)` },
      { id: "distinct", name: "Still counts truly different addresses", code: py`check_equal(call("count_unique_emails", [{"email": "a@x.io"}, {"email": "b@x.io"}]), 2)` },
    ],
    what: "Incorrect data handling: equal values written differently are treated as different, so the count is silently too high.",
    why: "A set removes exact duplicates only. ' Ada@Example.com' and 'ada@example.com' are different strings, although they are the same address.",
    where: "Line 4: the raw value is added to the set without normalising it.",
    diagnose: "Print the set. Do you see entries that a human would call the same?",
    fix: "Normalise before comparing: seen.add(row[\"email\"].strip().lower()).",
    prevent: "Decide on a canonical form for values you compare or group by (strip, lower-case) and apply it as soon as the data is read.",
    hints: [
      "The code runs. Print seen and look for 'duplicates' that differ only slightly.",
      "What makes ' Ada@Example.com' and 'ada@example.com' different strings?",
      "Add row[\"email\"].strip().lower() to the set instead of the raw value.",
    ],
    solution: { code: py`
def count_unique_emails(rows):
    seen = set()
    for row in rows:
        seen.add(row["email"].strip().lower())
    return len(seen)

rows = [{"email": " Ada@Example.com"}, {"email": "ada@example.com"}, {"email": "alan@example.com "}]
print(count_unique_emails(rows))
`, explanation: "Normalising each email to a canonical form (no surrounding spaces, lower case) makes equal addresses compare equal." },
    concepts: ["data-validation", "tuples-sets"],
  },
  {
    id: "drill-dates-as-text",
    title: "The latest date that wasn't",
    errorType: "IncorrectDataHandling",
    scenario: "latest(dates) receives dates as 'M/D/YYYY' text from a CSV export and should return the most recent one (as the original text).",
    buggyCode: py`
def latest(dates):
    return max(dates)

print(latest(["9/1/2026", "10/15/2026", "12/2/2025"]))
`,
    tests: [
      { id: "latest", name: "Finds the most recent date", code: py`check_equal(call("latest", ["9/1/2026", "10/15/2026", "12/2/2025"]), "10/15/2026")` },
      { id: "year", name: "The year matters most", code: py`check_equal(call("latest", ["12/31/2025", "1/1/2026"]), "1/1/2026")` },
    ],
    what: "Incorrect data handling: dates stored as text are compared as text, so the 'largest' string isn't the latest date.",
    why: "max compares strings character by character: \"9/1/2026\" beats \"10/15/2026\" because '9' > '1'. The month-first text format doesn't sort chronologically.",
    where: "Line 2: max() is applied to the raw strings.",
    diagnose: "Print sorted(dates). Is that chronological order? What is being compared first?",
    fix: "Compare a (year, month, day) tuple built from each string: max(dates, key=to_key) where to_key splits on '/' and converts to ints.",
    prevent: "Convert dates to a comparable form (tuples of ints, or datetime objects) before sorting or comparing, and test with different months and years.",
    hints: [
      "It runs, but which character does string comparison look at first?",
      "Build a sort key: split the text on '/', convert the parts to int, and put the year first.",
      "def to_key(d): m, day, y = d.split(\"/\"); return (int(y), int(m), int(day)) then return max(dates, key=to_key)",
    ],
    solution: { code: py`
def to_key(date_text):
    month, day, year = date_text.split("/")
    return (int(year), int(month), int(day))

def latest(dates):
    return max(dates, key=to_key)

print(latest(["9/1/2026", "10/15/2026", "12/2/2025"]))
`, explanation: "Tuples compare item by item, so (year, month, day) of ints orders dates chronologically; the original text is still returned." },
    concepts: ["data-validation", "data-transformation"],
  },
];
