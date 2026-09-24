import { md, py, type Project } from "../schema";

const ORDERS = JSON.stringify([
  { id: "o1", customer: "ada", items: [{ sku: "kb", qty: 1, price: 49.99 }, { sku: "mouse", qty: 2, price: 15.5 }] },
  { id: "o2", customer: "alan", items: [{ sku: "monitor", qty: 1, price: 199.0 }] },
  { id: "o3", customer: "ada", items: [{ sku: "cable", qty: 3, price: 4.0 }] },
  { customer: "ghost", items: [{ sku: "kb", qty: 1, price: 49.99 }] },
  { id: "o5", customer: "grace", items: [] },
  { id: "o6", customer: "grace", items: [{ sku: "stand", qty: 1, price: 30.0 }] },
], null, 2);

const M1_SKIP = py`
import json

def is_valid(order):
    return isinstance(order, dict) and "id" in order and "customer" in order and isinstance(order.get("items"), list) and len(order["items"]) > 0

def load_orders(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return [o for o in data if is_valid(o)]
`;
const M1_RAISE = py`
import json

def is_valid(order):
    return isinstance(order, dict) and "id" in order and "customer" in order and isinstance(order.get("items"), list) and len(order["items"]) > 0

def load_orders(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    for i, o in enumerate(data):
        if not is_valid(o):
            raise ValueError(f"invalid order at index {i}")
    return data
`;
const M2 = py`

def order_total(order):
    return round(sum(item["qty"] * item["price"] for item in order["items"]), 2)

def totals_by_customer(orders):
    totals = {}
    for o in orders:
        totals[o["customer"]] = round(totals.get(o["customer"], 0) + order_total(o), 2)
    return totals
`;
const M3 = py`

def write_summary(orders, out_path):
    totals = totals_by_customer(orders)
    top = None
    for customer in sorted(totals):
        if top is None or totals[customer] > totals[top]:
            top = customer
    summary = {
        "order_count": len(orders),
        "revenue": round(sum(totals.values()), 2),
        "customers": totals,
        "top_customer": top,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, sort_keys=True)
    return summary
`;

export const jsonProcessor: Project = {
  id: "json-processor",
  order: 3,
  title: "JSON Order Processor",
  summary: "Load messy JSON orders, validate them, compute totals and write a summary file.",
  brief: md`
    Real JSON exports contain broken records. You'll load an orders file, decide how strict to be with invalid
    records, compute per-customer revenue, and write a clean summary JSON for another system (or a model) to use.
  `,
  concepts: ["json", "dicts", "exceptions", "files-paths"],
  prerequisites: ["json"],
  milestones: [
    {
      id: "jp-m1",
      title: "Load and validate",
      instructions: md`
        Write \`is_valid(order)\` (a dict with \`id\`, \`customer\`, and a **non-empty** \`items\` list) and
        \`load_orders(path)\` that reads the JSON list from \`orders.json\`.

        **Decision:** what should \`load_orders\` do with invalid records?
      `,
      starter: py`
import json

def is_valid(order):
    pass

def load_orders(path):
    pass
`,
      files: { "orders.json": ORDERS },
      decision: {
        id: "invalid",
        question: "How should load_orders handle invalid records?",
        options: [
          { id: "skip", label: "Skip them and keep going", tradeoff: "The pipeline keeps running, but problems can go unnoticed unless you report them." },
          { id: "raise", label: "Stop with a ValueError", tradeoff: "Bad data is caught immediately, but one broken record blocks everything." },
        ],
      },
      tests: [
        { id: "valid", name: "is_valid checks required fields", code: py`
check(call("is_valid", {"id": "x", "customer": "c", "items": [{"sku": "a", "qty": 1, "price": 1}]}) is True)
check_equal([call("is_valid", {"customer": "c", "items": [1]}), call("is_valid", {"id": "x", "customer": "c", "items": []}), call("is_valid", "nope")], [False, False, False])
` },
        { id: "load", name: "load_orders follows your decision", code: py`
fn = get_function("load_orders")
if decisions.get("invalid") == "raise":
    try:
        fn("orders.json")
    except ValueError:
        pass
    else:
        check(False, "You chose to raise ValueError for invalid records.")
    import json
    with open("clean.json", "w", encoding="utf-8") as f:
        json.dump([{"id": "a", "customer": "c", "items": [{"sku": "s", "qty": 1, "price": 2}]}], f)
    check_equal(len(fn("clean.json")), 1)
else:
    check_equal([o["id"] for o in fn("orders.json")], ["o1", "o2", "o3", "o6"])
` },
      ],
      hints: [
        "is_valid returns one boolean built from several checks. load_orders uses json.load and then applies your policy.",
        "isinstance(order, dict), \"id\" in order, isinstance(order.get(\"items\"), list) and len(...) > 0.",
        "Skip: return [o for o in data if is_valid(o)]. Raise: loop with enumerate and raise ValueError(f\"invalid order at index {i}\").",
      ],
      solution: { code: M1_SKIP, explanation: "A single is_valid function defines what 'valid' means; load_orders applies the skip policy with a filter." },
      altSolutions: { raise: { code: M1_RAISE, explanation: "The strict policy raises on the first invalid record, including its position." } },
    },
    {
      id: "jp-m2",
      title: "Compute totals",
      instructions: md`
        Add \`order_total(order)\` (sum of qty × price, rounded to 2 decimals) and \`totals_by_customer(orders)\`
        returning customer → total spend (rounded to 2 decimals).
      `,
      starter: py`

def order_total(order):
    pass

def totals_by_customer(orders):
    pass
`,
      files: { "orders.json": ORDERS },
      tests: [
        { id: "total", name: "order_total", code: py`check_equal(call("order_total", {"items": [{"sku": "a", "qty": 2, "price": 15.5}, {"sku": "b", "qty": 1, "price": 49.99}]}), 80.99)` },
        { id: "by-customer", name: "totals_by_customer", code: py`
orders = [
    {"id": "1", "customer": "ada", "items": [{"sku": "a", "qty": 1, "price": 10.0}]},
    {"id": "2", "customer": "alan", "items": [{"sku": "b", "qty": 2, "price": 2.5}]},
    {"id": "3", "customer": "ada", "items": [{"sku": "c", "qty": 3, "price": 0.1}]},
]
check_equal(call("totals_by_customer", orders), {"ada": 10.3, "alan": 5.0})
` },
      ],
      hints: [
        "order_total loops over items; totals_by_customer is the dict-accumulator pattern using order_total.",
        "sum(item[\"qty\"] * item[\"price\"] for item in order[\"items\"]) then round(..., 2).",
        "totals[o[\"customer\"]] = round(totals.get(o[\"customer\"], 0) + order_total(o), 2)",
      ],
      solution: { code: M1_SKIP + M2, explanation: "Rounding at each step keeps money values tidy (in real finance code you'd use the decimal module)." },
    },
    {
      id: "jp-m3",
      title: "Write the summary",
      instructions: md`
        Add \`write_summary(orders, out_path)\` that writes and returns a dict with \`order_count\`, \`revenue\`
        (total, 2 decimals), \`customers\` (the totals dict) and \`top_customer\` (highest total; alphabetical on
        ties). Write it as JSON to \`out_path\`.
      `,
      starter: py`

def write_summary(orders, out_path):
    pass
`,
      files: { "orders.json": ORDERS },
      tests: [
        { id: "summary", name: "Summary for the valid orders", code: py`
import json
with open("orders.json", encoding="utf-8") as f:
    orders = [o for o in json.load(f) if o.get("id") and o.get("items")]
s = call("write_summary", orders, "summary.json")
check_equal((s["order_count"], s["revenue"], s["top_customer"]), (4, 321.99, "alan"))
check_equal(s["customers"], {"ada": 92.99, "alan": 199.0, "grace": 30.0})
` },
        { id: "file", name: "Writes valid JSON to out_path", code: py`
import json
call("write_summary", [{"id": "1", "customer": "z", "items": [{"sku": "a", "qty": 1, "price": 1.0}]}], "s2.json")
check_equal(json.loads(read_file("s2.json"))["top_customer"], "z")
` },
      ],
      hints: [
        "Reuse totals_by_customer, then find the max and build the dict. json.dump writes it.",
        "Loop over sorted(totals) and keep the customer with the strictly highest total so ties go alphabetically.",
        "with open(out_path, \"w\", encoding=\"utf-8\") as f: json.dump(summary, f, indent=2)",
      ],
      solution: { code: M1_SKIP + M2 + M3, explanation: "The summary is built from earlier functions and written with json.dump so other tools can read it." },
    },
  ],
  reflection: "Which invalid-record policy would you use for a nightly billing job? For a quick data exploration?",
};
