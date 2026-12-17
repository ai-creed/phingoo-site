import { expect, test } from "@playwright/test";
import { FAQ, FAQ_GROUPS } from "../../src/content/faq";

test("support groups match the mockup", async ({ page }) => {
	await page.goto("/support");
	const groups = page.locator("section.grp");
	await expect(groups).toHaveCount(4);

	const summaries: string[] = [];
	const counts: number[] = [];
	for (const [i, group] of FAQ_GROUPS.entries()) {
		const section = groups.nth(i);
		await expect(section).toHaveAttribute("id", group.id);
		await expect(section.locator("h2")).toHaveText(group.title);
		const texts = await section.locator("details > summary").allTextContents();
		counts.push(texts.length);
		summaries.push(...texts.map((t) => t.trim()));
	}
	expect(counts).toEqual([5, 4, 3, 3]);
	expect(summaries).toEqual(FAQ.map((q) => q.question));

	const open = await page
		.locator("details")
		.evaluateAll((els) => els.map((el) => (el as HTMLDetailsElement).open));
	expect(open).toEqual(FAQ.map((_, i) => i === 0));
});

test("support contact cards", async ({ page }) => {
	await page.goto("/support");
	const cards = page.locator(".contact .box");
	await expect(cards).toHaveCount(2);
	await expect(cards.nth(0).locator(".k")).toHaveText("Report a bug");
	await expect(cards.nth(0).locator("a")).toHaveAttribute(
		"href",
		"https://github.com/ai-creed/phingoo/issues",
	);
	await expect(cards.nth(1).locator(".k")).toHaveText("Email us");
	await expect(cards.nth(1).locator("a")).toHaveAttribute(
		"href",
		"mailto:vu.phan@ai-creed.dev",
	);
});

test.describe("without javascript", () => {
	test.use({ javaScriptEnabled: false });

	test("support faq toggles without javascript", async ({ page }) => {
		await page.goto("/support");
		const second = page.locator("details").nth(1);
		await expect(second).not.toHaveAttribute("open");
		await second.locator("summary").click();
		await expect(second).toHaveAttribute("open");
		await second.locator("summary").click();
		await expect(second).not.toHaveAttribute("open");
	});
});

test("windows help link lands on the open SmartScreen answer", async ({
	page,
}) => {
	await page.goto("/support#windows");
	await expect(page.locator("details#windows")).toHaveAttribute("open");
});

test("a later hash change opens its answer", async ({ page }) => {
	await page.goto("/support");
	await expect(page.locator("details#windows")).not.toHaveAttribute("open");
	await page.evaluate(() => {
		location.hash = "windows";
	});
	await expect(page.locator("details#windows")).toHaveAttribute("open");
});
