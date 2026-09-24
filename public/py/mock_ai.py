"""PRACTICE mock of an AI model client. Runs in your browser; no real AI, no network.

It returns deterministic, realistic-looking model outputs (including the messy kind
real models produce) so you can practise prompting code, parsing, evaluation and
retry logic without an API key or cost.
"""
import json as _json


class RateLimitError(Exception):
    """Raised when the (pretend) provider says you are sending requests too fast."""


class APIError(Exception):
    """A generic (pretend) provider failure."""


_POSITIVE = ("love", "great", "excellent", "amazing", "good", "happy", "fantastic", "works")
_NEGATIVE = ("hate", "terrible", "awful", "bad", "broken", "slow", "refund", "worst")


def _sentiment(text):
    t = text.lower()
    pos = sum(w in t for w in _POSITIVE)
    neg = sum(w in t for w in _NEGATIVE)
    if pos > neg:
        return "positive"
    if neg > pos:
        return "negative"
    return "neutral"


class MockModel:
    """A pretend language model. `complete(prompt)` returns a string, like a real model."""

    def __init__(self, style="clean", fail_first=0, name="mock-model-1"):
        self.style = style          # "clean" or "messy"
        self.fail_first = fail_first  # raise RateLimitError for the first N calls
        self.name = name
        self.calls = 0

    def complete(self, prompt):
        if not isinstance(prompt, str):
            raise TypeError(f"prompt must be a str, not {type(prompt).__name__}")
        self.calls += 1
        if self.calls <= self.fail_first:
            raise RateLimitError(f"429: rate limit exceeded (call {self.calls}). Please retry later.")
        text = prompt.split("Text:")[-1] if "Text:" in prompt else prompt
        label = _sentiment(text)
        low = prompt.lower()
        if "json" in low:
            payload = {"sentiment": label, "confidence": 0.9 if label != "neutral" else 0.55}
            if self.style == "messy":
                return "Sure! Here is the JSON you asked for:\n```json\n" + _json.dumps(payload) + "\n```\nLet me know if you need anything else."
            return _json.dumps(payload)
        if "summar" in low:
            words = text.strip().split()
            return " ".join(words[:12]) + ("…" if len(words) > 12 else "")
        if self.style == "messy":
            return f"  The sentiment is: {label.upper()}.  "
        return label


# Realistic messy outputs collected from (pretend) model runs, for parsing practice.
MESSY_OUTPUTS = [
    '{"sentiment": "positive", "confidence": 0.93}',
    'Here you go:\n```json\n{"sentiment": "negative", "confidence": 0.81}\n```',
    "Sentiment: NEUTRAL",
    '{"sentiment": "positive", "confidence": "high"}',
    "I'm not sure, the text is ambiguous.",
    '```\n{"sentiment": "negative", "confidence": 0.7}\n```\nHope that helps!',
    '{"sentiment": "positive" "confidence": 0.9}',
]

# A small labelled evaluation set: text, expected label, and what a model answered.
EVAL_SET = [
    {"text": "I love this keyboard, it works perfectly", "expected": "positive", "model": "positive"},
    {"text": "Terrible battery life, I want a refund", "expected": "negative", "model": "negative"},
    {"text": "It arrived on Tuesday", "expected": "neutral", "model": "positive"},
    {"text": "Great screen but awful speakers", "expected": "neutral", "model": "negative"},
    {"text": "Fantastic support team, very happy", "expected": "positive", "model": "positive"},
    {"text": "The app is slow and keeps crashing", "expected": "negative", "model": "negative"},
    {"text": "Box was blue", "expected": "neutral", "model": "neutral"},
    {"text": "Worst purchase this year", "expected": "negative", "model": "neutral"},
]

REVIEWS = [
    "I love this app, the lessons are great",
    "Terrible update, everything is slow now",
    "It is fine I guess",
    "Amazing support, fixed my problem fast",
    "The worst checkout flow I have used",
    "Works as described",
]
