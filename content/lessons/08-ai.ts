import { md, py, type Lesson } from "../schema";

const MOCK_NOTE = md`
  > **Practice model notice.** \`mock_ai\` is a pretend model client built into this app. It runs in your
  > browser, costs nothing, and returns realistic (sometimes deliberately messy) outputs. Real SDKs work the
  > same way: you send a string, you get a string (or JSON) back, and sometimes the call fails.
`;

export const promptTemplates: Lesson = {
  id: "prompt-templates",
  stage: "ai",
  order: 1,
  title: "Prompt templates",
  summary: "Build prompts from data with templates, few-shot examples and input cleaning.",
  minutes: 30,
  concepts: ["prompt-templates", "string-formatting"],
  prerequisites: ["automation"],
  objective: "Create reusable prompt templates with str.format/f-strings, insert few-shot examples, and guard against missing or oversized inputs.",
  whyItMatters: md`
    Hard-coding prompts doesn't scale. When you classify 1,000 support tickets, you need one well-tested
    template filled with each ticket. Templates make prompts consistent, reviewable and easy to improve.
  `,
  explanation: MOCK_NOTE + "\n\n" + md`
    A **template** is a string with named placeholders:

    ~~~python
    TEMPLATE = "Classify the sentiment of this review as positive, negative or neutral.\nText: {review}"
    prompt = TEMPLATE.format(review="Love it!")
    ~~~

    - \`str.format(**data)\` fills placeholders from a dict: \`TEMPLATE.format(**{"review": "..."})\`.
    - A missing placeholder value raises \`KeyError\` with the placeholder's name.
    - Literal braces (e.g. showing JSON in a prompt) must be doubled: \`{{"label": "..."}}\`.
    - **Few-shot prompting** adds worked examples before the real input. Build that section from a list of
      \`(input, output)\` pairs with a loop and \`"\n".join(...)\`.
    - **Clean and limit inputs**: strip whitespace, and truncate very long text so prompts stay within budget.
    - Keep instructions and user data clearly separated (e.g. a \`Text:\` label or delimiters like \`"""\`).
      That makes prompts clearer and harder to confuse.
  `,
  syntax: {
    code: py`
TEMPLATE = """You are a helpful assistant.
Task: {task}
Text: \"\"\"{text}\"\"\"
Answer in JSON like {{"answer": "..."}}"""

prompt = TEMPLATE.format(task="Summarise in one sentence", text="Python is popular for AI.")
print(prompt)
`,
    notes: md`
      - \`{{\` and \`}}\` produce literal braces in \`.format\` templates.
      - Use the same template for every item so results are comparable.
    `,
  },
  example: {
    code: py`
import mock_ai

TEMPLATE = """Classify the sentiment as positive, negative or neutral.
{examples}
Text: {text}
Label:"""

EXAMPLES = [
    ("The update is fantastic", "positive"),
    ("It crashes every time", "negative"),
]

def build_prompt(text, examples=EXAMPLES, max_chars=200):
    shots = "\n".join(f"Text: {t}\nLabel: {label}" for t, label in examples)
    text = text.strip()[:max_chars]
    return TEMPLATE.format(examples=shots, text=text)

model = mock_ai.MockModel()
for review in mock_ai.REVIEWS[:3]:
    prompt = build_prompt(review)
    print(repr(review), "->", model.complete(prompt))

print("---- one full prompt ----")
print(build_prompt(mock_ai.REVIEWS[0]))
`,
    walkthrough: md`
      One template, filled per review. The few-shot section is generated from a list of example pairs, so you
      can add or change examples without touching the template. Inputs are stripped and truncated. The
      practice model answers each prompt.
    `,
  },
  reverseEngineering: {
    prompt: "Look at the printed full prompt.",
    questions: [
      { q: "What happens if you want to add a third example?", a: "Append a pair to EXAMPLES; build_prompt includes it automatically." },
      { q: "Why is the review truncated to max_chars?", a: "To keep prompts within a size/cost budget even if an input is enormous." },
      { q: "What would TEMPLATE.format(text='hi') raise?", a: "KeyError: 'examples', because that placeholder has no value." },
    ],
  },
  prediction: {
    code: py`
t = "Hello {name}, you have {n} new {{messages}}"
print(t.format(name="Ada", n=3))
`,
    question: "What does this print?",
    choices: ["Hello Ada, you have 3 new {messages}", "Hello Ada, you have 3 new {{messages}}", "KeyError: 'messages'", "Hello {name}, you have {n} new messages"],
    answer: 0,
    explanation: "Double braces become single literal braces; name and n are filled in.",
  },
  experiment: {
    instructions: "Tweak the template and see how the practice model responds.",
    code: py`
import mock_ai
model = mock_ai.MockModel()
template = "Return JSON with the sentiment. Text: {text}"
for text in ["I love this", "This is awful", "It is a chair"]:
    prompt = template.format(text=text)
    print(model.complete(prompt))
`,
    tryThis: [
      "Remove the word JSON from the template. How does the output change?",
      "Try MockModel(style=\"messy\") and compare.",
      "Add a {tone} placeholder and forget to pass it. Read the KeyError.",
      "Build a template that asks for a summary and try it on a long text.",
    ],
  },
  exercise: {
    id: "prompt-templates-ex",
    title: "A reusable few-shot prompt builder",
    instructions: md`
      Write \`build_prompt(template, examples, **fields)\` that returns a prompt string:

      1. \`examples\` is a list of \`(input, output)\` tuples. Turn it into a block where each example is
         \`Input: <input>\` newline \`Output: <output>\`, with a **blank line between examples**. Fill the
         template's \`{examples}\` placeholder with this block.
      2. All other placeholders are filled from \`fields\`, with every field value **stripped** of whitespace.
      3. If a placeholder is missing, raise \`ValueError("missing field: <name>")\` instead of KeyError.

      See the starter for an example template.
    `,
    starter: py`
def build_prompt(template, examples, **fields):
    pass

TEMPLATE = "Translate to {language}.\n\n{examples}\n\nInput: {text}\nOutput:"
EXAMPLES = [("hello", "bonjour"), ("thank you", "merci")]
print(build_prompt(TEMPLATE, EXAMPLES, language="French", text="  good night "))
`,
    tests: [
      { id: "example", name: "Builds the expected prompt", code: py`
T = "Translate to {language}.\n\n{examples}\n\nInput: {text}\nOutput:"
E = [("hello", "bonjour"), ("thank you", "merci")]
check_equal(call("build_prompt", T, E, language="French", text="  good night "),
    "Translate to French.\n\nInput: hello\nOutput: bonjour\n\nInput: thank you\nOutput: merci\n\nInput: good night\nOutput:")
` },
      { id: "missing", name: "Missing field raises ValueError('missing field: text')", code: py`
fn = get_function("build_prompt")
try:
    fn("{examples} {text}", [])
except ValueError as e:
    check_equal(str(e), "missing field: text")
except KeyError:
    check(False, "Convert the KeyError into ValueError(\"missing field: <name>\").")
else:
    check(False, "Expected a ValueError for the missing 'text' field.")
` },
      { id: "no-examples", name: "Works with no examples", code: py`check_equal(call("build_prompt", "[{examples}] {q}", [], q=" hi "), "[] hi")` },
    ],
    hints: [
      "Build the examples block first with a loop or a join, then call template.format with examples= plus the cleaned fields. Wrap the format call in try/except KeyError.",
      "\"\\n\\n\".join(f\"Input: {i}\\nOutput: {o}\" for i, o in examples) makes the block. {k: str(v).strip() for k, v in fields.items()} cleans the fields.",
      "try:\n    return template.format(examples=block, **cleaned)\nexcept KeyError as e:\n    raise ValueError(f\"missing field: {e.args[0]}\")",
    ],
    solution: {
      code: py`
def build_prompt(template, examples, **fields):
    block = "\n\n".join(f"Input: {i}\nOutput: {o}" for i, o in examples)
    cleaned = {k: str(v).strip() for k, v in fields.items()}
    try:
        return template.format(examples=block, **cleaned)
    except KeyError as e:
        raise ValueError(f"missing field: {e.args[0]}")

TEMPLATE = "Translate to {language}.\n\n{examples}\n\nInput: {text}\nOutput:"
EXAMPLES = [("hello", "bonjour"), ("thank you", "merci")]
print(build_prompt(TEMPLATE, EXAMPLES, language="French", text="  good night "))
`,
      explanation: "The examples block is generated from data; **fields collects any named arguments so the builder works with any template. Converting KeyError to a clear ValueError gives callers a better message.",
    },
    concepts: ["prompt-templates", "string-formatting", "exceptions"],
  },
  drill: {
    id: "drill-template-keyerror",
    title: "The placeholder that wasn't filled",
    errorType: "KeyError",
    scenario: "make_prompts(tickets) should build one prompt per support ticket dict using TEMPLATE.",
    buggyCode: py`
TEMPLATE = "Customer {customer} wrote about {topic}:\n{message}\nSuggest a reply."

def make_prompts(tickets):
    prompts = []
    for t in tickets:
        prompts.append(TEMPLATE.format(customer=t["name"], message=t["message"]))
    return prompts

tickets = [{"name": "Ada", "topic": "billing", "message": "I was charged twice."}]
print(make_prompts(tickets)[0])
`,
    tests: [
      { id: "prompt", name: "Builds the full prompt", code: py`check_equal(call("make_prompts", [{"name": "Ada", "topic": "billing", "message": "I was charged twice."}]), ["Customer Ada wrote about billing:\nI was charged twice.\nSuggest a reply."])` },
      { id: "many", name: "One prompt per ticket", code: py`check_equal(len(call("make_prompts", [{"name": "A", "topic": "x", "message": "m"}] * 3)), 3)` },
    ],
    what: "KeyError: 'topic'. With str.format, KeyError means a placeholder in the template had no value.",
    why: "The template contains {topic}, but format() is only given customer and message.",
    where: "Line 6: the format call is missing the topic argument.",
    diagnose: "Compare the placeholders in the template with the keyword arguments passed to format. The KeyError names the missing one.",
    fix: "Pass topic=t[\"topic\"] as well.",
    prevent: "Keep template placeholders and data keys in sync; a small builder function with a test catches this early.",
    hints: [
      "The KeyError here doesn't come from the ticket dict. Which call raised it?",
      "List the placeholders in TEMPLATE and the arguments passed to format().",
      "Add topic=t[\"topic\"] to the format call.",
    ],
    solution: {
      code: py`
TEMPLATE = "Customer {customer} wrote about {topic}:\n{message}\nSuggest a reply."

def make_prompts(tickets):
    prompts = []
    for t in tickets:
        prompts.append(TEMPLATE.format(customer=t["name"], topic=t["topic"], message=t["message"]))
    return prompts

tickets = [{"name": "Ada", "topic": "billing", "message": "I was charged twice."}]
print(make_prompts(tickets)[0])
`,
      explanation: "Every placeholder now has a value.",
    },
    concepts: ["prompt-templates", "reading-errors"],
  },
  explainBack: {
    prompt: "Why use a template function instead of writing each prompt by hand? What can go wrong with placeholders?",
    keyPoints: [
      "Consistency: every item gets the same instructions, so results are comparable.",
      "Examples and settings can change in one place.",
      "Missing values raise KeyError; literal braces must be doubled.",
    ],
  },
  masteryCheck: [
    { id: "pt-q1", concept: "prompt-templates", prompt: "\"Hi {name}\".format(user=\"Ada\") raises…", choices: ["ValueError", "KeyError: 'name'", "NameError", "Nothing"], answer: 1, explanation: "The placeholder name has no value." },
    { id: "pt-q2", concept: "string-formatting", prompt: "How do you include a literal { in a .format template?", choices: ["\\{", "{{", "'{'", "You can't"], answer: 1, explanation: "Double the brace." },
    { id: "pt-q3", concept: "prompt-templates", prompt: "What is few-shot prompting?", choices: ["Sending the prompt a few times", "Including worked examples before the real input", "Using a small model", "Limiting output tokens"], answer: 1, explanation: "Examples show the model the expected format." },
  ],
};

export const parsingAiOutput: Lesson = {
  id: "parsing-ai-output",
  stage: "ai",
  order: 2,
  title: "Parsing messy model output",
  summary: "Extract JSON from chatty replies, validate fields, and fall back gracefully.",
  minutes: 30,
  concepts: ["parsing-ai-output", "json"],
  prerequisites: ["prompt-templates"],
  objective: "Extract structured data from model text (fenced JSON, extra words), validate it, and handle unparseable output.",
  whyItMatters: md`
    You ask for JSON; the model replies "Sure! Here's the JSON: \`\`\`json {...} \`\`\` Hope that helps!". Or it
    uses the wrong type, or a label you didn't allow. Production AI code always parses **defensively**.
  `,
  explanation: MOCK_NOTE + "\n\n" + md`
    A robust parser works in layers:

    1. **Try the easy path**: \`json.loads(text)\`.
    2. **Extract** if that fails: look for the first \`{\` and last \`}\` and parse what's between them
       (this handles code fences and chatter).
    3. **Validate** the result: required keys present? values the right type? labels in the allowed set?
    4. **Normalise**: lowercase labels, convert "0.9" to 0.9, clamp ranges.
    5. **Fail clearly**: return \`None\` (or raise a specific error) and record the raw text for review.
       Never let one bad output crash a batch.

    Useful tools: \`text.find("{")\`, \`text.rfind("}")\`, slicing, \`json.JSONDecodeError\`, \`isinstance\`, and
    the \`re\` module for simple patterns like \`Sentiment: (\w+)\`.
  `,
  syntax: {
    code: py`
import json

def extract_json(text):
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start == -1 or end < start:
            return None
        try:
            return json.loads(text[start:end + 1])
        except json.JSONDecodeError:
            return None

print(extract_json('Here: ~~~{"a": 1}~~~ thanks'))
`,
    notes: md`
      - \`find\` returns -1 when not found.
      - Validate after parsing: valid JSON can still be the wrong shape.
    `,
  },
  example: {
    code: py`
import json
import mock_ai

ALLOWED = {"positive", "negative", "neutral"}

def parse_reply(text):
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end < start:
        return None, "no JSON found"
    try:
        data = json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None, "invalid JSON"
    label = str(data.get("sentiment", "")).lower()
    if label not in ALLOWED:
        return None, f"bad label {label!r}"
    conf = data.get("confidence")
    if not isinstance(conf, (int, float)):
        return None, f"bad confidence {conf!r}"
    return {"sentiment": label, "confidence": float(conf)}, "ok"

for raw in mock_ai.MESSY_OUTPUTS:
    result, status = parse_reply(raw)
    print(f"{status:<24} {result}")
`,
    walkthrough: md`
      Each messy output goes through extract → parse → validate. Fenced JSON with chatter parses fine thanks to
      the brace extraction. A missing comma fails as invalid JSON, "high" fails confidence validation, and
      plain sentences have no JSON at all. Every case returns a status instead of crashing.
    `,
  },
  reverseEngineering: {
    prompt: "Match each MESSY_OUTPUTS entry to its status.",
    questions: [
      { q: "Why does 'Sentiment: NEUTRAL' fail even though a human can read it?", a: "There's no JSON object in it. You could add a regex fallback for that format." },
      { q: "Why check isinstance(conf, (int, float))?", a: "The model returned confidence as the string 'high' in one case; later maths would break or mislead." },
      { q: "Why return a status message as well as the result?", a: "So you can count and inspect failure reasons, and improve prompts or parsing." },
    ],
  },
  prediction: {
    code: py`
text = 'Result: {"ok": true} done'
start, end = text.find("{"), text.rfind("}")
print(start, end, text[start:end + 1])
`,
    question: "What does this print?",
    choices: ['8 19 {"ok": true}', '8 18 {"ok": true', '7 19 {"ok": true}', '-1 -1 '],
    answer: 0,
    explanation: "'{' is at index 8 and '}' at 19; slicing to end + 1 includes the closing brace.",
  },
  experiment: {
    instructions: "Parse outputs from the messy practice model.",
    code: py`
import json, re
import mock_ai

model = mock_ai.MockModel(style="messy")
raw = model.complete("Return JSON. Text: This app is amazing")
print("RAW:", repr(raw))
start, end = raw.find("{"), raw.rfind("}")
print("PARSED:", json.loads(raw[start:end + 1]))

m = re.search(r"sentiment is:\s*(\w+)", "  The sentiment is: NEGATIVE.  ", re.IGNORECASE)
print("REGEX:", m.group(1).lower() if m else None)
`,
    tryThis: [
      "Call json.loads(raw) directly and read the JSONDecodeError.",
      "Ask the messy model for a non-JSON reply and parse it with the regex.",
      "Parse every item in mock_ai.MESSY_OUTPUTS and count successes.",
      "Make the regex fallback return None when there's no match.",
    ],
  },
  exercise: {
    id: "parsing-ai-output-ex",
    title: "A defensive sentiment parser",
    instructions: md`
      Write \`parse_sentiment(text)\` that returns a dict \`{"sentiment": <label>, "confidence": <float>}\` or
      \`None\`:

      1. Find a JSON object in \`text\` (it may be wrapped in chatter or code fences) and parse it.
      2. If there is no JSON, try the fallback format \`Sentiment: <word>\` (case-insensitive); use confidence
         \`0.5\` in that case.
      3. The label must be one of \`positive\`, \`negative\`, \`neutral\` (lowercase it first).
      4. Confidence must be a number between 0 and 1 (numbers given as strings like \`"0.8"\` are fine,
         convert them). Anything else → \`None\`.

      Also write \`parse_all(texts)\` returning \`(results, failures)\`: the list of successful dicts and the
      number of \`None\`s.
    `,
    starter: py`
import json
import re

def parse_sentiment(text):
    pass

def parse_all(texts):
    pass

import mock_ai
print(parse_all(mock_ai.MESSY_OUTPUTS))
`,
    tests: [
      { id: "plain", name: "Plain JSON", code: py`check_equal(call("parse_sentiment", '{"sentiment": "positive", "confidence": 0.93}'), {"sentiment": "positive", "confidence": 0.93})` },
      { id: "fenced", name: "JSON inside chatter and a code fence", code: py`check_equal(call("parse_sentiment", 'Here you go:\n~~~json\n{"sentiment": "NEGATIVE", "confidence": "0.81"}\n~~~'), {"sentiment": "negative", "confidence": 0.81})` },
      { id: "fallback", name: "Fallback 'Sentiment: NEUTRAL'", code: py`check_equal(call("parse_sentiment", "Sentiment: NEUTRAL"), {"sentiment": "neutral", "confidence": 0.5})` },
      { id: "invalid", name: "Rejects bad labels, bad confidence and broken JSON", code: py`
for bad in ['{"sentiment": "angry", "confidence": 0.9}', '{"sentiment": "positive", "confidence": "high"}', '{"sentiment": "positive", "confidence": 1.7}', '{"sentiment": "positive" "confidence": 0.9}', "I'm not sure."]:
    check(call("parse_sentiment", bad) is None, f"parse_sentiment({bad!r}) should return None")
` },
      { id: "all", name: "parse_all on MESSY_OUTPUTS → 4 results, 3 failures", code: py`
import mock_ai
results, failures = call("parse_all", mock_ai.MESSY_OUTPUTS)
check_equal((len(results), failures), (4, 3))
` },
    ],
    hints: [
      "Structure it in steps: get a dict (via JSON or the fallback), then validate label and confidence, returning None at any failure.",
      "Use text.find(\"{\") / text.rfind(\"}\") and json.loads in try/except json.JSONDecodeError. For the fallback: re.search(r\"sentiment:\\s*(\\w+)\", text, re.IGNORECASE). Convert confidence with float() inside try/except (ValueError, TypeError).",
      "After getting data: label = str(data.get(\"sentiment\", \"\")).lower(); if label not in ALLOWED: return None; try: conf = float(data.get(\"confidence\")) except (TypeError, ValueError): return None; if not 0 <= conf <= 1: return None",
    ],
    solution: {
      code: py`
import json
import re

ALLOWED = {"positive", "negative", "neutral"}

def parse_sentiment(text):
    data = None
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        try:
            data = json.loads(text[start:end + 1])
        except json.JSONDecodeError:
            return None
    else:
        m = re.search(r"sentiment:\s*(\w+)", text, re.IGNORECASE)
        if not m:
            return None
        data = {"sentiment": m.group(1), "confidence": 0.5}
    if not isinstance(data, dict):
        return None
    label = str(data.get("sentiment", "")).lower()
    if label not in ALLOWED:
        return None
    try:
        conf = float(data.get("confidence"))
    except (TypeError, ValueError):
        return None
    if not 0 <= conf <= 1:
        return None
    return {"sentiment": label, "confidence": conf}

def parse_all(texts):
    results = []
    failures = 0
    for t in texts:
        r = parse_sentiment(t)
        if r is None:
            failures += 1
        else:
            results.append(r)
    return results, failures

import mock_ai
print(parse_all(mock_ai.MESSY_OUTPUTS))
`,
      explanation: "Extraction handles chatter and fences; the regex handles a known non-JSON format; validation rejects wrong labels, non-numeric or out-of-range confidence. parse_all never crashes and reports how many outputs failed.",
    },
    concepts: ["parsing-ai-output", "json", "exceptions"],
  },
  drill: {
    id: "drill-fenced-json",
    title: "JSON wrapped in a fence",
    errorType: "ValueError",
    scenario: "get_label(reply) should return the lowercase 'label' from a model reply that contains JSON.",
    buggyCode: py`
import json

def get_label(reply):
    data = json.loads(reply)
    return data["label"].lower()

reply = 'Sure! ~~~json\n{"label": "Positive"}\n~~~'
print(get_label(reply))
`,
    tests: [
      { id: "fenced", name: "Handles chatter and fences", code: py`check_equal(call("get_label", 'Sure! ~~~json\n{"label": "Positive"}\n~~~'), "positive")` },
      { id: "plain", name: "Still handles plain JSON", code: py`check_equal(call("get_label", '{"label": "NEUTRAL"}'), "neutral")` },
    ],
    what: "json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0). JSONDecodeError is a subclass of ValueError.",
    why: "The reply isn't pure JSON: it starts with 'Sure!' and has fence markers. json.loads needs the whole string to be JSON.",
    where: "Line 4, json.loads(reply). 'char 0' means it failed at the very first character.",
    diagnose: "print(repr(reply)) shows the extra text around the object. The error position tells you where parsing broke.",
    fix: "Extract the object first: slice from reply.find('{') to reply.rfind('}') + 1, then json.loads that.",
    prevent: "Never feed raw model output straight to json.loads. Extract, parse in try/except, then validate.",
    hints: [
      "The error says parsing failed at character 0. What is the first character of reply?",
      "You need only the part between the first { and the last }.",
      "start, end = reply.find(\"{\"), reply.rfind(\"}\")\ndata = json.loads(reply[start:end + 1])",
    ],
    solution: {
      code: py`
import json

def get_label(reply):
    start, end = reply.find("{"), reply.rfind("}")
    data = json.loads(reply[start:end + 1])
    return data["label"].lower()

reply = 'Sure! ~~~json\n{"label": "Positive"}\n~~~'
print(get_label(reply))
`,
      explanation: "Extracting the braces-delimited part removes the chatter and fences before parsing.",
    },
    concepts: ["parsing-ai-output", "json", "reading-errors"],
  },
  explainBack: {
    prompt: "Describe the layers of a robust model-output parser and why each one exists.",
    keyPoints: [
      "Extract the structured part from surrounding text.",
      "Parse inside try/except so bad output doesn't crash the batch.",
      "Validate keys, types, allowed values and ranges; normalise; return None or an error status on failure.",
    ],
  },
  masteryCheck: [
    { id: "pa-q1", concept: "parsing-ai-output", prompt: "A model returns valid JSON with confidence \"high\". What should a robust parser do?", choices: ["Crash", "Accept it", "Reject or normalise it after validation", "Retry forever"], answer: 2, explanation: "Valid JSON can still have the wrong types; validate." },
    { id: "pa-q2", concept: "json", prompt: "json.JSONDecodeError is a subclass of…", choices: ["KeyError", "ValueError", "TypeError", "IndexError"], answer: 1, explanation: "Catching ValueError also catches JSONDecodeError." },
    { id: "pa-q3", concept: "parsing-ai-output", prompt: "What does text.find(\"{\") return if there is no {?", choices: ["None", "0", "-1", "An error"], answer: 2, explanation: "find returns -1 when not found (index would raise)." },
  ],
};

export const evaluatingAi: Lesson = {
  id: "evaluating-ai",
  stage: "ai",
  order: 3,
  title: "Evaluating AI output",
  summary: "Batch predictions, compute accuracy and per-label metrics, and inspect the mistakes.",
  minutes: 35,
  concepts: ["ai-evaluation"],
  prerequisites: ["parsing-ai-output"],
  objective: "Run a model over a labelled set in batches, compute accuracy, per-label precision/recall and a confusion count, and report mistakes.",
  whyItMatters: md`
    "It seems to work" isn't evidence. Before trusting a model or a prompt change, you measure it on examples
    with known answers. This is how teams decide which prompt, model or setting to ship.
  `,
  explanation: MOCK_NOTE + "\n\n" + md`
    An **evaluation set** is a list of inputs with **expected** outputs. The loop is: predict → normalise →
    compare → aggregate.

    - **Accuracy** = correct / total. Simple, but hides *which* mistakes happen.
    - **Per-label precision**: of the items predicted as label X, how many really were X?
    - **Per-label recall**: of the items that really were X, how many did we predict as X?
    - A **confusion count** \`{(expected, predicted): count}\` shows the pattern of mistakes.
    - Always look at the actual mistakes, not just the numbers.

    **Batching**: send inputs in groups of N (\`items[i:i + N]\` for \`i in range(0, len(items), N)\`) to respect
    limits and track progress.

    **Honest numbers**: with 8 examples, one mistake moves accuracy by 12.5 points. Report counts alongside
    percentages, and don't over-read small differences.
  `,
  syntax: {
    code: py`
expected  = ["pos", "neg", "neu", "pos"]
predicted = ["pos", "neg", "pos", "pos"]
correct = sum(1 for e, p in zip(expected, predicted) if e == p)
print(f"accuracy {correct}/{len(expected)} = {correct / len(expected):.0%}")

pred_pos = [e for e, p in zip(expected, predicted) if p == "pos"]
print("precision(pos) =", pred_pos.count("pos") / len(pred_pos))
`,
    notes: md`
      - \`zip(a, b)\` pairs up items from two lists.
      - Guard divisions: a label may never be predicted.
    `,
  },
  example: {
    code: py`
import mock_ai
from collections import Counter

data = mock_ai.EVAL_SET
labels = sorted({row["expected"] for row in data})

confusion = Counter((row["expected"], row["model"]) for row in data)
correct = sum(n for (e, p), n in confusion.items() if e == p)
print(f"Accuracy: {correct}/{len(data)} = {correct / len(data):.0%}")

print(f"{'label':<10}{'precision':>10}{'recall':>8}")
for label in labels:
    tp = confusion[(label, label)]
    predicted = sum(n for (e, p), n in confusion.items() if p == label)
    actual = sum(n for (e, p), n in confusion.items() if e == label)
    precision = tp / predicted if predicted else 0.0
    recall = tp / actual if actual else 0.0
    print(f"{label:<10}{precision:>10.2f}{recall:>8.2f}")

print("Mistakes:")
for row in data:
    if row["model"] != row["expected"]:
        print(f"  {row['text']!r}: expected {row['expected']}, got {row['model']}")
`,
    walkthrough: md`
      \`EVAL_SET\` has the text, the expected label and what the model said. A \`Counter\` of
      \`(expected, predicted)\` pairs is a compact confusion table from which accuracy, precision and recall all
      follow. Listing mistakes shows the model struggles with neutral/mixed texts.
    `,
  },
  reverseEngineering: {
    prompt: "Use the printed table.",
    questions: [
      { q: "Why is neutral recall low?", a: "Several truly neutral texts were predicted positive or negative, so few actual neutrals were found." },
      { q: "Why guard with 'if predicted else 0.0'?", a: "If a label is never predicted, predicted is 0 and dividing would raise ZeroDivisionError." },
      { q: "Is 62% accuracy on 8 examples strong evidence?", a: "No: each example is 12.5 points; you'd want a larger set before drawing conclusions." },
    ],
  },
  prediction: {
    code: py`
exp = ["a", "b", "a", "a"]
pred = ["a", "a", "a", "b"]
print(sum(e == p for e, p in zip(exp, pred)) / len(exp))
`,
    question: "What does this print?",
    choices: ["0.75", "0.5", "0.25", "2"],
    answer: 1,
    explanation: "Positions 0 and 2 match: 2/4 = 0.5. (True counts as 1 when summed.)",
  },
  experiment: {
    instructions: "Evaluate the practice model yourself, in batches.",
    code: py`
import mock_ai

model = mock_ai.MockModel()
items = mock_ai.EVAL_SET
BATCH = 3
correct = 0
for i in range(0, len(items), BATCH):
    batch = items[i:i + BATCH]
    for row in batch:
        pred = model.complete("Label the sentiment. Text: " + row["text"])
        correct += pred == row["expected"]
    print(f"after batch {i // BATCH + 1}: {correct} correct")
print(f"accuracy: {correct / len(items):.0%}")
`,
    tryThis: [
      "Change BATCH to 2 and 5. Does the final accuracy change? Why not?",
      "Use MockModel(style=\"messy\") and see accuracy collapse. Then normalise the output to fix it.",
      "Print the texts the model got wrong.",
      "Compute recall for 'negative' only.",
    ],
  },
  exercise: {
    id: "evaluating-ai-ex",
    title: "An evaluation report function",
    instructions: md`
      Write \`evaluate(rows)\` where each row is a dict with \`"expected"\` and \`"predicted"\` labels. Normalise
      both (strip + lowercase) before comparing. Return a dict:

      - \`"total"\`, \`"correct"\`, \`"accuracy"\` (rounded to 3 decimals; 0.0 if no rows)
      - \`"per_label"\`: for every label that appears in expected **or** predicted, a dict
        \`{"precision": p, "recall": r}\` rounded to 3 decimals (use 0.0 when the denominator is 0)
      - \`"confusions"\`: a dict mapping \`"expected->predicted"\` strings to counts, **mistakes only**
    `,
    starter: py`
def evaluate(rows):
    pass

rows = [
    {"expected": "positive", "predicted": "Positive"},
    {"expected": "negative", "predicted": "negative "},
    {"expected": "neutral", "predicted": "positive"},
    {"expected": "negative", "predicted": "neutral"},
]
print(evaluate(rows))
`,
    tests: [
      { id: "report", name: "Correct report for the starter rows", code: py`
rows = [
    {"expected": "positive", "predicted": "Positive"},
    {"expected": "negative", "predicted": "negative "},
    {"expected": "neutral", "predicted": "positive"},
    {"expected": "negative", "predicted": "neutral"},
]
r = call("evaluate", rows)
check_equal((r["total"], r["correct"], r["accuracy"]), (4, 2, 0.5))
check_equal(r["per_label"], {
    "negative": {"precision": 1.0, "recall": 0.5},
    "neutral": {"precision": 0.0, "recall": 0.0},
    "positive": {"precision": 0.5, "recall": 1.0},
})
check_equal(r["confusions"], {"neutral->positive": 1, "negative->neutral": 1})
` },
      { id: "empty", name: "Empty input", code: py`check_equal(call("evaluate", []), {"total": 0, "correct": 0, "accuracy": 0.0, "per_label": {}, "confusions": {}})` },
      { id: "perfect", name: "Perfect predictions", code: py`
r = call("evaluate", [{"expected": "a", "predicted": "A"}, {"expected": "b", "predicted": "b"}])
check_equal((r["accuracy"], r["per_label"]["a"], r["confusions"]), (1.0, {"precision": 1.0, "recall": 1.0}, {}))
` },
    ],
    hints: [
      "Normalise into a list of (expected, predicted) pairs first; everything else is counting over those pairs.",
      "For each label: tp = pairs where both equal the label; predicted count = pairs where p == label; actual = pairs where e == label. Use a helper to divide safely.",
      "labels = sorted({e for e, p in pairs} | {p for e, p in pairs}); confusions[f\"{e}->{p}\"] = confusions.get(..., 0) + 1 when e != p",
    ],
    solution: {
      code: py`
def evaluate(rows):
    pairs = [(r["expected"].strip().lower(), r["predicted"].strip().lower()) for r in rows]
    total = len(pairs)
    correct = sum(1 for e, p in pairs if e == p)

    def ratio(a, b):
        return round(a / b, 3) if b else 0.0

    per_label = {}
    for label in sorted({e for e, _ in pairs} | {p for _, p in pairs}):
        tp = sum(1 for e, p in pairs if e == label and p == label)
        predicted = sum(1 for _, p in pairs if p == label)
        actual = sum(1 for e, _ in pairs if e == label)
        per_label[label] = {"precision": ratio(tp, predicted), "recall": ratio(tp, actual)}

    confusions = {}
    for e, p in pairs:
        if e != p:
            key = f"{e}->{p}"
            confusions[key] = confusions.get(key, 0) + 1

    return {"total": total, "correct": correct, "accuracy": ratio(correct, total),
            "per_label": per_label, "confusions": confusions}

rows = [
    {"expected": "positive", "predicted": "Positive"},
    {"expected": "negative", "predicted": "negative "},
    {"expected": "neutral", "predicted": "positive"},
    {"expected": "negative", "predicted": "neutral"},
]
print(evaluate(rows))
`,
      explanation: "Normalising first means formatting noise doesn't count as a mistake. A small ratio helper avoids division by zero. Precision and recall per label, plus the confusion counts, show where the model goes wrong.",
    },
    concepts: ["ai-evaluation", "dicts"],
  },
  drill: {
    id: "drill-unnormalised-compare",
    title: "A model that's better than it looks",
    errorType: "WrongCondition",
    scenario: "accuracy(expected, predicted) should count a prediction as correct if it matches the expected label, ignoring case and surrounding spaces.",
    buggyCode: py`
def accuracy(expected, predicted):
    correct = 0
    for e, p in zip(expected, predicted):
        if e == p:
            correct += 1
    return correct / len(expected)

print(accuracy(["positive", "negative"], ["Positive ", "negative"]))
`,
    tests: [
      { id: "norm", name: "Ignores case and spaces", code: py`check_close(call("accuracy", ["positive", "negative"], ["Positive ", "negative"]), 1.0)` },
      { id: "wrong", name: "Still counts real mistakes", code: py`check_close(call("accuracy", ["positive", "negative"], ["negative", "NEGATIVE"]), 0.5)` },
    ],
    what: "No error, but accuracy is 0.5 when both predictions are actually right.",
    why: "The condition compares raw strings. 'Positive ' (capital P, trailing space) is not equal to 'positive'.",
    where: "Line 4, the if condition.",
    diagnose: "Print repr(e), repr(p) for each pair. Differences in case and whitespace become visible.",
    fix: "Normalise both sides in the comparison: e.strip().lower() == p.strip().lower().",
    prevent: "Decide on a normalisation step for model outputs and apply it before every comparison.",
    hints: [
      "Which pair is counted as wrong? Print both values with repr().",
      "The comparison is too strict for model output formatting.",
      "if e.strip().lower() == p.strip().lower():",
    ],
    solution: {
      code: py`
def accuracy(expected, predicted):
    correct = 0
    for e, p in zip(expected, predicted):
        if e.strip().lower() == p.strip().lower():
            correct += 1
    return correct / len(expected)

print(accuracy(["positive", "negative"], ["Positive ", "negative"]))
`,
      explanation: "Normalising both labels makes the condition test meaning, not formatting.",
    },
    concepts: ["ai-evaluation", "conditionals"],
  },
  explainBack: {
    prompt: "Why isn't accuracy alone enough to judge a model? What else would you report?",
    keyPoints: [
      "Accuracy hides which labels/mistakes happen.",
      "Per-label precision/recall and a confusion count show the error pattern.",
      "Look at actual mistakes and be careful with small evaluation sets.",
    ],
  },
  masteryCheck: [
    { id: "ev-q1", concept: "ai-evaluation", prompt: "The model predicted 'spam' 10 times; 8 were really spam. What is spam precision?", choices: ["0.8", "0.2", "Can't know without recall", "1.0"], answer: 0, explanation: "Precision = true positives / predicted positives = 8/10." },
    { id: "ev-q2", concept: "ai-evaluation", prompt: "How do you split 100 items into batches of 16?", choices: ["items[:16]", "[items[i:i+16] for i in range(0, 100, 16)]", "items / 16", "range(16)"], answer: 1, explanation: "Step through the list 16 at a time with slices." },
    { id: "ev-q3", concept: "ai-evaluation", prompt: "Prompt A scores 7/10 and prompt B 8/10. What's the honest conclusion?", choices: ["B is definitely better", "The difference is one example; test on more data", "A is better", "They're identical"], answer: 1, explanation: "Tiny sets make small differences unreliable." },
  ],
};

export const retries: Lesson = {
  id: "retries",
  stage: "ai",
  order: 4,
  title: "Rate limits and retries",
  summary: "Retry failed API calls with exponential backoff, limits and clear failure reporting.",
  minutes: 30,
  concepts: ["retry-patterns"],
  prerequisites: ["evaluating-ai"],
  objective: "Implement retry loops with a max-attempts limit and exponential backoff, retry only retryable errors, and process a batch resiliently.",
  whyItMatters: md`
    AI APIs regularly return "429 Too Many Requests" or temporary 503s. Code that gives up on the first failure
    breaks batch jobs; code that retries forever, instantly, makes things worse and can run up costs. Retrying
    *well* is a core production skill.
  `,
  explanation: MOCK_NOTE + "\n\n" + md`
    A good retry loop:

    1. tries the call inside \`try\`
    2. on a **retryable** error (rate limit, timeout, 503) waits, then tries again
    3. on a **non-retryable** error (bad request, invalid key, your own bug) stops immediately
    4. gives up after \`max_attempts\` and reports the failure clearly
    5. waits longer each time: **exponential backoff** \`base * 2 ** attempt\` (1s, 2s, 4s...), usually capped

    ~~~python
    for attempt in range(max_attempts):
        try:
            return call()
        except RateLimitError:
            if attempt == max_attempts - 1:
                raise
            sleep(base * 2 ** attempt)
    ~~~

    In tests and in this sandbox we pass a \`sleep\` function in as a parameter, so the code can be checked
    instantly without really waiting. That's a common trick called *dependency injection*.
  `,
  syntax: {
    code: py`
import mock_ai

def call_with_retry(model, prompt, max_attempts=4, base=0.5, sleep=lambda s: None):
    for attempt in range(max_attempts):
        try:
            return model.complete(prompt)
        except mock_ai.RateLimitError as e:
            if attempt == max_attempts - 1:
                raise
            wait = base * 2 ** attempt
            print(f"attempt {attempt + 1} failed ({e}); waiting {wait}s")
            sleep(wait)

model = mock_ai.MockModel(fail_first=2)
print(call_with_retry(model, "Label: I love it"))
`,
    notes: md`
      - \`raise\` with no argument re-raises the current exception.
      - Cap the wait (e.g. \`min(wait, 30)\`) and add a max total time in real systems.
    `,
  },
  example: {
    code: py`
import mock_ai

def label_with_retry(model, text, max_attempts=3, base=1.0, sleep=lambda s: None):
    waits = []
    for attempt in range(max_attempts):
        try:
            return model.complete("Label the sentiment. Text: " + text), waits
        except mock_ai.RateLimitError:
            if attempt == max_attempts - 1:
                return None, waits
            waits.append(base * 2 ** attempt)
            sleep(waits[-1])

model = mock_ai.MockModel(fail_first=2)
results = []
for text in mock_ai.REVIEWS[:4]:
    label, waits = label_with_retry(model, text)
    results.append(label)
    print(f"{text[:30]!r:<34} -> {label} (waited {waits})")

stubborn = mock_ai.MockModel(fail_first=10)
print("stubborn model:", label_with_retry(stubborn, "hello"))
`,
    walkthrough: md`
      The first call hits two rate limits, waits 1s then 2s (simulated), then succeeds. Later calls succeed
      immediately. With a model that keeps failing, we stop after 3 attempts and return \`None\` rather than
      looping forever.
    `,
  },
  reverseEngineering: {
    prompt: "Trace the waits list.",
    questions: [
      { q: "Why are the waits [1.0, 2.0] for the first review?", a: "base * 2 ** attempt for attempts 0 and 1, then attempt 2 succeeds." },
      { q: "Why doesn't the last failed attempt add a wait?", a: "There's no point waiting if we won't try again." },
      { q: "Why pass sleep as a parameter?", a: "So tests/sandbox can skip real waiting while production passes time.sleep." },
    ],
  },
  prediction: {
    code: py`
base = 0.5
print([base * 2 ** a for a in range(4)])
`,
    question: "What does this print?",
    choices: ["[0.5, 1.0, 2.0, 4.0]", "[0.5, 1.0, 1.5, 2.0]", "[1.0, 2.0, 4.0, 8.0]", "[0.5, 0.25, 0.125, 0.0625]"],
    answer: 0,
    explanation: "2 ** a is 1, 2, 4, 8, times 0.5.",
  },
  experiment: {
    instructions: "Retry against the practice HTTP API's /limited and /flaky endpoints.",
    code: py`
import requests

def get_with_retry(url, max_attempts=4):
    for attempt in range(1, max_attempts + 1):
        r = requests.get(url)
        if r.status_code in (429, 503):
            wait = int(r.headers.get("Retry-After", 2 ** attempt))
            print(f"attempt {attempt}: {r.status_code}, would wait {wait}s")
            continue
        return r
    return None

r = get_with_retry("https://api.practice.dev/limited")
print("final:", r.status_code if r else None, r.json() if r else None)
`,
    tryThis: [
      "Change max_attempts to 2. What happens?",
      "Try the /flaky endpoint.",
      "Don't retry on 404: make /users/99 return immediately.",
      "Add a cap so the wait is never more than 5 seconds.",
    ],
  },
  exercise: {
    id: "retries-ex",
    title: "Resilient batch labelling",
    instructions: md`
      Write \`call_with_retry(fn, max_attempts=3, base=1.0, sleep=None)\`:

      - calls \`fn()\` and returns its result
      - if \`fn\` raises \`mock_ai.RateLimitError\`, waits \`base * 2 ** attempt\` (attempt starts at 0) by calling
        \`sleep(seconds)\` (if a sleep function was given) and tries again
      - after \`max_attempts\` failures, **re-raises** the last RateLimitError
      - any **other** exception must propagate immediately (no retry)

      Then write \`label_all(model, texts)\` that returns a list with one label per text, using
      \`call_with_retry(lambda: model.complete("Text: " + t))\`, and \`"FAILED"\` for texts that still hit a rate
      limit after retrying.
    `,
    starter: py`
import mock_ai

def call_with_retry(fn, max_attempts=3, base=1.0, sleep=None):
    pass

def label_all(model, texts):
    pass

print(label_all(mock_ai.MockModel(fail_first=2), ["I love it", "awful"]))
`,
    tests: [
      { id: "retries", name: "Retries rate limits with exponential backoff", code: py`
import mock_ai
waits = []
m = mock_ai.MockModel(fail_first=2)
check_equal(call("call_with_retry", lambda: m.complete("Text: great"), max_attempts=3, base=0.5, sleep=waits.append), "positive")
check_equal(waits, [0.5, 1.0])
` },
      { id: "gives-up", name: "Re-raises after max_attempts", code: py`
import mock_ai
fn = get_function("call_with_retry")
waits = []
m = mock_ai.MockModel(fail_first=5)
try:
    fn(lambda: m.complete("x"), max_attempts=3, sleep=waits.append)
except mock_ai.RateLimitError:
    check_equal((m.calls, waits), (3, [1.0, 2.0]), "Should try exactly 3 times, waiting only between attempts.")
else:
    check(False, "Expected RateLimitError after 3 failed attempts")
` },
      { id: "other-errors", name: "Doesn't retry other errors", code: py`
fn = get_function("call_with_retry")
calls = []
def bad():
    calls.append(1)
    raise ValueError("bad request")
try:
    fn(bad, max_attempts=3)
except ValueError:
    check_equal(len(calls), 1, "A ValueError is not retryable: call once and let it propagate.")
else:
    check(False, "The ValueError should propagate")
` },
      { id: "label-all", name: "label_all labels texts and marks failures", code: py`
import mock_ai
check_equal(call("label_all", mock_ai.MockModel(fail_first=2), ["I love it", "awful"]), ["positive", "negative"])
check_equal(call("label_all", mock_ai.MockModel(fail_first=4), ["good", "bad"]), ["FAILED", "negative"])
` },
    ],
    hints: [
      "Use a for loop over range(max_attempts) with try/except mock_ai.RateLimitError. Only that exception type should be caught.",
      "On the last attempt (attempt == max_attempts - 1) use a bare raise. Otherwise, if sleep is not None, call sleep(base * 2 ** attempt).",
      "In label_all: try: labels.append(call_with_retry(lambda: model.complete(\"Text: \" + t)))\nexcept mock_ai.RateLimitError: labels.append(\"FAILED\")",
    ],
    solution: {
      code: py`
import mock_ai

def call_with_retry(fn, max_attempts=3, base=1.0, sleep=None):
    for attempt in range(max_attempts):
        try:
            return fn()
        except mock_ai.RateLimitError:
            if attempt == max_attempts - 1:
                raise
            if sleep is not None:
                sleep(base * 2 ** attempt)

def label_all(model, texts):
    labels = []
    for t in texts:
        try:
            labels.append(call_with_retry(lambda: model.complete("Text: " + t)))
        except mock_ai.RateLimitError:
            labels.append("FAILED")
    return labels

print(label_all(mock_ai.MockModel(fail_first=2), ["I love it", "awful"]))
`,
      explanation: "Only RateLimitError is caught, so other errors propagate at once. Waits double each attempt, there's no wait after the final failure, and the last error is re-raised. label_all turns a persistent failure into a clear 'FAILED' marker and carries on.",
    },
    concepts: ["retry-patterns", "exceptions"],
  },
  drill: {
    id: "drill-retry-never-retries",
    title: "A retry loop that gives up instantly",
    errorType: "WrongLoop",
    scenario: "fetch_status() should call the practice /flaky endpoint up to 5 times until it gets a 200, then return the JSON body.",
    buggyCode: py`
import requests

def fetch_status():
    for attempt in range(5):
        r = requests.get("https://api.practice.dev/flaky")
        if r.status_code == 200:
            return r.json()
        break
    return None

print(fetch_status())
`,
    tests: [
      { id: "ok", name: "Returns the body after the service recovers", code: py`
r = call("fetch_status")
check(isinstance(r, dict) and r.get("status") == "ok", f"Expected the successful body, got {r!r}")
` },
    ],
    what: "No error, but it returns None. The endpoint fails twice before succeeding, and the loop never gets there.",
    why: "The break runs on every failed attempt, so the loop exits after the first try.",
    where: "Line 8: the break statement inside the loop.",
    diagnose: "Add print(attempt, r.status_code) inside the loop. You'll see only one attempt.",
    fix: "Remove the break (or replace it with continue), so failed attempts move on to the next try.",
    prevent: "In retry loops, the success path returns; the failure path should continue (usually after a wait). Test against a service that fails a few times first.",
    hints: [
      "How many times does the loop body actually run? Print attempt.",
      "Look at what happens when the status isn't 200.",
      "Delete the break line.",
    ],
    solution: {
      code: py`
import requests

def fetch_status():
    for attempt in range(5):
        r = requests.get("https://api.practice.dev/flaky")
        if r.status_code == 200:
            return r.json()
    return None

print(fetch_status())
`,
      explanation: "Without the break the loop tries again after each failure, and succeeds on the third attempt.",
    },
    concepts: ["retry-patterns", "for-loops"],
  },
  explainBack: {
    prompt: "Explain exponential backoff and why some errors should never be retried.",
    keyPoints: [
      "Wait longer after each failure (e.g. 1, 2, 4 seconds), with a cap and a maximum number of attempts.",
      "Retry only temporary errors (rate limits, timeouts, 5xx).",
      "Errors like bad requests or bugs will fail every time; retrying wastes time and money.",
    ],
  },
  masteryCheck: [
    { id: "rt-q1", concept: "retry-patterns", prompt: "Which error is usually worth retrying?", choices: ["400 Bad Request", "401 Invalid API key", "429 Too Many Requests", "A TypeError in your code"], answer: 2, explanation: "Rate limits are temporary; the others will keep failing." },
    { id: "rt-q2", concept: "retry-patterns", prompt: "With base=2 and exponential backoff, the third wait (attempt=2) is…", choices: ["4", "6", "8", "2"], answer: 2, explanation: "2 * 2**2 = 8." },
    { id: "rt-q3", concept: "retry-patterns", prompt: "Why must a retry loop have a maximum number of attempts?", choices: ["Python requires it", "To avoid retrying forever when a service is down", "To make it faster", "It doesn't need one"], answer: 1, explanation: "Unbounded retries can hang jobs and run up costs." },
  ],
};
