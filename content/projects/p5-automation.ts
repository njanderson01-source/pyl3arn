import { md, py, type Project } from "../schema";

const FILES = {
  "sales/north.csv": "date,product,units,price\n2026-09-01,widget,3,2.50\n2026-09-02,gadget,1,10.00\n2026-09-02,widget,oops,2.50\n",
  "sales/south.csv": "date,product,units,price\n2026-09-01,gadget,2,10.00\n2026-09-03,widget,4,2.50\n",
  "sales/notes.txt": "not a csv\n",
};

const M1 = py`
import csv

def read_sales(path):
    rows, errors = [], []
    with open(path, newline="", encoding="utf-8") as f:
        for line_no, row in enumerate(csv.DictReader(f), start=2):
            try:
                rows.append({
                    "date": row["date"],
                    "product": row["product"],
                    "units": int(row["units"]),
                    "price": float(row["price"]),
                })
            except (ValueError, KeyError, TypeError):
                errors.append(f"{path}:{line_no}")
    return rows, errors
`;
const M2 = py`

from pathlib import Path

def combine(folder):
    all_rows, all_errors = [], []
    for path in sorted(Path(folder).glob("*.csv")):
        rows, errors = read_sales(str(path))
        for r in rows:
            r["region"] = path.stem
        all_rows.extend(rows)
        all_errors.extend(errors)
    return all_rows, all_errors

def revenue_by_product(rows):
    totals = {}
    for r in rows:
        totals[r["product"]] = round(totals.get(r["product"], 0) + r["units"] * r["price"], 2)
    return totals
`;
const M3_MD = py`

def write_report(folder, out_path):
    rows, errors = combine(folder)
    totals = revenue_by_product(rows)
    lines = ["# Sales report", "", "| product | revenue |", "| --- | --- |"]
    for product in sorted(totals):
        lines.append(f"| {product} | {totals[product]:.2f} |")
    lines.append("")
    lines.append(f"Rows: {len(rows)}, skipped: {len(errors)}")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return totals
`;
const M3_CSV = py`

def write_report(folder, out_path):
    rows, errors = combine(folder)
    totals = revenue_by_product(rows)
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["product", "revenue"])
        for product in sorted(totals):
            writer.writerow([product, f"{totals[product]:.2f}"])
    return totals
`;

export const automationUtility: Project = {
  id: "automation-utility",
  order: 5,
  title: "Sales Report Automation",
  summary: "Combine a folder of messy CSV files into one report, skipping and reporting bad rows.",
  brief: md`
    Every week someone copies numbers from several spreadsheets into one report by hand. You'll automate it:
    read each CSV safely, combine them with a region column, and write a report in the format you choose.
  `,
  concepts: ["csv", "files-paths", "exceptions", "automation"],
  prerequisites: ["automation"],
  milestones: [
    {
      id: "au-m1",
      title: "Read one file safely",
      instructions: md`
        Write \`read_sales(path)\` returning \`(rows, errors)\`. Each row is a dict with \`date\`, \`product\`,
        \`units\` (int) and \`price\` (float). Rows that can't be converted go into \`errors\` as
        \`"<path>:<line number>"\` (the header is line 1).
      `,
      starter: py`
import csv

def read_sales(path):
    pass
`,
      files: FILES,
      tests: [
        { id: "rows", name: "Converts good rows", code: py`
rows, errors = call("read_sales", "sales/north.csv")
check_equal(rows[0], {"date": "2026-09-01", "product": "widget", "units": 3, "price": 2.5})
check_equal(len(rows), 2)
` },
        { id: "errors", name: "Reports bad rows with line numbers", code: py`check_equal(call("read_sales", "sales/north.csv")[1], ["sales/north.csv:4"])` },
      ],
      hints: [
        "csv.DictReader gives dicts of strings. Convert inside try/except so one bad row doesn't crash the run.",
        "enumerate(reader, start=2) gives line numbers that match the file (header = line 1).",
        "except ValueError: errors.append(f\"{path}:{line_no}\")",
      ],
      solution: { code: M1, explanation: "Converting inside try/except isolates bad rows and records where they are." },
    },
    {
      id: "au-m2",
      title: "Combine a folder",
      instructions: md`
        Add \`combine(folder)\` that reads every \`.csv\` in the folder (sorted by name), adds a \`"region"\` key
        (the file name without extension) and returns \`(all_rows, all_errors)\`. Then add
        \`revenue_by_product(rows)\` → product → total revenue (2 decimals).
      `,
      starter: py`

from pathlib import Path

def combine(folder):
    pass

def revenue_by_product(rows):
    pass
`,
      files: FILES,
      tests: [
        { id: "combine", name: "Combines only CSV files with regions", code: py`
rows, errors = call("combine", "sales")
check_equal([(r["region"], r["units"]) for r in rows], [("north", 3), ("north", 1), ("south", 2), ("south", 4)])
check_equal(len(errors), 1)
` },
        { id: "revenue", name: "revenue_by_product", code: py`check_equal(call("revenue_by_product", call("combine", "sales")[0]), {"widget": 17.5, "gadget": 30.0})` },
      ],
      hints: [
        "Path(folder).glob(\"*.csv\") finds the files; wrap it in sorted(...). path.stem is the name without extension.",
        "Call read_sales(str(path)) for each file, add r[\"region\"] = path.stem, then extend your lists.",
        "totals[r[\"product\"]] = round(totals.get(r[\"product\"], 0) + r[\"units\"] * r[\"price\"], 2)",
      ],
      solution: { code: M1 + M2, explanation: "combine reuses read_sales so each file gets the same safe parsing." },
    },
    {
      id: "au-m3",
      title: "Write the report",
      instructions: md`
        Add \`write_report(folder, out_path)\` that writes a report of revenue per product (products sorted
        alphabetically, revenue with 2 decimals) and returns the totals dict.

        **Decision:** what format should the report be?
      `,
      starter: py`

def write_report(folder, out_path):
    pass
`,
      files: FILES,
      decision: {
        id: "format",
        question: "Which report format?",
        options: [
          { id: "markdown", label: "Markdown table (for people)", tradeoff: "Easy to read and paste into docs or chat, harder for programs to parse." },
          { id: "csv", label: "CSV (for spreadsheets/programs)", tradeoff: "Easy to import and process, less pleasant to read raw." },
        ],
      },
      tests: [
        { id: "returns", name: "Returns totals", code: py`check_equal(call("write_report", "sales", "report.out"), {"widget": 17.5, "gadget": 30.0})` },
        { id: "format", name: "File matches your chosen format", code: py`
call("write_report", "sales", "report.out")
text = read_file("report.out")
if decisions.get("format") == "csv":
    import csv, io
    rows = list(csv.reader(io.StringIO(text)))
    check_equal(rows, [["product", "revenue"], ["gadget", "30.00"], ["widget", "17.50"]])
else:
    check("| gadget | 30.00 |" in text and "| widget | 17.50 |" in text, "Expected markdown rows like '| gadget | 30.00 |'.")
    check(text.index("gadget") < text.index("widget"), "Sort products alphabetically.")
` },
      ],
      hints: [
        "Call combine and revenue_by_product, then write lines in sorted product order.",
        "Format money with f\"{value:.2f}\". Markdown rows look like | gadget | 30.00 |; CSV uses csv.writer.",
        "for product in sorted(totals): lines.append(f\"| {product} | {totals[product]:.2f} |\")",
      ],
      solution: { code: M1 + M2 + M3_MD, explanation: "The report is built from tested building blocks and written in a human-friendly format." },
      altSolutions: { csv: { code: M1 + M2 + M3_CSV, explanation: "csv.writer handles quoting so the output imports cleanly." } },
    },
  ],
  reflection: "How would you schedule this to run every Monday, and who should be told about skipped rows?",
};
