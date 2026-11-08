// AI Terms: "Prompts and outputs". Plain data; see ./schema.ts for the fields.
import type { GlossaryTermInput } from "./schema";

const py = String.raw;

export const promptingTerms: GlossaryTermInput[] = [
  {
    id: "prompt", term: "Prompt", aliases: [], keywords: ["messages", "user message"], category: "prompting",
    definition: "The input you give a model to get a response: instructions, a question, examples or data. In chat APIs it is usually a list of messages, each with a role such as \"system\", \"user\" or \"assistant\".",
    example: "\"Summarise this email in two sentences: ...\" is a prompt.",
    code: py`
messages = [
    {"role": "system", "content": "You are a concise assistant."},
    {"role": "user", "content": "Explain a token in one sentence."},
]
`,
    whyEval: "Small wording changes can change results, so an eval must fix and record the exact prompt it used.",
    related: ["system-prompt", "few-shot", "context-window", "prompt-injection"],
  },
  {
    id: "system-prompt", term: "System prompt", aliases: ["system message", "developer message"], keywords: ["instructions"], category: "prompting",
    definition: "A special instruction message, usually written by the app's developer and not shown to the user, that sets how the model should behave for the whole conversation: its role, rules, tone and format.",
    example: "A tutoring app's system prompt might say: \"You are a Python tutor. Give hints, not full solutions.\"",
    code: py`
messages = [
    {"role": "system", "content": "You are a Python tutor. Give hints, not full solutions."},
    {"role": "user", "content": "Just give me the answer."},
]
`,
    whyEval: "Many evals check whether the model keeps following its system prompt, even when a user tries to talk it out of the rules.",
    related: ["prompt", "guardrails", "jailbreak", "prompt-injection"],
  },
  {
    id: "few-shot", term: "Few-shot prompting", aliases: [], keywords: ["zero-shot", "one-shot", "few-shot examples", "in-context examples"], category: "prompting",
    definition: "Putting a few worked examples of a task into the prompt so the model can follow the pattern. \"Zero-shot\" means giving only the instruction, with no examples.",
    example: "Two labelled reviews are shown first, then the model is asked to label a third one in the same format.",
    code: py`
prompt = """Label the sentiment as positive or negative.
Review: "Loved it" -> positive
Review: "Waste of money" -> negative
Review: "Pretty good overall" ->"""
`,
    whyEval: "Scores can differ a lot between zero-shot and few-shot, so a benchmark result should say which one was used.",
    related: ["prompt", "benchmark", "chain-of-thought"],
  },
  {
    id: "temperature", term: "Temperature", aliases: [], keywords: ["randomness"], category: "prompting",
    definition: "A setting that controls how random the output is. Low temperature makes the model stick to the most likely tokens (more predictable); higher temperature makes less likely tokens more common (more varied, sometimes less accurate).",
    example: "Temperature 0.2 suits extracting facts; 1.0 suits brainstorming. The allowed range depends on the provider (for example 0–2 or 0–1). Even at 0, outputs are not always perfectly identical.",
    code: py`
import math

def softmax(scores, temperature=1.0):
    exps = [math.exp(s / temperature) for s in scores]
    total = sum(exps)
    return [round(e / total, 2) for e in exps]

scores = [2.0, 1.0, -1.0]
print(softmax(scores, 0.5))  # [0.88, 0.12, 0.0]  low: the top choice dominates
print(softmax(scores, 2.0))  # [0.55, 0.33, 0.12] high: flatter, more random
`,
    whyEval: "Evaluators fix and record the temperature so runs are comparable, and sample several times to measure how consistent the model is.",
    related: ["top-p", "top-k", "sampling", "logits"],
  },
  {
    id: "top-p", term: "Top-p", aliases: ["nucleus sampling", "top_p"], category: "prompting",
    definition: "A sampling setting that keeps only the smallest group of most-likely next tokens whose probabilities add up to at least p (for example 0.9), then picks randomly among them. A lower top-p means fewer candidates and more focused output.",
    example: "With top-p 0.9 and the probabilities below, only \"cat\", \"dog\" and \"bird\" can be picked; \"car\" is dropped.",
    code: py`
probs = {"cat": 0.5, "dog": 0.3, "bird": 0.15, "car": 0.05}
p = 0.9
kept, total = [], 0.0
for token, prob in sorted(probs.items(), key=lambda kv: kv[1], reverse=True):
    kept.append(token)
    total += prob
    if total >= p:
        break
print(kept)  # ['cat', 'dog', 'bird']  (0.5 + 0.3 + 0.15 = 0.95)
`,
    whyEval: "Top-p changes how varied outputs are, so it must be recorded with results; providers often advise adjusting temperature or top-p, not both.",
    related: ["temperature", "top-k", "sampling", "logits"],
  },
  {
    id: "top-k", term: "Top-k", aliases: ["top_k"], keywords: ["greedy decoding"], category: "prompting",
    definition: "A sampling setting that keeps only the k most likely next tokens (for example k = 40) and picks among them. Top-k = 1 always takes the single most likely token, which is called greedy decoding.",
    example: "With k = 2 and the probabilities below, only \"cat\" or \"dog\" can be chosen. Not every API offers a top-k setting.",
    code: py`
probs = {"cat": 0.5, "dog": 0.3, "bird": 0.15, "car": 0.05}
k = 2
kept = sorted(probs, key=probs.get, reverse=True)[:k]
print(kept)  # ['cat', 'dog']
`,
    whyEval: "Like temperature and top-p, it affects how varied outputs are, so it must be recorded to make results reproducible.",
    related: ["top-p", "temperature", "sampling"],
  },
  {
    id: "sampling", term: "Sampling", aliases: ["decoding"], keywords: ["generation settings"], category: "prompting",
    definition: "How a model chooses each next token from its probabilities: either always the most likely one (greedy) or at random in proportion to the probabilities, shaped by settings like temperature, top-p and top-k.",
    example: "Ask the same question twice with sampling on and you can get two different wordings, or even two different answers.",
    code: py`
import random

random.seed(0)  # a fixed seed makes the random picks repeatable
tokens = ["cat", "dog", "bird"]
weights = [0.6, 0.3, 0.1]
print(random.choices(tokens, weights=weights, k=5))  # five weighted random picks
`,
    whyEval: "Because sampling is random, one run can be lucky or unlucky, so evaluators run several samples and report the variation.",
    related: ["temperature", "top-p", "top-k", "logits", "pass-at-k"],
  },
  {
    id: "max-tokens", term: "Max tokens", aliases: ["max_tokens", "output limit"], keywords: ["finish reason", "stop reason"], category: "prompting",
    definition: "A request setting that caps how many tokens the model may write in its reply. If the cap is reached, the answer is cut off, and the API usually reports why it stopped (for example a finish reason of \"length\" or \"max_tokens\").",
    example: "With max tokens set to 50, a request for a long essay stops mid-sentence even though the context window has plenty of room left.",
    whyEval: "A cut-off answer can look like a model failure or a context-window problem, so evaluators check the stop reason before scoring.",
    related: ["token", "context-window", "streaming"],
  },
  {
    id: "streaming", term: "Streaming", aliases: ["stream"], keywords: ["time to first token", "ttft"], category: "prompting",
    definition: "Receiving a model's reply piece by piece while it is being written, instead of waiting for the whole answer. Chat apps use it so text appears word by word.",
    example: "In a chat app, the first words show up after about a second even though the full answer takes ten seconds.",
    code: py`
# "client" stands for an OpenAI-style SDK client; "messages" is your prompt.
stream = client.chat.completions.create(model="your-model-name", messages=messages, stream=True)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
`,
    whyEval: "With streaming you can measure time to first token separately from total response time; both matter to users.",
    related: ["latency", "throughput", "request-response", "max-tokens"],
  },
  {
    id: "structured-output", term: "Structured output", aliases: ["structured outputs"], keywords: ["json mode"], category: "prompting",
    definition: "Getting a model to reply in a fixed, machine-readable format, usually JSON that matches a given schema, instead of free text. Many APIs can enforce this with a JSON mode or schema option.",
    example: "Instead of \"I think it's positive\", the model replies {\"sentiment\": \"positive\", \"confidence\": 0.92}.",
    code: py`
import json

reply_text = '{"sentiment": "positive", "confidence": 0.92}'
data = json.loads(reply_text)
print(data["sentiment"])  # positive
`,
    whyEval: "Evals often check format first (does it parse, does it match the schema?) because broken output breaks the programs that depend on it.",
    related: ["json", "schema", "parse", "tool-calling"],
  },
  {
    id: "tool-calling", term: "Tool calling (function calling)", aliases: ["function calling", "tool use"], keywords: ["tools"], category: "prompting",
    definition: "A feature where you describe functions (tools) to the model, and instead of answering directly it can reply with a structured request to call one, with arguments. Your code runs the function and sends the result back to the model.",
    example: "Asked \"What's the weather in Chicago?\", the model asks to call get_weather with city = \"Chicago\"; your code calls a weather service and passes the result back so the model can answer.",
    code: py`
import json

# A tool call from the model, simplified: the arguments arrive as JSON text.
tool_call = {"name": "get_weather", "arguments": '{"city": "Chicago"}'}
args = json.loads(tool_call["arguments"])
print(tool_call["name"], args["city"])  # get_weather Chicago
`,
    whyEval: "Evaluators check that the model picks the right tool, passes valid arguments, and doesn't call tools when it shouldn't.",
    related: ["agent", "structured-output", "json", "api"],
  },
  {
    id: "agent", term: "Agent", aliases: ["ai agent"], keywords: ["agentic"], category: "prompting",
    definition: "An AI system where a model works in a loop: it decides on a step, uses tools (such as search, code or APIs), looks at the results and continues until it decides to stop, with little step-by-step human direction. A single tool call is not an agent; an agent adds the control loop, memory of earlier steps and a rule for when to stop.",
    example: "A coding agent reads a bug report, searches the code, edits a file, runs the tests, and repeats until the tests pass.",
    whyEval: "Evaluation targets the whole trace, not just the final answer: tool choice, arguments, retries, side effects, cost and any policy violations along the way.",
    related: ["tool-calling", "prompt-injection", "guardrails", "pipeline"],
  },
  {
    id: "rag", term: "RAG (retrieval-augmented generation)", aliases: ["retrieval-augmented generation"], keywords: ["retrieval"], category: "prompting",
    definition: "A setup where, before the model answers, the system searches a collection of documents for relevant passages and adds them to the prompt, so the answer can be based on them.",
    example: "A company help bot: 1) turn the question into an embedding, 2) find the most similar help-article chunks, 3) put them in the prompt, 4) ask the model to answer using only those chunks.",
    whyEval: "RAG is evaluated in two parts: did retrieval find the right passages, and does the answer stick to what they say?",
    related: ["grounding", "embedding", "vector", "hallucination"],
  },
  {
    id: "grounding", term: "Grounding", aliases: ["groundedness"], keywords: ["grounded", "faithfulness"], category: "prompting",
    definition: "Tying a model's answer to trusted sources, such as provided documents, search results or a database, so every claim can be checked against them. A grounded answer only says what the sources support.",
    example: "\"According to the refund policy (section 2), returns are accepted within 30 days.\" The claim points to a source you can check.",
    whyEval: "Groundedness (also called faithfulness) is a common eval metric: every claim in the answer should be supported by the given sources.",
    related: ["rag", "hallucination", "ground-truth"],
  },
  {
    id: "chain-of-thought", term: "Chain of thought", aliases: ["cot"], keywords: ["step by step", "reasoning", "reasoning trace"], category: "prompting",
    definition: "Having a model write out intermediate reasoning steps before its final answer, for example by asking it to \"think step by step\". It often improves accuracy on maths and logic problems. Many reasoning models do this by default, often in a separate reasoning trace that is hidden or only summarised.",
    example: "Instead of answering \"42\" straight away, the model writes \"6 boxes × 7 apples = 42 apples\" and then gives the answer.",
    whyEval: "Evaluators score the final answer and don't assume the written reasoning is a faithful record of how the model actually got there.",
    related: ["prompt", "few-shot", "eval", "reasoning-model"],
  },
];
