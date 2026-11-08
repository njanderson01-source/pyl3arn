import { md, py, type Project } from "../schema";

const OUTPUTS = py`
OUTPUTS = [
    '{"category": "billing", "priority": 2, "summary": "Charged twice"}',
    'Sure! Here is the result:\n{"category": "bug", "priority": 5, "summary": "App crashes on login"}',
    '{"category": "bug", "priority": 9, "summary": "Typo on page"}',
    'I cannot help with that.',
    '{"category": "feature", "priority": 1, "summary": "Dark mode please"}',
    '{"category": "billing", "summary": "Refund request"}',
]
`;
const M1_REJECT = OUTPUTS + py`
import json

def extract_json(text):
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end < start:
        return None
    try:
        return json.loads(text[start:end + 1])
    except ValueError:
        return None

def parse_output(text):
    data = extract_json(text)
    if not isinstance(data, dict):
        return None
    if not all(k in data for k in ("category", "priority", "summary")):
        return None
    p = data["priority"]
    if not isinstance(p, int) or not 1 <= p <= 5:
        return None
    return {"category": data["category"], "priority": p, "summary": data["summary"]}
`;
const M1_CLAMP = M1_REJECT.replace(`    if not isinstance(p, int) or not 1 <= p <= 5:
        return None`, `    if not isinstance(p, int):
        return None
    p = max(1, min(5, p))`);
const M2 = py`

def analyze(outputs):
    parsed = [parse_output(o) for o in outputs]
    good = [p for p in parsed if p is not None]
    by_category = {}
    for p in good:
        by_category[p["category"]] = by_category.get(p["category"], 0) + 1
    return {
        "total": len(outputs),
        "parsed": len(good),
        "failed": len(outputs) - len(good),
        "by_category": by_category,
        "parse_rate": round(len(good) / len(outputs), 2) if outputs else 0.0,
    }
`;
const M3 = py`

def flag_for_review(outputs, min_priority=4):
    flagged = []
    for i, text in enumerate(outputs):
        p = parse_output(text)
        if p is None or p["priority"] >= min_priority:
            flagged.append(i)
    return flagged
`;

export const aiOutputAnalyzer: Project = {
  id: "ai-output-analyzer",
  order: 6,
  title: "AI Output Analyzer",
  summary: "Parse messy model outputs into validated records, measure parse rates and flag items for humans.",
  brief: md`
    A support team uses a model to triage tickets into \`{category, priority, summary}\` JSON. Models don't
    always follow instructions. You'll build the validation layer that decides what to trust, measures how
    often the model fails, and routes risky items to a human.
  `,
  concepts: ["parsing-ai-output", "json", "exceptions", "dicts"],
  prerequisites: ["parsing-ai-output"],
  milestones: [
    {
      id: "ao-m1",
      title: "Parse and validate",
      instructions: md`
        \`OUTPUTS\` holds six real-looking model responses. Write \`extract_json(text)\` (the JSON object inside
        the text, or None) and \`parse_output(text)\` that returns a clean dict with \`category\`, \`priority\`
        (int) and \`summary\`, or \`None\` if anything is missing or unparseable.

        **Decision:** what if \`priority\` is an int outside 1–5?
      `,
      starter: OUTPUTS + py`
import json

def extract_json(text):
    pass

def parse_output(text):
    pass
`,
      decision: {
        id: "range",
        question: "A priority outside 1–5 should be…",
        options: [
          { id: "reject", label: "Rejected (return None)", tradeoff: "Strict: you never act on questionable data, but lose some records." },
          { id: "clamp", label: "Clamped into 1–5", tradeoff: "Keeps more records, but silently changes what the model said." },
        ],
      },
      tests: [
        { id: "extract", name: "extract_json finds embedded JSON", code: py`
check_equal(call("extract_json", 'Here:\n{"a": 1}\nThanks'), {"a": 1})
check(call("extract_json", "no json here") is None)
check(call("extract_json", '{"a": 1 "b": 2}') is None, "Invalid JSON should give None, not crash.")
` },
        { id: "parse", name: "parse_output validates fields", code: py`
check_equal(call("parse_output", get_variable("OUTPUTS")[1]), {"category": "bug", "priority": 5, "summary": "App crashes on login"})
check(call("parse_output", get_variable("OUTPUTS")[3]) is None)
check(call("parse_output", get_variable("OUTPUTS")[5]) is None, "Missing priority → None.")
check(call("parse_output", '{"category": "x", "priority": "high", "summary": "s"}') is None, "Priority must be an int.")
` },
        { id: "range", name: "Out-of-range priority follows your decision", code: py`
r = call("parse_output", get_variable("OUTPUTS")[2])
if decisions.get("range") == "clamp":
    check_equal(r, {"category": "bug", "priority": 5, "summary": "Typo on page"})
else:
    check(r is None, "You chose to reject out-of-range priorities.")
` },
      ],
      hints: [
        "Find the first { and last } with str.find / str.rfind, slice, and json.loads inside try/except.",
        "Check isinstance(data, dict), that all three keys exist, and isinstance(priority, int).",
        "Reject: if not 1 <= p <= 5: return None. Clamp: p = max(1, min(5, p)).",
      ],
      solution: { code: M1_REJECT, explanation: "Treat model output as untrusted input: extract, parse safely, then validate every field." },
      altSolutions: { clamp: { code: M1_CLAMP, explanation: "Clamping keeps the record but changes the value, so log when it happens in real systems." } },
    },
    {
      id: "ao-m2",
      title: "Measure the model",
      instructions: md`
        Add \`analyze(outputs)\` returning \`{"total", "parsed", "failed", "by_category", "parse_rate"}\`
        (parse_rate rounded to 2 decimals). This is how you notice a prompt change broke the format.
      `,
      starter: py`

def analyze(outputs):
    pass
`,
      tests: [
        { id: "counts", name: "Counts parsed and failed", code: py`
outs = ['{"category": "bug", "priority": 3, "summary": "a"}', 'nope', '{"category": "bug", "priority": 1, "summary": "b"}', '{"category": "billing", "priority": 2, "summary": "c"}']
check_equal(call("analyze", outs), {"total": 4, "parsed": 3, "failed": 1, "by_category": {"bug": 2, "billing": 1}, "parse_rate": 0.75})
` },
        { id: "empty", name: "Handles an empty list", code: py`check_equal(call("analyze", [])["parse_rate"], 0.0)` },
      ],
      hints: [
        "Parse everything once, keep the non-None results, then count.",
        "by_category uses the dict counting pattern. Guard the division when outputs is empty.",
        "\"parse_rate\": round(len(good) / len(outputs), 2) if outputs else 0.0",
      ],
      solution: { code: M1_REJECT + M2, explanation: "Aggregate metrics turn individual failures into a number you can track over time." },
    },
    {
      id: "ao-m3",
      title: "Route to a human",
      instructions: md`
        Add \`flag_for_review(outputs, min_priority=4)\` returning the **indices** of outputs that failed to parse
        or have priority ≥ \`min_priority\`.
      `,
      starter: py`

def flag_for_review(outputs, min_priority=4):
    pass
`,
      tests: [
        { id: "flag", name: "Flags failures and high priority", code: py`
outs = ['{"category": "bug", "priority": 5, "summary": "a"}', '{"category": "x", "priority": 2, "summary": "b"}', 'garbage', '{"category": "y", "priority": 4, "summary": "c"}']
check_equal(call("flag_for_review", outs), [0, 2, 3])
` },
        { id: "threshold", name: "Respects min_priority", code: py`
outs = ['{"category": "bug", "priority": 5, "summary": "a"}', '{"category": "x", "priority": 2, "summary": "b"}', 'garbage', '{"category": "y", "priority": 4, "summary": "c"}']
check_equal(call("flag_for_review", outs, 5), [0, 2])
check_equal(call("flag_for_review", [], 5), [])
` },
      ],
      hints: [
        "Use enumerate to keep track of positions.",
        "An item is flagged if parse_output returns None OR its priority is at least min_priority.",
        "if p is None or p[\"priority\"] >= min_priority: flagged.append(i)",
      ],
      solution: { code: M1_REJECT + M2 + M3, explanation: "Anything the code can't trust, or anything high-stakes, goes to a person." },
    },
  ],
  reflection: "What would you change about the prompt to raise the parse rate, and how would you prove it helped?",
};
