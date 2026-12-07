import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const APP_STORE_URL = "https://apps.apple.com/app/vantage-sports-tracking/id6837430982";

/**
 * Collects page errors, console errors and warnings, and failed or 4xx/5xx requests.
 * A request cancelled because its page is being left is not a failure: clicking a
 * footer link scrolls lazy images into view, and the navigation aborts them
 * (net::ERR_ABORTED), whether they started just before or just after the click.
 */
function watchForProblems(page) {
  const problems = [];
  // Main-frame navigations started so far, and how many had started when the current page committed.
  let navigations = 0;
  let currentPage = 0;
  const pageOfRequest = new WeakMap();
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations += 1;
    pageOfRequest.set(request, currentPage);
  });
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) currentPage = navigations;
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(`console ${message.type()}: ${message.text()}`);
  });
  page.on("requestfailed", (request) => {
    const leftThePage = request.failure()?.errorText === "net::ERR_ABORTED" && navigations > pageOfRequest.get(request);
    if (!leftThePage) problems.push(`request failed: ${request.url()}`);
  });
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

for (const colorScheme of ["light", "dark"]) {
  test.describe(`in the ${colorScheme} color scheme`, () => {
    test.use({ colorScheme });

    for (const path of ["/", "/privacy.html", "/support.html"]) {
      test(`${path} has no serious or critical accessibility violations`, async ({ page }) => {
        await page.goto(path);
        // Make sure the page really switched themes before checking contrast.
        const background = await page.evaluate(() => {
          const body = getComputedStyle(document.body).backgroundColor;
          return body === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : body;
        });
        expect(background).toBe(colorScheme === "dark" ? "rgb(14, 17, 22)" : "rgb(245, 246, 248)");
        // Open every FAQ answer so its text and links are checked too.
        await page.evaluate(() => document.querySelectorAll("details").forEach((details) => { details.open = true; }));
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const serious = results.violations
          .filter((violation) => ["serious", "critical"].includes(violation.impact))
          .map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
        expect(serious).toEqual([]);
      });
    }
  });
}

test("App Store links point at the Vantage listing", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page.locator('a[href*="apps.apple.com"]').evaluateAll((links) => links.map((link) => link.href));
  expect(hrefs.length).toBeGreaterThanOrEqual(3);
  for (const href of hrefs) expect(href).toBe(APP_STORE_URL);
  await expect(page.locator("[data-app-store-link]")).toHaveCount(hrefs.length);
  const badges = page.getByRole("main").getByRole("link", { name: "Download on the App Store" });
  await expect(badges).toHaveCount(2);
  for (const badge of await badges.all()) {
    await expect(badge.locator("img")).toHaveAttribute("src", "assets/app-store-badge.svg");
  }
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6837430982");
});

test("the first screen says what Vantage is and shows the App Store badge", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Review your pickleball games from one phone video.");
  await expect(page.getByRole("main").getByRole("link", { name: "Download on the App Store" }).first()).toBeInViewport();
  if (testInfo.project.name === "phone") {
    await expect(page.getByRole("list", { name: "Privacy at a glance" })).toBeInViewport();
  }
});

test("every image loads and every screenshot has alt text", async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto("/");
  await page.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; }));
  const images = page.locator("img");
  expect(await images.count()).toBeGreaterThanOrEqual(8);
  for (const image of await images.all()) {
    await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  const screenshots = await page.locator(".device img").evaluateAll((all) => all.map((img) => img.alt.trim()));
  expect(screenshots).toHaveLength(5);
  for (const alt of screenshots) expect(alt.length).toBeGreaterThan(20);
  expect(problems).toEqual([]);
});

test("the survey link opens the configured survey", async ({ page }) => {
  await page.goto("/");
  const configured = await page.evaluate(() => new URL(window.VANTAGE_CONFIG.surveyUrl).href);
  const link = page.locator("[data-survey-link]");
  await expect(link).toHaveCount(1);
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", configured);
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

test("leaving the page isn't a problem, but broken or aborted assets still are", async ({ page }) => {
  const problems = watchForProblems(page);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // Slow images and the next page down so lazy images are still loading when the click leaves.
  await page.route("**/*.webp", async (route) => {
    await wait(1_000);
    await route.continue().catch(() => {});
  });
  await page.route("**/privacy.html", async (route) => {
    await wait(500);
    await route.continue();
  });
  await page.route("**/assets/screens/games.webp", (route) => route.abort("aborted"));
  await page.route("**/assets/app-store-badge.svg", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy\.html$/);
  expect(problems).toContainEqual(expect.stringMatching(/^request failed: .*\/assets\/screens\/games\.webp$/));
  expect(problems).toContainEqual(expect.stringMatching(/^HTTP 404: .*\/assets\/app-store-badge\.svg$/));
  expect(problems.filter((problem) => /^request failed: .*(court-position|landing-spots|app-icon)\.webp$/.test(problem))).toEqual([]);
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

test("fits the screen without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
