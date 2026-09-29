// AI Terms: "How models work". Plain data; see ./schema.ts for the fields.
import type { GlossaryTermInput } from "./schema";

const py = String.raw;

export const modelTerms: GlossaryTermInput[] = [
  {
    id: "model", term: "Model", aliases: ["AI model", "ML model"], category: "models",
    definition: "A program whose behaviour was learned from data instead of being written rule by rule. You give it an input and it produces an output, such as text, a label or a number.",
    example: "A spam-filter model reads an email and outputs \"spam\" or \"not spam\". A chat model reads your message and outputs a reply.",
    whyEval: "Evaluation measures what a specific model does on specific inputs, so every result must say exactly which model and version was tested.",
    related: ["llm", "parameters", "training", "inference"],
  },
  {
    id: "llm", term: "LLM (large language model)", aliases: ["large language model", "language model"], keywords: ["chat model"], category: "models",
    definition: "A model trained on very large amounts of text to predict the next token. Repeating that prediction over and over lets it write text, answer questions and follow instructions.",
    example: "GPT, Claude, Gemini, Grok and Kimi are families of LLMs. When you chat with one, it writes its reply one token at a time.",
    whyEval: "An LLM produces likely-sounding text, not checked facts, which explains many of the failures evaluators look for.",
    related: ["token", "transformer", "hallucination", "parameters"],
  },
  {
    id: "token", term: "Token", aliases: ["tokens"], category: "models",
    definition: "A small chunk of text that a language model reads and writes: often a whole word, part of a word, or a punctuation mark. Input length, output length and usually price are counted in tokens.",
    example: "A long word like \"unbelievable\" may be split into several tokens, while \"the\" is usually one. A rough rule for English: 1 token is about 4 characters, or about ¾ of a word.",
    code: py`
import tiktoken  # OpenAI's tokenizer library: pip install tiktoken

enc = tiktoken.get_encoding("cl100k_base")  # one of OpenAI's tokenizers
ids = enc.encode("Hello, world!")
print(ids)       # a list of integers, one per token
print(len(ids))  # how many tokens the text uses
`,
    whyEval: "Context limits, cost and speed are all measured in tokens, so eval reports use token counts.",
    related: ["tokenizer", "context-window", "max-tokens", "llm", "reasoning-model"],
  },
  {
    id: "tokenizer", term: "Tokenizer", aliases: [], keywords: ["tokenization"], category: "models",
    definition: "The tool that splits text into tokens and turns each token into a number (a token ID) the model can work with; it also turns IDs back into text. Each model family has its own tokenizer.",
    example: "The same sentence can be 10 tokens for one model and 12 for another, because their tokenizers split text differently. The cl100k_base used below is one OpenAI tokenizer, not \"the\" tokenizer: newer OpenAI models may use others (for example o200k_base), and other providers use their own.",
    code: py`
import tiktoken  # pip install tiktoken

# cl100k_base is one of OpenAI's tokenizers; newer models may use another, e.g. o200k_base
enc = tiktoken.get_encoding("cl100k_base")
ids = enc.encode("Tokenizers turn text into numbers.")
print(ids)              # token IDs
print(enc.decode(ids))  # back to the original text
`,
    whyEval: "Token counts from one model's tokenizer don't carry over to another, so cost or length comparisons must use each model's own tokenizer.",
    related: ["token", "encoding", "embedding"],
  },
  {
    id: "context-window", term: "Context window", aliases: ["context length", "context limit"], category: "models",
    definition: "The maximum number of tokens a model can take into account at once. It covers the prompt, any conversation history or documents, and usually the reply it writes; some systems also publish a separate, smaller limit on how many tokens the reply may use (see Max tokens).",
    example: "Illustration only: if a model's context window were 128,000 tokens, a 200,000-token document wouldn't fit in one request and would have to be shortened, split or searched. Many frontier APIs advertise much larger windows, but the context a model uses well can be smaller than the advertised limit.",
    whyEval: "A cut-off answer may come from an output cap (max tokens) rather than a context miss, and long-document tasks can fail quietly, so evaluators check the stop reason and test behaviour near the limit.",
    related: ["token", "max-tokens", "kv-cache", "rag"],
  },
  {
    id: "parameters", term: "Parameters (weights)", aliases: ["weights", "model weights"], keywords: ["parameter count", "mixture of experts", "moe", "active parameters"], category: "models",
    definition: "The numbers inside a model that are adjusted during training; together they hold what the model learned. People often say \"weights\" to mean the same thing.",
    example: "\"7B\" in a model name usually means about 7 billion parameters. In a mixture-of-experts (MoE) model only some of the parameters (the \"active\" ones) are used for each token, so its total and active counts differ. The tiny model below has just two: w and b.",
    code: py`
# A tiny "model" with two parameters: w (a weight) and b (a bias)
w, b = 2.0, 1.0

def predict(x):
    return w * x + b

print(predict(3))  # 7.0
`,
    whyEval: "Parameter count hints at cost and memory needs, but bigger isn't automatically better, which is exactly why models are evaluated on the real task.",
    related: ["training", "fine-tuning", "quantization", "memory"],
  },
  {
    id: "training", term: "Training", aliases: [], keywords: ["pre-training", "pretraining", "training vs inference"], category: "models",
    definition: "Creating a model by showing it many examples and repeatedly adjusting its parameters so its outputs get closer to the desired ones. It happens before release and, for large models, is slow and expensive.",
    example: "A language model is trained on huge amounts of text, nudging its weights to get better at predicting the next token. Training builds the model; inference uses it.",
    whyEval: "Knowing what data a model was trained on helps you predict its weak spots and check whether test questions leaked into training.",
    related: ["inference", "parameters", "fine-tuning", "data-contamination"],
  },
  {
    id: "inference", term: "Inference", aliases: [], keywords: ["training vs inference", "inference call"], category: "models",
    definition: "Using a trained model to produce an output for a new input, for example sending a prompt and getting a reply. The model's parameters don't change during inference.",
    example: "Every time you send a message to a chatbot, the provider runs inference. Calling predict(3) in the Parameters example is inference too.",
    code: py`
# Inference = running an already-trained model on new input.
# "client" stands for an API client (for example the OpenAI Python SDK) created earlier.
reply = client.chat.completions.create(
    model="your-model-name",
    messages=[{"role": "user", "content": "What is 2 + 2?"}],
)
print(reply.choices[0].message.content)
`,
    whyEval: "Almost all evaluation happens at inference time: you send inputs, collect outputs, and measure quality, speed and cost.",
    related: ["training", "latency", "throughput", "kv-cache", "reasoning-model"],
  },
  {
    id: "fine-tuning", term: "Fine-tuning", aliases: ["finetuning", "fine tune"], category: "models",
    definition: "Training an existing model a bit more on a smaller, focused dataset so it gets better at a specific task or style. Unlike prompting, it changes the model's weights.",
    example: "A company fine-tunes a general model on thousands of its own support conversations so it answers in the company's tone and format.",
    whyEval: "A fine-tuned model must be re-evaluated, because improving one task can make other abilities worse.",
    related: ["training", "rlhf", "parameters", "regression-testing"],
  },
  {
    id: "rlhf", term: "RLHF", aliases: ["reinforcement learning from human feedback"], keywords: ["human feedback", "reward model", "dpo", "rlaif", "preference training"], category: "models",
    definition: "Reinforcement learning from human feedback: people compare or rate model answers, a \"reward model\" learns their preferences, and the language model is then trained to produce answers that score higher. It is one of several preference-training methods, alongside DPO (Direct Preference Optimization) and its variants, and RLAIF, where AI feedback replaces some human ratings.",
    example: "Raters see two answers to the same question and pick the better one. Many thousands of these choices train the reward model.",
    whyEval: "RLHF rewards what raters prefer, which can favour answers that sound good or agree with the user over answers that are correct, so evaluators test for that.",
    related: ["fine-tuning", "training", "sycophancy", "rubric"],
  },
  {
    id: "transformer", term: "Transformer", aliases: ["transformer architecture"], category: "models",
    definition: "A neural-network design introduced in the 2017 paper \"Attention Is All You Need\"; Transformers, or Transformer-based hybrids, underlie most widely used LLMs. Its key ingredient is attention, which lets each token draw on information from other tokens.",
    example: "The \"T\" in GPT stands for Transformer: Generative Pre-trained Transformer.",
    whyEval: "Transformers generate one token at a time, and attention is what makes KV-cache memory grow with the context, which helps explain context limits and why long prompts and long answers are slower.",
    related: ["attention", "llm", "kv-cache", "parameters"],
  },
  {
    id: "attention", term: "Attention", aliases: ["self-attention", "attention mechanism"], keywords: ["quadratic", "sliding window", "linear attention"], category: "models",
    definition: "The part of a transformer that, for each token, works out how relevant the other tokens are and mixes in information from the most relevant ones. In chat models each token looks back at the tokens before it.",
    example: "In \"The trophy didn't fit in the suitcase because it was too big\", attention helps the model connect \"it\" with \"trophy\".",
    whyEval: "With full attention the work grows roughly with the square of the input length (quadratically), one reason long prompts are slower and cost more, though sliding-window, linear or hybrid attention layers scale differently.",
    related: ["transformer", "kv-cache", "context-window"],
  },
  {
    id: "embedding", term: "Embedding", aliases: ["embeddings", "text embedding"], keywords: ["embedding model"], category: "models",
    definition: "A list of numbers (a vector) that represents a piece of text, or an image, so that things with similar meanings get similar numbers. Embedding models create them for search and comparison.",
    example: "\"cat\" and \"kitten\" get embeddings that are close together; \"car\" gets one further away. Real embeddings have hundreds or thousands of numbers.",
    code: py`
# Made-up 3-number embeddings (real ones are much longer)
cat    = [0.9, 0.1, 0.3]
kitten = [0.7, 0.3, 0.4]
car    = [0.1, 0.9, 0.2]
# "cat" and "kitten" point in a similar direction; "car" doesn't.
# See the Vector card for how that similarity is measured.
`,
    whyEval: "Search and RAG systems rely on embeddings, so poor embeddings fetch the wrong documents, which evaluators measure separately from the final answer.",
    related: ["vector", "rag", "tokenizer"],
  },
  {
    id: "vector", term: "Vector", aliases: [], keywords: ["cosine similarity", "vector database"], category: "models",
    definition: "An ordered list of numbers, like [0.2, -1.3, 0.8]. In AI, embeddings are vectors, and how similar two vectors are is often measured with cosine similarity (1 means same direction).",
    example: "A vector database stores many embedding vectors and quickly finds the ones most similar to a question's vector.",
    code: py`
import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

cat, kitten, car = [0.9, 0.1, 0.3], [0.7, 0.3, 0.4], [0.1, 0.9, 0.2]
print(round(cosine(cat, kitten), 2))  # 0.95  (similar)
print(round(cosine(cat, car), 2))     # 0.27  (not similar)
`,
    whyEval: "Retrieval quality in RAG comes down to vector similarity, which helps explain why a system fetched the \"wrong\" document.",
    related: ["embedding", "rag"],
  },
  {
    id: "logits", term: "Logits", aliases: [], keywords: ["logprobs", "log probabilities", "softmax"], category: "models",
    definition: "The raw scores a model gives every possible next token before they are turned into probabilities (by a function called softmax). A higher logit means the model rates that token as more likely.",
    example: "For \"The cat sat on the ...\", \"mat\" might get a high logit and \"banana\" a very low one.",
    code: py`
import math

logits = {"cat": 2.0, "dog": 1.0, "car": -1.0}
total = sum(math.exp(v) for v in logits.values())
probs = {t: round(math.exp(v) / total, 2) for t, v in logits.items()}
print(probs)  # {'cat': 0.71, 'dog': 0.26, 'car': 0.04}
`,
    whyEval: "Some APIs return log-probabilities (\"logprobs\") based on logits, which show how confident the model was in each token.",
    related: ["temperature", "top-p", "top-k", "sampling"],
  },
  {
    id: "kv-cache", term: "KV cache", aliases: ["key-value cache"], keywords: ["kv caching", "prompt caching"], category: "models",
    definition: "Memory where a transformer keeps the attention \"keys\" and \"values\" it already computed for earlier tokens, so it doesn't recompute them for every new token it writes. It makes generation much faster but takes up GPU memory that grows with the length of the text.",
    example: "While writing a 500-token answer, each new token reuses the cached keys and values of the prompt and the earlier answer tokens. Some providers also reuse this work across requests that start with the same text (\"prompt caching\"), which can make repeated prompts faster and cheaper.",
    whyEval: "KV-cache memory limits how much context and how many requests a server can handle at once, which shows up in the latency and throughput you measure.",
    related: ["attention", "cache", "latency", "context-window", "memory", "transformer"],
  },
  {
    id: "quantization", term: "Quantization", aliases: [], keywords: ["quantized", "4-bit", "8-bit"], category: "models",
    definition: "Storing a model's weights with fewer bits (for example 8-bit or 4-bit instead of 16-bit) so it uses less memory and often runs faster, usually with some loss of quality.",
    example: "The weights of a 7-billion-parameter model take about 14 GB at 16 bits (2 bytes each) but about 3.5 GB at 4 bits (half a byte each).",
    code: py`
params = 7_000_000_000
for bits in (16, 8, 4):
    gigabytes = params * bits / 8 / 1e9
    print(bits, "bits:", gigabytes, "GB")  # 14.0, 7.0, 3.5 (weights only)
`,
    whyEval: "A quantized model is not identical to the original, so it has to be evaluated on its own instead of assuming it scores the same.",
    related: ["parameters", "memory", "gpu", "benchmark"],
  },
  {
    id: "hallucination", term: "Hallucination", aliases: ["confabulation"], keywords: ["made-up facts"], category: "models",
    definition: "When a model states something false or made up as if it were true, such as invented facts, quotes, citations or code functions. It happens because models generate plausible text rather than checking facts.",
    example: "Asked for sources, a model lists a research paper with a realistic title and real-sounding authors, but the paper does not exist.",
    whyEval: "Catching hallucinations is a core evaluation job, usually done by checking claims against ground truth or the source documents.",
    related: ["grounding", "rag", "ground-truth", "knowledge-cutoff"],
  },
  {
    id: "knowledge-cutoff", term: "Knowledge cutoff", aliases: ["training cutoff", "cutoff date"], category: "models",
    definition: "The date after which a model's training data stops, so the model has no built-in knowledge of later events unless it is given tools such as web search.",
    example: "A model with a cutoff in early 2024 may not know about a library version released later and may confidently describe the older one.",
    whyEval: "A wrong answer about a recent fact may come from the cutoff or, when search or other tools are attached, from a tool or routing failure (the search wasn't run or returned poor results) rather than bad reasoning, so evaluators check which it was.",
    related: ["training", "hallucination", "rag", "model-card"],
  },
  {
    id: "reasoning-model", term: "Reasoning model", aliases: [], keywords: ["thinking model", "inference-time compute", "test-time compute", "reasoning effort", "thinking budget", "reasoning tokens"], category: "models",
    definition: "An LLM trained to spend extra computation at inference time (often called inference-time or test-time compute), usually by writing a long reasoning trace before its final answer. Many providers hide this trace or show only a summary, but its tokens are often still counted and billed.",
    example: "Asked a tricky maths question, a reasoning model may write thousands of reasoning tokens before a two-line answer. Some APIs let you choose how much it thinks, with a setting such as \"reasoning effort\" or a \"thinking budget\".",
    whyEval: "Extra reasoning changes cost and latency, so evaluators report them alongside accuracy and state up front whether only the final answer is scored or a (possibly hidden) reasoning trace is scored too.",
    related: ["chain-of-thought", "inference", "latency", "token"],
  },
];
