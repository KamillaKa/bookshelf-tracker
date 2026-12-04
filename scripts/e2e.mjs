/**
 * Optional headless browser check against the GitHub Pages base path.
 * Run after `npm run build`, with Playwright installed and Chrome available:
 *   npx --yes playwright install chromium
 *   node scripts/e2e.mjs
 */

import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";

const previewPort = 4174;
const origin = `http://127.0.0.1:${previewPort}`;
const baseUrl = `${origin}/bookshelf-tracker/`;

function waitForOutput(child, pattern, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for preview server output: ${pattern}`));
    }, timeoutMs);

    const onData = (chunk) => {
      const text = chunk.toString();
      process.stdout.write(text);
      if (pattern.test(text)) {
        clearTimeout(timer);
        child.stdout?.off("data", onData);
        child.stderr?.off("data", onData);
        resolve();
      }
    };

    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Preview server exited early with code ${code}`));
    });
  });
}

const preview = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(previewPort)], {
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

let failed = false;

try {
  await waitForOutput(preview, /Local:/);

  const page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: "networkidle" });

  const assetResponse = await page.evaluate(async () => {
    const script = document.querySelector('script[type="module"]');
    const href = script instanceof HTMLScriptElement ? script.src : "";
    const response = await fetch(href);
    return { href, ok: response.ok, status: response.status };
  });
  if (!assetResponse.ok || !assetResponse.href.includes("/bookshelf-tracker/")) {
    throw new Error(`Production assets were not served from the base path: ${JSON.stringify(assetResponse)}`);
  }

  const emptyShelf = page.locator("#empty-shelf");
  if (!(await emptyShelf.isVisible())) {
    throw new Error("Expected the empty bookshelf state on first load.");
  }

  await page.getByRole("button", { name: "Add book" }).click();
  await page.getByLabel("Title").fill("Circe");
  await page.getByRole("button", { name: "Save book" }).click();
  if (!(await page.locator("#author-error").innerText()).includes("Enter an author.")) {
    throw new Error("Expected a validation message when the author is missing.");
  }

  await page.getByLabel("Author").fill("Madeline Miller");
  await page.locator("#book-dialog").getByLabel("Status").selectOption("reading");
  await page.locator("#book-dialog").locator("label.rating-choice", { hasText: "4 stars" }).click();
  await page.getByRole("button", { name: "Save book" }).click();
  await page.getByRole("heading", { level: 3, name: "Circe" }).waitFor();

  if ((await page.locator("#stat-total").innerText()) !== "1") {
    throw new Error("Expected total books to be 1 after adding Circe.");
  }
  if ((await page.locator("#stat-reading").innerText()) !== "1") {
    throw new Error("Expected the reading count to be 1.");
  }
  if ((await page.locator("#stat-average").innerText()) !== "4.0") {
    throw new Error("Expected the average rating to be 4.0.");
  }

  await page.getByRole("button", { name: "Add book" }).click();
  await page.getByLabel("Title").fill("The Left Hand of Darkness");
  await page.getByLabel("Author").fill("Ursula K. Le Guin");
  await page.locator("#book-dialog").getByLabel("Status").selectOption("finished");
  await page.locator("#book-dialog").locator("label.rating-choice", { hasText: "5 stars" }).click();
  await page.getByRole("button", { name: "Save book" }).click();
  await page.getByRole("heading", { level: 3, name: "The Left Hand of Darkness" }).waitFor();

  if ((await page.locator("#stat-total").innerText()) !== "2") {
    throw new Error("Expected total books to be 2.");
  }
  if ((await page.locator("#stat-finished").innerText()) !== "1") {
    throw new Error("Expected one finished book.");
  }
  if ((await page.locator("#stat-finished-year").innerText()) !== "1") {
    throw new Error("Expected one book finished this year.");
  }

  const darknessCard = page.locator("article", { hasText: "The Left Hand of Darkness" });
  await darknessCard.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Left Hand of Darkness");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("heading", { level: 3, name: "Left Hand of Darkness" }).waitFor();

  const circeCard = page.locator("article", { hasText: "Circe" });
  await circeCard.getByLabel("Status").selectOption("want-to-read");
  await circeCard.getByRole("button", { name: "Rate Circe 5 stars" }).click();

  if ((await page.locator("#stat-want-to-read").innerText()) !== "1") {
    throw new Error("Expected Circe to move to want to read.");
  }
  if ((await page.locator("#stat-average").innerText()) !== "5.0") {
    throw new Error("Expected the average rating to update to 5.0.");
  }

  await page.getByRole("searchbox", { name: "Search" }).fill("le guin");
  if (!(await page.getByRole("heading", { level: 3, name: "Left Hand of Darkness" }).isVisible())) {
    throw new Error("Expected the Le Guin book to match the search.");
  }
  if (await page.getByRole("heading", { level: 3, name: "Circe" }).isVisible()) {
    throw new Error("Circe should be hidden by the author search.");
  }

  await page.getByRole("searchbox", { name: "Search" }).fill("no such book");
  if (!(await page.locator("#empty-results").isVisible())) {
    throw new Error("Expected the no-matches empty state.");
  }

  await page.getByRole("searchbox", { name: "Search" }).fill("");
  await page.locator("#status-filter").selectOption("want-to-read");
  if (!(await page.getByRole("heading", { level: 3, name: "Circe" }).isVisible())) {
    throw new Error("Expected the status filter to show Circe.");
  }
  if (await page.getByRole("heading", { level: 3, name: "Left Hand of Darkness" }).isVisible()) {
    throw new Error("The finished book should be hidden by the status filter.");
  }

  await page.locator("#status-filter").selectOption("all");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { level: 3, name: "Circe" }).waitFor();
  await page.getByRole("heading", { level: 3, name: "Left Hand of Darkness" }).waitFor();
  if ((await page.locator("#stat-total").innerText()) !== "2") {
    throw new Error("Expected both books to persist after reload.");
  }

  async function removeBook(title) {
    await page.locator("article", { hasText: title }).getByRole("button", { name: "Remove" }).click();
    await page.locator("#confirm-dialog").waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Remove book" }).click();
    await page.locator("#confirm-dialog").waitFor({ state: "hidden" });
    await page.locator("article", { hasText: title }).waitFor({ state: "detached" });
  }

  await removeBook("Circe");
  await removeBook("Left Hand of Darkness");
  if (!(await page.locator("#empty-shelf").isVisible())) {
    throw new Error("Expected the empty bookshelf state after removing every book.");
  }

  await page.reload({ waitUntil: "networkidle" });
  if (!(await page.locator("#empty-shelf").isVisible())) {
    throw new Error("Expected the empty bookshelf to persist after reload.");
  }

  console.log("E2E checks passed.");
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser.close();
  if (preview.pid) {
    try {
      process.kill(-preview.pid, "SIGTERM");
    } catch {
      preview.kill("SIGTERM");
    }
  }
  await Promise.race([once(preview, "exit"), new Promise((resolve) => setTimeout(resolve, 1500))]);
  if (preview.exitCode === null && preview.pid) {
    try {
      process.kill(-preview.pid, "SIGKILL");
    } catch {
      preview.kill("SIGKILL");
    }
  }
}

if (failed) {
  process.exit(1);
}
