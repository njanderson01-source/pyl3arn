import { test, expect } from "@playwright/test";
import { setCode, runAndWait } from "./helpers";

const uid = () => `u${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

test("account: signup, autosave, logout, login restores code and settings", async ({ page }) => {
  const username = uid();
  await page.goto("/signup");
  await page.getByLabel("Username").fill(username);
  await page.locator("input[name=password]").fill("correct horse 42");
  await page.getByLabel("Confirm password").fill("correct horse 42");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding");

  await page.goto("/lab");
  const marker = `# marker ${username}`;
  await setCode(page, `${marker}\nprint("saved")\n`);
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });

  await page.goto("/settings");
  await page.getByTestId("theme").selectOption("dark");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByTestId("logout").click();
  await page.waitForURL((u) => u.pathname === "/");

  await page.goto("/dashboard");
  await page.waitForURL("**/login");
  await page.getByLabel("Username or email").fill(username);
  await page.getByLabel("Password").fill("wrong password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("form .error-text")).toContainText("incorrect");
  await page.getByLabel("Password").fill("correct horse 42");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(dashboard|onboarding)/);
  await page.goto("/lab");
  await expect(page.locator(".cm-content").first()).toContainText(marker);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("guest can claim the account and keep progress", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("guest").click();
  await page.waitForURL("**/onboarding");
  await page.goto("/lab");
  await setCode(page, "# guest work\nprint(1)\n");
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
  await page.goto("/settings");
  const name = uid();
  await page.getByLabel("Username").fill(name);
  await page.getByLabel("Password", { exact: true }).fill("guest-pass-123");
  await page.getByLabel("Confirm password").fill("guest-pass-123");
  await page.getByRole("button", { name: "Save my progress" }).click();
  await expect(page.getByText(`Signed in as ${name}`)).toBeVisible();
  await page.goto("/lab");
  await expect(page.locator(".cm-content").first()).toContainText("# guest work");
});

test("reset progress requires typed confirmation", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("guest").click();
  await page.waitForURL("**/onboarding");
  await page.goto("/lab");
  await setCode(page, "# will be reset\n");
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
  await page.goto("/settings");
  await expect(page.getByTestId("reset")).toBeDisabled();
  await page.getByTestId("reset-confirm").fill("RESET");
  await page.getByTestId("reset").click();
  await expect(page.getByText("Progress reset.")).toBeVisible();
  await page.goto("/lab");
  await runAndWait(page);
  await expect(page.locator(".cm-content").first()).not.toContainText("# will be reset");
});
