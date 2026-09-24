import { md, py, type Lesson } from "../schema";

export const firstProgram: Lesson = {
  id: "first-program",
  stage: "foundations",
  order: 1,
  title: "Your first program",
  summary: "Run real Python, use print(), write comments, and read your first error message.",
  minutes: 15,
  concepts: ["python-basics", "reading-errors"],
  prerequisites: [],
  objective: "Write and run a program that prints several lines, add comments, and find the line number of an error in a traceback.",
  whyItMatters: md`
    Every AI tool you will build, from a script that cleans a dataset to one that calls a model API,
    is just a list of instructions Python runs **top to bottom**. Seeing output and reading errors are the
    two skills you will use every single day, so we start there.
  `,
  explanation: md`
    A **program** is a text file of instructions. Python reads it from the first line to the last and does
    exactly what each line says, nothing more.

    \`print(...)\` shows a value in the **output** area. Text must be wrapped in quotes, either
    \`"double"\` or \`'single'\`; the quotes tell Python "this is text, not an instruction".

    Anything after a \`#\` on a line is a **comment**. Python ignores it; it is a note for humans.

    When Python cannot understand or run a line it stops and prints a **traceback**. Read it from the
    **bottom up**:

    - the last line names the **error type** and a message (for example \`SyntaxError: unterminated string literal\`)
    - just above, \`line N\` tells you **where** Python noticed the problem.

    Errors are not failures, they are Python telling you exactly what confused it.
  `,
  syntax: {
    code: py`
# This is a comment
print("Hello, world!")
print('Single quotes work too')
print("Numbers need no quotes:", 42)
`,
    notes: md`
      - \`print\` is followed by parentheses \`( )\` containing what to show.
      - Several values separated by commas are printed with a space between them.
      - Every opening quote or bracket needs a matching closing one.
    `,
  },
  example: {
    code: py`
# A tiny program that introduces an AI assistant
print("Hi! I am Pixel, your Python helper.")
print("Today we will learn:")
print("-", "print()")
print("-", "comments")
print("Lines run in order:", 1, 2, 3)
`,
    walkthrough: md`
      Line 1 is a comment, so nothing happens. Each \`print\` then runs in order and produces one line of
      output. \`print("-", "print()")\` shows two pieces of text separated by a space. The last line mixes
      text and numbers.
    `,
  },
  reverseEngineering: {
    prompt: "Look closely at the example program and its output before answering.",
    questions: [
      { q: "Why doesn't the first line appear in the output?", a: "It starts with #, which makes it a comment. Python skips comments." },
      { q: "What would change if you swapped the order of the last two print lines?", a: "The output lines would swap too, because Python runs lines top to bottom." },
      { q: "Why are there spaces between '-' and 'print()' in the output?", a: "print separates multiple comma-separated values with a single space by default." },
    ],
  },
  prediction: {
    code: py`
print("A")
# print("B")
print("C", "D")
`,
    question: "What exactly will this program print?",
    choices: ["A\nB\nC D", "A\nC D", "A\nCD", "A B C D"],
    answer: 1,
    explanation: "The middle line is a comment, so B is never printed. print(\"C\", \"D\") puts a space between the two values.",
  },
  experiment: {
    instructions: md`
      Run this program, then change it. Break it on purpose to see what the error looks like, then fix it.
    `,
    code: py`
print("Python is running!")
print("2 + 3 =", 2 + 3)
`,
    tryThis: [
      "Change the text inside the first print and run again.",
      "Delete the closing quote in line 1 and run. Which line does the traceback point to?",
      "Put a # in front of line 2. What disappears?",
      "Add a third line that prints your name.",
    ],
  },
  exercise: {
    id: "first-program-ex",
    title: "Introduce yourself",
    instructions: md`
      Write a program that prints **exactly three lines**:

      1. \`Hello, I am learning Python.\`
      2. \`My goal: use Python for AI.\`
      3. \`Lines of code today: 3\` (the 3 should be a number, not text in quotes)

      Include at least one comment.
    `,
    starter: py`
# Write your three print lines below
`,
    tests: [
      { id: "three-lines", name: "Prints exactly three lines", code: py`
lines = output_lines()
check(len(lines) == 3, f"Your program printed {len(lines)} line(s); it should print exactly 3.")
` },
      { id: "line-1", name: "First line is correct", code: py`check_equal(output_lines()[0], "Hello, I am learning Python.", "Check line 1 carefully (spelling, capital letters, the final full stop).")` },
      { id: "line-2", name: "Second line is correct", code: py`check_equal(output_lines()[1], "My goal: use Python for AI.", "Check line 2.")` },
      { id: "line-3", name: "Third line shows the number 3", code: py`
check_equal(output_lines()[2], "Lines of code today: 3", "Check line 3.")
check(", 3" in source or ",3" in source, "Print the number 3 as a separate value, e.g. print(\"Lines of code today:\", 3).")
` },
      { id: "comment", name: "Has a comment", code: py`check("#" in source, "Add a comment: a line starting with #.")` },
    ],
    hints: [
      "Each line of output comes from one print(...) call. You need three of them, in order.",
      "Text goes inside quotes. To show text and a number together, separate them with a comma: print(\"text\", 3).",
      "Line 3 could be: print(\"Lines of code today:\", 3). print adds the space for you, so don't put a space before the closing quote.",
    ],
    solution: {
      code: py`
# Introduce myself
print("Hello, I am learning Python.")
print("My goal: use Python for AI.")
print("Lines of code today:", 3)
`,
      explanation: "Three print calls produce three lines in order. The third passes a text value and the number 3 as two separate values; print joins them with a space.",
    },
    concepts: ["python-basics"],
  },
  drill: {
    id: "drill-syntax-quote",
    title: "The case of the missing quote",
    errorType: "SyntaxError",
    scenario: "This program should print a greeting and then a short list of topics.",
    buggyCode: py`
print("Welcome to Python for AI)
print("Topics: variables, loops, functions")
`,
    tests: [
      { id: "runs", name: "Program runs without errors", code: py`check(error is None, "The program still stops with an error.")` },
      { id: "output", name: "Prints both lines", code: py`check_equal(output_lines(), ["Welcome to Python for AI", "Topics: variables, loops, functions"])` },
    ],
    what: "A SyntaxError means Python could not even understand the code, so nothing runs, not even the lines before the mistake.",
    why: "The text on line 1 opens a string with \" but never closes it, so Python keeps reading, looking for the end of the text, and reaches the end of the line.",
    where: "The traceback points at line 1 and says 'unterminated string literal'. The caret ^ shows where the string started.",
    diagnose: "Read the last line of the traceback for the error type, then go to the line number. Count the quotes and brackets on that line: every opening one needs a closing partner.",
    fix: "Add the missing closing quote before the closing parenthesis: print(\"Welcome to Python for AI\").",
    prevent: "Type quotes and brackets in pairs (open, close, then fill in the middle). The editor's colours help: if the rest of the line turns 'string coloured', a quote is missing.",
    hints: [
      "The error is a SyntaxError. Python couldn't understand one of the lines. Which line number does the traceback show?",
      "Look at the quotes on line 1. How many are there?",
      "A string must start and end with the same quote character. Add the missing one just before the ).",
    ],
    solution: {
      code: py`
print("Welcome to Python for AI")
print("Topics: variables, loops, functions")
`,
      explanation: "The string on line 1 was missing its closing quote. With it added, Python can tell where the text ends.",
    },
    concepts: ["reading-errors", "python-basics"],
  },
  explainBack: {
    prompt: "In your own words: what does Python do with a program file, and how do you find where an error happened?",
    keyPoints: [
      "Python runs the lines top to bottom, one at a time.",
      "Comments (#) are ignored by Python.",
      "Read a traceback from the bottom: the error type and message, then the line number above it.",
    ],
  },
  masteryCheck: [
    { id: "fp-q1", concept: "python-basics", prompt: "Which line prints the text Hello?", choices: ["print(Hello)", "print(\"Hello\")", "Print(\"Hello\")", "echo \"Hello\""], answer: 1, explanation: "Text needs quotes, and Python is case-sensitive: print is lowercase." },
    { id: "fp-q2", concept: "reading-errors", prompt: "In a traceback, where is the error type (like NameError) usually shown?", choices: ["The first line", "The last line", "It is never shown", "In the middle"], answer: 1, explanation: "Read tracebacks bottom-up: the last line holds the error type and message." },
    { id: "fp-q3", concept: "python-basics", prompt: "What does this print?", code: "print(\"x\", 1)\n# print(\"y\")\nprint(2)", choices: ["x 1\ny\n2", "x1\n2", "x 1\n2", "x 1 2"], answer: 2, explanation: "The comment line is skipped; print(\"x\", 1) adds a space between values." },
  ],
};

export const variablesTypes: Lesson = {
  id: "variables-types",
  stage: "foundations",
  order: 2,
  title: "Variables and data types",
  summary: "Store values in named variables and meet int, float, str and bool.",
  minutes: 20,
  concepts: ["variables", "data-types"],
  prerequisites: ["first-program"],
  objective: "Create and update variables, predict their values, and identify a value's type with type().",
  whyItMatters: md`
    Programs work with data: a user's question, a model's reply, a score, a file name. Variables let you
    give that data a name so you can reuse it and change it. Knowing a value's **type** tells you what you
    can do with it (you can add numbers, but you can't add a number to text).
  `,
  explanation: md`
    A **variable** is a name that points to a value. You create one with \`=\` (the *assignment* operator):

    ~~~python
    model_name = "tiny-gpt"
    ~~~

    Read \`=\` as "now refers to", not "equals". The right side is worked out first, then the name on the left
    points at the result. That is why \`count = count + 1\` makes sense: take the current count, add one, and
    store it back.

    Every value has a **type**:

    | Type | Example | Used for |
    |---|---|---|
    | \`int\` | \`42\` | whole numbers |
    | \`float\` | \`0.75\` | numbers with a decimal point |
    | \`str\` | \`"hello"\` | text |
    | \`bool\` | \`True\` / \`False\` | yes/no facts |

    \`type(value)\` tells you the type. Names are case-sensitive (\`Score\` and \`score\` are different) and
    by convention use lowercase words joined by underscores: \`max_tokens\`.
  `,
  syntax: {
    code: py`
name = "Ada"          # str
age = 36              # int
temperature = 0.7     # float
is_ready = True       # bool
age = age + 1         # reassign using the old value
print(type(age))      # <class 'int'>
`,
    notes: md`
      - A name must start with a letter or underscore and can't contain spaces.
      - Using a name before it's assigned causes a \`NameError\`.
      - \`True\` and \`False\` are capitalised.
    `,
  },
  example: {
    code: py`
prompt = "Summarise this article"
max_tokens = 150
temperature = 0.2
streaming = False

print("Prompt:", prompt)
print("Max tokens:", max_tokens, type(max_tokens))
print("Temperature:", temperature, type(temperature))

max_tokens = max_tokens * 2
print("Doubled max tokens:", max_tokens)
print("Streaming?", streaming)
`,
    walkthrough: md`
      Four variables describe an AI request, each a different type. \`max_tokens = max_tokens * 2\` reads the
      current value (150), doubles it, and stores 300 back under the same name. The old value is gone.
    `,
  },
  reverseEngineering: {
    prompt: "Run the example, then answer these without running anything new.",
    questions: [
      { q: "What type is temperature, and how can you tell from the code?", a: "float, because 0.2 has a decimal point." },
      { q: "After the line max_tokens = max_tokens * 2, what happened to the value 150?", a: "The name max_tokens now points to 300. Nothing refers to 150 any more." },
      { q: "Why does streaming print as False and not \"False\"?", a: "It is a bool value, not text. print shows it without quotes either way; its type is bool." },
    ],
  },
  prediction: {
    code: py`
score = 10
bonus = score
score = score + 5
print(score, bonus)
`,
    question: "What does this print?",
    choices: ["15 15", "15 10", "10 10", "10 15"],
    answer: 1,
    explanation: "bonus = score makes bonus point to 10. Later score is reassigned to 15, but bonus still points to 10.",
  },
  experiment: {
    instructions: "Experiment with types. Predict each type before running.",
    code: py`
a = 7
b = 7.0
c = "7"
d = 7 > 3
print(a, type(a))
print(b, type(b))
print(c, type(c))
print(d, type(d))
`,
    tryThis: [
      "Change c to 7 without quotes. What is its type now?",
      "Try print(a + b). What type is the result?",
      "Try print(a + c) and read the error. Which types clash?",
      "Add a line using a variable that doesn't exist yet and read the NameError.",
    ],
  },
  exercise: {
    id: "variables-types-ex",
    title: "Describe a model request",
    instructions: md`
      Create these four variables with exactly these names and values:

      - \`model\` → the text \`"helper-1"\`
      - \`max_tokens\` → the whole number \`200\`
      - \`temperature\` → the decimal \`0.5\`
      - \`use_cache\` → the boolean \`True\`

      Then **increase** \`max_tokens\` by 50 using its current value (don't just type 250), and print
      \`max_tokens\`.
    `,
    starter: py`
# Create the four variables here

# Increase max_tokens by 50 using its current value

# Print max_tokens
`,
    tests: [
      { id: "model", name: "model is the text \"helper-1\"", code: py`check_equal(get_variable("model"), "helper-1")` },
      { id: "types", name: "temperature is a float and use_cache is a bool", code: py`
check(type(get_variable("temperature")) is float and get_variable("temperature") == 0.5, "temperature should be the float 0.5")
check(get_variable("use_cache") is True, "use_cache should be the boolean True (capital T, no quotes)")
` },
      { id: "tokens", name: "max_tokens ends as 250 (an int)", code: py`
v = get_variable("max_tokens")
check(type(v) is int, f"max_tokens should be an int, but it's a {type(v).__name__}")
check_equal(v, 250)
` },
      { id: "reuse", name: "Increase uses the current value", code: py`
import re
check(re.search(r"max_tokens\s*=\s*max_tokens\s*\+\s*50", source) or re.search(r"max_tokens\s*\+=\s*50", source), "Update max_tokens using its current value, e.g. max_tokens = max_tokens + 50")
` },
      { id: "prints", name: "Prints 250", code: py`check("250" in output, "Print max_tokens at the end.")` },
    ],
    hints: [
      "A variable is created with name = value. Text needs quotes; numbers and True/False don't.",
      "To increase a variable using its current value, put the same name on both sides: x = x + 1.",
      "max_tokens = 200 first, later max_tokens = max_tokens + 50, then print(max_tokens).",
    ],
    solution: {
      code: py`
model = "helper-1"
max_tokens = 200
temperature = 0.5
use_cache = True

max_tokens = max_tokens + 50

print(max_tokens)
`,
      explanation: "Each assignment creates a variable of the right type. max_tokens = max_tokens + 50 reads 200, adds 50, and stores 250 back under the same name.",
    },
    concepts: ["variables", "data-types"],
  },
  drill: {
    id: "drill-name-typo",
    title: "A name that doesn't exist",
    errorType: "NameError",
    scenario: "The program stores a user's name and a greeting, then prints the greeting followed by the name.",
    buggyCode: py`
user_name = "Grace"
greeting = "Welcome back,"
print(greeting, username)
`,
    tests: [
      { id: "runs", name: "Runs without errors", code: py`check(error is None, "The program still stops with an error.")` },
      { id: "out", name: "Prints the greeting", code: py`check_equal(output_lines(), ["Welcome back, Grace"])` },
    ],
    what: "NameError: name 'username' is not defined. Python was asked to use a name that has never been assigned.",
    why: "The variable was created as user_name (with an underscore), but line 3 uses username. To Python these are completely different names.",
    where: "Line 3, the print call. Python even suggests: Did you mean: 'user_name'?",
    diagnose: "When you see NameError, copy the exact name from the message and search the code for where it's assigned. Compare spelling, underscores and capital letters character by character.",
    fix: "Use the same name everywhere: print(greeting, user_name).",
    prevent: "Choose clear, consistent names. Use the editor's autocomplete or copy-paste names instead of retyping them.",
    hints: [
      "The error is a NameError: Python doesn't recognise a name. Which name does the message mention?",
      "Compare the name in the error with the names created on lines 1 and 2.",
      "Change username on line 3 so it exactly matches the variable created on line 1.",
    ],
    solution: {
      code: py`
user_name = "Grace"
greeting = "Welcome back,"
print(greeting, user_name)
`,
      explanation: "The variable is called user_name. Using the exact same name in the print call fixes the NameError.",
    },
    concepts: ["variables", "reading-errors"],
  },
  explainBack: {
    prompt: "Explain what x = x + 1 does, step by step, as if to a friend who thinks = means 'equals'.",
    keyPoints: [
      "The right side is evaluated first using the current value of x.",
      "= means 'now refers to': the name x is pointed at the new value.",
      "The old value is replaced for that name.",
    ],
  },
  masteryCheck: [
    { id: "vt-q1", concept: "data-types", prompt: "What is type(3.0)?", choices: ["int", "float", "str", "bool"], answer: 1, explanation: "Any number written with a decimal point is a float." },
    { id: "vt-q2", concept: "variables", prompt: "What does this print?", code: "a = 5\nb = a\na = 8\nprint(b)", choices: ["5", "8", "a", "Error"], answer: 0, explanation: "b was pointed at 5. Reassigning a later doesn't change b." },
    { id: "vt-q3", concept: "variables", prompt: "Which variable name is valid in Python?", choices: ["2nd_place", "max tokens", "max_tokens", "max-tokens"], answer: 2, explanation: "Names can't start with a digit or contain spaces or hyphens." },
  ],
};

export const strings: Lesson = {
  id: "strings",
  stage: "foundations",
  order: 3,
  title: "Working with text (strings)",
  summary: "Clean and combine text with string methods and f-strings. Text is most of what AI tools handle.",
  minutes: 25,
  concepts: ["strings", "string-formatting"],
  prerequisites: ["variables-types"],
  objective: "Use len, string methods (strip, lower, upper, replace, split) and f-strings to clean and build text.",
  whyItMatters: md`
    Prompts, model replies, file names, CSV cells, JSON fields, it's text all the way down. Cleaning messy
    text (extra spaces, inconsistent capitals) and building text from variables are core AI-workflow skills.
  `,
  explanation: md`
    A **string** (\`str\`) is a sequence of characters. Useful tools:

    - \`len(text)\` → number of characters
    - \`text.lower()\` / \`text.upper()\` → changed-case copy
    - \`text.strip()\` → copy without spaces/newlines at both ends
    - \`text.replace("old", "new")\` → copy with replacements
    - \`text.split(",")\` → a list of pieces (we'll meet lists soon)
    - \`"ai" in text\` → \`True\` if the text contains \`"ai"\`

    Strings are **immutable**: methods never change the original, they return a *new* string. So you must
    store the result: \`text = text.strip()\`.

    **f-strings** put values inside text. Put \`f\` before the quote and variables in \`{ }\`:

    ~~~python
    name = "Ada"
    score = 0.9312
    print(f"{name} scored {score:.2f}")   # Ada scored 0.93
    ~~~

    \`:.2f\` is a *format spec* meaning "2 decimal places". Joining strings with \`+\` also works but only
    between strings: \`"Score: " + 5\` is a \`TypeError\`; use an f-string or \`str(5)\`.
  `,
  syntax: {
    code: py`
raw = "  Hello World  "
clean = raw.strip().lower()     # "hello world"
print(len(clean))               # 11
print(clean.replace("world", "python"))
words = clean.split(" ")        # ['hello', 'world']
print(f"First word: {words[0]}, length {len(words[0])}")
`,
    notes: md`
      - Methods are called with a dot: \`text.upper()\`; don't forget the \`()\`.
      - You can chain methods: \`raw.strip().lower()\`.
      - f-strings evaluate any expression inside \`{ }\`: \`{len(name) * 2}\`.
    `,
  },
  example: {
    code: py`
user_message = "   Can you SUMMARISE this report?  "
cleaned = user_message.strip()
normalised = cleaned.lower()

print(f"Original length: {len(user_message)}")
print(f"Cleaned: '{cleaned}' ({len(cleaned)} chars)")
print("Asks for a summary?", "summarise" in normalised)

model = "helper-1"
prompt = f"[{model}] Task: {cleaned}"
print(prompt)
`,
    walkthrough: md`
      \`strip()\` removes the spaces around the message; \`lower()\` makes checking for keywords reliable
      (\`"SUMMARISE"\` becomes \`"summarise"\`). The f-string on the last lines builds a prompt from two variables.
      Notice \`user_message\` itself never changed.
    `,
  },
  reverseEngineering: {
    prompt: "Study the example and its output.",
    questions: [
      { q: "Why do we check for \"summarise\" in normalised rather than in cleaned?", a: "normalised is all lowercase, so the check works no matter how the user capitalised the word." },
      { q: "Why is the original length bigger than the cleaned length?", a: "The original has spaces at both ends, which strip() removed from the copy." },
      { q: "What would print(user_message) show at the end?", a: "The original text with its spaces and capitals; string methods never change the original." },
    ],
  },
  prediction: {
    code: py`
word = "Python"
word.upper()
print(word, len(word))
`,
    question: "What does this print?",
    choices: ["PYTHON 6", "Python 6", "PYTHON 7", "Error"],
    answer: 1,
    explanation: "word.upper() returns a new string, but the result isn't stored, so word is still \"Python\". It has 6 characters.",
  },
  experiment: {
    instructions: "Clean up a messy model reply. Try each change and predict the output first.",
    code: py`
reply = "  Positive!!  "
print(f"[{reply}]")
print(f"[{reply.strip()}]")
print(reply.strip().replace("!", "").lower())
`,
    tryThis: [
      "Change reply to \"  NEGATIVE.  \" and make the last line print just negative.",
      "Print how many ! characters there are using reply.count(\"!\").",
      "Try print(\"Label: \" + 5) and read the TypeError. Then fix it with an f-string.",
      "Use :.1f in an f-string to show 0.8765 as 0.9.",
    ],
  },
  exercise: {
    id: "strings-ex",
    title: "Clean a model label",
    instructions: md`
      A model returned the messy label stored in \`raw_label\`. Write code that:

      1. creates \`label\`: \`raw_label\` with surrounding spaces removed, the \`.\` removed, and in lowercase
         (for the given value it should become \`"positive"\`)
      2. creates \`confidence_text\`: an f-string like \`"positive (87%)"\` using \`label\` and the variable
         \`confidence\` (0.87) shown as a whole-number percentage (hint: multiply by 100 and use \`:.0f\`)
      3. prints \`confidence_text\`.

      Your code must work for other messy labels too, e.g. \`"  Negative. "\`.
    `,
    starter: py`
raw_label = "  POSITIVE. "
confidence = 0.87

# 1. clean the label

# 2. build confidence_text with an f-string

# 3. print it
`,
    tests: [
      { id: "label", name: "label is cleaned to \"positive\"", code: py`check_equal(get_variable("label"), "positive")` },
      { id: "text", name: "confidence_text is \"positive (87%)\"", code: py`check_equal(get_variable("confidence_text"), "positive (87%)")` },
      { id: "general", name: "Works for a different messy label", code: py`
check('"  POSITIVE. "' in source and "0.87" in source, "Keep the starting values raw_label and confidence as given.")
g, _ = run_variant(source.replace('"  POSITIVE. "', '"  Negative. "').replace("0.87", "0.5"))
check_equal(g.get("confidence_text"), "negative (50%)", "Your cleaning should not depend on the exact word POSITIVE.")
` },
      { id: "printed", name: "Prints the result", code: py`check_output_contains("positive (87%)")` },
    ],
    hints: [
      "Strings have methods for each cleaning step: removing outer spaces, replacing characters, and changing case. Remember they return new strings.",
      "Chain them: raw_label.strip().replace(\".\", \"\").lower(). For the percentage, confidence * 100 gives 87.0.",
      "confidence_text = f\"{label} ({confidence * 100:.0f}%)\"  then print(confidence_text).",
    ],
    solution: {
      code: py`
raw_label = "  POSITIVE. "
confidence = 0.87

label = raw_label.strip().replace(".", "").lower()
confidence_text = f"{label} ({confidence * 100:.0f}%)"
print(confidence_text)
`,
      explanation: "strip() removes outer spaces, replace removes the full stop, lower() normalises case. In the f-string, {confidence * 100:.0f} computes 87.0 and formats it with zero decimals.",
    },
    concepts: ["strings", "string-formatting"],
  },
  drill: {
    id: "drill-type-str-int",
    title: "Text plus a number",
    errorType: "TypeError",
    scenario: "The program reports how many tokens a prompt used, as the line: Tokens used: 42",
    buggyCode: py`
tokens = 42
message = "Tokens used: " + tokens
print(message)
`,
    tests: [
      { id: "runs", name: "Runs without errors", code: py`check(error is None, "The program still stops with an error.")` },
      { id: "out", name: "Prints 'Tokens used: 42'", code: py`check_equal(output_lines(), ["Tokens used: 42"])` },
    ],
    what: "TypeError: can only concatenate str (not \"int\") to str. An operation was given a type it can't work with.",
    why: "+ between two strings joins them; between two numbers it adds. Python refuses to guess what \"text\" + 42 should mean.",
    where: "Line 2, where the string and the int tokens are combined with +.",
    diagnose: "A TypeError message names the types involved. Check the type of each value in the expression, e.g. print(type(tokens)).",
    fix: "Build the text with an f-string: f\"Tokens used: {tokens}\" (or convert explicitly with str(tokens)).",
    prevent: "Prefer f-strings whenever you mix text and values; they convert for you.",
    hints: [
      "Read the TypeError: which two types are being combined?",
      "The + operator can't join a str and an int. You need both to be text.",
      "Use message = f\"Tokens used: {tokens}\".",
    ],
    solution: {
      code: py`
tokens = 42
message = f"Tokens used: {tokens}"
print(message)
`,
      explanation: "The f-string converts tokens to text inside the string, so no str + int happens.",
    },
    concepts: ["strings", "string-formatting", "data-types"],
  },
  explainBack: {
    prompt: "Why does text.strip() on its own line not change text? What should you write instead?",
    keyPoints: [
      "Strings are immutable; methods return a new string.",
      "You must store the result, e.g. text = text.strip().",
    ],
  },
  masteryCheck: [
    { id: "st-q1", concept: "strings", prompt: "What is \"  Hi  \".strip()?", choices: ["\"Hi\"", "\"  Hi\"", "\"Hi  \"", "\"  Hi  \""], answer: 0, explanation: "strip() removes whitespace from both ends." },
    { id: "st-q2", concept: "string-formatting", prompt: "What does this print?", code: "p = 0.456\nprint(f\"{p:.1f}\")", choices: ["0.456", "0.4", "0.5", "{p:.1f}"], answer: 2, explanation: ":.1f rounds to one decimal place: 0.5." },
    { id: "st-q3", concept: "strings", prompt: "What does this print?", code: "s = \"AI\"\ns.lower()\nprint(s)", choices: ["ai", "AI", "Ai", "Error"], answer: 1, explanation: "lower() returned a new string that wasn't stored." },
  ],
};
