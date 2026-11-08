import { md, py, type Lesson } from "../schema";

export const numbersBooleans: Lesson = {
  id: "numbers-booleans",
  stage: "foundations",
  order: 5,
  title: "Numbers, operators and booleans",
  summary: "Do arithmetic, compare values and combine conditions with and/or/not.",
  minutes: 25,
  concepts: ["numbers-operators", "booleans"],
  prerequisites: ["variables-types"],
  objective: "Use +, -, *, /, //, %, ** and round(); write comparisons and combine them with and, or, not.",
  whyItMatters: md`
    AI work is full of numbers: token counts, costs, scores, accuracy percentages, batch sizes. And
    every decision a program makes ("is this score above the threshold?") is a **boolean** expression.
  `,
  explanation: md`
    **Arithmetic operators**

    | Operator | Meaning | Example | Result |
    |---|---|---|---|
    | \`+ - *\` | add, subtract, multiply | \`3 * 4\` | \`12\` |
    | \`/\` | divide (always a float) | \`7 / 2\` | \`3.5\` |
    | \`//\` | floor division (whole part) | \`7 // 2\` | \`3\` |
    | \`%\` | remainder | \`7 % 2\` | \`1\` |
    | \`**\` | power | \`2 ** 3\` | \`8\` |

    Python follows normal maths precedence: \`**\` first, then \`* / // %\`, then \`+ -\`. Use parentheses to be
    clear. \`round(3.14159, 2)\` gives \`3.14\`.

    **Comparisons** produce a **bool**: \`==\` (equal, two signs!), \`!=\`, \`<\`, \`<=\`, \`>\`, \`>=\`.

    **Logical operators** combine booleans:
    - \`a and b\` is \`True\` only if both are true
    - \`a or b\` is \`True\` if at least one is true
    - \`not a\` flips it

    Floats are stored in binary, so \`0.1 + 0.2\` is \`0.30000000000000004\`. When comparing floats, round
    them or check that they're close.
  `,
  syntax: {
    code: py`
tokens = 1250
cost_per_1k = 0.002
cost = tokens / 1000 * cost_per_1k
print(round(cost, 4))            # 0.0025
print(tokens // 1000, tokens % 1000)  # 1 250
within_budget = cost < 0.01 and tokens <= 4000
print(within_budget)             # True
`,
    notes: md`
      - \`=\` assigns, \`==\` compares.
      - \`/\` always gives a float, even \`6 / 3\` → \`2.0\`.
      - \`and\` / \`or\` are words, not symbols.
    `,
  },
  example: {
    code: py`
correct = 42
total = 50
accuracy = correct / total
print("Accuracy:", accuracy)
print("As a percent:", round(accuracy * 100, 1))

batches = total // 8
leftover = total % 8
print(f"{batches} full batches of 8, {leftover} left over")

passed = accuracy >= 0.8
needs_review = not passed or leftover > 0
print("Passed?", passed, "| Needs review?", needs_review)
`,
    walkthrough: md`
      \`correct / total\` is \`0.84\`. Floor division and remainder split 50 items into 6 full batches with 2
      left over, a pattern you'll use when sending data to a model in batches. \`passed\` is \`True\`, so
      \`not passed\` is \`False\`, but \`leftover > 0\` is \`True\`, and \`or\` makes the whole thing \`True\`.
    `,
  },
  reverseEngineering: {
    prompt: "Use the example's output to answer.",
    questions: [
      { q: "Why is there no decimal point in the batches value?", a: "// (floor division) of two ints gives an int." },
      { q: "If total were 48, what would leftover and needs_review be?", a: "leftover = 0; accuracy 42/48 = 0.875 so passed is True; needs_review = False or False = False." },
      { q: "Why multiply accuracy by 100 before rounding to 1 decimal?", a: "To turn the fraction 0.84 into a percentage 84.0 before formatting it." },
    ],
  },
  prediction: {
    code: py`
print(2 + 3 * 4)
print(10 / 5)
print(9 % 4, 9 // 4)
print(5 > 3 and 2 > 4)
`,
    question: "What is the output?",
    choices: ["20\n2\n1 2\nFalse", "14\n2.0\n1 2\nFalse", "14\n2.0\n2 1\nTrue", "14\n2\n1 2\nTrue"],
    answer: 1,
    explanation: "Multiplication happens first (14); / always gives a float (2.0); 9 % 4 is 1 and 9 // 4 is 2; True and False is False.",
  },
  experiment: {
    instructions: "Explore the operators. Predict, then run.",
    code: py`
print(0.1 + 0.2)
print(round(0.1 + 0.2, 2) == 0.3)
print(2 ** 10)
print(-7 // 2)
print(not (3 == 3))
`,
    tryThis: [
      "Why is 0.1 + 0.2 not exactly 0.3? Try other decimals.",
      "Predict -7 // 2 before running. Floor division rounds down, towards negative infinity.",
      "Use % to check whether 2026 is even (remainder of dividing by 2).",
      "Write an expression that is True only if a number x is between 1 and 10.",
    ],
  },
  exercise: {
    id: "numbers-booleans-ex",
    title: "API cost calculator",
    instructions: md`
      Given \`prompt_tokens\`, \`reply_tokens\`, and \`price_per_1k\` (price per 1000 tokens), create:

      - \`total_tokens\`: the sum of prompt and reply tokens
      - \`cost\`: \`total_tokens / 1000 * price_per_1k\`, **rounded to 4 decimal places**
      - \`over_budget\`: \`True\` if cost is greater than \`budget\` **or** total_tokens is greater than 4000

      Then print \`total_tokens\`, \`cost\` and \`over_budget\` on one line.
    `,
    starter: py`
prompt_tokens = 1800
reply_tokens = 700
price_per_1k = 0.0016
budget = 0.005

# your code here
`,
    tests: [
      { id: "total", name: "total_tokens is 2500", code: py`check_equal(get_variable("total_tokens"), 2500)` },
      { id: "cost", name: "cost is 0.004 (rounded to 4 places)", code: py`check_equal(get_variable("cost"), 0.004)` },
      { id: "flag", name: "over_budget is False for these numbers", code: py`check(get_variable("over_budget") is False, "over_budget should be the boolean False here.")` },
      { id: "flag2", name: "over_budget turns True when tokens exceed 4000", code: py`
check("reply_tokens = 700" in source, "Keep the given starting values.")
g, _ = run_variant(source.replace("reply_tokens = 700", "reply_tokens = 2500"))
check(g.get("over_budget") is True, "With 4300 total tokens over_budget should be True (tokens > 4000), even though cost is under budget.")
` },
    ],
    hints: [
      "Build each variable from the ones before it. The flag is a comparison combined with a logical operator.",
      "round(value, 4) rounds to 4 decimals. For the flag you need two comparisons joined with or.",
      "over_budget = cost > budget or total_tokens > 4000",
    ],
    solution: {
      code: py`
prompt_tokens = 1800
reply_tokens = 700
price_per_1k = 0.0016
budget = 0.005

total_tokens = prompt_tokens + reply_tokens
cost = round(total_tokens / 1000 * price_per_1k, 4)
over_budget = cost > budget or total_tokens > 4000
print(total_tokens, cost, over_budget)
`,
      explanation: "2500 / 1000 * 0.0016 = 0.004 (after rounding away tiny float noise). Neither condition is true, so over_budget is False; with 4300 tokens the second condition makes it True.",
    },
    concepts: ["numbers-operators", "booleans"],
  },
  drill: {
    id: "drill-division-assumption",
    title: "Minutes that don't add up",
    errorType: "WrongAssumption",
    scenario: "A script converts a total number of seconds into whole minutes and remaining seconds, printing e.g. 125 seconds = 2 min 5 s.",
    buggyCode: py`
seconds = 125
minutes = seconds / 60
remaining = seconds - minutes * 60
print(f"{seconds} seconds = {minutes} min {remaining} s")
`,
    tests: [
      { id: "out", name: "Prints '125 seconds = 2 min 5 s'", code: py`check_equal(output_lines(), ["125 seconds = 2 min 5 s"])` },
      { id: "other", name: "Works for 3600 seconds", code: py`
g, out = run_variant(source.replace("seconds = 125", "seconds = 3600"))
check_equal(out.strip(), "3600 seconds = 60 min 0 s")
` },
    ],
    what: "No crash, but the output is wrong: '125 seconds = 2.0833333333333335 min 0.0 s'. This is a logic bug caused by a wrong assumption.",
    why: "The code assumes / gives whole minutes. In Python, / always produces a float with the fractional part.",
    where: "Line 2 (minutes = seconds / 60), and line 3 inherits the wrong value.",
    diagnose: "Print intermediate values: print(minutes, type(minutes)). Compare what you expected (2) with what you got (2.083…).",
    fix: "Use floor division for whole minutes and % for the remainder: minutes = seconds // 60, remaining = seconds % 60.",
    prevent: "When you need whole units, reach for // and %. Test with a value that doesn't divide evenly.",
    hints: [
      "The program runs, so look at the numbers it prints. Which operator produced a decimal?",
      "Python has a special operator for 'how many whole times does 60 fit', and one for 'what's left over'.",
      "minutes = seconds // 60 and remaining = seconds % 60",
    ],
    solution: {
      code: py`
seconds = 125
minutes = seconds // 60
remaining = seconds % 60
print(f"{seconds} seconds = {minutes} min {remaining} s")
`,
      explanation: "// gives the whole number of minutes (2) and % gives the leftover seconds (5).",
    },
    concepts: ["numbers-operators"],
  },
  explainBack: {
    prompt: "Explain the difference between /, // and % using the example of splitting 50 prompts into batches of 8.",
    keyPoints: [
      "/ gives the exact answer as a float (6.25).",
      "// gives the number of full batches (6).",
      "% gives how many are left over (2).",
    ],
  },
  masteryCheck: [
    { id: "nb-q1", concept: "numbers-operators", prompt: "What is 17 % 5?", choices: ["3", "2", "3.4", "12"], answer: 1, explanation: "17 = 3*5 + 2, so the remainder is 2." },
    { id: "nb-q2", concept: "booleans", prompt: "What is True or False and False?", choices: ["True", "False", "Error", "None"], answer: 0, explanation: "and binds tighter: False and False is False, then True or False is True." },
    { id: "nb-q3", concept: "numbers-operators", prompt: "What is type(8 / 2)?", choices: ["int", "float", "str", "bool"], answer: 1, explanation: "/ always returns a float (4.0)." },
  ],
};

export const inputOutput: Lesson = {
  id: "input-output",
  stage: "foundations",
  order: 6,
  title: "Input and type conversion",
  summary: "Read text with input(), convert it to numbers, and format clear output.",
  minutes: 20,
  concepts: ["input-output", "data-types"],
  prerequisites: ["strings", "numbers-booleans"],
  objective: "Use input() to read values, convert them with int()/float(), and print formatted results.",
  whyItMatters: md`
    Interactive tools (CLI chatbots, data-entry scripts, config wizards) need to read what the user types.
    The number one beginner surprise is that **input() always returns text**, even when the user types a number.
  `,
  explanation: md`
    \`input("Question? ")\` shows the prompt and waits for one line of text, then returns it as a \`str\`.

    **In this app**, programs can't pause for typing, so you put the answers in the **Input** box before
    running: **one line per \`input()\` call**. The output shows each answer after its prompt, like a terminal.

    To do maths with typed numbers, **convert** them:

    - \`int("42")\` → \`42\`
    - \`float("3.5")\` → \`3.5\`
    - \`str(42)\` → \`"42"\`

    Converting text that isn't a valid number raises a \`ValueError\`, e.g. \`int("3.5")\` or \`int("")\`.
    Use \`float()\` when decimals are allowed.
  `,
  syntax: {
    code: py`
name = input("Your name? ")
age = int(input("Your age? "))
print(f"Hi {name}, next year you'll be {age + 1}.")
`,
    notes: md`
      - Wrap \`input()\` in \`int()\` or \`float()\` right away if you need a number.
      - Put the expected answers in the Input box, one per line (e.g. \`Ada\` then \`36\`).
    `,
  },
  example: {
    code: py`
topic = input("What should the AI write about? ")
words = int(input("How many words? "))
tone = input("Tone (formal/casual)? ").strip().lower()

prompt = f"Write {words} words about {topic} in a {tone} tone."
print("---")
print(prompt)
print("Estimated tokens:", round(words * 1.3))
`,
    stdin: "black holes\n120\n  Casual \n",
    walkthrough: md`
      Three \`input()\` calls read three lines from the Input box. The word count is converted with \`int()\`
      so we can multiply it. The tone is cleaned with \`strip().lower()\` because users type messy text.
    `,
  },
  reverseEngineering: {
    prompt: "Run the example with the provided input, then answer.",
    questions: [
      { q: "What would happen if int() were removed around the second input()?", a: "words would be the text \"120\"; words * 1.3 would raise a TypeError (can't multiply a str by a float)." },
      { q: "Why is tone cleaned but topic is not?", a: "tone is compared/used as a fixed option, so casing and spaces matter; topic is free text inserted as-is." },
      { q: "How many lines must the Input box contain for this program?", a: "Three, one for each input() call." },
    ],
  },
  prediction: {
    code: py`
a = input()
b = input()
print(a + b)
`,
    stdin: "4\n5\n",
    question: "With 4 and 5 in the Input box, what does this print?",
    choices: ["9", "45", "4 5", "Error"],
    answer: 1,
    explanation: "input() returns text, so a + b joins \"4\" and \"5\" into \"45\".",
  },
  experiment: {
    instructions: "Change the Input box values and the code. Watch what happens with bad input.",
    code: py`
price = float(input("Price? "))
qty = int(input("Quantity? "))
print(f"Total: {price * qty:.2f}")
`,
    stdin: "2.50\n3\n",
    tryThis: [
      "Change the quantity line in the Input box to 3.5. Read the ValueError.",
      "Delete the second line of the Input box and run. What error appears?",
      "Change :.2f to :.1f and see how the total is shown.",
      "Add a third input asking for a discount percentage and apply it.",
    ],
  },
  exercise: {
    id: "input-output-ex",
    title: "Token budget helper",
    instructions: md`
      Write a program that reads **two lines** of input:

      1. the number of prompts (a whole number)
      2. the average tokens per prompt (may have decimals)

      Print exactly: \`Total tokens: N\` where N is prompts × average **rounded to the nearest whole number**.

      Example: input \`3\` and \`120.5\` → \`Total tokens: 362\`. Use prompts (text shown by input) if you like;
      the tests only check the last line.
    `,
    starter: py`
# read the two values, convert them, and print the total
`,
    stdin: "3\n120.5\n",
    tests: [
      { id: "example", name: "3 prompts × 120.5 → 362", code: py`check_equal(output_lines(run_program("3\n120.5\n"))[-1], "Total tokens: 362")` },
      { id: "other", name: "10 prompts × 50 → 500", code: py`check_equal(output_lines(run_program("10\n50\n"))[-1], "Total tokens: 500")` },
      { id: "decimal", name: "Accepts decimals for the average", code: py`check_equal(output_lines(run_program("4\n33.3\n"))[-1], "Total tokens: 133")` },
    ],
    hints: [
      "input() gives text. Which conversion function fits a whole number, and which fits a decimal?",
      "prompts = int(input()) and avg = float(input()). round(x) with no second argument gives a whole number.",
      "print(f\"Total tokens: {round(prompts * avg)}\")",
    ],
    solution: {
      code: py`
prompts = int(input("Number of prompts? "))
avg = float(input("Average tokens per prompt? "))
print(f"Total tokens: {round(prompts * avg)}")
`,
      explanation: "The count is converted with int(), the average with float() because it may contain decimals, and round() gives the nearest whole number.",
    },
    concepts: ["input-output", "data-types"],
  },
  drill: {
    id: "drill-value-int-decimal",
    title: "The price that broke int()",
    errorType: "ValueError",
    scenario: "The program reads a price per item (like 12.5) and a quantity, then prints the total with 2 decimals.",
    buggyCode: py`
price = int(input("Price per item? "))
quantity = int(input("Quantity? "))
print(f"Total: {price * quantity:.2f}")
`,
    stdin: "12.5\n4\n",
    tests: [
      { id: "runs", name: "Runs with a decimal price", code: py`check(error is None, "The program still stops with an error for price 12.5.")` },
      { id: "out", name: "Prints 'Total: 50.00'", code: py`check_equal(output_lines()[-1], "Total: 50.00")` },
    ],
    what: "ValueError: invalid literal for int() with base 10: '12.5'. The value has the right type (str) but its content can't be converted.",
    why: "int() only accepts text that looks like a whole number. '12.5' has a decimal point.",
    where: "Line 1, the int(input(...)) for the price.",
    diagnose: "The error message quotes the exact text that failed ('12.5'). Ask: which conversion am I using, and does it accept this text?",
    fix: "Prices can have decimals, so use float() for the price. Keep int() for the quantity.",
    prevent: "Choose conversions based on what users might realistically type. Later you'll learn to catch ValueError and ask again.",
    hints: [
      "Which line and which value does the ValueError mention?",
      "int() can't read text with a decimal point. Is there a conversion that can?",
      "Change line 1 to price = float(input(\"Price per item? \")).",
    ],
    solution: {
      code: py`
price = float(input("Price per item? "))
quantity = int(input("Quantity? "))
print(f"Total: {price * quantity:.2f}")
`,
      explanation: "float() accepts '12.5'. The quantity stays an int, and the f-string formats 50.0 as 50.00.",
    },
    concepts: ["input-output", "data-types", "reading-errors"],
  },
  explainBack: {
    prompt: "A friend's program prints 45 instead of 9 when adding two typed numbers. Explain why and how to fix it.",
    keyPoints: [
      "input() always returns strings.",
      "+ on strings joins them (\"4\" + \"5\" = \"45\").",
      "Convert with int() or float() before doing maths.",
    ],
  },
  masteryCheck: [
    { id: "io-q1", concept: "input-output", prompt: "What type does input() return?", choices: ["int", "str", "It depends on what is typed", "float"], answer: 1, explanation: "input() always returns a str." },
    { id: "io-q2", concept: "data-types", prompt: "Which of these raises a ValueError?", choices: ["int(\"7\")", "float(\"7.5\")", "int(\"7.5\")", "str(7)"], answer: 2, explanation: "int() can't parse text containing a decimal point." },
    { id: "io-q3", concept: "input-output", prompt: "The program has three input() calls. How many lines should the Input box have?", choices: ["1", "3", "Any number", "0"], answer: 1, explanation: "Each input() reads one line." },
  ],
};
