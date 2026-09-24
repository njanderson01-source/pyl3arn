import { test, expect } from "@playwright/test";
import { onboardFast, setCode, runAndWait } from "./helpers";

test.beforeEach(async ({ page }) => {
  await onboardFast(page);
  await page.goto("/lab");
});

test("runtime errors show type, line and a friendly explanation", async ({ page }) => {
  await setCode(page, 'print("before")\nprint(undefined_name)\n');
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("before");
  const box = page.getByTestId("error-box");
  await expect(box).toContainText("NameError");
  await expect(box).toContainText("line 2");
  await expect(box).toContainText("Unknown name");
});

test("syntax errors are reported without running", async ({ page }) => {
  await setCode(page, 'print("unclosed)\n');
  await runAndWait(page);
  await expect(page.getByTestId("error-box")).toContainText("SyntaxError");
});

test("input() reads from the Input box", async ({ page }) => {
  await setCode(page, 'name = input("Name? ")\nage = int(input("Age? "))\nprint(f"Hi {name}, next year you will be {age + 1}")\n');
  await page.getByTestId("stdin").fill("Ada\n36");
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("Hi Ada, next year you will be 37");
});

test("Stop terminates an infinite loop and the runner recovers", async ({ page }) => {
  await setCode(page, 'print("start", flush=True)\nwhile True:\n    pass\n');
  await expect(page.getByTestId("run")).toBeEnabled({ timeout: 90_000 });
  await page.getByTestId("run").click();
  await expect(page.getByTestId("stop")).toBeEnabled();
  await page.waitForTimeout(1500);
  await page.getByTestId("stop").click();
  await expect(page.getByTestId("error-box")).toContainText("Stopped");
  await setCode(page, 'print("recovered")\n');
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("recovered");
});

test("runaway programs time out automatically", async ({ page }) => {
  test.slow();
  await setCode(page, "n = 0\nwhile n >= 0:\n    n += 1\n");
  await expect(page.getByTestId("run")).toBeEnabled({ timeout: 90_000 });
  await page.getByTestId("run").click();
  await expect(page.getByTestId("error-box")).toContainText("Timeout", { timeout: 30_000 });
  await expect(page.getByTestId("error-box")).toContainText("more than 10 seconds");
});

test("huge output is capped", async ({ page }) => {
  await setCode(page, "for i in range(1000000):\n    print(i)\n");
  await runAndWait(page);
  await expect(page.getByTestId("error-box")).toContainText("OutputLimitExceeded");
});

test("files persist within a run but each run starts fresh", async ({ page }) => {
  await setCode(page, 'import os\nprint("exists before:", os.path.exists("notes.txt"))\nwith open("notes.txt", "w") as f:\n    f.write("hi")\nprint(open("notes.txt").read())\n');
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("exists before: False");
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("exists before: False");
});
