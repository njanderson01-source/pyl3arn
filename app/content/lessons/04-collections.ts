import { md, py, type Lesson } from "../schema";

export const listsTuplesSets: Lesson = {
  id: "lists-tuples-sets",
  stage: "collections",
  order: 1,
  title: "Lists, tuples and sets",
  summary: "Store many values: changeable lists, fixed tuples, and unique-only sets.",
  minutes: 30,
  concepts: ["lists", "tuples-sets"],
  prerequisites: ["for-loops"],
  objective: "Create and modify lists, use tuples for fixed records, use sets to remove duplicates, and pick the right one.",
  whyItMatters: md`
    Datasets are collections: a list of prompts, a list of scores, a set of labels a model is allowed to output,
    a tuple \`(question, expected_answer)\` for evaluation. Choosing the right collection makes code simpler
    and prevents bugs.
  `,
  explanation: md`
    **Lists** \`[ ]\`: ordered, changeable, duplicates allowed.

    ~~~python
    prompts = ["hi", "summarise", "translate"]
    prompts.append("classify")     # add to the end
    prompts.remove("hi")           # remove first matching value
    prompts.insert(0, "start")     # insert at a position
    len(prompts), "hi" in prompts, sorted(prompts)
    ~~~

    Important: most list methods **change the list in place and return \`None\`**. \`nums.sort()\` sorts
    \`nums\` itself; \`sorted(nums)\` returns a *new* sorted list. Writing \`nums = nums.sort()\` loses your list!

    **Tuples** \`( )\`: ordered but **unchangeable**. Great for fixed records: \`pair = ("2+2", "4")\`. You can
    *unpack* them: \`question, answer = pair\`.

    **Sets** \`{ }\`: unordered, **no duplicates**, very fast \`in\` checks. \`set(labels)\` removes duplicates.
    Set maths: \`a | b\` (union), \`a & b\` (intersection), \`a - b\` (difference). An empty set is \`set()\`
    (because \`{}\` is an empty dictionary).

    Quick guide: sequence you'll change → list; fixed record → tuple; uniqueness / membership → set.
  `,
  syntax: {
    code: py`
scores = [0.7, 0.9, 0.4]
scores.append(0.8)
print(sorted(scores), max(scores), sum(scores) / len(scores))

record = ("What is 2+2?", "4")
question, answer = record

labels = ["pos", "neg", "pos", "neutral", "neg"]
unique = set(labels)
print(len(unique), "pos" in unique)
`,
    notes: md`
      - \`list.append(x)\` adds one item; \`list.extend(other)\` adds all items from another list.
      - \`sum\`, \`min\`, \`max\`, \`len\`, \`sorted\` work on lists, tuples and sets.
    `,
  },
  example: {
    code: py`
allowed = {"positive", "negative", "neutral"}
model_outputs = ["positive", "negative", "Positive", "angry", "neutral", "negative"]

valid = []
invalid = []
for out in model_outputs:
    label = out.lower()
    if label in allowed:
        valid.append(label)
    else:
        invalid.append(out)

print("Valid:", valid)
print("Invalid:", invalid)
print("Distinct labels seen:", sorted(set(valid)))
print("Never predicted:", allowed - set(valid))
`,
    walkthrough: md`
      A set of allowed labels makes the membership check clear and fast. Two lists collect valid and invalid
      outputs (order matters there). \`set(valid)\` removes duplicates, and set difference shows which allowed
      labels the model never produced.
    `,
  },
  reverseEngineering: {
    prompt: "Consider why each collection type was chosen.",
    questions: [
      { q: "Why is allowed a set but valid a list?", a: "allowed is a collection of unique options used for membership checks; valid keeps every output in order, including duplicates." },
      { q: "Why does 'Positive' end up valid but 'angry' invalid?", a: "It is lowercased to 'positive', which is in the allowed set; 'angry' isn't." },
      { q: "What would allowed - set(valid) print if the model never said neutral?", a: "{'neutral'}" },
    ],
  },
  prediction: {
    code: py`
nums = [3, 1, 2]
result = nums.sort()
print(result, nums)
`,
    question: "What does this print?",
    choices: ["[1, 2, 3] [1, 2, 3]", "None [1, 2, 3]", "[1, 2, 3] [3, 1, 2]", "None [3, 1, 2]"],
    answer: 1,
    explanation: "list.sort() sorts in place and returns None. nums itself is now sorted.",
  },
  experiment: {
    instructions: "Modify the collections and observe.",
    code: py`
queue = ["prompt A", "prompt B"]
queue.append("prompt C")
first = queue.pop(0)
print("Processing", first, "| left:", queue)

point = (3, 4)
x, y = point
print("x =", x, "y =", y)

tags = {"ai", "python"}
tags.add("ai")
tags.add("data")
print(tags, len(tags))
`,
    tryThis: [
      "Try point[0] = 10 and read the TypeError (tuples can't change).",
      "Add \"ai\" to the set again. Does the length change?",
      "Use queue.extend([\"D\", \"E\"]) and print the queue.",
      "Compute the intersection of {\"a\",\"b\",\"c\"} and {\"b\",\"c\",\"d\"}.",
    ],
  },
  exercise: {
    id: "lists-tuples-sets-ex",
    title: "Tidy a label list",
    instructions: md`
      Write a function \`summarise_labels(labels)\` that takes a list of label strings (possibly with mixed
      case and duplicates) and returns a **tuple** of three things:

      1. a **sorted list** of the unique labels, all lowercase
      2. the number of unique labels
      3. the most frequent label (lowercase); if there's a tie, return the one that comes first alphabetically

      Example: \`summarise_labels(["Pos", "neg", "pos", "NEG", "pos"])\` → \`(["neg", "pos"], 2, "pos")\`
    `,
    starter: py`
def summarise_labels(labels):
    # your code here
    pass

print(summarise_labels(["Pos", "neg", "pos", "NEG", "pos"]))
`,
    tests: [
      { id: "example", name: "Example from the instructions", code: py`check_equal(call("summarise_labels", ["Pos", "neg", "pos", "NEG", "pos"]), (["neg", "pos"], 2, "pos"))` },
      { id: "tuple", name: "Returns a tuple", code: py`check(isinstance(call("summarise_labels", ["a"]), tuple), "Return a tuple, e.g. return (unique_list, count, top)")` },
      { id: "tie", name: "Ties go to the alphabetically first label", code: py`check_equal(call("summarise_labels", ["b", "a", "B", "A", "c"]), (["a", "b", "c"], 3, "a"))` },
      { id: "no-mutate", name: "Doesn't change the list passed in", code: py`
data = ["X", "y", "x"]
call("summarise_labels", data)
check_equal(data, ["X", "y", "x"], "Your function changed the caller's list; work on a new list instead.")
` },
    ],
    hints: [
      "Lowercase everything first into a new list. A set gives you uniqueness; sorted() gives a sorted list.",
      "For the most frequent label, loop over the sorted unique labels and use lowered.count(label); keep the label with the highest count. Looping in sorted order and only replacing on a strictly bigger count handles ties.",
      "lowered = [l.lower() for l in labels] (or a loop with append)\nunique = sorted(set(lowered))\nthen track best/best_count in a loop and return (unique, len(unique), best)",
    ],
    solution: {
      code: py`
def summarise_labels(labels):
    lowered = []
    for label in labels:
        lowered.append(label.lower())
    unique = sorted(set(lowered))
    best = None
    best_count = 0
    for label in unique:
        c = lowered.count(label)
        if c > best_count:
            best, best_count = label, c
    return (unique, len(unique), best)

print(summarise_labels(["Pos", "neg", "pos", "NEG", "pos"]))
`,
      explanation: "A new lowercased list avoids changing the input. set() removes duplicates, sorted() orders them, and looping in alphabetical order while replacing only on a strictly higher count resolves ties alphabetically.",
    },
    concepts: ["lists", "tuples-sets"],
  },
  drill: {
    id: "drill-sort-returns-none",
    title: "The list that vanished",
    errorType: "WrongAssumption",
    scenario: "top_three(scores) should return the three highest scores, highest first.",
    buggyCode: py`
def top_three(scores):
    ordered = scores.sort(reverse=True)
    return ordered[:3]

print(top_three([0.2, 0.9, 0.5, 0.7]))
`,
    tests: [
      { id: "top", name: "top_three([0.2, 0.9, 0.5, 0.7]) is [0.9, 0.7, 0.5]", code: py`check_equal(call("top_three", [0.2, 0.9, 0.5, 0.7]), [0.9, 0.7, 0.5])` },
      { id: "short", name: "Works with fewer than three scores", code: py`check_equal(call("top_three", [0.3]), [0.3])` },
    ],
    what: "TypeError: 'NoneType' object is not subscriptable. The code tried to slice None.",
    why: "It assumed scores.sort() returns the sorted list. It actually sorts in place and returns None, so ordered is None.",
    where: "Line 2 creates the None; line 3 is where it crashes. The real bug is earlier than the crash line.",
    diagnose: "When you see 'NoneType', ask: which variable is None, and where was it assigned? print(ordered) right after line 2 shows None.",
    fix: "Use sorted(scores, reverse=True), which returns a new list (and doesn't modify the caller's list).",
    prevent: "Remember: methods that modify a list (sort, append, reverse, extend) return None. Don't assign their result.",
    hints: [
      "The crash mentions None. Which variable is None?",
      "What does list.sort() return? Try print(scores.sort()).",
      "Replace scores.sort(reverse=True) with sorted(scores, reverse=True).",
    ],
    solution: {
      code: py`
def top_three(scores):
    ordered = sorted(scores, reverse=True)
    return ordered[:3]

print(top_three([0.2, 0.9, 0.5, 0.7]))
`,
      explanation: "sorted() returns a new sorted list, so ordered is a real list that can be sliced.",
    },
    concepts: ["lists", "reading-errors"],
  },
  explainBack: {
    prompt: "When would you choose a list, a tuple, or a set? Give an AI-related example of each.",
    keyPoints: [
      "List: ordered, changeable sequence (e.g. prompts to send).",
      "Tuple: fixed record (e.g. (question, expected_answer)).",
      "Set: unique items / fast membership (e.g. allowed labels).",
    ],
  },
  masteryCheck: [
    { id: "lt-q1", concept: "lists", prompt: "What does this print?", code: "a = [1, 2]\na.append([3, 4])\nprint(len(a))", choices: ["4", "3", "2", "Error"], answer: 1, explanation: "append adds the whole list [3, 4] as one item." },
    { id: "lt-q2", concept: "tuples-sets", prompt: "What is len({\"a\", \"b\", \"a\"})?", choices: ["3", "2", "1", "Error"], answer: 1, explanation: "Sets drop duplicates." },
    { id: "lt-q3", concept: "lists", prompt: "Which keeps the original list unchanged?", choices: ["nums.sort()", "sorted(nums)", "nums.reverse()", "nums.append(0)"], answer: 1, explanation: "sorted() returns a new list; the others modify nums in place." },
  ],
};

export const indexingSlicing: Lesson = {
  id: "indexing-slicing",
  stage: "collections",
  order: 2,
  title: "Indexing and slicing",
  summary: "Grab single items and ranges from lists and strings, including from the end.",
  minutes: 20,
  concepts: ["indexing-slicing"],
  prerequisites: ["lists-tuples-sets", "strings"],
  objective: "Use positive and negative indexes and slices [start:stop:step], and avoid IndexError.",
  whyItMatters: md`
    "First 100 characters of the reply", "last 5 log lines", "the top 3 results", "every other row":
    indexing and slicing are how you pick parts of data, and IndexError is one of the most common crashes.
  `,
  explanation: md`
    Positions start at **0**. For \`items = ["a", "b", "c", "d"]\`:

    | index | 0 | 1 | 2 | 3 |
    |---|---|---|---|---|
    | value | a | b | c | d |
    | negative | -4 | -3 | -2 | -1 |

    - \`items[0]\` → \`"a"\`, \`items[-1]\` → \`"d"\` (last)
    - The last valid index is \`len(items) - 1\`. \`items[4]\` → **IndexError**.

    **Slices** \`[start:stop]\` return a new list/string from \`start\` up to **but not including** \`stop\`:

    - \`items[1:3]\` → \`["b", "c"]\`
    - \`items[:2]\` → first two; \`items[-2:]\` → last two
    - \`items[::2]\` → every second item; \`items[::-1]\` → reversed

    Slices never raise IndexError: \`items[:100]\` just gives everything. Strings work the same way:
    \`"python"[:3]\` → \`"pyt"\`.
  `,
  syntax: {
    code: py`
reply = "The answer is 42. Hope this helps!"
print(reply[0], reply[-1])      # T !
print(reply[:16])               # The answer is 42
words = reply.split()
print(words[-1], words[1:3])    # helps! ['answer', 'is']
print(words[::-1][:2])          # last two words, reversed order
`,
    notes: md`
      - Index: one item. Slice: a new list/string.
      - \`stop\` is exclusive, so \`[0:3]\` has 3 items.
    `,
  },
  example: {
    code: py`
log_lines = [
    "09:00 start",
    "09:01 loaded model",
    "09:02 request 1 ok",
    "09:03 request 2 ok",
    "09:04 request 3 FAILED",
]
print("First:", log_lines[0])
print("Latest:", log_lines[-1])
print("Last two:")
for line in log_lines[-2:]:
    print("  ", line)

latest_time = log_lines[-1][:5]
latest_msg = log_lines[-1][6:]
print(f"At {latest_time}: {latest_msg}")
`,
    walkthrough: md`
      Negative indexes reach the end without knowing the length. \`log_lines[-2:]\` slices the last two
      lines. \`log_lines[-1][:5]\` indexes the list and then slices the resulting string: first 5 characters
      is the time; from 6 onward is the message.
    `,
  },
  reverseEngineering: {
    prompt: "Work out each expression before checking.",
    questions: [
      { q: "Why [6:] and not [5:] for the message?", a: "Index 5 is the space after the time; starting at 6 skips it." },
      { q: "What would log_lines[5] do?", a: "Raise IndexError: there are 5 lines, so the last index is 4." },
      { q: "How would you get the middle three lines?", a: "log_lines[1:4]" },
    ],
  },
  prediction: {
    code: py`
s = "machine"
print(s[1:4], s[-3:], s[::3])
`,
    question: "What does this print?",
    choices: ["ach ine mhe", "mac ine mhe", "ach ine mce", "achi ne mhe"],
    answer: 0,
    explanation: "s[1:4] is indexes 1-3 'ach'; s[-3:] is the last three 'ine'; s[::3] takes indexes 0, 3, 6: 'm', 'h', 'e'.",
  },
  experiment: {
    instructions: "Slice and index freely; try to break it.",
    code: py`
nums = [10, 20, 30, 40, 50]
print(nums[2])
print(nums[-2])
print(nums[1:4])
print(nums[:100])
`,
    tryThis: [
      "Print nums[5] and read the IndexError.",
      "Reverse the list with a slice.",
      "Get every second number starting from 20.",
      "What does nums[3:1] give? Why?",
    ],
  },
  exercise: {
    id: "indexing-slicing-ex",
    title: "Preview a model reply",
    instructions: md`
      Write \`preview(text, limit)\` that returns a short preview of a reply:

      - if \`text\` has at most \`limit\` characters, return it unchanged
      - otherwise return the first \`limit - 3\` characters followed by \`"..."\` (so the result is exactly
        \`limit\` characters long)

      Also write \`first_and_last(items)\` that returns a tuple \`(first_item, last_item)\`, or \`(None, None)\` if
      the list is empty.
    `,
    starter: py`
def preview(text, limit):
    pass

def first_and_last(items):
    pass

print(preview("Python makes AI workflows easy", 12))
print(first_and_last(["a", "b", "c"]))
`,
    tests: [
      { id: "long", name: "preview('Python makes AI workflows easy', 12) → 'Python ma...'", code: py`check_equal(call("preview", "Python makes AI workflows easy", 12), "Python ma...")` },
      { id: "short", name: "Short text is unchanged", code: py`check_equal(call("preview", "Hi", 12), "Hi")` },
      { id: "exact", name: "Text of exactly limit characters is unchanged", code: py`check_equal(call("preview", "abcdef", 6), "abcdef")` },
      { id: "fl", name: "first_and_last(['a','b','c']) → ('a', 'c')", code: py`check_equal(call("first_and_last", ["a", "b", "c"]), ("a", "c"))` },
      { id: "fl-empty", name: "first_and_last([]) → (None, None)", code: py`check_equal(call("first_and_last", []), (None, None))` },
    ],
    hints: [
      "Compare len(text) with limit to decide. For the list function, handle the empty case before indexing.",
      "text[:limit - 3] gives the first limit - 3 characters. items[0] and items[-1] are the first and last items; an empty list has no index 0.",
      "if len(text) <= limit: return text\nreturn text[:limit - 3] + \"...\"\n\nif not items: return (None, None)\nreturn (items[0], items[-1])",
    ],
    solution: {
      code: py`
def preview(text, limit):
    if len(text) <= limit:
        return text
    return text[:limit - 3] + "..."

def first_and_last(items):
    if not items:
        return (None, None)
    return (items[0], items[-1])

print(preview("Python makes AI workflows easy", 12))
print(first_and_last(["a", "b", "c"]))
`,
      explanation: "Slicing with [:limit - 3] leaves room for the three dots. Checking for an empty list first prevents an IndexError.",
    },
    concepts: ["indexing-slicing", "strings"],
  },
  drill: {
    id: "drill-index-len",
    title: "One step too far",
    errorType: "IndexError",
    scenario: "last_item(items) should return the last element of a non-empty list.",
    buggyCode: py`
def last_item(items):
    return items[len(items)]

print(last_item(["draft", "review", "final"]))
`,
    tests: [
      { id: "last", name: "last_item(['draft','review','final']) is 'final'", code: py`check_equal(call("last_item", ["draft", "review", "final"]), "final")` },
      { id: "single", name: "Works with one item", code: py`check_equal(call("last_item", [42]), 42)` },
    ],
    what: "IndexError: list index out of range. The code asked for a position that doesn't exist.",
    why: "Indexes start at 0, so a list of 3 items has indexes 0, 1, 2. len(items) is 3, one past the end.",
    where: "Line 2, items[len(items)].",
    diagnose: "Print len(items) and the index you're using. If index >= len, it's out of range.",
    fix: "Use items[-1] (or items[len(items) - 1]).",
    prevent: "Prefer negative indexes for 'from the end', and loop directly over items instead of over index numbers when you can.",
    hints: [
      "What indexes does a 3-item list have?",
      "len(items) is 3. Is 3 a valid index for this list?",
      "Return items[-1].",
    ],
    solution: {
      code: py`
def last_item(items):
    return items[-1]

print(last_item(["draft", "review", "final"]))
`,
      explanation: "-1 always refers to the last element, whatever the length.",
    },
    concepts: ["indexing-slicing", "reading-errors"],
  },
  explainBack: {
    prompt: "Why does a slice like items[:100] work on a short list while items[100] crashes?",
    keyPoints: [
      "Indexing asks for one specific position, which must exist.",
      "Slicing returns whatever part of the range exists and never raises IndexError.",
      "Valid indexes run from 0 to len - 1 (or -len to -1).",
    ],
  },
  masteryCheck: [
    { id: "is-q1", concept: "indexing-slicing", prompt: "x = [5, 6, 7, 8]. What is x[1:3]?", choices: ["[6, 7, 8]", "[6, 7]", "[5, 6, 7]", "[7, 8]"], answer: 1, explanation: "Start at index 1, stop before index 3." },
    { id: "is-q2", concept: "indexing-slicing", prompt: "What is \"hello\"[-2]?", choices: ["\"e\"", "\"l\"", "\"o\"", "Error"], answer: 1, explanation: "-1 is 'o', -2 is 'l'." },
    { id: "is-q3", concept: "indexing-slicing", prompt: "A list has 5 items. Which index raises IndexError?", choices: ["-5", "4", "5", "0"], answer: 2, explanation: "Valid indexes are 0-4 and -5 to -1." },
  ],
};

export const dicts: Lesson = {
  id: "dicts",
  stage: "collections",
  order: 3,
  title: "Dictionaries",
  summary: "Look things up by key: the shape of JSON, API responses and configs.",
  minutes: 30,
  concepts: ["dicts"],
  prerequisites: ["indexing-slicing"],
  objective: "Create, read, update and loop over dictionaries; use .get() for optional keys; count with a dict.",
  whyItMatters: md`
    Almost every piece of structured data you'll touch in AI work is a dictionary once it's in Python:
    API responses, model outputs parsed from JSON, config settings, a record from a CSV file.
  `,
  explanation: md`
    A **dictionary** maps **keys** to **values**:

    ~~~python
    request = {"model": "helper-1", "max_tokens": 200, "stream": False}
    request["model"]              # "helper-1"
    request["temperature"] = 0.3  # add or update a key
    del request["stream"]         # remove a key
    "model" in request            # True (checks keys)
    ~~~

    - Looking up a missing key with \`d["key"]\` raises **KeyError**.
    - \`d.get("key")\` returns \`None\` instead; \`d.get("key", default)\` returns your default.
    - Loop with \`for key, value in d.items():\` (also \`.keys()\` and \`.values()\`).
    - Keys are usually strings; values can be anything, including lists and other dicts (**nesting**):
      \`user["address"]["city"]\`.

    **Counting pattern**:

    ~~~python
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    ~~~
  `,
  syntax: {
    code: py`
response = {"id": "r1", "choices": [{"text": "Hello!"}], "usage": {"tokens": 12}}
print(response["usage"]["tokens"])          # 12
print(response["choices"][0]["text"])      # Hello!
print(response.get("error", "no error"))  # no error
for key, value in response.items():
    print(key, "->", type(value).__name__)
`,
    notes: md`
      - Keys must be unique; assigning an existing key replaces its value.
      - Use \`[]\` when the key must exist; use \`.get()\` when it's optional.
    `,
  },
  example: {
    code: py`
predictions = ["pos", "neg", "pos", "neutral", "pos", "neg"]

counts = {}
for label in predictions:
    counts[label] = counts.get(label, 0) + 1
print(counts)

most_common = None
for label, n in counts.items():
    if most_common is None or n > counts[most_common]:
        most_common = label
print("Most common:", most_common)

config = {"model": "helper-1", "retries": 3}
print("Timeout:", config.get("timeout", 30), "seconds (default)")
`,
    walkthrough: md`
      \`counts.get(label, 0) + 1\` handles labels we haven't seen yet (0 + 1) and ones we have. Looping over
      \`.items()\` gives key and value together. \`config.get("timeout", 30)\` supplies a default instead of
      crashing on a missing optional setting.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the counting loop carefully.",
    questions: [
      { q: "What would happen with counts[label] += 1 instead of the .get() version?", a: "KeyError on the first time each label is seen, because the key doesn't exist yet." },
      { q: "What is counts['neg'] at the end?", a: "2" },
      { q: "Why is config.get used for timeout but you might use config['model'] for the model?", a: "timeout is optional (with a sensible default); model is required, so a KeyError would correctly signal a broken config." },
    ],
  },
  prediction: {
    code: py`
d = {"a": 1, "b": 2}
d["a"] = 10
d["c"] = d.get("b", 0) + d.get("z", 5)
print(d)
`,
    question: "What does this print?",
    choices: ["{'a': 1, 'b': 2, 'c': 7}", "{'a': 10, 'b': 2, 'c': 7}", "{'a': 10, 'b': 2, 'c': 2}", "KeyError"],
    answer: 1,
    explanation: "d['a'] is replaced by 10. d.get('z', 5) returns the default 5, so c = 2 + 5 = 7.",
  },
  experiment: {
    instructions: "Explore a nested dictionary like an API response.",
    code: py`
user = {
    "name": "Ada",
    "skills": ["python", "math"],
    "address": {"city": "London", "country": "UK"},
}
print(user["address"]["city"])
print(user["skills"][-1])
print(user.get("email"))
`,
    tryThis: [
      "Print user[\"email\"] and read the KeyError.",
      "Add a new skill to the skills list.",
      "Change the city to Cambridge.",
      "Loop over user.items() and print each key with its value's type.",
    ],
  },
  exercise: {
    id: "dicts-ex",
    title: "Summarise API usage",
    instructions: md`
      \`calls\` is a list of dicts, one per API call, each with a \`"model"\` and \`"tokens"\` key. Some calls
      also have an \`"error"\` key.

      Write \`usage_by_model(calls)\` that returns a dict mapping each model name to its **total tokens**,
      **skipping calls that have an \`"error"\` key**.

      Example: \`[{"model": "a", "tokens": 10}, {"model": "b", "tokens": 5}, {"model": "a", "tokens": 7}]\`
      → \`{"a": 17, "b": 5}\`
    `,
    starter: py`
def usage_by_model(calls):
    totals = {}
    # your code here
    return totals

calls = [
    {"model": "small", "tokens": 120},
    {"model": "large", "tokens": 900},
    {"model": "small", "tokens": 80, "error": "timeout"},
    {"model": "small", "tokens": 50},
]
print(usage_by_model(calls))
`,
    tests: [
      { id: "example", name: "Totals per model, skipping errors", code: py`check_equal(call("usage_by_model", [{"model": "small", "tokens": 120}, {"model": "large", "tokens": 900}, {"model": "small", "tokens": 80, "error": "timeout"}, {"model": "small", "tokens": 50}]), {"small": 170, "large": 900})` },
      { id: "simple", name: "Instructions example", code: py`check_equal(call("usage_by_model", [{"model": "a", "tokens": 10}, {"model": "b", "tokens": 5}, {"model": "a", "tokens": 7}]), {"a": 17, "b": 5})` },
      { id: "empty", name: "Empty list → empty dict", code: py`check_equal(call("usage_by_model", []), {})` },
      { id: "all-errors", name: "Model with only errors doesn't appear", code: py`check_equal(call("usage_by_model", [{"model": "x", "tokens": 3, "error": "e"}]), {})` },
    ],
    hints: [
      "Loop over the calls. For each one, decide whether to skip it, then add its tokens to the right total.",
      "Check for an error with \"error\" in call. Use totals.get(model, 0) + tokens to add to a total that may not exist yet.",
      "for c in calls:\n    if \"error\" in c: continue\n    totals[c[\"model\"]] = totals.get(c[\"model\"], 0) + c[\"tokens\"]",
    ],
    solution: {
      code: py`
def usage_by_model(calls):
    totals = {}
    for call in calls:
        if "error" in call:
            continue
        model = call["model"]
        totals[model] = totals.get(model, 0) + call["tokens"]
    return totals

calls = [
    {"model": "small", "tokens": 120},
    {"model": "large", "tokens": 900},
    {"model": "small", "tokens": 80, "error": "timeout"},
    {"model": "small", "tokens": 50},
]
print(usage_by_model(calls))
`,
      explanation: "\"error\" in call checks for the key; continue skips failed calls. The get-with-default pattern creates each model's total on first sight.",
    },
    concepts: ["dicts", "for-loops"],
  },
  drill: {
    id: "drill-keyerror-count",
    title: "Counting crashes on the first word",
    errorType: "KeyError",
    scenario: "word_counts(text) should return a dict of how many times each (lowercase) word appears.",
    buggyCode: py`
def word_counts(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts[word] + 1
    return counts

print(word_counts("the model and the data"))
`,
    tests: [
      { id: "counts", name: "Counts each word", code: py`check_equal(call("word_counts", "the model and the data"), {"the": 2, "model": 1, "and": 1, "data": 1})` },
      { id: "case", name: "Case-insensitive", code: py`check_equal(call("word_counts", "AI ai Ai"), {"ai": 3})` },
    ],
    what: "KeyError: 'the'. The code looked up a key that isn't in the dictionary.",
    why: "counts[word] + 1 reads the current count before the word has ever been stored. The first time a word appears, there is no key yet.",
    where: "Line 4, the right-hand side counts[word].",
    diagnose: "The KeyError message shows the missing key ('the'). Ask: at that moment, has this key been added to the dict yet?",
    fix: "Use a default for unseen keys: counts[word] = counts.get(word, 0) + 1.",
    prevent: "Use .get(key, default) whenever a key might not exist yet, or check with if key in d.",
    hints: [
      "Which key does the KeyError name, and is it in counts the first time through the loop?",
      "You need 'the current count, or 0 if there isn't one yet'. Which dict method gives a default?",
      "counts[word] = counts.get(word, 0) + 1",
    ],
    solution: {
      code: py`
def word_counts(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts

print(word_counts("the model and the data"))
`,
      explanation: "counts.get(word, 0) returns 0 for new words, so the first occurrence stores 1.",
    },
    concepts: ["dicts", "reading-errors"],
  },
  explainBack: {
    prompt: "When should you use d[key] and when d.get(key, default)? Why might a KeyError sometimes be a good thing?",
    keyPoints: [
      "d[key] for keys that must exist; .get() for optional keys with a sensible default.",
      "A KeyError on a required key signals broken data early instead of hiding it.",
    ],
  },
  masteryCheck: [
    { id: "dc-q1", concept: "dicts", prompt: "What does this print?", code: "d = {\"x\": 1}\nprint(d.get(\"y\", 0))", choices: ["None", "0", "KeyError", "1"], answer: 1, explanation: "The default 0 is returned for the missing key." },
    { id: "dc-q2", concept: "dicts", prompt: "How do you get 'Paris' from r = {\"data\": {\"cities\": [\"Paris\", \"Rome\"]}}?", choices: ["r[\"cities\"][0]", "r[\"data\"][\"cities\"][0]", "r.data.cities[0]", "r[0][0]"], answer: 1, explanation: "Go key by key, then index the list." },
    { id: "dc-q3", concept: "dicts", prompt: "What does \"a\" in {\"a\": 5, \"b\": 6} check?", choices: ["Whether 'a' is a value", "Whether 'a' is a key", "Both", "It's an error"], answer: 1, explanation: "in checks keys for dictionaries." },
  ],
};
