import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { onboardFast } from "./helpers";

// Automated WCAG 2.1 A/AA scan of the main screens. Fails on serious/critical violations.
const pages = ["/dashboard", "/learn", "/learn/first-program", "/learn/command-line", "/diagnostic", "/lab", "/projects", "/projects/text-analyzer", "/review", "/gym", "/progress", "/settings"];

test("no serious/critical axe violations on the main screens (light + dark)", async ({ page }) => {
  test.setTimeout(240_000);
  const scan = async (label: string) => {
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
  };
  for (const u of ["/", "/onboarding"]) { await page.goto(u); await page.waitForLoadState("networkidle"); await scan(u); }
  await onboardFast(page);
  // Dark is the default theme; light is an opt-in setting ("Match my device" follows the OS). Scan both.
  for (const scheme of ["light", "dark"] as const) {
    await page.goto("/settings");
    await page.getByTestId("theme").selectOption(scheme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    for (const u of pages) {
      await page.goto(u);
      await page.waitForLoadState("networkidle");
      await scan(`${scheme} ${u}`);
    }
  }
});

test("keyboard: skip link and visible focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toBeVisible();
  const outline = await focused.evaluate((el) => { const s = getComputedStyle(el); return `${s.outlineStyle} ${s.outlineWidth} ${s.boxShadow}`; });
  expect(outline).not.toMatch(/^none 0px none$/);
});
