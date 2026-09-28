// AI Terms: "Code and data basics". Plain data; see ./schema.ts for the fields.
import type { GlossaryTermInput } from "./schema";

const py = String.raw;

export const codeTerms: GlossaryTermInput[] = [
  {
    id: "json", term: "JSON", aliases: ["javascript object notation"], keywords: ["json object"], category: "code",
    definition: "JavaScript Object Notation: a text format for structured data made of key–value pairs (objects), lists (arrays), strings, numbers, true/false and null. It is the standard format for web API requests and responses.",
    example: "{\"model\": \"demo\", \"scores\": [0.9, 0.7], \"passed\": true}",
    code: py`
import json

text = '{"model": "demo", "scores": [0.9, 0.7], "passed": true}'
data = json.loads(text)   # JSON text -> Python dict
print(data["scores"][0])  # 0.9
print(json.dumps(data))   # Python dict -> JSON text
`,
    whyEval: "Model inputs, outputs and eval results are almost always stored and exchanged as JSON.",
    related: ["jsonl", "parse", "serialize", "schema"],
  },
  {
    id: "jsonl", term: "JSONL (JSON Lines)", aliases: ["json lines", "ndjson"], keywords: [".jsonl"], category: "code",
    definition: "A text file format where each line is one complete JSON object. It is popular for datasets and results because you can read or add one record at a time.",
    example: "Line 1: {\"q\": \"2+2\", \"a\": \"4\"}  Line 2: {\"q\": \"3+3\", \"a\": \"6\"}",
    code: py`
import json

lines = ['{"q": "2+2", "a": "4"}', '{"q": "3+3", "a": "6"}']
records = [json.loads(line) for line in lines]
print(records[1]["a"])  # 6
`,
    whyEval: "Many eval datasets and result files are JSONL, so you will read and write it constantly.",
    related: ["json", "serialize", "parse"],
  },
  {
    id: "parse", term: "Parse", aliases: [], keywords: ["parsing", "parser", "deserialize"], category: "code",
    definition: "To read raw text and turn it into structured data a program can use, following the format's rules, and to fail with an error if the text breaks those rules.",
    example: "json.loads parses JSON text into a Python dict; int(\"42\") parses text into the number 42.",
    code: py`
import json

data = json.loads('{"answer": 42}')  # parse JSON text into a dict
print(data["answer"] + 1)            # 43

try:
    json.loads("{answer: 42}")       # keys need double quotes in JSON
except json.JSONDecodeError as e:
    print("Parse error:", e.msg)     # Expecting property name enclosed in double quotes
`,
    whyEval: "Model outputs often have to be parsed (for example to pull out a final answer or JSON), and a parsing bug can make a correct answer look wrong.",
    related: ["json", "serialize", "schema", "regex"],
  },
  {
    id: "serialize", term: "Serialize", aliases: ["serialization"], keywords: ["dump", "json.dumps"], category: "code",
    definition: "To turn data in memory (such as a Python dict or list) into a form that can be saved or sent, like JSON text or bytes. The reverse is deserializing, which is parsing.",
    example: "json.dumps turns a dict into JSON text you can write to a file or send to an API.",
    code: py`
import json

result = {"case": 1, "passed": True, "score": 0.9}
text = json.dumps(result)
print(text)  # {"case": 1, "passed": true, "score": 0.9}
`,
    whyEval: "Eval results must be serialized consistently (for example as JSON or JSONL files) so they can be reloaded and compared later.",
    related: ["json", "parse", "encoding", "jsonl"],
  },
  {
    id: "schema", term: "Schema", aliases: ["data schema"], keywords: ["json schema"], category: "code",
    definition: "A description of what data should look like: which fields exist, what type each one is, and which are required. JSON Schema is a common standard for describing JSON.",
    example: "\"The reply must be an object with a required field sentiment, which is either positive or negative.\"",
    code: py`
schema = {
    "type": "object",
    "properties": {
        "sentiment": {"type": "string", "enum": ["positive", "negative"]},
    },
    "required": ["sentiment"],
}
`,
    whyEval: "Checking outputs against a schema is a quick, automatic eval for structured output and tool calls.",
    related: ["json", "structured-output", "tool-calling", "parse"],
  },
  {
    id: "string", term: "String", aliases: ["str"], keywords: ["text"], category: "code",
    definition: "A sequence of text characters. In Python it is the str type, written inside quotes.",
    example: "\"Hello, AI\" is a string of 9 characters.",
    code: py`
s = "Hello, AI"
print(len(s))     # 9
print(s.lower())  # hello, ai
print(s[0:5])     # Hello
`,
    whyEval: "Model outputs are strings, so most scoring starts with string handling: trimming spaces, comparing and searching text.",
    related: ["encoding", "utf-8", "regex", "parse"],
  },
  {
    id: "encoding", term: "Encoding (character encoding)", aliases: ["character encoding"], keywords: ["decode", "encode", "mojibake"], category: "code",
    definition: "The rule for turning text characters into bytes (for saving or sending) and back again. Reading bytes with the wrong encoding gives garbled text.",
    example: "\"café\" saved as UTF-8 but read as Latin-1 shows up as \"cafÃ©\".",
    code: py`
text = "café"
data = text.encode("utf-8")
print(data)                  # b'caf\xc3\xa9'
print(data.decode("utf-8"))  # café
`,
    whyEval: "Garbled characters in datasets or outputs are often encoding bugs, not model errors.",
    related: ["utf-8", "string", "serialize", "tokenizer"],
  },
  {
    id: "utf-8", term: "UTF-8", aliases: ["utf8"], keywords: ["unicode"], category: "code",
    definition: "The most common text encoding on the web. It can represent every Unicode character, using 1 byte for basic English letters and 2 to 4 bytes for others, such as é, 中 or emoji.",
    example: "\"a\" takes 1 byte, \"é\" 2, \"中\" 3 and \"😀\" 4.",
    code: py`
for ch in ["a", "é", "中", "😀"]:
    print(ch, len(ch.encode("utf-8")))  # 1, 2, 3, 4 bytes

with open("results.txt", "w", encoding="utf-8") as f:  # always say encoding="utf-8"
    f.write("café ✓\n")
`,
    whyEval: "Reading and writing files as UTF-8 avoids broken non-English text in eval data.",
    related: ["encoding", "string", "token"],
  },
  {
    id: "regex", term: "Regex (regular expression)", aliases: ["regular expression"], keywords: ["re module", "pattern"], category: "code",
    definition: "A compact pattern language for finding or matching text. Python's built-in re module uses them.",
    example: "The pattern answer is (\\d+) finds \"answer is\" followed by digits and captures the digits.",
    code: py`
import re

reply = "After thinking, the final answer is 42."
match = re.search(r"answer is (\d+)", reply)
print(match.group(1))  # 42
`,
    whyEval: "Evaluators often use regex to pull final answers out of model text, and a pattern that is too strict or too loose silently changes scores.",
    related: ["parse", "string", "pipeline"],
  },
  {
    id: "algorithm", term: "Algorithm", aliases: [], keywords: ["procedure"], category: "code",
    definition: "A precise, step-by-step procedure for solving a problem or doing a task.",
    example: "\"Look at each number; if it's bigger than the biggest so far, remember it\" is an algorithm for finding the maximum.",
    code: py`
def find_max(numbers):
    best = numbers[0]
    for n in numbers[1:]:
        if n > best:
            best = n
    return best

print(find_max([3, 9, 2]))  # 9
`,
    whyEval: "A scoring method is an algorithm too, so it should be written down exactly for anyone to reproduce the result.",
    related: ["runtime", "pipeline", "eval"],
  },
  {
    id: "runtime", term: "Runtime", aliases: ["run time"], keywords: ["interpreter", "runtime error", "python version"], category: "code",
    definition: "Has two common meanings: the time a program takes to run, and the environment that runs your code, as in \"the Python runtime\" (the interpreter and its standard library). A \"runtime error\" is one that happens while the program is running.",
    example: "\"The eval's runtime was 12 minutes on Python 3.12\" uses the first meaning; \"Python 3.12\" names the runtime in the second sense.",
    code: py`
import sys

print(sys.version)  # which Python runtime is running this code
`,
    whyEval: "Eval reports should state the runtime environment (Python and library versions), because different versions can give different results.",
    related: ["dependency", "exception", "cpu", "reproducibility"],
  },
  {
    id: "dependency", term: "Dependency", aliases: [], keywords: ["package", "library", "requirements.txt", "pip"], category: "code",
    definition: "A separate package (library) your code needs in order to work, such as requests or numpy. Dependencies are usually listed with their versions in a file like requirements.txt and installed with pip.",
    example: "A requirements.txt line such as requests==2.32.3 pins an exact version; pip install -r requirements.txt installs everything listed.",
    code: py`
import statistics  # part of Python's standard library, so no install needed

print(statistics.mean([2, 4, 9]))  # 5
`,
    whyEval: "Pinning dependency versions keeps eval results reproducible months later.",
    related: ["sdk", "runtime", "reproducibility"],
  },
  {
    id: "sdk", term: "SDK", aliases: ["software development kit", "client library"], category: "code",
    definition: "Software development kit: a ready-made library (plus docs and tools) from a company that makes its API easier to use from a language like Python.",
    example: "Instead of building HTTP requests by hand, you install the provider's Python SDK and call a function.",
    code: py`
from openai import OpenAI  # pip install openai

client = OpenAI()  # reads the OPENAI_API_KEY environment variable
reply = client.chat.completions.create(
    model="your-model-name",
    messages=[{"role": "user", "content": "Say hi"}],
)
print(reply.choices[0].message.content)
`,
    whyEval: "An SDK hides the raw HTTP details, so you should still check which settings it sends by default.",
    related: ["api", "dependency", "api-key", "request-response"],
  },
  {
    id: "cli", term: "CLI (command-line interface)", aliases: [], keywords: ["command line", "terminal", "shell", "argparse"], category: "code",
    definition: "A way to use a program by typing text commands in a terminal instead of clicking buttons.",
    example: "python eval.py --model demo --limit 20 runs an eval script with two options; pip install requests is another command.",
    code: py`
import argparse

parser = argparse.ArgumentParser()
parser.add_argument("--limit", type=int, default=10)
args = parser.parse_args(["--limit", "20"])  # normally reads what you typed in the terminal
print(args.limit)  # 20
`,
    whyEval: "Many eval tools and scripts run from the command line, with options for the model, dataset and number of examples.",
    related: ["environment-variable", "sdk", "log"],
  },
  {
    id: "log", term: "Log", aliases: ["logs"], keywords: ["logging", "trace"], category: "code",
    definition: "A record of what a program did (events, inputs, outputs and errors, usually with timestamps) written to a file or the screen.",
    example: "2026-09-28 14:03:11 INFO case 17: status 200, 812 tokens, 1.9 s, score 1",
    code: py`
import logging

logging.basicConfig(level=logging.INFO)
logging.info("Scored %d of %d cases", 18, 20)  # INFO:root:Scored 18 of 20 cases
`,
    whyEval: "Detailed logs of every prompt, response and score are how you debug surprising results and prove what was tested.",
    related: ["pipeline", "request-response", "exception", "reproducibility"],
  },
  {
    id: "exception", term: "Exception", aliases: [], keywords: ["error", "traceback", "try/except"], category: "code",
    definition: "An error that happens while a program runs. Python stops and shows a traceback unless the code catches the exception with try/except.",
    example: "int(\"forty-two\") raises a ValueError because the text isn't a number.",
    code: py`
try:
    value = int("forty-two")
except ValueError as e:
    print("Could not convert:", e)
# Could not convert: invalid literal for int() with base 10: 'forty-two'
`,
    whyEval: "Eval scripts should catch exceptions per test case so one bad output doesn't crash the whole run, and count those cases honestly.",
    related: ["log", "parse", "runtime"],
  },
];
