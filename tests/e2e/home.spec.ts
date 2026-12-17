import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { homeFaq } from "../../src/content/faq";
import { RELEASES_PAGE } from "../../src/lib/release";

const fixture: { assets: { name: string; browser_download_url: string }[] } =
	JSON.parse(readFileSync("tests/fixtures/release-v2.1.0.json", "utf8"));

function assetUrl(name: string): string {
	const asset = fixture.assets.find((a) => a.name === name);
	if (!asset) throw new Error(`fixture has no ${name}`);
	return asset.browser_download_url;
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

test.describe("without javascript", () => {
	test.use({ javaScriptEnabled: false });

	test("home works without javascript", async ({ page, request }) => {
		await page.goto("/");
		await expect(page.locator("#dl-label")).toHaveText("See downloads");
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		const meta = squash(await page.locator("#meta").innerText());
		expect(meta.split(/\s*·\s*/)).toEqual(["v2.1.0", "What's new"]);
		await expect(page.locator("#meta a")).toHaveCount(1);
		await expect(page.locator("#meta a")).toHaveText("What's new");
		await expect(page.locator("#meta a")).toHaveAttribute(
			"href",
			RELEASES_PAGE,
		);
		await expect(page.locator(".row.hl")).toHaveCount(0);

		const hrefs = await page
			.locator("a[href]")
			.evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
		for (const href of hrefs.filter((h) => h.startsWith("#"))) {
			await expect(page.locator(href), `target of ${href}`).toHaveCount(1);
		}
		const local = [...new Set(hrefs.filter((h) => h.startsWith("/")))];
		expect(local).toEqual(
			expect.arrayContaining(["/", "/support", "/privacy", "/support#windows"]),
		);
		for (const path of local) {
			const response = await request.get(path.split("#")[0]);
			expect(response.status(), path).toBe(200);
		}
		for (const href of hrefs.filter(
			(h) => !h.startsWith("#") && !h.startsWith("/"),
		)) {
			expect(new URL(href).protocol, href).toBe("https:");
		}

		const details = page.locator("#faq details");
		await expect(details).toHaveCount(5);
		for (let i = 0; i < 5; i++) {
			const item = details.nth(i);
			await item.locator("summary").click();
			await expect(item).toHaveAttribute("open");
			await item.locator("summary").click();
			await expect(item).not.toHaveAttribute("open");
		}
	});

	test("hero mock shows the payoff state without javascript", async ({
		page,
	}) => {
		await page.goto("/");
		const states = await page
			.locator(".wt")
			.evaluateAll((els) => els.map((el) => el.getAttribute("data-s")));
		expect(states).toEqual(["working", "waiting", "ready"]);
		const selected = await page
			.locator(".wt")
			.evaluateAll((els) => els.map((el) => el.classList.contains("sel")));
		expect(selected).toEqual([false, true, false]);
		expect(squash(await page.locator("#term").innerText())).toMatch(
			/1\) fetch 2\) axios$/,
		);
		await expect(page.locator("#bar-br")).toHaveText("docs/api");
		await expect(page.locator("#bar-ag")).toContainText("codex");
	});
});

test("download rows link the fixture assets and show the version", async ({
	page,
}) => {
	await page.goto("/");
	const expected = [
		[
			"mac",
			"macOS",
			"Universal · Apple Silicon and Intel · signed",
			"phingoo-2.1.0-universal.dmg",
		],
		[
			"windows-x64",
			"Windows x64",
			"Installer · updates automatically",
			"phingoo-2.1.0-x64-Setup.exe",
		],
		[
			"windows-arm64",
			"Windows arm64",
			"Zip · updates manually",
			"phingoo-2.1.0-arm64-win.zip",
		],
	];
	const rows = page.locator("#download .row[data-os]");
	await expect(rows).toHaveCount(3);
	for (const [i, [key, os, detail, asset]] of expected.entries()) {
		const row = rows.nth(i);
		await expect(row).toHaveAttribute("data-os", key);
		await expect(row.locator(".os")).toContainText(os);
		await expect(row.locator(".os small")).toHaveText(detail);
		await expect(row.locator(".here")).toHaveText("Your platform");
		await expect(row.locator(".here")).toBeHidden();
		await expect(row.locator("a.sb")).toHaveAttribute("href", assetUrl(asset));
	}
	const lede = page.locator("#download .lede");
	expect(squash(await lede.innerText())).toBe("v2.1.0 · What's new");
	await expect(lede.locator("a")).toHaveAttribute("href", RELEASES_PAGE);
	await expect(
		page.locator("#download .note a", { hasText: "Windows install help" }),
	).toHaveAttribute("href", "/support#windows");
});

test("faq questions match the source on both pages", async ({ page }) => {
	await page.goto("/");
	const summaries = await page.locator("#faq .qa summary").allInnerTexts();
	expect(summaries.map(squash)).toEqual(homeFaq().map((q) => q.question));
	await expect(page.locator("#faq details[open]")).toHaveCount(0);
	await expect(
		page.locator("#faq a", { hasText: "More on the support page →" }),
	).toHaveAttribute("href", "/support");
});

test("hero mock is labelled and unfocusable", async ({ page }) => {
	await page.goto("/");
	const win = page.locator(".win");
	await expect(win).toHaveAttribute("role", "img");
	await expect(win).toHaveAttribute(
		"aria-label",
		"Phingoo with three worktrees, one agent each; the selected worktree's terminal is open",
	);
	await expect(
		page.locator(".win a, .win button, .win [tabindex]"),
	).toHaveCount(0);

	// Tab from the top until focus has passed the mock: the "Works with" row and everything after it come later.
	for (let i = 0; i < 12; i++) {
		await page.keyboard.press("Tab");
		const insideWin = await page.evaluate(
			() => !!document.activeElement?.closest(".win"),
		);
		expect(insideWin).toBe(false);
	}
});

test("narrow hero shows agents beside branches", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	const agents = page.locator(".wt .ag-in");
	await expect(agents).toHaveCount(3);
	for (let i = 0; i < 3; i++) await expect(agents.nth(i)).toBeVisible();
	const side = await page.locator(".side").boundingBox();
	const main = await page.locator(".main").boundingBox();
	expect(side!.y + side!.height).toBeLessThanOrEqual(main!.y);
});

test("works with row is above the fold at 1440×900", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");
	const box = await page.locator(".works").boundingBox();
	expect(box!.y).toBeGreaterThanOrEqual(0);
	expect(box!.y + box!.height).toBeLessThanOrEqual(900);
});

test("principles line", async ({ page }) => {
	await page.goto("/");
	const facts = await page.locator(".facts-line span").allInnerTexts();
	expect(facts.map(squash)).toEqual([
		"Insights stored locally",
		"Source available · FSL-1.1-ALv2",
	]);
});
