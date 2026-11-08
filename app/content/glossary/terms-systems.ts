// AI Terms: "APIs and systems". Plain data; see ./schema.ts for the fields.
import type { GlossaryTermInput } from "./schema";

const py = String.raw;

export const systemsTerms: GlossaryTermInput[] = [
  {
    id: "api", term: "API", aliases: ["application programming interface"], keywords: ["web api"], category: "systems",
    definition: "Application programming interface: an agreed way for one program to use another program's features by sending requests in a set format. AI companies offer their models through web APIs.",
    example: "Your Python script sends a question to a model provider's API and gets the model's answer back as JSON.",
    code: py`
import requests

response = requests.get("https://api.example.com/status", timeout=10)
print(response.status_code)  # e.g. 200
`,
    whyEval: "Hosted models are usually evaluated through their API, so you need to read API docs to control settings like model version and temperature.",
    related: ["endpoint", "request-response", "api-key", "sdk", "json"],
  },
  {
    id: "endpoint", term: "Endpoint", aliases: [], keywords: ["url", "route"], category: "systems",
    definition: "A specific URL of an API that does one job.",
    example: "In OpenAI's API, https://api.openai.com/v1/chat/completions returns chat replies, while /v1/embeddings creates embeddings.",
    whyEval: "Different endpoints and model names can behave differently, so eval logs should record exactly which endpoint and model were called.",
    related: ["api", "request-response", "http-status-code"],
  },
  {
    id: "request-response", term: "Request / response", aliases: [], keywords: ["request", "response", "http request", "get", "post"], category: "systems",
    definition: "The basic pattern of web APIs: a client sends a request (a method such as GET or POST, a URL, headers and often a JSON body) and the server sends back a response (a status code, headers and a body).",
    example: "Your script POSTs a prompt to an endpoint; the response has status 200 and a JSON body containing the model's reply.",
    code: py`
import requests

response = requests.post(
    "https://api.example.com/v1/echo",
    json={"text": "hello"},  # the request body, sent as JSON
    timeout=10,
)
print(response.status_code)  # e.g. 200
print(response.json())       # the response body, parsed from JSON
`,
    whyEval: "Saving the exact request and response for every test case makes results reproducible and easy to debug.",
    related: ["api", "endpoint", "json", "http-status-code"],
  },
  {
    id: "http-status-code", term: "HTTP status codes", aliases: ["status code"], keywords: ["200", "404", "429", "500"], category: "systems",
    definition: "A three-digit number in every web response that says how the request went. 2xx means success, 4xx means a problem with your request, and 5xx means a problem on the server.",
    example: "200 OK · 400 Bad Request · 401 Unauthorized (missing or wrong key) · 403 Forbidden · 404 Not Found · 429 Too Many Requests · 500 Internal Server Error · 503 Service Unavailable.",
    code: py`
def describe(status_code):
    if 200 <= status_code < 300:
        return "success"
    if status_code == 429:
        return "rate limited: wait, then retry"
    if 400 <= status_code < 500:
        return "problem with the request"
    return "server error: retry later"

print(describe(429))  # rate limited: wait, then retry
`,
    whyEval: "Failed requests must be handled or retried, not silently counted as wrong answers.",
    related: ["request-response", "rate-limit", "retry", "api"],
  },
  {
    id: "api-key", term: "API key", aliases: [], keywords: ["secret key", "access token", "credentials"], category: "systems",
    definition: "A secret string that identifies you to an API, used to control access and billing. Keep it out of your code, never share it, and never commit it to git.",
    example: "Store the key in an environment variable and have your script read it from there.",
    code: py`
import os

api_key = os.environ["OPENAI_API_KEY"]  # read from the environment, never typed into the code
`,
    whyEval: "A leaked key can be abused and run up costs, so eval scripts load keys from environment variables or a secrets manager.",
    related: ["environment-variable", "api", "rate-limit"],
  },
  {
    id: "environment-variable", term: "Environment variable", aliases: ["env var"], keywords: ["env", "os.environ", ".env"], category: "systems",
    definition: "A named value set outside your program (in the terminal or the system) that the program can read while it runs. Often used for settings and secrets.",
    example: "In a terminal: export MODEL_NAME=my-model, then run your script, which reads MODEL_NAME.",
    code: py`
import os

model = os.environ.get("MODEL_NAME", "default-model")  # fallback if it isn't set
print(model)
`,
    whyEval: "Putting settings like the model name in environment variables lets you run the same eval against different models without editing code.",
    related: ["api-key", "cli", "runtime"],
  },
  {
    id: "rate-limit", term: "Rate limit", aliases: ["rate limiting", "throttling"], keywords: ["rpm", "tpm", "quota"], category: "systems",
    definition: "A cap on how much you can use an API in a period of time, such as requests per minute or tokens per minute. Going over usually returns HTTP 429 \"Too Many Requests\".",
    example: "With a limit of 60 requests per minute, the 61st request within the same minute is refused with a 429.",
    whyEval: "Large eval runs hit rate limits, so scripts need to wait and retry, and rate-limit errors must not be scored as model failures.",
    related: ["http-status-code", "retry", "throughput", "batch"],
  },
  {
    id: "retry", term: "Retry (with backoff)", aliases: [], keywords: ["backoff", "exponential backoff", "timeout"], category: "systems",
    definition: "Trying a failed request again, usually waiting longer after each failure (\"exponential backoff\", for example 1, 2, then 4 seconds). It is used for temporary errors such as timeouts, 429s and 5xx responses.",
    example: "A request times out; the script waits 1 second and tries again, then 2 seconds, then 4, and gives up after the last try.",
    code: py`
import time

def with_retries(call, tries=4):
    for attempt in range(tries):
        try:
            return call()
        except Exception:
            if attempt == tries - 1:
                raise                  # out of tries: let the error show
            time.sleep(2 ** attempt)   # wait 1, 2, then 4 seconds
`,
    whyEval: "Retries stop long eval runs failing on temporary errors, but retried cases should be logged so unreliable infrastructure stays visible.",
    related: ["rate-limit", "http-status-code", "latency", "log"],
  },
  {
    id: "latency", term: "Latency", aliases: ["response time"], keywords: ["time to first token", "p95"], category: "systems",
    definition: "How long you wait for a result. For an LLM it is the time from sending a request to getting the answer, often split into time to first token and total response time.",
    example: "Evaluators usually report typical latency and a worst-case figure, such as the median and the 95th percentile (p95).",
    code: py`
import time

start = time.perf_counter()
answer = call_model("Hi")  # stand-in for your function that calls the model
print(f"{time.perf_counter() - start:.2f} seconds")
`,
    whyEval: "Latency is a quality measure alongside accuracy: a correct answer that takes 40 seconds may be unusable.",
    related: ["throughput", "streaming", "kv-cache", "cache", "reasoning-model"],
  },
  {
    id: "throughput", term: "Throughput", aliases: [], keywords: ["tokens per second", "requests per second", "qps"], category: "systems",
    definition: "How much work a system finishes per unit of time, such as requests per second or tokens generated per second. It differs from latency: a server can serve many users at once (high throughput) while each user still waits.",
    example: "A server handles 50 requests per second, yet each request takes 2 seconds to finish.",
    whyEval: "Throughput decides how many test cases an eval can run per hour and what a system costs at scale.",
    related: ["latency", "batch", "gpu", "rate-limit"],
  },
  {
    id: "cache", term: "Cache", aliases: [], keywords: ["caching", "cached", "prompt caching"], category: "systems",
    definition: "A store of recent results kept so that repeated requests can be answered faster, without redoing the work.",
    example: "The second call below returns instantly because the result was saved the first time.",
    code: py`
from functools import lru_cache

@lru_cache(maxsize=None)
def slow_square(n):
    print("computing...")
    return n * n

slow_square(4)  # prints "computing..."
slow_square(4)  # no print: the answer comes from the cache
`,
    whyEval: "Caching can make a system look faster than in real use, or return an old answer after a change, so an eval should state whether caching was on.",
    related: ["kv-cache", "latency", "memory"],
  },
  {
    id: "cpu", term: "CPU", aliases: ["processor", "central processing unit"], category: "systems",
    definition: "Central processing unit: the computer's general-purpose processor. It runs your Python code and most everyday tasks, working through a few tasks at a time very quickly.",
    example: "Your laptop's CPU runs the eval script, the file reading and the scoring; the big model usually runs on GPUs at the provider.",
    whyEval: "Small models and scoring scripts run fine on a CPU, but large models are usually too slow on CPUs to be practical.",
    related: ["gpu", "memory", "runtime"],
  },
  {
    id: "gpu", term: "GPU", aliases: ["graphics processing unit"], keywords: ["graphics card", "accelerator"], category: "systems",
    definition: "Graphics processing unit: a chip with thousands of small cores that do many calculations at the same time. Built for graphics, it is now the main hardware for training and running AI models, which are mostly huge amounts of matrix maths.",
    example: "Providers run LLMs on data-centre GPUs; a gaming GPU can run a small model at home.",
    whyEval: "The type of GPU and its memory affect a model's speed and how much context it can handle, which changes the latency and throughput you measure.",
    related: ["cpu", "memory", "quantization", "throughput"],
  },
  {
    id: "memory", term: "Memory (RAM / VRAM)", aliases: [], keywords: ["gpu memory", "ram", "vram", "out of memory"], category: "systems",
    definition: "The fast, temporary storage a computer uses for programs and data while they run (RAM); it is emptied when the power goes off. GPUs have their own memory (VRAM), and a model's weights need to fit there to run fast.",
    example: "A 7B model needs about 14 GB just for its 16-bit weights, so it won't fit on a GPU with 8 GB of VRAM without quantization. (Chat apps also use \"memory\" for saved facts about you; that's a different thing.)",
    whyEval: "Memory limits model size, context length and batch size, and running out of it can crash long eval runs.",
    related: ["gpu", "quantization", "kv-cache", "cpu"],
  },
  {
    id: "batch", term: "Batch", aliases: [], keywords: ["batching", "batch api", "batch size"], category: "systems",
    definition: "A group of inputs processed together in one go instead of one by one. GPUs handle batches efficiently, and some APIs offer a batch option for big jobs that returns results later (for example within 24 hours) at a lower price.",
    example: "Ten questions sent in batches of four: questions 0–3, then 4–7, then 8–9.",
    code: py`
questions = [f"Question {i}" for i in range(10)]
batch_size = 4
for i in range(0, len(questions), batch_size):
    batch = questions[i:i + batch_size]
    print(len(batch), batch[0])  # 4 Question 0 / 4 Question 4 / 2 Question 8
`,
    whyEval: "Batching makes big eval runs faster and cheaper, but every output still has to be matched back to the right input.",
    related: ["throughput", "pipeline", "gpu", "rate-limit"],
  },
  {
    id: "pipeline", term: "Pipeline", aliases: [], keywords: ["data pipeline", "workflow"], category: "systems",
    definition: "A chain of processing steps where each step's output becomes the next step's input.",
    example: "An eval pipeline: load questions → call the model → parse the answers → score → write a report.",
    code: py`
def clean(text):
    return text.strip().lower()

def score(answer, expected):
    return answer == expected

raw_reply = "  Paris \n"
print(score(clean(raw_reply), "paris"))  # True: cleaning happens before scoring
`,
    whyEval: "When a score looks wrong, the bug is often in a pipeline step (like parsing), not the model, so you check each step.",
    related: ["batch", "parse", "log", "eval"],
  },
];
