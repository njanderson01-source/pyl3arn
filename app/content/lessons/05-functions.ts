import { md, py, type Lesson } from "../schema";

export const functionsBasics: Lesson = {
  id: "functions",
  stage: "functions",
  order: 1,
  title: "Defining functions",
  summary: "Package logic into reusable, testable functions, and learn why return beats print.",
  minutes: 25,
  concepts: ["functions"],
  prerequisites: ["dicts"],
  objective: "Define functions with def, call them, and return values instead of printing them.",
  whyItMatters: md`
    Functions are how real programs are organised: \`clean_text()\`, \`build_prompt()\`, \`score_reply()\`.
    A function you can call with different inputs and whose result you can **use** (not just see) is the
    building block of every AI pipeline. It's also how this app tests your code.
  `,
  explanation: md`
    ~~~python
    def function_name(parameter):
        # body (indented)
        return result
    ~~~

    - \`def\` *defines* the function; nothing runs until you **call** it: \`function_name(value)\`.
    - Inside, the **parameter** is a name for whatever value was passed in.
    - \`return value\` hands a result back to the caller **and ends the function**.
    - A function without \`return\` returns \`None\`.

    **print vs return** is the big idea: \`print\` shows text to a human; \`return\` gives a value to your
    program so it can be stored, compared, or passed on. \`result = f(x)\` only captures what \`f\` **returns**.
    Good functions usually return and let the caller decide whether to print.
  `,
  syntax: {
    code: py`
def word_count(text):
    return len(text.split())

n = word_count("Python is fun")
print(n * 2)        # 6: we can use the returned value
`,
    notes: md`
      - Define before you call (functions are defined when Python reaches the def line).
      - Name functions with verbs: \`clean_text\`, \`is_valid\`, \`build_prompt\`.
    `,
  },
  example: {
    code: py`
def clean(text):
    return text.strip().lower()

def is_positive(reply):
    return clean(reply) in ("positive", "pos", "yes")

replies = ["  Positive", "negative ", "YES", "maybe"]
positives = 0
for r in replies:
    if is_positive(r):
        positives += 1
print(f"{positives} of {len(replies)} replies are positive")
`,
    walkthrough: md`
      \`clean\` does one job and returns the result. \`is_positive\` reuses \`clean\` and returns a boolean, so it
      can sit directly in an \`if\`. Small functions that return values combine like building blocks.
    `,
  },
  reverseEngineering: {
    prompt: "Think about how the functions pass values to each other.",
    questions: [
      { q: "What would happen if clean used print instead of return?", a: "clean would return None, so is_positive would check None in (...) and always be False (and the text would be printed)." },
      { q: "What type does is_positive return?", a: "bool: the result of the in check." },
      { q: "How many times is clean called in total?", a: "4, once per reply via is_positive." },
    ],
  },
  prediction: {
    code: py`
def shout(word):
    print(word.upper())

result = shout("hi")
print(result)
`,
    question: "What does this print?",
    choices: ["HI\nHI", "HI\nNone", "None\nHI", "hi\nNone"],
    answer: 1,
    explanation: "shout prints HI but returns nothing, so result is None.",
  },
  experiment: {
    instructions: "Call the function with different inputs, and change print to return.",
    code: py`
def describe(score):
    if score >= 0.8:
        return "strong"
    return "weak"

print(describe(0.9))
print(describe(0.3))
label = describe(0.85)
print("Stored label:", label)
`,
    tryThis: [
      "Call describe() with no argument and read the TypeError.",
      "Replace the first return with print. What does label become for 0.85?",
      "Add a 'medium' category for scores from 0.5.",
      "Call describe before the def line (move a call to the top). What happens?",
    ],
  },
  exercise: {
    id: "functions-ex",
    title: "Build a prompt function",
    instructions: md`
      Write a function \`make_prompt(task, text)\` that **returns** (not prints) a string in this exact form:

      \`Task: <task>\` + newline + \`Text: <text>\`

      where \`task\` is capitalised with \`.capitalize()\` and \`text\` has surrounding spaces removed.

      Example: \`make_prompt("summarise", "  Big news today ")\` → \`"Task: Summarise\\nText: Big news today"\`
    `,
    starter: py`
def make_prompt(task, text):
    # return the prompt string
    pass

print(make_prompt("summarise", "  Big news today "))
`,
    tests: [
      { id: "example", name: "Example from the instructions", code: py`check_equal(call("make_prompt", "summarise", "  Big news today "), "Task: Summarise\nText: Big news today")` },
      { id: "returns", name: "Returns a string (doesn't just print)", code: py`check(isinstance(call("make_prompt", "x", "y"), str), "make_prompt returned None. Use return instead of print.")` },
      { id: "other", name: "Works for other inputs", code: py`check_equal(call("make_prompt", "TRANSLATE to french", "hello"), "Task: Translate to french\nText: hello")` },
    ],
    hints: [
      "The function should build one string and hand it back with return.",
      "An f-string can contain \\n for a newline: f\"Task: {...}\\nText: {...}\".",
      "return f\"Task: {task.capitalize()}\\nText: {text.strip()}\"",
    ],
    solution: {
      code: py`
def make_prompt(task, text):
    return f"Task: {task.capitalize()}\nText: {text.strip()}"

print(make_prompt("summarise", "  Big news today "))
`,
      explanation: "The f-string builds both lines with \\n between them, and return hands the string to the caller so it can be tested, stored or sent to a model.",
    },
    concepts: ["functions", "string-formatting"],
  },
  drill: {
    id: "drill-print-not-return",
    title: "A function that says but doesn't give",
    errorType: "WrongReturn",
    scenario: "average(nums) should return the mean of a list so it can be used in further calculations.",
    buggyCode: py`
def average(nums):
    print(sum(nums) / len(nums))

avg = average([2, 4, 9])
print("Double the average:", avg * 2)
`,
    tests: [
      { id: "value", name: "average([2, 4, 9]) returns 5.0", code: py`check_close(call("average", [2, 4, 9]), 5.0)` },
      { id: "runs", name: "Program runs without errors", code: py`check(error is None, f"The program still stops with {error and error['type']}.")` },
    ],
    what: "TypeError: unsupported operand type(s) for *: 'NoneType' and 'int'. avg is None.",
    why: "average prints the result but doesn't return it. A function without return gives back None.",
    where: "The bug is on line 2 (print instead of return); the crash shows up on line 5 where avg is used.",
    diagnose: "print(avg) shows None. When a function's result is None unexpectedly, check that it has a return statement on every path.",
    fix: "Replace print(...) with return sum(nums) / len(nums).",
    prevent: "Default to return in functions; print at the edges of your program (the caller) when a human needs to see it.",
    hints: [
      "The error says avg is None. What does average give back to the caller?",
      "print shows a value but doesn't hand it back. Which keyword does?",
      "Change line 2 to return sum(nums) / len(nums).",
    ],
    solution: {
      code: py`
def average(nums):
    return sum(nums) / len(nums)

avg = average([2, 4, 9])
print("Double the average:", avg * 2)
`,
      explanation: "With return, avg holds 5.0 and can be multiplied.",
    },
    concepts: ["functions", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain the difference between print and return to someone whose function 'works' but whose result is None.",
    keyPoints: [
      "print shows text on screen; it doesn't give a value back.",
      "return hands a value to the caller and ends the function.",
      "A function with no return returns None.",
    ],
  },
  masteryCheck: [
    { id: "fn-q1", concept: "functions", prompt: "What does this print?", code: "def f(x):\n    return x + 1\n    print(\"done\")\n\nprint(f(1))", choices: ["2\ndone", "2", "done\n2", "None"], answer: 1, explanation: "return ends the function, so the print after it never runs." },
    { id: "fn-q2", concept: "functions", prompt: "When does the body of a function run?", choices: ["When Python reads the def line", "When the function is called", "At the end of the program", "Never"], answer: 1, explanation: "def only defines it; calling runs it." },
    { id: "fn-q3", concept: "functions", prompt: "What does a function without a return statement return?", choices: ["0", "\"\"", "None", "An error"], answer: 2, explanation: "Python returns None implicitly." },
  ],
};

export const parametersReturns: Lesson = {
  id: "parameters-returns",
  stage: "functions",
  order: 2,
  title: "Parameters, arguments and return values",
  summary: "Positional and keyword arguments, defaults, and returning several values.",
  minutes: 25,
  concepts: ["parameters-returns"],
  prerequisites: ["functions"],
  objective: "Call functions with positional and keyword arguments, define defaults, and return/unpack multiple values.",
  whyItMatters: md`
    AI client libraries are full of keyword arguments with defaults: \`complete(prompt, max_tokens=256,
    temperature=0.7)\`. Understanding them lets you read any API's documentation and design your own helpers.
  `,
  explanation: md`
    - **Parameters** are the names in the \`def\` line; **arguments** are the values you pass in a call.
    - **Positional** arguments match parameters by order: \`f(1, 2)\`.
    - **Keyword** arguments match by name: \`f(b=2, a=1)\`; clearer for many options.
    - **Defaults** make a parameter optional: \`def ask(prompt, retries=3):\`. Parameters with defaults go
      after those without.
    - Passing too few or too many arguments raises a **TypeError** (e.g. \`missing 1 required positional
      argument\`).
    - Return several values as a tuple: \`return total, average\`, then unpack: \`t, a = stats(nums)\`.

    Watch out: never use a mutable value like \`[]\` as a default (\`def f(items=[])\`); the same list is
    shared between calls. Use \`None\` and create the list inside.
  `,
  syntax: {
    code: py`
def call_model(prompt, max_tokens=100, temperature=0.7):
    return f"{prompt!r} (max={max_tokens}, temp={temperature})"

print(call_model("Hi"))
print(call_model("Hi", 50))
print(call_model("Hi", temperature=0.0))

def min_max(nums):
    return min(nums), max(nums)

low, high = min_max([4, 9, 1])
`,
    notes: md`
      - Keyword arguments can be in any order; positional ones can't.
      - \`return a, b\` returns the tuple \`(a, b)\`.
    `,
  },
  example: {
    code: py`
def score_reply(reply, expected, case_sensitive=False, partial_credit=0.5):
    if not case_sensitive:
        reply, expected = reply.lower(), expected.lower()
    if reply == expected:
        return 1.0, "exact"
    if expected in reply:
        return partial_credit, "partial"
    return 0.0, "wrong"

print(score_reply("Paris", "paris"))
print(score_reply("Paris", "paris", case_sensitive=True))
print(score_reply("It's Paris!", "paris", partial_credit=0.25))
score, kind = score_reply("London", "paris")
print(f"score={score}, kind={kind}")
`,
    walkthrough: md`
      \`score_reply\` has two required and two optional parameters. Callers only override what they need, by
      name. It returns two values; the last call unpacks them into \`score\` and \`kind\`.
    `,
  },
  reverseEngineering: {
    prompt: "Match each call to the parameter values it produces.",
    questions: [
      { q: "In the second call, why is the result 0.0 'wrong' even though it's Paris?", a: "case_sensitive=True keeps 'Paris' vs 'paris' different, and 'paris' isn't in 'Paris' (capital P)." },
      { q: "What is partial_credit in the first call?", a: "The default, 0.5." },
      { q: "What does score_reply return exactly?", a: "A tuple of two values, e.g. (1.0, 'exact')." },
    ],
  },
  prediction: {
    code: py`
def greet(name, greeting="Hello", punct="!"):
    return f"{greeting}, {name}{punct}"

print(greet("Ada", punct="?"))
`,
    question: "What does this print?",
    choices: ["Hello, Ada?", "?, Ada!", "Hello, Ada!", "Error"],
    answer: 0,
    explanation: "greeting keeps its default 'Hello'; punct is set by keyword to '?'.",
  },
  experiment: {
    instructions: "Call the function in different ways, including wrong ones.",
    code: py`
def batch(items, size=2):
    batches = []
    for i in range(0, len(items), size):
        batches.append(items[i:i + size])
    return batches, len(batches)

groups, count = batch(["a", "b", "c", "d", "e"])
print(groups, count)
`,
    tryThis: [
      "Call batch with size=3 as a keyword argument.",
      "Call batch() with no arguments and read the TypeError.",
      "Call batch([1, 2], 1, 99) with an extra argument. What does the error say?",
      "Print the returned value without unpacking it. What type is it?",
    ],
  },
  exercise: {
    id: "parameters-returns-ex",
    title: "Flexible text stats",
    instructions: md`
      Write \`text_stats(text, min_length=1, ignore_case=True)\` that returns **three values**:

      1. the number of words (split on whitespace) with length **at least** \`min_length\`
      2. the number of **unique** such words (compare lowercase when \`ignore_case\` is True)
      3. the longest such word (as it appears in the text; first one wins ties), or \`""\` if there are none

      Example: \`text_stats("The cat saw the CAT")\` → \`(5, 3, "The")\`
    `,
    starter: py`
def text_stats(text, min_length=1, ignore_case=True):
    pass

print(text_stats("The cat saw the CAT"))
`,
    tests: [
      { id: "example", name: "text_stats('The cat saw the CAT') → (5, 3, 'The')", code: py`check_equal(call("text_stats", "The cat saw the CAT"), (5, 3, "The"))` },
      { id: "case", name: "ignore_case=False counts different cases as different", code: py`check_equal(call("text_stats", "The cat saw the CAT", ignore_case=False), (5, 5, "The"))` },
      { id: "minlen", name: "min_length filters short words", code: py`check_equal(call("text_stats", "a bb ccc dddd bb", min_length=3), (2, 2, "dddd"))` },
      { id: "none", name: "No qualifying words → (0, 0, '')", code: py`check_equal(call("text_stats", "a b", min_length=5), (0, 0, ""))` },
    ],
    hints: [
      "First build a list of the qualifying words. Every result can be computed from that list.",
      "Use a set of (maybe lowercased) words for the unique count. For the longest, loop and replace only when a word is strictly longer.",
      "words = [w for w in text.split() if len(w) >= min_length]\nkeys = {w.lower() if ignore_case else w for w in words}\nlongest = \"\"; for w in words: if len(w) > len(longest): longest = w\nreturn len(words), len(keys), longest",
    ],
    solution: {
      code: py`
def text_stats(text, min_length=1, ignore_case=True):
    words = []
    for w in text.split():
        if len(w) >= min_length:
            words.append(w)
    unique = set()
    for w in words:
        unique.add(w.lower() if ignore_case else w)
    longest = ""
    for w in words:
        if len(w) > len(longest):
            longest = w
    return len(words), len(unique), longest

print(text_stats("The cat saw the CAT"))
`,
      explanation: "Filtering first keeps the rest simple. The defaults make min_length and ignore_case optional, and returning three values produces a tuple the caller can unpack.",
    },
    concepts: ["parameters-returns", "tuples-sets"],
  },
  drill: {
    id: "drill-missing-argument",
    title: "Missing an argument",
    errorType: "TypeError",
    scenario: "format_cost(amount, currency) formats a cost like 'USD 0.25'. Most costs are in USD, so the caller only passes the amount.",
    buggyCode: py`
def format_cost(amount, currency):
    return f"{currency} {amount:.2f}"

print(format_cost(0.25))
print(format_cost(3, "EUR"))
`,
    tests: [
      { id: "default", name: "format_cost(0.25) → 'USD 0.25'", code: py`check_equal(call("format_cost", 0.25), "USD 0.25")` },
      { id: "explicit", name: "format_cost(3, 'EUR') → 'EUR 3.00'", code: py`check_equal(call("format_cost", 3, "EUR"), "EUR 3.00")` },
    ],
    what: "TypeError: format_cost() missing 1 required positional argument: 'currency'.",
    why: "The function requires two arguments but the call passes one. Python doesn't guess missing values.",
    where: "The call on line 4; the fix belongs in the def on line 1.",
    diagnose: "The message names the function and the missing parameter. Compare the def line with the call.",
    fix: "Give currency a default: def format_cost(amount, currency=\"USD\"):.",
    prevent: "When most callers use the same value, make it a default parameter. Read TypeError messages about arguments carefully: they tell you exactly what's missing or extra.",
    hints: [
      "Which argument does the error say is missing?",
      "You can make a parameter optional by giving it a default value in the def line.",
      "def format_cost(amount, currency=\"USD\"):",
    ],
    solution: {
      code: py`
def format_cost(amount, currency="USD"):
    return f"{currency} {amount:.2f}"

print(format_cost(0.25))
print(format_cost(3, "EUR"))
`,
      explanation: "With a default, callers can omit currency and USD is used.",
    },
    concepts: ["parameters-returns", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain positional vs keyword arguments and when a default parameter is useful.",
    keyPoints: [
      "Positional arguments match by order; keyword arguments match by name.",
      "Defaults make parameters optional for the common case.",
      "Required parameters come before ones with defaults.",
    ],
  },
  masteryCheck: [
    { id: "pr-q1", concept: "parameters-returns", prompt: "def f(a, b=2): return a * b. What is f(3)?", choices: ["3", "6", "5", "Error"], answer: 1, explanation: "b uses its default 2." },
    { id: "pr-q2", concept: "parameters-returns", prompt: "What does x receive?", code: "def g():\n    return 1, 2\nx = g()", choices: ["1", "2", "(1, 2)", "Error"], answer: 2, explanation: "Returning two values returns a tuple." },
    { id: "pr-q3", concept: "parameters-returns", prompt: "Which def line is invalid?", choices: ["def f(a, b=1):", "def f(a=1, b):", "def f(a, b):", "def f():"], answer: 1, explanation: "Parameters with defaults must come after required ones." },
  ],
};

export const scope: Lesson = {
  id: "scope",
  stage: "functions",
  order: 3,
  title: "Scope: where names live",
  summary: "Local vs global names, and why functions should take inputs and return outputs.",
  minutes: 20,
  concepts: ["scope"],
  prerequisites: ["parameters-returns"],
  objective: "Predict which variables a function can see and change, and refactor code to pass values explicitly.",
  whyItMatters: md`
    Bugs where "the variable has the wrong value" often come from functions secretly reading or changing global
    variables. Knowing scope lets you write functions that are predictable, testable and reusable.
  `,
  explanation: md`
    - Names created **inside** a function (including parameters) are **local**: they exist only while the
      function runs and are invisible outside.
    - Names created at the top level of the file are **global**. Functions *can read* them.
    - If a function **assigns** to a name anywhere in its body, Python treats that name as local for the
      whole function. Reading it before assigning raises \`UnboundLocalError\` (a kind of \`NameError\`).
    - The \`global\` keyword lets a function change a global, but it makes code hard to follow. Prefer:
      **pass values in as parameters, return results out**.

    Each call gets fresh local variables; nothing is remembered between calls unless you return it.
  `,
  syntax: {
    code: py`
limit = 100               # global

def check(tokens):        # tokens is local
    over = tokens > limit # reading a global works
    return over           # 'over' disappears after return

print(check(150))
# print(over)  -> NameError: over only existed inside check
`,
    notes: md`
      - Assigning inside a function never changes a global of the same name (without \`global\`).
      - Mutating a global list (e.g. \`.append\`) does affect it, which is another reason to pass things explicitly.
    `,
  },
  example: {
    code: py`
total_cost = 0.0

def add_cost_bad(cost):
    # creates a NEW local total_cost; the global is untouched
    total_cost = cost
    return total_cost

def add_cost(total, cost):
    return total + cost

add_cost_bad(0.5)
print("After bad version:", total_cost)

total_cost = add_cost(total_cost, 0.5)
total_cost = add_cost(total_cost, 0.25)
print("After good version:", total_cost)
`,
    walkthrough: md`
      \`add_cost_bad\` assigns to \`total_cost\`, which creates a *local* variable that vanishes when the function
      returns, so the global stays 0.0. \`add_cost\` takes the current total as a parameter and returns the new
      one; the caller decides where to store it. Clear, testable, no hidden state.
    `,
  },
  reverseEngineering: {
    prompt: "Trace which total_cost each line refers to.",
    questions: [
      { q: "Inside add_cost_bad, is total_cost the global or a local? How can you tell?", a: "A local, because the function assigns to it." },
      { q: "Why is the good version easier to test?", a: "Its output depends only on its inputs: add_cost(1, 2) is always 3, with no hidden global state." },
      { q: "What would print(cost) at the bottom of the file do?", a: "NameError: cost is a parameter, local to the functions." },
    ],
  },
  prediction: {
    code: py`
x = 10

def change():
    x = 99
    return x

y = change()
print(x, y)
`,
    question: "What does this print?",
    choices: ["99 99", "10 99", "10 10", "Error"],
    answer: 1,
    explanation: "The x inside change is a separate local variable. The global x stays 10.",
  },
  experiment: {
    instructions: "Explore what functions can see.",
    code: py`
model = "helper-1"

def describe():
    return f"Using {model}"

print(describe())

def counter():
    calls = 0
    calls += 1
    return calls

print(counter(), counter())
`,
    tryThis: [
      "Why does counter() return 1 every time?",
      "Inside describe, add model = model.upper() before the return. Read the UnboundLocalError.",
      "Rewrite describe to take model as a parameter.",
      "Try printing calls at the bottom of the file.",
    ],
  },
  exercise: {
    id: "scope-ex",
    title: "Remove the hidden global",
    instructions: md`
      The starter code tracks a running score using a global variable and a function that relies on it.
      Refactor it: write \`update_score(score, correct)\` that takes the current score and whether the answer
      was correct, and **returns** the new score (+10 for correct, -5 for wrong, never below 0).

      Then use it in a loop over \`results\` to compute \`final_score\`. Don't use the \`global\` keyword.
    `,
    starter: py`
score = 0

def record(correct):
    global score
    if correct:
        score = score + 10
    else:
        score = score - 5

results = [True, False, False, False, True, True]
for r in results:
    record(r)
final_score = score
print(final_score)
`,
    tests: [
      { id: "fn", name: "update_score(0, True) → 10", code: py`check_equal(call("update_score", 0, True), 10)` },
      { id: "floor", name: "update_score(3, False) → 0 (never below zero)", code: py`check_equal(call("update_score", 3, False), 0)` },
      { id: "pure", name: "update_score depends only on its arguments", code: py`check_equal([call("update_score", 20, False), call("update_score", 20, False)], [15, 15])` },
      { id: "final", name: "final_score is 20", code: py`check_equal(get_variable("final_score"), 20)` },
      { id: "no-global", name: "Doesn't use the global keyword", code: py`check("global " not in source, "Remove the global keyword; pass the score in and return the new one.")` },
    ],
    hints: [
      "The new function needs everything it uses as parameters, and gives its result back with return.",
      "Compute new = score + 10 or score - 5, then use max(new, 0) to stop it going negative. In the loop: score = update_score(score, r).",
      "def update_score(score, correct):\n    change = 10 if correct else -5\n    return max(score + change, 0)",
    ],
    solution: {
      code: py`
def update_score(score, correct):
    if correct:
        new_score = score + 10
    else:
        new_score = score - 5
    return max(new_score, 0)

results = [True, False, False, False, True, True]
score = 0
for r in results:
    score = update_score(score, r)
final_score = score
print(final_score)
`,
      explanation: "update_score receives the current score and returns the next one, so it has no hidden state: 10, 5, 0, 0, 10, 20. The floor at zero matters on the fourth answer.",
    },
    concepts: ["scope", "functions"],
  },
  drill: {
    id: "drill-unbound-local",
    title: "A counter that can't count",
    errorType: "NameError",
    scenario: "count_long(words) should return how many words have more than 5 letters. The author tried to use a global counter.",
    buggyCode: py`
long_count = 0

def count_long(words):
    for w in words:
        if len(w) > 5:
            long_count = long_count + 1
    return long_count

print(count_long(["python", "is", "powerful"]))
`,
    tests: [
      { id: "two", name: "count_long(['python','is','powerful']) → 2", code: py`check_equal(call("count_long", ["python", "is", "powerful"]), 2)` },
      { id: "repeat", name: "Calling twice gives the same answer", code: py`check_equal([call("count_long", ["abcdefg"]), call("count_long", ["abcdefg"])], [1, 1])` },
    ],
    what: "UnboundLocalError: cannot access local variable 'long_count' where it is not associated with a value. (A subclass of NameError.)",
    why: "Because the function assigns to long_count, Python treats it as a local variable for the whole function. The right-hand side reads that local before it has a value.",
    where: "Line 6, the first time a long word is found.",
    diagnose: "UnboundLocalError always means: this name is assigned somewhere in the function, so it's local, but you read it before assigning. Look for where it should be initialised.",
    fix: "Make the counter local: set long_count = 0 at the start of the function (and drop the global).",
    prevent: "Initialise accumulators inside the function that uses them. Avoid depending on globals for state.",
    hints: [
      "The error says the local variable long_count has no value yet. Why is it local, when there's a global with that name?",
      "Assigning to a name inside a function makes it local. Where should a local counter be created?",
      "Put long_count = 0 as the first line inside count_long.",
    ],
    solution: {
      code: py`
def count_long(words):
    long_count = 0
    for w in words:
        if len(w) > 5:
            long_count = long_count + 1
    return long_count

print(count_long(["python", "is", "powerful"]))
`,
      explanation: "A local counter starts at 0 on every call, so the function works and gives the same answer each time.",
    },
    concepts: ["scope", "reading-errors"],
  },
  explainBack: {
    prompt: "Why does assigning to a variable inside a function not change the global one? What's the better pattern?",
    keyPoints: [
      "Assignment inside a function creates/uses a local name.",
      "Locals disappear when the function returns.",
      "Pass values in as parameters and return results instead of using globals.",
    ],
  },
  masteryCheck: [
    { id: "sc-q1", concept: "scope", prompt: "What happens?", code: "def f():\n    secret = 42\nf()\nprint(secret)", choices: ["Prints 42", "Prints None", "NameError", "Prints 0"], answer: 2, explanation: "secret is local to f." },
    { id: "sc-q2", concept: "scope", prompt: "Can a function read a global variable without the global keyword?", choices: ["Yes", "No", "Only strings", "Only in loops"], answer: 0, explanation: "Reading is allowed; assigning makes it local." },
    { id: "sc-q3", concept: "scope", prompt: "Which design is most testable?", choices: ["A function that changes a global", "A function that prints its result", "A function that takes inputs and returns a result", "A function with no parameters that reads globals"], answer: 2, explanation: "Output depends only on input, so it's easy to check." },
  ],
};

export const modules: Lesson = {
  id: "modules",
  stage: "functions",
  order: 4,
  title: "Modules and imports",
  summary: "Use Python's standard library and split code into your own modules.",
  minutes: 25,
  concepts: ["modules"],
  prerequisites: ["scope"],
  objective: "Import modules in different ways, use math/random/datetime/collections, and import from your own file.",
  whyItMatters: md`
    You rarely write everything yourself. Real AI work stands on modules: \`json\`, \`csv\`, \`pathlib\`, \`re\`,
    plus libraries like \`requests\` or model SDKs. Knowing how imports work also lets you organise your own
    helpers into files.
  `,
  explanation: md`
    A **module** is a Python file with reusable code. Ways to import:

    ~~~python
    import math                 # use as math.sqrt(16)
    from math import sqrt       # use as sqrt(16)
    import datetime as dt       # alias: dt.date.today()
    ~~~

    Useful standard-library modules: \`math\`, \`random\`, \`datetime\`, \`statistics\`, \`collections\`
    (\`Counter\`), \`json\`, \`csv\`, \`re\`, \`pathlib\`.

    **Your own modules**: any \`.py\` file in the same folder can be imported by its name without \`.py\`.
    In this lesson the sandbox includes a file called \`textutils.py\`; \`import textutils\` loads it.

    \`if __name__ == "__main__":\` marks code that should run only when the file is run directly, not when
    it's imported.

    Typical mistakes: forgetting the import (NameError), or mixing styles, e.g. \`from math import sqrt\`
    then calling \`math.sqrt\` (NameError: name 'math' is not defined).
  `,
  syntax: {
    code: py`
import math
from statistics import mean
from collections import Counter

print(math.ceil(7 / 2))                 # 4
print(mean([0.8, 0.9, 0.7]))
print(Counter(["a", "b", "a"]).most_common(1))  # [('a', 2)]
`,
    notes: md`
      - Put imports at the top of the file.
      - \`help(module)\` or \`dir(module)\` shows what's inside.
    `,
  },
  example: {
    code: py`
import textutils
from collections import Counter

reviews = ["Great app!", "great support", "Slow app...", "GREAT value"]
words = []
for r in reviews:
    words.extend(textutils.tokenize(r))

counts = Counter(words)
print(counts.most_common(2))
print(textutils.shorten("An extremely long review that goes on and on", 20))
`,
    files: {
      "textutils.py": `"""Small text helpers used across the course (your own module!)."""
import string


def tokenize(text):
    """Lowercase, strip punctuation, split into words."""
    cleaned = text.lower().translate(str.maketrans("", "", string.punctuation))
    return cleaned.split()


def shorten(text, limit):
    return text if len(text) <= limit else text[: limit - 3] + "..."


if __name__ == "__main__":
    print(tokenize("Hello, World!"))
`,
    },
    walkthrough: md`
      \`textutils.py\` is a normal Python file sitting next to our program (see the Files list). \`import
      textutils\` runs it once and gives us its functions under the \`textutils.\` prefix. Its
      \`if __name__ == "__main__":\` block does **not** run on import. \`Counter\` from the standard library
      does the counting.
    `,
  },
  reverseEngineering: {
    prompt: "Look at both files.",
    questions: [
      { q: "Why doesn't ['hello', 'world'] appear in the output?", a: "That print is inside if __name__ == \"__main__\":, which is False when the file is imported." },
      { q: "How would you call tokenize without the textutils. prefix?", a: "from textutils import tokenize" },
      { q: "Why does 'Great' count together with 'great' and 'GREAT'?", a: "tokenize lowercases and strips punctuation before splitting." },
    ],
  },
  prediction: {
    code: py`
from math import floor, ceil
print(floor(2.7), ceil(2.1), round(2.5))
`,
    question: "What does this print?",
    choices: ["2 3 3", "2 3 2", "3 2 2", "2 2 2"],
    answer: 1,
    explanation: "floor rounds down (2), ceil rounds up (3), and round uses 'banker's rounding' so round(2.5) is 2.",
  },
  experiment: {
    instructions: "Import things in different ways. The random seed makes results repeatable.",
    code: py`
import random
import datetime as dt

random.seed(42)
prompts = ["summarise", "translate", "classify", "explain"]
print(random.choice(prompts))
print(random.sample(prompts, 2))
print(dt.date(2026, 1, 1).strftime("%A"))
`,
    tryThis: [
      "Remove import random and read the NameError.",
      "Change the seed. Do the results change? Remove seed entirely and run twice.",
      "Use from random import choice and update the call.",
      "Print dir(random)[:10] to peek inside the module.",
    ],
  },
  exercise: {
    id: "modules-ex",
    title: "Top words with the standard library",
    instructions: md`
      Write \`top_words(texts, n)\` that returns a list of the \`n\` most common words across all the strings in
      \`texts\`, as \`(word, count)\` tuples, most common first.

      - Use \`textutils.tokenize\` (from the provided \`textutils.py\`) to split each text into words.
      - Use \`collections.Counter\` and its \`most_common\` method.
    `,
    starter: py`
# import what you need here

def top_words(texts, n):
    pass

print(top_words(["The model is fast.", "The MODEL is cheap", "fast fast"], 2))
`,
    files: {
      "textutils.py": `import string


def tokenize(text):
    cleaned = text.lower().translate(str.maketrans("", "", string.punctuation))
    return cleaned.split()
`,
    },
    tests: [
      { id: "example", name: "Example returns [('fast', 3), ('the', 2)]", code: py`
r = call("top_words", ["The model is fast.", "The MODEL is cheap", "fast fast"], 2)
check_equal(r[0], ("fast", 3))
check(r[1][1] == 2, f"Second most common should have count 2, got {r[1]!r}")
check_equal(len(r), 2)
` },
      { id: "n", name: "Returns n items", code: py`check_equal(len(call("top_words", ["a b c d e"], 3)), 3)` },
      { id: "uses-modules", name: "Uses textutils and Counter", code: py`check("textutils" in source and "Counter" in source, "Import and use textutils.tokenize and collections.Counter.")` },
    ],
    hints: [
      "Import the two modules at the top. Collect all words from all texts into one list, then count them.",
      "from collections import Counter and import textutils. words.extend(textutils.tokenize(t)) inside a loop builds the list.",
      "return Counter(words).most_common(n)",
    ],
    solution: {
      code: py`
import textutils
from collections import Counter

def top_words(texts, n):
    words = []
    for t in texts:
        words.extend(textutils.tokenize(t))
    return Counter(words).most_common(n)

print(top_words(["The model is fast.", "The MODEL is cheap", "fast fast"], 2))
`,
      explanation: "Your own module does the tokenising and the standard library does the counting: two imports, very little code.",
    },
    concepts: ["modules", "lists"],
  },
  drill: {
    id: "drill-import-style",
    title: "Imported, but not like that",
    errorType: "NameError",
    scenario: "hypotenuse(a, b) should return the length of the long side of a right triangle using a square root.",
    buggyCode: py`
from math import sqrt

def hypotenuse(a, b):
    return math.sqrt(a ** 2 + b ** 2)

print(hypotenuse(3, 4))
`,
    tests: [
      { id: "345", name: "hypotenuse(3, 4) → 5.0", code: py`check_close(call("hypotenuse", 3, 4), 5.0)` },
      { id: "other", name: "hypotenuse(5, 12) → 13.0", code: py`check_close(call("hypotenuse", 5, 12), 13.0)` },
    ],
    what: "NameError: name 'math' is not defined.",
    why: "from math import sqrt imports only the name sqrt. It doesn't create a name called math.",
    where: "Line 4, math.sqrt(...).",
    diagnose: "Check the import line: does it create the name you're using? import math creates math; from math import sqrt creates sqrt.",
    fix: "Either call sqrt(...) directly, or change the import to import math.",
    prevent: "Pick one import style per module and match your calls to it.",
    hints: [
      "Which name does the NameError mention? Which names did the import line create?",
      "from X import Y gives you Y, not X.",
      "Change the call to sqrt(a ** 2 + b ** 2).",
    ],
    solution: {
      code: py`
from math import sqrt

def hypotenuse(a, b):
    return sqrt(a ** 2 + b ** 2)

print(hypotenuse(3, 4))
`,
      explanation: "The call now uses the name that was actually imported.",
    },
    concepts: ["modules", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain the difference between import math and from math import sqrt, and what __name__ == \"__main__\" is for.",
    keyPoints: [
      "import math creates the name math; use math.sqrt.",
      "from math import sqrt creates just sqrt.",
      "The __main__ check runs code only when the file is executed directly, not imported.",
    ],
  },
  masteryCheck: [
    { id: "md-q1", concept: "modules", prompt: "After import random as r, how do you pick a random item from a list xs?", choices: ["random.choice(xs)", "r.choice(xs)", "choice(xs)", "xs.random()"], answer: 1, explanation: "The alias r replaces the name random." },
    { id: "md-q2", concept: "modules", prompt: "You have helpers.py in the same folder. How do you import it?", choices: ["import helpers.py", "import helpers", "from . import helpers.py", "include helpers"], answer: 1, explanation: "Import by module name, without .py." },
    { id: "md-q3", concept: "modules", prompt: "What does Counter([\"a\",\"b\",\"a\"]).most_common(1) return?", choices: ["\"a\"", "[('a', 2)]", "{'a': 2}", "2"], answer: 1, explanation: "most_common returns a list of (item, count) tuples." },
  ],
};
