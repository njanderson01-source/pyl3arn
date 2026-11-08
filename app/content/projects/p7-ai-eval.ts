import { md, py, type Project } from "../schema";

const M1 = py`
from mock_ai import MockModel, RateLimitError, EVAL_SET

def run_model(model, prompt, max_attempts=3):
    for attempt in range(max_attempts):
        try:
            return model.complete(prompt)
        except RateLimitError:
            continue
    return "FAILED"
`;
const M2_EXCLUDE = py`

def score(predictions, expected):
    correct = 0
    counted = 0
    for p, e in zip(predictions, expected):
        if p == "FAILED":
            continue
        counted += 1
        if p.strip().lower() == e:
            correct += 1
    return round(correct / counted, 2) if counted else 0.0
`;
const M2_WRONG = py`

def score(predictions, expected):
    correct = 0
    for p, e in zip(predictions, expected):
        if p != "FAILED" and p.strip().lower() == e:
            correct += 1
    return round(correct / len(expected), 2) if expected else 0.0
`;
const M3 = py`

def evaluate(model, template, dataset):
    predictions = [run_model(model, template.format(text=row["text"])) for row in dataset]
    return score(predictions, [row["expected"] for row in dataset])

def compare_prompts(model, templates, dataset):
    results = {name: evaluate(model, t, dataset) for name, t in templates.items()}
    best = None
    for name in templates:
        if best is None or results[name] > results[best]:
            best = name
    return best, results
`;

export const aiEvalUtility: Project = {
  id: "ai-eval-utility",
  order: 7,
  title: "AI Evaluation Utility",
  summary: "Run a model over a labelled set with retries, score it honestly and compare prompts.",
  brief: md`
    Before shipping a prompt, AI engineers measure it. You'll build a small evaluation harness around the
    practice \`mock_ai\` model: call it reliably, score predictions against labels, and compare prompt
    templates. **Everything runs on the offline mock model, with no API key and no cost.**
  `,
  concepts: ["ai-evaluation", "retry-patterns", "prompt-templates", "functions"],
  prerequisites: ["retries"],
  milestones: [
    {
      id: "ae-m1",
      title: "Reliable model calls",
      instructions: md`
        Write \`run_model(model, prompt, max_attempts=3)\` that returns \`model.complete(prompt)\`, retrying on
        \`RateLimitError\`. If every attempt fails, return the string \`"FAILED"\` instead of crashing.
      `,
      starter: py`
from mock_ai import MockModel, RateLimitError, EVAL_SET

def run_model(model, prompt, max_attempts=3):
    pass
`,
      tests: [
        { id: "ok", name: "Returns the completion", code: py`
from mock_ai import MockModel
check_equal(call("run_model", MockModel(), "I love it"), "positive")` },
        { id: "retry", name: "Retries rate limits", code: py`
from mock_ai import MockModel
m = MockModel(fail_first=2)
check_equal(call("run_model", m, "awful"), "negative")
check_equal(m.calls, 3)
` },
        { id: "fail", name: "Returns FAILED after max_attempts", code: py`
from mock_ai import MockModel
m = MockModel(fail_first=10)
check_equal(call("run_model", m, "x", 2), "FAILED")
check_equal(m.calls, 2, "Stop after max_attempts calls.")
` },
      ],
      hints: [
        "A for loop over range(max_attempts) with try/except inside.",
        "return inside try exits on success; except RateLimitError: continue tries again.",
        "After the loop ends, return \"FAILED\".",
      ],
      solution: { code: M1, explanation: "Retrying only the error you expect keeps real bugs visible while smoothing over rate limits." },
    },
    {
      id: "ae-m2",
      title: "Score honestly",
      instructions: md`
        Add \`score(predictions, expected)\` returning accuracy (2 decimals). Compare predictions case- and
        whitespace-insensitively (\`" POSITIVE "\` matches \`"positive"\`).

        **Decision:** how should \`"FAILED"\` predictions count?
      `,
      starter: py`

def score(predictions, expected):
    pass
`,
      decision: {
        id: "failures",
        question: "FAILED predictions should be…",
        options: [
          { id: "exclude", label: "Excluded from the accuracy", tradeoff: "Measures answer quality only, but hides reliability problems." },
          { id: "wrong", label: "Counted as wrong", tradeoff: "Measures what users actually experience, but mixes quality and reliability." },
        ],
      },
      tests: [
        { id: "basic", name: "Normalises and scores", code: py`check_equal(call("score", [" POSITIVE ", "negative", "neutral", "positive"], ["positive", "negative", "positive", "positive"]), 0.75)` },
        { id: "failed", name: "FAILED follows your decision", code: py`
r = call("score", ["positive", "FAILED", "negative", "FAILED"], ["positive", "negative", "negative", "neutral"])
if decisions.get("failures") == "wrong":
    check_equal(r, 0.5)
else:
    check_equal(r, 1.0)
` },
        { id: "empty", name: "Empty input gives 0.0", code: py`check_equal(call("score", [], []), 0.0)` },
      ],
      hints: [
        "zip(predictions, expected) pairs them up. Normalise with .strip().lower().",
        "Decide what the denominator is: all items, or only non-FAILED ones.",
        "Guard against dividing by zero: return 0.0 when there is nothing to count.",
      ],
      solution: { code: M1 + M2_EXCLUDE, explanation: "Excluding failures reports answer quality; report the failure rate separately." },
      altSolutions: { wrong: { code: M1 + M2_WRONG, explanation: "Counting failures as wrong measures the end-to-end experience." } },
    },
    {
      id: "ae-m3",
      title: "Compare prompts",
      instructions: md`
        Add \`evaluate(model, template, dataset)\` (fill \`{text}\` in the template for each row of
        \`EVAL_SET\`-style data, run, and score against \`"expected"\`) and
        \`compare_prompts(model, templates, dataset)\` → \`(best_name, results)\` where \`results\` maps template
        name → score. On ties, the first template wins.
      `,
      starter: py`

def evaluate(model, template, dataset):
    pass

def compare_prompts(model, templates, dataset):
    pass
`,
      tests: [
        { id: "evaluate", name: "evaluate scores a template", code: py`
from mock_ai import MockModel
data = [{"text": "I love it", "expected": "positive"}, {"text": "awful", "expected": "negative"}, {"text": "box", "expected": "positive"}]
check_equal(call("evaluate", MockModel(), "Classify. Text: {text}", data), 0.67)
` },
        { id: "compare", name: "compare_prompts picks the best", code: py`
from mock_ai import MockModel
data = [{"text": "I love it", "expected": "positive"}, {"text": "awful", "expected": "negative"}]

best, results = call("compare_prompts", MockModel(), {"a": "Summarize. Text: {text}", "b": "Classify. Text: {text}"}, data)
check_equal((best, results), ("b", {"a": 0.0, "b": 1.0}))
best, _ = call("compare_prompts", MockModel(), {"x": "Classify. Text: {text}", "y": "Label. Text: {text}"}, data)
check_equal(best, "x", "On ties, keep the first template.")
` },
      ],
      hints: [
        "evaluate: build predictions with a list comprehension using template.format(text=row[\"text\"]) and run_model.",
        "compare_prompts: a dict comprehension of name → evaluate(...), then find the max.",
        "Only replace the best when the score is strictly greater, so ties keep the first template.",
      ],
      solution: { code: M1 + M2_EXCLUDE + M3, explanation: "A tiny eval harness turns 'this prompt feels better' into a number." },
    },
  ],
  reflection: "Eight examples is a tiny eval set. What kinds of examples would you add before trusting a prompt in production?",
};
