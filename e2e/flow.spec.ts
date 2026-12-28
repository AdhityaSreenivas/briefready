import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const bakery = "Need a simple site for my bakery with a menu page and contact form. I’ll send the photos. ASAP please!";
const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const start = async (page: Page, text = bakery) => {
  await page.goto("/");
  await page.getByLabel("Client’s request").fill(text);
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("decisions settled");
};
const noAxeProblems = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("paste, review, settle and copy", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const shot = (n: string) => page.screenshot({ path: `test-results/${info.project.name}-${n}.png`, fullPage: info.project.name === "phone" });
  await page.goto("/");
  await noAxeProblems(page);
  await noSidewaysScroll(page);
  await shot("1-start");

  await start(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("4 of 11 decisions settled");
  await noAxeProblems(page);
  await noSidewaysScroll(page);
  await shot("2-brief");

  // Settle the deadline: it must be marked as ours, not the client's.
  await page.getByLabel("Answer for Deadline").fill("5 March");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("5 of 11 decisions settled");
  await expect(page.locator("#panel").getByText("Added by you. The client wrote")).toBeVisible();
  await expect(page.locator("span.mark", { hasText: "ASAP" })).toHaveClass(/mark-unclear/);
  await page.getByRole("button", { name: "Copy brief" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const brief = await clip(page);
  expect(brief).toMatch(/^Website for bakery \(draft\)/);
  expect(brief).toContain("- Deadline: 5 March (confirmed by us; client wrote: “ASAP”)");
  expect(brief).toContain("- Budget: to be confirmed");

  // Undo the answer, then remove a point and bring it back.
  await page.getByRole("button", { name: "Undo Deadline: 5 March" }).click();
  await expect(page.getByLabel("Answer for Deadline")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove Contact form" }).click();
  await expect(page.getByRole("button", { name: "Remove Contact form" })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Remove Contact form" })).toHaveCount(1);

  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("checkbox", { name: "Menu page" }).check();
  await page.getByRole("button", { name: "Copy checklist" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clip(page)).toContain("[x] Menu page");
  await noAxeProblems(page);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByLabel("Question 1", { exact: true }).fill("My own wording?");
  await page.getByLabel("Greeting").fill("Hello Asha!");
  await page.getByRole("button", { name: "Copy message" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clip(page)).toMatch(/^Hello Asha!\n\n1\. My own wording\?/);
  await noAxeProblems(page);
  await shot("3-questions");

  // The draft survives a reload.
  await page.reload();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel("Greeting")).toHaveValue("Hello Asha!");
  expect(errors).toEqual([]);
});

test("undecided features take one click", async ({ page }) => {
  await start(page, "Website with a contact form and maybe a blog. Live chat would be nice.");
  await page.getByRole("group", { name: "Include Blog?" }).getByRole("button", { name: "Leave it out" }).click();
  await page.getByRole("group", { name: "Include Live chat?" }).getByRole("button", { name: "Include it" }).click();
  await expect(page.locator("textarea", { hasText: "Not wanted: blog" })).toBeVisible();
  await page.getByRole("tab", { name: "Checklist" }).click();
  await expect(page.getByRole("checkbox", { name: "Live chat" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /blog/i })).toHaveCount(0);
});

test("the preview marks text while you type", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Client’s request").fill("We need a poster urgently for our college fest");
  await expect(page.getByRole("heading", { name: "Your request, marked up as you type" })).toBeVisible();
  await expect(page.locator(".mark-unclear", { hasText: "urgently" })).toBeVisible();
  await page.getByLabel("Client’s request").press("Control+Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("decisions settled");
});

test("a highlight leads to its row, by mouse and keyboard", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("button", { name: /menu page\. Confirmed/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: "Brief" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("li.bg-teal-tint")).toContainText("“menu page”");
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
  await expect(page.getByRole("button", { name: "Show in the request: “contact form”" })).toBeVisible();
});

test("pasted code is shown as text", async ({ page }) => {
  await start(page, '<img src=x onerror="window.hacked=1"> Need a landing page with a blog');
  await expect(page.getByText('<img src=x onerror="window.hacked=1">').first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
});

test("a long message with bullets stays readable", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Yoga studio, long message" }).click();
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.getByRole("button", { name: /Show in the request: “Instructor profiles”/ })).toBeVisible();
  await noSidewaysScroll(page);
  await noAxeProblems(page);
  await page.screenshot({ path: `test-results/${info.project.name}-4-long.png` });
});
