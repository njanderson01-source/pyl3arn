/**
 * AI Terms: glossary browse/search/detail, Ask Grok on a term, flashcard practice with spaced repetition,
 * persistence (reload + backup/restore) and accessibility. Runs locally (all profiles) and against a deployed
 * site with BASE_URL (it only touches this test browser's own storage).
 */
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { glossary, getTerm } from "../../content/glossary/index";
import { waitSaved, isRemote } from "./helpers";

const byName = new Map(glossary.map((t) => [t.term, t]));
const evalCount = glossary.filter((t) => t.category === "evaluation").length;

async function openTermsFromNav(page: Page) {
  await page.goto("/dashboard");
  // Desktop: "AI Terms" in the top nav. Phones: "Terms" in the bottom nav.
  const link = page.locator('nav[aria-label="Main"] a[href="/terms"]').filter({ visible: true }).first();
  await expect(link).toBeVisible();
  await link.click();
  await page.waitForURL("**/terms");
  await expect(page.getByRole("heading", { level: 1, name: "AI Terms" })).toBeVisible();
  await expect(link).toHaveAttribute("aria-current", "page");
}

async function stats(page: Page) {
  const n = async (id: string) => Number(await page.getByTestId(id).innerText());
  return { due: await n("stat-due"), learning: await n("stat-learning"), learned: await n("stat-learned") };
}

/** Answers the current card: checks the answer is hidden, reveals it, checks it matches the term, grades it. */
async function answerCard(page: Page, grade: "got" | "not") {
  const name = (await page.getByTestId("fc-term").innerText()).trim();
  const term = byName.get(name);
  expect(term, `unknown card "${name}"`).toBeDefined();
  await expect(page.getByTestId("fc-answer")).toHaveCount(0);
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("fc-answer")).toContainText(term!.definition);
  await page.getByTestId(grade === "got" ? "grade-got" : "grade-not").click();
  return term!.id;
}

async function scan(page: Page, label: string) {
  // Let the page settle (theme applied after load, 0.22 s colour transitions) before measuring contrast.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
}

test("AI Terms: nav entry, browse, search, category filter, detail (KV cache), related links", async ({ page }) => {
  await openTermsFromNav(page);
  await expect(page.getByTestId("term-count")).toHaveText(`All ${glossary.length} terms`);
  await expect(page.getByTestId("term-list").locator("li")).toHaveCount(glossary.length);

  const search = page.getByTestId("term-search");
  await search.fill("kv cache");
  await expect(page.getByTestId("term-list").locator("li").first()).toContainText("KV cache");
  await search.fill("top p");
  await expect(page.getByTestId("term-list").locator("li").first()).toContainText("Top-p");
  await search.fill("zzqqxx");
  await expect(page.getByTestId("term-empty")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");

  await page.getByTestId("cat-evaluation").click();
  await expect(page.getByTestId("cat-evaluation")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("term-list").locator("li")).toHaveCount(evalCount);
  await expect(page.getByTestId("term-count")).toContainText("Evaluation and safety");
  await page.getByTestId("cat-all").click();

  await search.fill("KV-cache");
  await page.getByTestId("term-kv-cache").click();
  await page.waitForURL("**/terms/kv-cache");
  const kv = getTerm("kv-cache")!;
  await expect(page.getByTestId("term-title")).toHaveText("KV cache");
  await expect(page.getByTestId("term-definition")).toHaveText(kv.definition);
  await expect(page.getByTestId("term-example")).toHaveText(kv.example);
  await expect(page.getByTestId("term-why")).toHaveText(kv.whyEval);
  await expect(page.getByTestId("term-related").getByRole("link")).toHaveCount(kv.related.length);
  await expect(page.getByTestId("term-practice-status")).toContainText("Not practised yet");
  await expect(page.getByTestId("ask-grok-btn")).toBeVisible();

  // Related term → its own card; code examples render as a keyboard-scrollable block.
  await page.getByTestId("term-related").getByRole("link", { name: "Attention" }).click();
  await page.waitForURL("**/terms/attention");
  await expect(page.getByTestId("term-title")).toHaveText("Attention");
  await page.goto("/terms/parse");
  await expect(page.getByTestId("term-code")).toContainText("json.loads");
  await expect(page.getByTestId("term-code")).toHaveAttribute("tabindex", "0");

  // Back to the list keeps the search (same tab session).
  await page.getByTestId("back-to-terms").click();
  await expect(page.getByTestId("term-search")).toHaveValue("KV-cache");

  // Unknown term → the app's not-found page (like unknown lessons and projects).
  await page.goto("/terms/not-a-real-term");
  await expect(page.getByText("That page doesn't exist.")).toBeVisible();

  // Markdown export of the whole glossary.
  const md = await page.request.get("/ai-terms.md");
  expect(md.status()).toBe(200);
  expect(md.headers()["content-type"]).toContain("text/markdown");
  const text = await md.text();
  expect(text).toContain("### KV cache");
  expect(text.match(/^### /gm)?.length).toBe(glossary.length);
});

test("AI Terms: Ask Grok on a term opens grok.com with a prefilled question and copies it", async ({ page, context }, info) => {
  test.skip(!["desktop", "s25fe"].includes(info.project.name), "desktop + S25 FE");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.addInitScript(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url?: string | URL) => { (window as unknown as { __opened: string[] }).__opened.push(String(url)); return null; }) as typeof window.open;
  });
  await page.goto("/terms/top-p");
  await page.getByTestId("ask-grok-btn").click();
  await expect(page.getByTestId("ask-grok-status")).toContainText(/Prompt copied|Couldn't copy automatically/);
  const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  expect(opened).toHaveLength(1);
  expect(opened[0].startsWith("https://grok.com/?q=")).toBe(true);
  expect(opened[0].length).toBeLessThanOrEqual(4000);
  const q = decodeURIComponent(opened[0].split("?q=")[1]);
  expect(q).toContain('"Top-p"');
  expect(q).toContain(getTerm("top-p")!.definition);
  expect(q).toMatch(/wrong, outdated or oversimplified/);
  expect(q).not.toMatch(/Socratic Python tutor/); // the term prompt, not the lesson prompt
  for (const secret of ["Bearer", "e2e-stub-key", "e2e-kimi-stub"]) expect(q).not.toContain(secret);
});

test("AI Terms practice: 10 cards, reveal, Got it / Not yet, second look, saved after reload", async ({ page }) => {
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 0, learning: 0, learned: 0 });
  await expect(page.getByTestId("stat-new")).toContainText(`${glossary.length} of ${glossary.length} terms not started`);
  await page.getByTestId("start-practice").click();
  await page.waitForURL("**/terms/practice");

  const missed: string[] = [];
  const seen: string[] = [];
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByTestId("practice-progress")).toHaveText(new RegExp(`^Card ${i} of 1\\d$`));
    const id = await answerCard(page, i <= 3 ? "not" : "got");
    seen.push(id);
    if (i <= 3) missed.push(id);
  }
  expect(new Set(seen).size).toBe(10);
  // The 3 missed cards come back once, at the end.
  for (let i = 11; i <= 13; i++) {
    await expect(page.getByTestId("practice-progress")).toHaveText(`Card ${i} of 13`);
    await expect(page.getByTestId("flashcard")).toContainText("second look");
    const id = await answerCard(page, "got");
    expect(missed).toContain(id);
  }
  await expect(page.getByTestId("practice-done")).toBeVisible();
  await expect(page.getByTestId("practice-summary")).toHaveText("You answered 13 cards: 10 “Got it”, 3 “Not yet”.");
  await expect(page.getByTestId("practice-after")).toHaveText(`Now: 0 due today · 10 learning · 0 learned · ${glossary.length - 10} not started.`);
  await waitSaved(page);

  await page.reload();
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 0, learning: 10, learned: 0 });
  await expect(page.getByTestId("stat-new")).toContainText(`${glossary.length - 10} of ${glossary.length}`);
  await expect(page.getByTestId(`term-${seen[5]}`)).toContainText("Learning");
  await page.goto(`/terms/${seen[5]}`);
  await expect(page.getByTestId("term-practice-status")).toContainText(/Learning\. Next practice /);

  // A second session: answers are saved one by one, even if the session is abandoned mid-way.
  await page.goto("/terms/practice");
  const next1 = await answerCard(page, "not");
  const next2 = await answerCard(page, "not");
  expect(seen).not.toContain(next1);
  expect(seen).not.toContain(next2);
  await waitSaved(page);
  await page.reload();
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 2, learning: 12, learned: 0 });
  await expect(page.getByTestId("start-practice")).toContainText("Practise now");
});

test("AI Terms practice: cards come back the next day, and a second day's 'Got it' makes them learned", async ({ page }) => {
  const day1 = new Date(); day1.setHours(20, 0, 0, 0);
  await page.clock.setFixedTime(day1);
  await page.goto("/terms/practice");
  const first: string[] = [];
  for (let i = 0; i < 10; i++) first.push(await answerCard(page, "got"));
  await expect(page.getByTestId("practice-done")).toBeVisible();
  await waitSaved(page);
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 0, learning: 10, learned: 0 });

  const day2 = new Date(day1); day2.setDate(day2.getDate() + 1); day2.setHours(9, 0, 0, 0);
  await page.clock.setFixedTime(day2);
  await page.reload();
  expect(await stats(page)).toEqual({ due: 10, learning: 10, learned: 0 });
  await expect(page.getByTestId("start-practice")).toHaveText("Practise now: 10 cards");
  await page.getByTestId("start-practice").click();
  for (let i = 0; i < 10; i++) expect(first).toContain(await answerCard(page, "got"));
  await waitSaved(page);
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 0, learning: 0, learned: 10 });
});

test("AI Terms practice is included in backup/restore and cleared by reset", async ({ page }) => {
  await page.goto("/terms/practice");
  const ids = [await answerCard(page, "got"), await answerCard(page, "got"), await answerCard(page, "not")];
  await waitSaved(page);
  await page.goto("/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-download").click()]);
  const file = await download.path();
  const backup = JSON.parse(readFileSync(file, "utf8"));
  expect(Object.keys(backup.state.terms).sort()).toEqual([...ids].sort());
  expect(backup.state.terms[ids[0]]).toMatchObject({ box: 1, reviews: 1, lapses: 0 });
  expect(backup.state.terms[ids[2]]).toMatchObject({ box: 0, reviews: 1, lapses: 1 });

  await page.getByTestId("reset-confirm").fill("RESET");
  await page.getByTestId("reset").click();
  await expect(page.getByText("Progress reset.")).toBeVisible();
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 0, learning: 0, learned: 0 });

  await page.goto("/settings");
  await page.getByTestId("backup-file").setInputFiles(file);
  await expect(page.getByTestId("restore-confirm")).toContainText("3 AI terms practised");
  await page.getByTestId("restore-yes").click();
  await expect(page.getByText(/Backup restored/)).toBeVisible();
  await page.goto("/terms");
  expect(await stats(page)).toEqual({ due: 1, learning: 3, learned: 0 });
  await page.reload();
  expect(await stats(page)).toEqual({ due: 1, learning: 3, learned: 0 });
});

test("AI Terms: no serious/critical axe violations (list, detail, practice card, revealed, finished; light + dark)", async ({ page }, info) => {
  test.skip(isRemote && info.project.name !== "s25fe" && info.project.name !== "desktop", "live: desktop + S25 FE");
  test.setTimeout(180_000);
  for (const scheme of ["dark", "light"] as const) {
    await page.goto("/settings");
    await page.getByTestId("theme").selectOption(scheme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    await waitSaved(page);
    await page.goto("/terms");
    await expect(page.getByTestId("term-list")).toBeVisible();
    await scan(page, `${scheme} /terms`);
    await page.getByTestId("cat-prompting").click();
    await expect(page.getByTestId("cat-prompting")).toHaveAttribute("aria-pressed", "true");
    await scan(page, `${scheme} /terms filtered`);
    await page.getByTestId("cat-all").click();
    await page.goto("/terms/kv-cache");
    await expect(page.getByTestId("term-detail")).toBeVisible();
    await scan(page, `${scheme} /terms/kv-cache`);
    await page.goto("/terms/regex");
    await scan(page, `${scheme} /terms/regex (code)`);
    await page.goto("/terms/practice");
    await expect(page.getByTestId("reveal")).toBeVisible();
    await scan(page, `${scheme} practice card`);
    await page.getByTestId("reveal").click();
    await scan(page, `${scheme} practice revealed`);
  }
  // Keyboard only: reveal and grade without a mouse.
  await page.goto("/terms/practice");
  await page.getByTestId("reveal").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("fc-answer")).toBeVisible();
  await page.getByTestId("grade-got").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("practice-progress")).toHaveText(/^Card 2 of /);
});

test("capture AI Terms screenshots at 412×915 (S25 FE)", async ({ page }, info) => {
  test.skip(info.project.name !== "s25fe" || !process.env.SCREENSHOTS, "screenshots only on demand");
  const out = process.env.AI_TERMS_SCREENSHOT_DIR ?? resolve(__dirname, "..", "..", "..", "screenshots", "ai-terms");
  mkdirSync(out, { recursive: true });
  const shot = async (name: string) => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800); // entrance animation + colour transitions
    await page.screenshot({ path: `${out}/${name}.png` });
  };
  await page.goto("/terms");
  await expect(page.getByTestId("term-list")).toBeVisible();
  await shot("01-list");
  await page.goto("/terms/kv-cache");
  await expect(page.getByTestId("term-detail")).toBeVisible();
  await shot("02-detail-kv-cache");
  await page.screenshot({ path: `${out}/02b-detail-kv-cache-full.png`, fullPage: true });
  await page.goto("/terms/practice");
  await expect(page.getByTestId("reveal")).toBeVisible();
  await shot("03-practice-card");
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("fc-answer")).toBeVisible();
  await shot("04-practice-revealed");
});
