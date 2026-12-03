import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Collects page errors, console errors and warnings, and failed or 4xx/5xx requests. */
function watchForProblems(page) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(`console ${message.type()}: ${message.text()}`);
  });
  page.on("requestfailed", (request) => problems.push(`request failed: ${request.url()}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  return problems;
}

test("loads without errors, warnings or broken requests", async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/^Vantage/);
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);
});

test("has no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations
    .filter((violation) => ["serious", "critical"].includes(violation.impact))
    .map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
  expect(serious).toEqual([]);
});

test("footer links open the App Store privacy and support pages", async ({ page }) => {
  const problems = watchForProblems(page);
  for (const [link, path, heading] of [
    ["Privacy", "privacy.html", "Vantage for iPhone privacy policy"],
    ["Support", "support.html", "Vantage support"],
  ]) {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: "vantage@bunch.games" }))
      .toHaveAttribute("href", "mailto:vantage@bunch.games");
  }
  expect(problems).toEqual([]);
});

test("every in-page link has a target", async ({ page }) => {
  await page.goto("/");
  const missing = await page.$$eval('a[href^="#"]', (links) =>
    links
      .map((link) => link.getAttribute("href"))
      .filter((href) => href.length > 1 && !document.getElementById(decodeURIComponent(href.slice(1)))),
  );
  expect(missing).toEqual([]);
});

test("early access links open the configured signup form", async ({ page }) => {
  await page.goto("/");
  const configured = await page.evaluate(() => new URL(window.VANTAGE_CONFIG.signupUrl).href);
  const links = page.locator("[data-signup-link]");
  expect(await links.count()).toBeGreaterThan(0);
  for (const href of await links.evaluateAll((all) => all.map((link) => link.href))) {
    expect(href).toBe(configured);
  }
  await expect(page.locator("[data-signup-pending]")).toBeHidden();
});

test("the illustrated replay plays, pauses and scrubs", async ({ page }) => {
  await page.goto("/");
  const play = page.locator(".play-button");
  const slider = page.locator("#replay-progress");
  await play.scrollIntoViewIfNeeded();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  const start = Number(await slider.inputValue());
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(start);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await slider.fill("60");
  await expect(page.locator("#current-time")).toHaveText("00:06");
});

test("fits the screen without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
