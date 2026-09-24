import { md, py, type Project } from "../schema";

const FILES = {
  "inbox/report.pdf": "pdf", "inbox/photo.JPG": "jpg", "inbox/notes.txt": "txt", "inbox/data.csv": "csv",
  "inbox/archive.zip": "zip", "inbox/todo.md": "md", "docs/notes.txt": "already here",
};

const M1 = py`
from pathlib import Path

CATEGORIES = {
    "docs": [".pdf", ".txt", ".md"],
    "images": [".jpg", ".png"],
    "data": [".csv", ".json"],
}

def categorize(filename):
    ext = Path(filename).suffix.lower()
    for category, extensions in CATEGORIES.items():
        if ext in extensions:
            return category
    return "other"
`;
const M1_LEAVE = M1.replace(`    return "other"`, `    return None`);
const M2 = py`

def plan_moves(folder):
    moves = []
    for path in sorted(Path(folder).iterdir()):
        if path.is_file():
            category = categorize(path.name)
            if category is not None:
                moves.append((path.name, f"{category}/{path.name}"))
    return moves
`;
const M3_RENAME = py`

def unique_target(target):
    if not target.exists():
        return target
    n = 1
    while True:
        candidate = target.with_name(f"{target.stem}_{n}{target.suffix}")
        if not candidate.exists():
            return candidate
        n += 1

def organize(folder, dest, dry_run=True):
    summary = {}
    for name, rel in plan_moves(folder):
        target = Path(dest) / rel
        if target.exists():
            target = unique_target(target)
        category = rel.split("/")[0]
        summary[category] = summary.get(category, 0) + 1
        if not dry_run:
            target.parent.mkdir(parents=True, exist_ok=True)
            (Path(folder) / name).rename(target)
    return summary
`;
const M3_SKIP = py`

def organize(folder, dest, dry_run=True):
    summary = {}
    for name, rel in plan_moves(folder):
        target = Path(dest) / rel
        if target.exists():
            continue
        category = rel.split("/")[0]
        summary[category] = summary.get(category, 0) + 1
        if not dry_run:
            target.parent.mkdir(parents=True, exist_ok=True)
            (Path(folder) / name).rename(target)
    return summary
`;

export const fileOrganizer: Project = {
  id: "file-organizer",
  order: 2,
  title: "File Organizer",
  summary: "Sort a messy folder into category folders, with a dry-run mode and collision handling.",
  brief: md`
    A classic automation: a downloads folder full of mixed files. You'll categorise files by extension, plan the
    moves, and then carry them out safely (dry run first!). You decide what happens to unknown file types and to
    name collisions. Everything runs in the sandbox's private folder.
  `,
  concepts: ["files-paths", "dicts", "functions", "automation"],
  prerequisites: ["files-paths"],
  milestones: [
    {
      id: "fo-m1",
      title: "Categorise by extension",
      instructions: md`
        Write \`categorize(filename)\` using a \`CATEGORIES\` dict: \`docs\` for .pdf/.txt/.md, \`images\` for
        .jpg/.png, \`data\` for .csv/.json. Extensions are case-insensitive (\`photo.JPG\` is an image).

        **Decision:** what should happen to files with an unknown extension (like \`.zip\`)?
      `,
      starter: py`
from pathlib import Path

CATEGORIES = {
    # category: [extensions]
}

def categorize(filename):
    pass
`,
      files: FILES,
      decision: {
        id: "unknown",
        question: "What should categorize return for unknown extensions?",
        options: [
          { id: "other", label: "Put them in an \"other\" folder", tradeoff: "The inbox ends up empty, but \"other\" can become a new junk drawer." },
          { id: "leave", label: "Leave them where they are (return None)", tradeoff: "Nothing unexpected gets moved, but the inbox is never fully cleaned." },
        ],
      },
      tests: [
        { id: "known", name: "Known extensions (any case)", code: py`check_equal([call("categorize", n) for n in ("a.pdf", "b.JPG", "c.csv", "d.md")], ["docs", "images", "data", "docs"])` },
        { id: "unknown", name: "Unknown extensions follow your decision", code: py`
got = call("categorize", "archive.zip")
if decisions.get("unknown") == "leave":
    check(got is None, "You chose to leave unknown files alone: return None.")
else:
    check_equal(got, "other", "You chose an 'other' category.")
` },
      ],
      hints: [
        "Get the extension, lowercase it, then find which category's list contains it.",
        "Path(filename).suffix gives '.JPG'; .lower() makes it '.jpg'. Loop over CATEGORIES.items().",
        "for category, exts in CATEGORIES.items():\n    if ext in exts: return category\nreturn \"other\"   # or None",
      ],
      solution: { code: M1, explanation: "A dict of category → extensions keeps the rules in one editable place; lowercasing the suffix makes matching case-insensitive." },
      altSolutions: { leave: { code: M1_LEAVE, explanation: "Unknown extensions return None so the caller knows to leave them." } },
    },
    {
      id: "fo-m2",
      title: "Plan the moves (dry run)",
      instructions: md`
        Add \`plan_moves(folder)\` returning a list of \`(filename, "category/filename")\` tuples for every
        **file** in \`folder\`, sorted by filename, skipping files whose category is \`None\`. Don't move anything.
      `,
      starter: py`

def plan_moves(folder):
    pass
`,
      files: FILES,
      tests: [
        { id: "plan", name: "Plans known files in sorted order", code: py`
plan = [m for m in call("plan_moves", "inbox") if not m[0].endswith(".zip")]
check_equal(plan, [("data.csv", "data/data.csv"), ("notes.txt", "docs/notes.txt"), ("photo.JPG", "images/photo.JPG"), ("report.pdf", "docs/report.pdf"), ("todo.md", "docs/todo.md")])
` },
        { id: "dry", name: "Doesn't move anything", code: py`
import os
call("plan_moves", "inbox")
check_equal(len(os.listdir("inbox")), 6, "plan_moves must not change the folder.")
` },
      ],
      hints: [
        "Loop over the folder's contents in sorted order, skipping anything that isn't a file.",
        "sorted(Path(folder).iterdir()) and path.is_file(). Build the destination with an f-string.",
        "if category is not None: moves.append((path.name, f\"{category}/{path.name}\"))",
      ],
      solution: { code: M1 + M2, explanation: "Planning separately from acting is what makes a dry run possible." },
    },
    {
      id: "fo-m3",
      title: "Organise safely",
      instructions: md`
        Add \`organize(folder, dest, dry_run=True)\` that applies the plan: move each file to \`dest/category/filename\`
        (create folders as needed) **only when \`dry_run\` is False**. Return a dict of category → number of files
        moved (or that would be moved).

        **Decision:** what if the target file already exists?
      `,
      starter: py`

def organize(folder, dest, dry_run=True):
    pass
`,
      files: FILES,
      decision: {
        id: "collision",
        question: "What should happen when a file with the same name already exists at the destination?",
        options: [
          { id: "rename", label: "Rename the new one (notes_1.txt)", tradeoff: "Nothing is lost, but you may end up with duplicates to review." },
          { id: "skip", label: "Skip it and leave it in the inbox", tradeoff: "No duplicates, but the inbox isn't fully cleaned and you must check leftovers." },
        ],
      },
      tests: [
        { id: "dry", name: "Dry run changes nothing", code: py`
import os
call("organize", "inbox", ".", dry_run=True)
check_equal(len(os.listdir("inbox")), 6, "With dry_run=True nothing should move.")
` },
        { id: "moves", name: "Moves files and handles the collision your way", code: py`
import os
summary = call("organize", "inbox", ".", dry_run=False)
check(os.path.exists("images/photo.JPG") and os.path.exists("docs/report.pdf"), "Files should be moved into category folders.")
if decisions.get("collision") == "skip":
    check(os.path.exists("inbox/notes.txt"), "You chose to skip collisions: inbox/notes.txt should stay.")
    check_equal(summary.get("docs"), 2)
else:
    check(os.path.exists("docs/notes_1.txt"), "You chose to rename: expected docs/notes_1.txt.")
    check_equal(summary.get("docs"), 3)
check_equal(read_file("docs/notes.txt"), "already here", "Never overwrite an existing file.")
` },
      ],
      hints: [
        "Reuse plan_moves. For each move, build the target Path, deal with an existing target, count it, and only touch the disk when dry_run is False.",
        "target.exists() detects collisions. target.parent.mkdir(parents=True, exist_ok=True) creates folders; Path.rename moves a file.",
        "For renaming: try target.with_name(f\"{target.stem}_{n}{target.suffix}\") with n = 1, 2, ... until it doesn't exist.",
      ],
      solution: { code: M1 + M2 + M3_RENAME, explanation: "The plan drives everything; collisions get a numbered name so no file is overwritten or lost; dry_run guards every disk change." },
      altSolutions: { skip: { code: M1 + M2 + M3_SKIP, explanation: "Collisions are skipped (and not counted), so the original stays in the inbox." } },
    },
  ],
  reflection: "Your organizer will run on a real folder one day. What extra safety checks would you add before letting it move files?",
};
