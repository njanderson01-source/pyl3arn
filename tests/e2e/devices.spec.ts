import { test, expect } from "@playwright/test";
import { onboardFast, gotoStep, setCode } from "./helpers";

test("phone keyboard: with the editor focused and the viewport shrunk, Run and the caret stay visible", async ({ page }, info) => {
  test.skip(!["pixel7", "s25fe"].includes(info.project.name), "phones only");
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, Array.from({ length: 14 }, (_, i) => `print(${i})`).join("\n") + "\n");
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+End");
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 500 }); // on-screen keyboard open (interactive-widget=resizes-content)
  await expect(page.locator("html")).toHaveAttribute("data-kb", "open");
  const inView = async (sel: string) => page.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight;
  });
  await expect.poll(() => inView("[data-testid=run]")).toBe(true);
  await expect.poll(() => inView(".cm-cursor-primary, .cm-cursor")).toBe(true);
  await expect(page.locator(".bottomnav")).toBeHidden();
  // Typing still works while the "keyboard" is open.
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("x = 'typed'");
  await expect(page.locator(".cm-line", { hasText: "typed" }).first()).toBeVisible();
  await expect.poll(() => inView(".cm-cursor-primary, .cm-cursor")).toBe(true);
});

test("Yoga C930 (1280×720 touch): the code lab shows editor and output side by side and works by tap", async ({ page }, info) => {
  test.skip(info.project.name !== "yoga", "Yoga only");
  await onboardFast(page);
  await page.goto("/lab");
  const code = await page.locator(".lab-code").first().boundingBox();
  const side = await page.locator(".lab-side").first().boundingBox();
  expect(code && side).toBeTruthy();
  expect(side!.x).toBeGreaterThan(code!.x + code!.width - 2); // side by side
  expect(code!.width).toBeGreaterThan(400);
  await setCode(page, 'print("tapped")\n');
  await page.getByTestId("run").first().tap();
  await expect(page.getByTestId("output")).toContainText("tapped", { timeout: 90_000 });
  // Touch screens get the extra-keys bar (Tab, brackets…) even at laptop width.
  await expect(page.locator(".extra-keys").first()).toBeVisible();
});

test("installable: manifest with PNG icons is linked and served", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  const m = await (await request.get(href!)).json();
  expect(m).toMatchObject({ name: "Python for AI Tutor", display: "standalone", start_url: "/dashboard" });
  for (const size of ["192x192", "512x512"]) {
    const icon = m.icons.find((i: { sizes: string }) => i.sizes === size);
    const r = await request.get(icon.src);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("image/png");
  }
});

test("backup is easy to find: explained in onboarding and reachable from the nav", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("start").click();
  await expect(page.locator("main")).toContainText(/backup/i);
  await onboardFast(page);
  await page.getByRole("link", { name: /Settings/ }).first().click();
  await expect(page.getByTestId("backup-download")).toBeVisible();
  await expect(page.locator("#backup")).toContainText(/phone and laptop keep separate progress/);
});
