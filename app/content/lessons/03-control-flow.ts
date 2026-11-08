import { md, py, type Lesson } from "../schema";

export const conditionals: Lesson = {
  id: "conditionals",
  stage: "control-flow",
  order: 1,
  title: "Making decisions with if",
  summary: "Choose what code runs with if, elif and else.",
  minutes: 25,
  concepts: ["conditionals", "booleans"],
  prerequisites: ["numbers-booleans", "input-output"],
  objective: "Write if/elif/else chains with correct conditions and order, and use indentation to group code.",
  whyItMatters: md`
    Programs become useful when they react: route a support ticket by category, reject a model reply that's
    too long, flag low-confidence predictions for a human. All of that is \`if\`.
  `,
  explanation: md`
    ~~~python
    if condition:
        # runs only when condition is True
    elif other_condition:
        # checked only if the first was False
    else:
        # runs when nothing above was True
    ~~~

    - The line ends with a colon \`:\`.
    - The code inside is **indented** (4 spaces is standard). Indentation *is* the grouping in Python.
    - Python checks conditions **top to bottom** and runs **only the first** true branch. Order matters:
      put the most specific / strictest checks first.
    - \`elif\` and \`else\` are optional.

    **Truthiness**: in an \`if\`, empty values count as false: \`""\`, \`0\`, \`[]\`, \`None\`. So
    \`if reply:\` means "if reply is not empty".
  `,
  syntax: {
    code: py`
confidence = 0.72
if confidence >= 0.9:
    print("auto-accept")
elif confidence >= 0.6:
    print("accept, but log it")
else:
    print("send to a human")
`,
    notes: md`
      - Use the extra-keys bar's **Tab** key (or 4 spaces) for indentation on a phone.
      - Mixing a wrong indentation level causes \`IndentationError\`.
      - Comparisons use \`==\`, not \`=\`.
    `,
  },
  example: {
    code: py`
reply = "  The capital of France is Paris.  "
max_chars = 40

reply = reply.strip()
if not reply:
    status = "empty"
elif len(reply) > max_chars:
    status = "too long"
elif "paris" in reply.lower():
    status = "correct"
else:
    status = "wrong"

print(f"Reply: {reply!r}")
print("Status:", status)
`,
    walkthrough: md`
      We validate a model's reply. First the empty check (an empty string is falsy, so \`not reply\` is True).
      Then length, then correctness. Only one branch runs, so \`status\` gets exactly one value. \`!r\` in the
      f-string shows the value with quotes so you can see spaces.
    `,
  },
  reverseEngineering: {
    prompt: "Study the order of the checks.",
    questions: [
      { q: "If the reply were 60 characters long and mentioned Paris, what would status be? Why?", a: "\"too long\": the length check comes before the Paris check, and only the first true branch runs." },
      { q: "What does if not reply: test?", a: "Whether the (stripped) reply is empty, because an empty string is falsy." },
      { q: "Why is reply.lower() used in the Paris check?", a: "So it matches \"Paris\", \"PARIS\" or \"paris\"." },
    ],
  },
  prediction: {
    code: py`
temp = 25
if temp > 30:
    print("hot")
elif temp > 20:
    print("warm")
elif temp > 10:
    print("mild")
else:
    print("cold")
`,
    question: "What does this print?",
    choices: ["hot", "warm", "warm\nmild", "mild"],
    answer: 1,
    explanation: "25 > 20 is the first true condition. Even though 25 > 10 is also true, that branch is skipped.",
  },
  experiment: {
    instructions: "Change the score and the thresholds. Try to make each branch run.",
    code: py`
score = 0.55
if score >= 0.8:
    label = "high"
elif score >= 0.5:
    label = "medium"
else:
    label = "low"
print(score, "->", label)
`,
    tryThis: [
      "Make each of the three labels appear by changing score.",
      "Swap the first two conditions (put >= 0.5 first). What goes wrong for score = 0.9?",
      "Remove the indentation before label = \"high\" and read the error.",
      "Add a branch for scores above 1 that sets label = \"invalid\". Where must it go?",
    ],
  },
  exercise: {
    id: "conditionals-ex",
    title: "Route a support message",
    instructions: md`
      Write a function-free program that reads **one line** of input (a customer message) and prints
      **exactly one** routing label:

      - \`urgent\` if the message contains \`"refund"\` **or** \`"broken"\` (any capitalisation)
      - otherwise \`question\` if the message ends with \`?\` (ignore spaces at the ends)
      - otherwise \`empty\` if the message is blank
      - otherwise \`general\`

      Think about the order of your checks.
    `,
    starter: py`
message = input("Message: ")
# decide the label and print it
`,
    stdin: "My order arrived BROKEN\n",
    tests: [
      { id: "urgent", name: "'My order arrived BROKEN' → urgent", code: py`check_equal(output_lines(run_program("My order arrived BROKEN\n"))[-1].split()[-1], "urgent")` },
      { id: "urgent-q", name: "'Can I get a refund?' → urgent (urgent beats question)", code: py`check_equal(output_lines(run_program("Can I get a refund?\n"))[-1].split()[-1], "urgent")` },
      { id: "question", name: "'  What time do you open?  ' → question", code: py`check_equal(output_lines(run_program("  What time do you open?  \n"))[-1].split()[-1], "question")` },
      { id: "empty", name: "Blank message → empty", code: py`check_equal(output_lines(run_program("   \n"))[-1].split()[-1], "empty")` },
      { id: "general", name: "'Thanks for the help' → general", code: py`check_equal(output_lines(run_program("Thanks for the help\n"))[-1].split()[-1], "general")` },
    ],
    hints: [
      "Clean the message once (strip spaces, lowercase) and store it. Then use a single if/elif/else chain so only one label prints.",
      "Put the urgent check first. Use 'in' to look for words and .endswith(\"?\") for questions. A blank message becomes \"\" after strip, which is falsy.",
      "text = message.strip().lower()\nif \"refund\" in text or \"broken\" in text: ...\nelif text.endswith(\"?\"): ...\nelif not text: ...\nelse: ...",
    ],
    solution: {
      code: py`
message = input("Message: ")
text = message.strip().lower()
if "refund" in text or "broken" in text:
    print("urgent")
elif text.endswith("?"):
    print("question")
elif not text:
    print("empty")
else:
    print("general")
`,
      explanation: "Cleaning once makes every check reliable. The urgent check comes first so a refund question is still urgent; only the first true branch runs.",
    },
    concepts: ["conditionals", "booleans", "strings"],
  },
  drill: {
    id: "drill-condition-order",
    title: "Everyone gets a C",
    errorType: "WrongCondition",
    scenario: "grade(score) should return 'A' for 90+, 'B' for 80-89, 'C' for 70-79 and 'F' below 70.",
    buggyCode: py`
def grade(score):
    if score >= 70:
        return "C"
    elif score >= 80:
        return "B"
    elif score >= 90:
        return "A"
    else:
        return "F"

print(grade(95), grade(85), grade(72), grade(40))
`,
    tests: [
      { id: "a", name: "grade(95) is 'A'", code: py`check_equal(call("grade", 95), "A")` },
      { id: "b", name: "grade(85) is 'B'", code: py`check_equal(call("grade", 85), "B")` },
      { id: "edges", name: "Boundaries 90, 80, 70, 69", code: py`check_equal([call("grade", s) for s in (90, 80, 70, 69)], ["A", "B", "C", "F"])` },
    ],
    what: "No error, but every passing score gets 'C'. A logic bug in the conditions.",
    why: "The checks run top to bottom and stop at the first True one. 95 >= 70 is True, so it returns 'C' before the stricter checks are ever reached.",
    where: "The order of the if/elif conditions (lines 2-7).",
    diagnose: "Trace the function by hand with one input (95): which condition is checked first, and is it True? Printing inside each branch also shows which one ran.",
    fix: "Order checks from strictest to loosest: >= 90, then >= 80, then >= 70, else 'F'.",
    prevent: "With overlapping ranges, put the most specific condition first, and test the boundary values (90, 89, 80, 79, 70, 69).",
    hints: [
      "No crash, so trace grade(95) by hand. Which line returns first?",
      "Each elif is only checked if all conditions above it were False. With >= 70 first, can >= 90 ever be reached for high scores?",
      "Reverse the order: check score >= 90 first, then >= 80, then >= 70.",
    ],
    solution: {
      code: py`
def grade(score):
    if score >= 90:
        return "A"
    elif score >= 80:
        return "B"
    elif score >= 70:
        return "C"
    else:
        return "F"

print(grade(95), grade(85), grade(72), grade(40))
`,
      explanation: "Checking the strictest condition first means each score reaches the right branch.",
    },
    concepts: ["conditionals"],
  },
  explainBack: {
    prompt: "Why does the order of elif conditions matter? Use an example with overlapping ranges.",
    keyPoints: [
      "Python runs only the first branch whose condition is True.",
      "Overlapping conditions (>= 70 and >= 90) mean a broad check placed first swallows cases.",
      "Put strictest/most specific checks first and test the boundaries.",
    ],
  },
  masteryCheck: [
    { id: "cd-q1", concept: "conditionals", prompt: "What does this print?", code: "x = 5\nif x > 2:\n    print(\"a\")\nif x > 4:\n    print(\"b\")", choices: ["a", "b", "a\nb", "Nothing"], answer: 2, explanation: "These are two separate if statements (not elif), so both run." },
    { id: "cd-q2", concept: "conditionals", prompt: "Which values are falsy in an if?", choices: ["\"0\" and \" \"", "0, \"\" and []", "False only", "-1"], answer: 1, explanation: "Zero, empty strings, and empty collections are falsy. \"0\" is a non-empty string, so it's truthy." },
    { id: "cd-q3", concept: "booleans", prompt: "Which condition is True only when n is between 1 and 10 inclusive?", choices: ["n > 1 or n < 10", "1 <= n and n <= 10", "n >= 1 or n <= 10", "n == 1 and n == 10"], answer: 1, explanation: "Both bounds must hold, so use and (Python also allows 1 <= n <= 10)." },
  ],
};

export const forLoops: Lesson = {
  id: "for-loops",
  stage: "control-flow",
  order: 2,
  title: "Repeating with for loops",
  summary: "Process every item in a sequence and build up results with the accumulator pattern.",
  minutes: 25,
  concepts: ["for-loops"],
  prerequisites: ["conditionals"],
  objective: "Loop over strings, lists and range(), and accumulate totals, counts and filtered results.",
  whyItMatters: md`
    Real AI work is batch work: score 500 model replies, clean 10,000 rows, send 50 prompts. A \`for\` loop
    lets you write the logic once and apply it to every item.
  `,
  explanation: md`
    ~~~python
    for item in collection:
        # indented body runs once per item
    ~~~

    Each time round, \`item\` refers to the next element. You can loop over a list, a string (character by
    character), or \`range()\`:

    - \`range(5)\` → 0, 1, 2, 3, 4 (stops *before* 5)
    - \`range(1, 6)\` → 1 … 5
    - \`range(0, 10, 2)\` → 0, 2, 4, 6, 8

    **The accumulator pattern**: create a result variable *before* the loop, update it *inside*, use it
    *after*:

    ~~~python
    total = 0
    for n in [3, 5, 2]:
        total = total + n     # or total += n
    print(total)              # 10
    ~~~

    Combine with \`if\` inside the loop to count or filter. \`enumerate(items)\` gives you \`(index, item)\` pairs.
  `,
  syntax: {
    code: py`
scores = [0.9, 0.4, 0.75]
passed = 0
for s in scores:
    if s >= 0.5:
        passed += 1
print(passed, "of", len(scores))

for i, s in enumerate(scores):
    print(i, s)
`,
    notes: md`
      - Everything indented under \`for\` repeats; the first un-indented line runs after the loop.
      - \`x += 1\` is shorthand for \`x = x + 1\`.
    `,
  },
  example: {
    code: py`
replies = ["Paris", "paris ", "Lyon", "PARIS", ""]
expected = "paris"

correct = 0
empty = 0
for reply in replies:
    cleaned = reply.strip().lower()
    if not cleaned:
        empty += 1
    elif cleaned == expected:
        correct += 1

answered = len(replies) - empty
print(f"Correct: {correct}/{answered} answered ({empty} empty)")
print(f"Accuracy: {correct / answered:.0%}")
`,
    walkthrough: md`
      A mini model evaluation. Two accumulators (\`correct\`, \`empty\`) start at 0 before the loop. Each reply
      is cleaned and classified. After the loop, we compute accuracy. \`:.0%\` formats 0.75 as \`75%\`.
    `,
  },
  reverseEngineering: {
    prompt: "Trace the loop by hand for the first two replies before answering.",
    questions: [
      { q: "What would go wrong if correct = 0 were moved inside the loop?", a: "It would reset to 0 on every item, so it would end up as 0 or 1 instead of the real count." },
      { q: "Why is \"paris \" counted as correct?", a: "strip() removes the trailing space and lower() normalises case before comparing." },
      { q: "How many times does the loop body run?", a: "5 times, once per reply." },
    ],
  },
  prediction: {
    code: py`
total = 0
for n in range(1, 5):
    total += n
print(total)
`,
    question: "What does this print?",
    choices: ["10", "15", "4", "1234"],
    answer: 0,
    explanation: "range(1, 5) is 1, 2, 3, 4 (stops before 5): 1+2+3+4 = 10.",
  },
  experiment: {
    instructions: "Play with range and the loop body.",
    code: py`
for i in range(3):
    print("Batch", i)
print("done")

word = "token"
for ch in word:
    print(ch.upper(), end=" ")
print()
`,
    tryThis: [
      "Make the batches count 1, 2, 3 instead of 0, 1, 2.",
      "Indent print(\"done\") so it's inside the loop. What changes?",
      "Use range(0, 20, 5). What numbers appear?",
      "Count how many vowels are in word using an accumulator.",
    ],
  },
  exercise: {
    id: "for-loops-ex",
    title: "Summarise token counts",
    instructions: md`
      \`token_counts\` holds the number of tokens in each model reply. Using a \`for\` loop, compute:

      - \`total\`: the sum of all counts
      - \`long_replies\`: how many counts are **greater than 100**
      - \`longest\`: the largest count (don't use \`max()\`; track it in the loop)

      Print all three. Your code must work for any list of positive numbers.
    `,
    starter: py`
token_counts = [45, 130, 88, 210, 99, 101]

total = 0
# add the other accumulators and the loop
`,
    tests: [
      { id: "total", name: "total is 673", code: py`check_equal(get_variable("total"), 673)` },
      { id: "long", name: "long_replies is 3", code: py`check_equal(get_variable("long_replies"), 3)` },
      { id: "longest", name: "longest is 210", code: py`check_equal(get_variable("longest"), 210)` },
      { id: "general", name: "Works for another list", code: py`
check("token_counts = [45, 130, 88, 210, 99, 101]" in source, "Keep the given list.")
g, _ = run_variant(source.replace("[45, 130, 88, 210, 99, 101]", "[500, 7, 101, 100]"))
check_equal((g.get("total"), g.get("long_replies"), g.get("longest")), (708, 2, 500))
` },
      { id: "no-max", name: "Tracks the longest without max()", code: py`check("max(" not in source, "Try tracking the largest value yourself inside the loop instead of using max().")` },
    ],
    hints: [
      "Each result needs its own accumulator created before the loop and updated inside it.",
      "Start long_replies at 0 and add 1 when a count is > 100. For longest, start at 0 and replace it whenever you see a bigger count.",
      "for count in token_counts:\n    total += count\n    if count > 100: long_replies += 1\n    if count > longest: longest = count",
    ],
    solution: {
      code: py`
token_counts = [45, 130, 88, 210, 99, 101]

total = 0
long_replies = 0
longest = 0
for count in token_counts:
    total += count
    if count > 100:
        long_replies += 1
    if count > longest:
        longest = count

print(total, long_replies, longest)
`,
      explanation: "Three accumulators are initialised before the loop. Each count updates the total, possibly the long counter, and replaces longest when it is bigger.",
    },
    concepts: ["for-loops", "conditionals"],
  },
  drill: {
    id: "drill-accumulator-reset",
    title: "A total that forgets",
    errorType: "WrongLoop",
    scenario: "total_cost(costs) should add up a list of request costs and return the total.",
    buggyCode: py`
def total_cost(costs):
    for c in costs:
        total = 0
        total = total + c
    return total

print(total_cost([0.5, 1.25, 2.0]))
`,
    tests: [
      { id: "sum", name: "total_cost([0.5, 1.25, 2.0]) is 3.75", code: py`check_close(call("total_cost", [0.5, 1.25, 2.0]), 3.75)` },
      { id: "other", name: "total_cost([1, 2, 3, 4]) is 10", code: py`check_equal(call("total_cost", [1, 2, 3, 4]), 10)` },
    ],
    what: "No error, but the function returns 2.0 (the last cost) instead of 3.75.",
    why: "total = 0 is inside the loop, so the running total is reset on every iteration. Only the last item survives.",
    where: "Line 3: the accumulator initialisation is indented inside the for loop.",
    diagnose: "Add print(c, total) inside the loop and watch total. It never grows beyond the current item.",
    fix: "Move total = 0 above the loop so it runs once, before any items are added.",
    prevent: "Remember the accumulator pattern's three parts: initialise before, update inside, use after.",
    hints: [
      "The result equals the last cost. What happens to total at the start of each loop iteration?",
      "Code inside the loop runs once per item, including total = 0.",
      "Move total = 0 so it's before the for line (indented once, inside the function but outside the loop).",
    ],
    solution: {
      code: py`
def total_cost(costs):
    total = 0
    for c in costs:
        total = total + c
    return total

print(total_cost([0.5, 1.25, 2.0]))
`,
      explanation: "Initialising total once, before the loop, lets it accumulate every cost.",
    },
    concepts: ["for-loops"],
  },
  explainBack: {
    prompt: "Describe the accumulator pattern and the most common mistake people make with it.",
    keyPoints: [
      "Create the result variable before the loop.",
      "Update it inside the loop for each item.",
      "Use it after the loop; resetting it inside the loop is the common bug.",
    ],
  },
  masteryCheck: [
    { id: "fl-q1", concept: "for-loops", prompt: "What numbers does range(2, 8, 2) produce?", choices: ["2, 4, 6, 8", "2, 4, 6", "2, 3, 4, 5, 6, 7", "0, 2, 4, 6"], answer: 1, explanation: "Start at 2, step 2, stop before 8." },
    { id: "fl-q2", concept: "for-loops", prompt: "How many times does \"hi\" print?", code: "for ch in \"abc\":\n    print(\"hi\")", choices: ["1", "3", "0", "Error"], answer: 1, explanation: "Looping over a string visits each of its 3 characters." },
    { id: "fl-q3", concept: "for-loops", prompt: "What does this print?", code: "count = 0\nfor w in [\"a\", \"bb\", \"ccc\"]:\n    if len(w) > 1:\n        count += 1\nprint(count)", choices: ["1", "2", "3", "5"], answer: 1, explanation: "\"bb\" and \"ccc\" have length > 1." },
  ],
};

export const whileLoops: Lesson = {
  id: "while-loops",
  stage: "control-flow",
  order: 3,
  title: "while loops, break and continue",
  summary: "Repeat until a condition changes, and avoid (and escape) infinite loops.",
  minutes: 20,
  concepts: ["while-loops"],
  prerequisites: ["for-loops"],
  objective: "Write while loops that always make progress, use break/continue, and choose between for and while.",
  whyItMatters: md`
    Some repetition has no fixed count: "keep retrying until the API answers", "keep reading until the user types
    quit", "keep halving until under the token limit". That's a \`while\` loop, and the retry logic you'll
    write for AI APIs later is built on it.
  `,
  explanation: md`
    ~~~python
    while condition:
        # body repeats as long as condition is True
    ~~~

    The condition is checked **before each** repetition. Something in the body must eventually make it
    False, otherwise you have an **infinite loop**. (Try it in the experiment: the **Stop** button and the
    time limit will rescue you.)

    - \`break\` exits the loop immediately.
    - \`continue\` skips to the next repetition.

    **for or while?** Use \`for\` when you're going through a known collection or count. Use \`while\` when you
    repeat until something happens.
  `,
  syntax: {
    code: py`
attempts = 0
while attempts < 3:
    attempts += 1
    print("Attempt", attempts)

n = 0
while True:
    n += 1
    if n % 2 == 0:
        continue      # skip even numbers
    if n > 7:
        break         # stop the loop
    print(n)
`,
    notes: md`
      - Make sure the loop variable changes every time round.
      - \`while True:\` + \`break\` is a common, readable pattern for "repeat until".
    `,
  },
  example: {
    code: py`
text = "Python is a practical tool for building AI workflows and data pipelines quickly"
max_words = 6
words = text.split()

while len(words) > max_words:
    words = words[:-1]      # drop the last word (slicing, coming soon)

summary = " ".join(words) + "..."
print(summary)
print("Words kept:", len(words))
`,
    walkthrough: md`
      We shorten text until it fits a limit, like trimming a prompt to fit a model's context window.
      Each repetition removes one word, so \`len(words)\` shrinks and the loop is guaranteed to stop.
    `,
  },
  reverseEngineering: {
    prompt: "Focus on why the loop is guaranteed to end.",
    questions: [
      { q: "What changes on every repetition, and why does that matter?", a: "One word is removed, so len(words) decreases and eventually the condition becomes False." },
      { q: "What happens if max_words is larger than the number of words?", a: "The condition is False at the start, so the body never runs and the full text is kept." },
      { q: "Could this be written with a for loop?", a: "Not as naturally, because we don't know in advance how many words to remove; while expresses 'until it fits'." },
    ],
  },
  prediction: {
    code: py`
n = 10
steps = 0
while n > 1:
    n = n // 2
    steps += 1
print(n, steps)
`,
    question: "What does this print?",
    choices: ["1 3", "0 4", "1 4", "2 3"],
    answer: 0,
    explanation: "10 → 5 → 2 → 1 takes 3 steps; the loop stops when n is 1.",
  },
  experiment: {
    instructions: md`
      This loop is **infinite on purpose**. Run it, watch the output, then press **Stop** (or wait for the
      time limit). Then fix it so it counts 1 to 5.
    `,
    code: py`
import time

count = 1
while count <= 5:
    print("count is", count)
    time.sleep(0.5)   # slow it down so you can watch
    # count += 1      <- uncomment this line to fix the loop
`,
    infinite: true,
    tryThis: [
      "Run it and press Stop. Notice the program is stopped safely.",
      "Uncomment the fix and run again.",
      "Rewrite it with while True: and break.",
      "Use continue to skip printing 3.",
    ],
  },
  exercise: {
    id: "while-loops-ex",
    title: "Retry until success",
    instructions: md`
      \`responses\` simulates what an API returns on each attempt (\`"error"\` or \`"ok"\`). Write a \`while\`
      loop that "calls" the API by taking responses in order, **stopping at the first \`"ok"\`**, but making at
      most \`max_attempts\` attempts.

      At the end set:
      - \`attempts\`: how many attempts were made
      - \`succeeded\`: \`True\` if an \`"ok"\` was received, else \`False\`

      Then print them. (Assume the list always has at least \`max_attempts\` items.)
    `,
    starter: py`
responses = ["error", "error", "ok", "ok"]
max_attempts = 5

attempts = 0
succeeded = False
# write the while loop
`,
    tests: [
      { id: "basic", name: "Stops at the first ok (3 attempts)", code: py`check_equal((get_variable("attempts"), get_variable("succeeded")), (3, True))` },
      { id: "give-up", name: "Gives up after max_attempts", code: py`
check('responses = ["error", "error", "ok", "ok"]' in source, "Keep the given responses list.")
g, _ = run_variant(source.replace('["error", "error", "ok", "ok"]', '["error"] * 6'))
check_equal((g.get("attempts"), g.get("succeeded")), (5, False), "With only errors it should stop after 5 attempts and report failure.")
` },
      { id: "first", name: "Succeeds on the first attempt", code: py`
g, _ = run_variant(source.replace('["error", "error", "ok", "ok"]', '["ok", "error", "error", "error", "error"]'))
check_equal((g.get("attempts"), g.get("succeeded")), (1, True))
` },
      { id: "uses-while", name: "Uses a while loop", code: py`check("while" in source, "Use a while loop for this exercise.")` },
    ],
    hints: [
      "The loop should keep going while you haven't succeeded AND haven't used up all attempts.",
      "Inside the loop: look at responses[attempts] (the next response), then increase attempts. If the response is \"ok\", set succeeded = True.",
      "while not succeeded and attempts < max_attempts:\n    result = responses[attempts]\n    attempts += 1\n    if result == \"ok\":\n        succeeded = True",
    ],
    solution: {
      code: py`
responses = ["error", "error", "ok", "ok"]
max_attempts = 5

attempts = 0
succeeded = False
while not succeeded and attempts < max_attempts:
    result = responses[attempts]
    attempts += 1
    if result == "ok":
        succeeded = True

print(attempts, succeeded)
`,
      explanation: "The condition combines both stopping rules. Each repetition consumes one response and increments attempts, so the loop always makes progress.",
    },
    concepts: ["while-loops", "booleans"],
  },
  drill: {
    id: "drill-while-off-by-one",
    title: "One page short",
    errorType: "WrongLoop",
    scenario: "page_numbers(n) should return a list of page numbers from 1 up to and including n.",
    buggyCode: py`
def page_numbers(n):
    pages = []
    page = 1
    while page < n:
        pages.append(page)
        page += 1
    return pages

print(page_numbers(3))
`,
    tests: [
      { id: "three", name: "page_numbers(3) is [1, 2, 3]", code: py`check_equal(call("page_numbers", 3), [1, 2, 3])` },
      { id: "one", name: "page_numbers(1) is [1]", code: py`check_equal(call("page_numbers", 1), [1])` },
      { id: "zero", name: "page_numbers(0) is []", code: py`check_equal(call("page_numbers", 0), [])` },
    ],
    what: "No error, but the last page is missing: page_numbers(3) gives [1, 2]. An off-by-one error.",
    why: "The loop condition page < n stops before page equals n, but n itself should be included.",
    where: "Line 4, the while condition.",
    diagnose: "Trace the smallest interesting input by hand (n = 1): is 1 < 1? No, so the body never runs and you get [].",
    fix: "Use page <= n so the loop includes n.",
    prevent: "Always test loop boundaries: the smallest input (0, 1) and check the first and last values produced.",
    hints: [
      "Compare the expected [1, 2, 3] with the result. Which value is missing, the first or the last?",
      "When page equals n, is the condition page < n True or False?",
      "Change the condition to page <= n.",
    ],
    solution: {
      code: py`
def page_numbers(n):
    pages = []
    page = 1
    while page <= n:
        pages.append(page)
        page += 1
    return pages

print(page_numbers(3))
`,
      explanation: "<= includes the final page; the loop still stops because page grows every time.",
    },
    concepts: ["while-loops"],
  },
  explainBack: {
    prompt: "What makes a while loop infinite, and how do you make sure yours will stop?",
    keyPoints: [
      "The condition never becomes False because nothing in the body changes it.",
      "Make sure each repetition makes progress toward the condition being False.",
      "Use a maximum-attempts guard or break for safety.",
    ],
  },
  masteryCheck: [
    { id: "wl-q1", concept: "while-loops", prompt: "What does break do?", choices: ["Skips to the next repetition", "Exits the loop immediately", "Stops the whole program", "Restarts the loop"], answer: 1, explanation: "break leaves the innermost loop; code after the loop continues." },
    { id: "wl-q2", concept: "while-loops", prompt: "Which loop is infinite?", choices: ["i = 0\nwhile i < 3:\n    i += 1", "i = 0\nwhile i < 3:\n    print(i)", "while False:\n    pass", "i = 5\nwhile i > 0:\n    i -= 1"], answer: 1, explanation: "i never changes, so i < 3 stays True forever." },
    { id: "wl-q3", concept: "while-loops", prompt: "When is while the better choice than for?", choices: ["Looping over a list", "Repeating exactly 10 times", "Repeating until a condition changes (e.g. until success)", "Never"], answer: 2, explanation: "while fits 'repeat until' situations with an unknown number of repetitions." },
  ],
};
