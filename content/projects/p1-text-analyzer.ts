import { md, py, type Project } from "../schema";

const M1 = py`
import string

def tokenize(text):
    cleaned = text.translate(str.maketrans("", "", string.punctuation))
    return cleaned.lower().split()
`;
const M1_PRESERVE = py`
import string

def tokenize(text):
    cleaned = text.translate(str.maketrans("", "", string.punctuation))
    return cleaned.split()
`;
const M2 = py`

def word_frequencies(text):
    counts = {}
    for word in tokenize(text):
        counts[word] = counts.get(word, 0) + 1
    return counts

def top_words(text, n):
    counts = word_frequencies(text)
    ordered = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
    return ordered[:n]
`;
const M3_PUNCT = py`

def count_sentences(text):
    count = 0
    for ch in text:
        if ch in ".!?":
            count += 1
    return count

def report(text):
    words = tokenize(text)
    avg = round(sum(len(w) for w in words) / len(words), 2) if words else 0.0
    return {
        "words": len(words),
        "unique": len(set(words)),
        "avg_word_length": avg,
        "sentences": count_sentences(text),
        "top": top_words(text, 3),
    }
`;
const M3_LINES = M3_PUNCT.replace(`    count = 0
    for ch in text:
        if ch in ".!?":
            count += 1
    return count`, `    return len([line for line in text.splitlines() if line.strip()])`);

export const textAnalyzer: Project = {
  id: "text-analyzer",
  order: 1,
  title: "Text Analyzer",
  summary: "Build a tool that tokenises text, counts words and produces a readable report.",
  brief: md`
    You're building the kind of utility AI engineers use to inspect datasets and model outputs: give it text,
    get back word counts, the most common words, and summary stats. You'll make real design decisions along
    the way (how to normalise words, how to count sentences) and your tests will follow your choices.
  `,
  concepts: ["strings", "dicts", "functions", "for-loops"],
  prerequisites: ["functions"],
  milestones: [
    {
      id: "ta-m1",
      title: "Tokenise text",
      instructions: md`
        Write \`tokenize(text)\` that removes punctuation (use \`string.punctuation\`) and splits the text into a
        list of words.

        **Decision:** should \`"Hello"\` and \`"hello"\` count as the same word? Your choice changes what
        \`tokenize\` must return.
      `,
      starter: py`
import string

def tokenize(text):
    # remove punctuation, split into words (apply your case decision)
    pass
`,
      decision: {
        id: "case",
        question: "How should tokenize treat capital letters?",
        options: [
          { id: "lowercase", label: "Lowercase everything", tradeoff: "\"Apple\" and \"apple\" merge, which is simpler counts, but you lose the difference between a name and a common word." },
          { id: "preserve", label: "Keep the original case", tradeoff: "Names stay distinct, but \"The\" at a sentence start counts separately from \"the\"." },
        ],
      },
      tests: [
        { id: "punct", name: "Removes punctuation", code: py`
toks = call("tokenize", "Wait... what?! Yes, really.")
check_equal([t.lower() for t in toks], ["wait", "what", "yes", "really"])
` },
        { id: "case", name: "Follows your case decision", code: py`
toks = call("tokenize", "Hello, hello World!")
if decisions.get("case") == "preserve":
    check_equal(toks, ["Hello", "hello", "World"], "You chose to keep the original case.")
else:
    check_equal(toks, ["hello", "hello", "world"], "You chose to lowercase everything.")
` },
        { id: "empty", name: "Empty text → []", code: py`check_equal(call("tokenize", "  ...  "), [])` },
      ],
      hints: [
        "Two steps: get rid of punctuation characters, then split on whitespace. Then apply your case decision.",
        "text.translate(str.maketrans(\"\", \"\", string.punctuation)) deletes every punctuation character.",
        "cleaned = text.translate(str.maketrans(\"\", \"\", string.punctuation))\nreturn cleaned.lower().split()   # or cleaned.split() if preserving case",
      ],
      solution: { code: M1, explanation: "translate with a deletion table removes all punctuation at once; lower() merges case variants." },
      altSolutions: { preserve: { code: M1_PRESERVE, explanation: "Same as the lowercase version, but without lower(), so case is preserved." } },
    },
    {
      id: "ta-m2",
      title: "Count and rank words",
      instructions: md`
        Add two functions that **reuse \`tokenize\`**:

        - \`word_frequencies(text)\` → dict of word → count
        - \`top_words(text, n)\` → list of \`(word, count)\` tuples, most frequent first; **ties are broken
          alphabetically** so results are stable
      `,
      starter: py`

def word_frequencies(text):
    pass

def top_words(text, n):
    pass
`,
      tests: [
        { id: "freq", name: "Counts words", code: py`check_equal(call("word_frequencies", "the cat and the hat"), {"the": 2, "cat": 1, "and": 1, "hat": 1})` },
        { id: "top", name: "Ranks by count, then alphabetically", code: py`check_equal(call("top_words", "b a c b a d b", 3), [("b", 3), ("a", 2), ("c", 1)])` },
        { id: "reuse", name: "Reuses tokenize", code: py`check(source.count("tokenize(") >= 2, "Call tokenize inside word_frequencies rather than splitting again.")` },
      ],
      hints: [
        "word_frequencies is the counting pattern over tokenize(text). top_words sorts the dict's items.",
        "sorted(items, key=...) can sort by a tuple: (-count, word) sorts count descending, then word ascending.",
        "ordered = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))\nreturn ordered[:n]",
      ],
      solution: { code: M1 + M2, explanation: "Counting reuses tokenize; the sort key (-count, word) gives descending counts with alphabetical tie-breaks." },
    },
    {
      id: "ta-m3",
      title: "Produce a report",
      instructions: md`
        Add \`report(text)\` returning a dict with:

        - \`"words"\`: number of tokens, \`"unique"\`: number of distinct tokens
        - \`"avg_word_length"\`: average token length rounded to 2 decimals (0.0 for no words)
        - \`"sentences"\`: number of sentences (see decision), \`"top"\`: \`top_words(text, 3)\`

        **Decision:** how will you count sentences? Put the logic in \`count_sentences(text)\`.
      `,
      starter: py`

def count_sentences(text):
    pass

def report(text):
    pass
`,
      decision: {
        id: "sentences",
        question: "How should sentences be counted?",
        options: [
          { id: "punctuation", label: "Count . ! ? characters", tradeoff: "Works for prose, but \"...\" counts as three sentences and \"3.14\" as one." },
          { id: "lines", label: "Count non-empty lines", tradeoff: "Great for chat logs or one-item-per-line data, wrong for paragraphs." },
        ],
      },
      tests: [
        { id: "stats", name: "Word stats are correct", code: py`
r = call("report", "Big models. Small models!")
check_equal((r["words"], r["unique"], r["avg_word_length"]), (4, 3, 5.0))
check_equal(r["top"][0][1], 2, "The most common word appears twice.")
` },
        { id: "sentences", name: "Counts sentences your way", code: py`
text = "One. Two!\nThree?\n\n"
n = call("count_sentences", text)
if decisions.get("sentences") == "lines":
    check_equal(n, 2, "You chose to count non-empty lines.")
else:
    check_equal(n, 3, "You chose to count . ! ? characters.")
` },
        { id: "empty", name: "Empty text doesn't crash", code: py`check_equal(call("report", "")["avg_word_length"], 0.0)` },
      ],
      hints: [
        "report combines functions you already have; compute each value and put them in a dict.",
        "Average length: sum(len(w) for w in words) / len(words), guarded for empty lists. For lines: [l for l in text.splitlines() if l.strip()].",
        "return {\"words\": len(words), \"unique\": len(set(words)), \"avg_word_length\": avg, \"sentences\": count_sentences(text), \"top\": top_words(text, 3)}",
      ],
      solution: { code: M1 + M2 + M3_PUNCT, explanation: "report assembles earlier building blocks. The sentence counter follows the decision: counting terminators." },
      altSolutions: { lines: { code: M1 + M2 + M3_LINES, explanation: "Same report, but sentences are counted as non-empty lines." } },
    },
  ],
  reflection: "Which decision would you change if you analysed chat transcripts instead of articles? Why?",
};
