import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const bakery = "Need a simple site for my bakery with a menu page and contact form. I’ll send the photos. ASAP please!";
const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const start = async (page: Page, text = bakery) => {
  await page.goto("/");
  await page.getByLabel("Client’s request").fill(text);
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("confirmed");
};
const noAxeProblems = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("paste, review, edit and copy", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await noAxeProblems(page);
  await noSidewaysScroll(page);
  await page.screenshot({ path: `test-results/${info.project.name}-1-start.png`, fullPage: true });

  await start(page);
  await expect(page.getByText("“menu page”")).toBeVisible();
  await noAxeProblems(page);
  await noSidewaysScroll(page);
  await page.screenshot({ path: `test-results/${info.project.name}-2-brief.png`, fullPage: true });

  // Settle the deadline by hand: it must be marked as ours, not the client's.
  const deadline = page.locator("li", { has: page.getByLabel("Status of Deadline") });
  await deadline.getByRole("combobox").selectOption("confirmed");
  await expect(deadline.getByLabel("Wording")).toBeFocused();
  await page.keyboard.type(": 5 March");
  await expect(page.getByText("Confirmed by you, not by these words alone.")).toBeVisible();
  await expect(page.locator("span.mark", { hasText: "ASAP" })).toHaveClass(/mark-unclear/);
  await page.getByRole("button", { name: "Copy brief" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const brief = await clip(page);
  expect(brief).toContain("- Deadline: 5 March (confirmed by us; client wrote: “ASAP”)");
  expect(brief).toContain("- Budget: to be confirmed");

  // Remove and undo.
  await page.getByRole("button", { name: "Remove Contact form" }).click();
  await expect(page.getByLabel("Status of Contact form")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Status of Contact form")).toHaveCount(1);

  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("checkbox", { name: "Menu page" }).check();
  await page.getByRole("button", { name: "Copy checklist" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clip(page)).toContain("[x] Menu page");
  await noAxeProblems(page);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel(/^Question \d/)).not.toHaveCount(0);
  await expect(page.getByText(/What date do you need/)).toHaveCount(0);
  await page.getByLabel("Question 1", { exact: true }).fill("My own wording?");
  await page.getByRole("button", { name: "Copy questions" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clip(page)).toContain("1. My own wording?");
  await noAxeProblems(page);
  await page.screenshot({ path: `test-results/${info.project.name}-3-questions.png`, fullPage: true });

  // The draft survives a reload.
  await page.reload();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel("Question 1", { exact: true })).toHaveValue("My own wording?");
  expect(errors).toEqual([]);
});

test("a highlight leads to its row, by mouse and keyboard", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("button", { name: /menu page\. Confirmed/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: "Brief" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("li.bg-wash")).toContainText("“menu page”");
});

test("short input gets a helpful message", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Paste the client’s message first");
  await expect(page.getByLabel("Client’s request")).toBeFocused();
});

test("works with no connection to the server", async ({ page }) => {
  await page.route("**/api/**", (r) => r.abort());
  await start(page);
  await expect(page.getByText("“contact form”")).toBeVisible();
});

test("pasted code is shown as text", async ({ page }) => {
  await start(page, '<img src=x onerror="window.hacked=1"> Need a landing page with a blog');
  await expect(page.getByText('<img src=x onerror="window.hacked=1">')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
});

test("a long message with bullets stays readable", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Yoga studio, long message" }).click();
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.getByText("“Instructor profiles”")).toBeVisible();
  await noSidewaysScroll(page);
  await noAxeProblems(page);
  await page.screenshot({ path: `test-results/${info.project.name}-4-long.png`, fullPage: true });
});
