import { expect, test, type Page } from "@playwright/test";
import { mobileView } from "../../src/lib/mobile";
import { siteConfig } from "../../src/site.config";
import { assetUrl, squash } from "./helpers";
import { stubClientHints, USER_AGENTS, type ArchHints } from "./platforms";

const MOBILE = mobileView(siteConfig.mobile).heroLink.text;

async function metaParts(page: Page): Promise<string[]> {
	return squash(await page.locator("#meta").innerText()).split(/\s*·\s*/);
}

async function markedRows(page: Page): Promise<string[]> {
	return page
		.locator(".row.hl")
		.evaluateAll((rows) => rows.map((r) => r.getAttribute("data-os") ?? ""));
}

async function open(page: Page, hints: ArchHints | null, path = "/") {
	await stubClientHints(page, hints);
	await page.goto(path);
}

test.describe("macos", () => {
	test.use({ userAgent: USER_AGENTS.mac });

	test("macos sees the mac download", async ({ page }) => {
		await open(page, null);
		await expect(page.locator("#dl-label")).toHaveText("Download for macOS");
		await expect(page.locator("#dl")).toHaveAttribute(
			"href",
			assetUrl("phingoo-2.1.0-universal.dmg"),
		);
		await expect
			.poll(() => metaParts(page))
			.toEqual(["v2.1.0", "What's new", "Windows", MOBILE]);
		expect(await markedRows(page)).toEqual(["mac"]);
		await expect(page.locator(".row.hl .here")).toBeVisible();
		await expect(page.locator(".row.hl .here")).toHaveText("Your platform");
	});
});

test.describe("windows", () => {
	test.use({ userAgent: USER_AGENTS.windows });

	test("windows without client hints sends the hero to #download", async ({
		page,
	}) => {
		await open(page, null);
		await expect(page.locator("#dl-label")).toHaveText("Download for Windows");
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		await expect
			.poll(() => metaParts(page))
			.toEqual(["v2.1.0", "What's new", "macOS", MOBILE]);
		expect(await markedRows(page)).toEqual([]);
	});

	test("windows arm with 64-bit hints marks the arm64 row", async ({
		page,
	}) => {
		await open(page, { architecture: "arm", bitness: "64" });
		await expect(page.locator("#dl")).toHaveAttribute(
			"href",
			assetUrl("phingoo-2.1.0-arm64-win.zip"),
		);
		await expect(page.locator("#dl-label")).toHaveText("Download for Windows");
		expect(await markedRows(page)).toEqual(["windows-arm64"]);
	});

	test("windows x86 with 32-bit hints stays on #download", async ({ page }) => {
		await open(page, { architecture: "x86", bitness: "32" });
		await expect(page.locator("#dl-label")).toHaveText("Download for Windows");
		// Let the hint promise settle before asserting nothing changed.
		await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		expect(await markedRows(page)).toEqual([]);
	});
});

test.describe("iphone", () => {
	test.use({ userAgent: USER_AGENTS.iphone });

	test("iphone sees desktop downloads", async ({ page }) => {
		await open(page, null);
		await expect(page.locator("#dl-label")).toHaveText("Desktop downloads");
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		await expect
			.poll(() => metaParts(page))
			.toEqual(["v2.1.0", "What's new", MOBILE]);
		expect(await markedRows(page)).toEqual([]);
	});
});

test.describe("linux", () => {
	test.use({ userAgent: USER_AGENTS.linux });

	test("linux sees all downloads", async ({ page }) => {
		await open(page, null);
		await expect(page.locator("#dl-label")).toHaveText("See downloads");
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		expect(await metaParts(page)).toEqual(["v2.1.0", "What's new"]);
		expect(await markedRows(page)).toEqual([]);
	});

	test("production ignores preview overrides", async ({ page }) => {
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1000);
		await open(page, null, "/?os=mac&arch=x64&frame=still");
		const tree = page.locator("#tree");
		const atLoad = await tree.innerHTML();
		await page.clock.runFor(6000);
		await expect(page.locator("#dl-label")).toHaveText("See downloads");
		await expect(page.locator("#dl")).toHaveAttribute("href", "#download");
		expect(await markedRows(page)).toEqual([]);
		expect(await tree.innerHTML()).not.toBe(atLoad);
	});
});
