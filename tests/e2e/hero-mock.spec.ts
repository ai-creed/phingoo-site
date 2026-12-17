import { expect, test, type Page } from "@playwright/test";
import { stubClientHints } from "./platforms";

const PAYOFF = ["working", "waiting", "ready"];

// The clock is frozen before the page loads, so every timer the mock sets counts from the same instant as the test.
async function openWithClock(page: Page): Promise<void> {
	await stubClientHints(page, null);
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1000);
	await page.goto("/");
}

async function sample(page: Page): Promise<{ states: string[]; sel: number }> {
	return page.locator("#tree").evaluate((tree) => {
		const rows = [...tree.querySelectorAll(".wt")];
		return {
			states: rows.map((r) => r.getAttribute("data-s") ?? ""),
			sel: rows.findIndex((r) => r.classList.contains("sel")),
		};
	});
}

test("top bar shows the selected worktree", async ({ page }) => {
	await openWithClock(page);
	await expect(page.locator("#bar-br")).toHaveText("docs/api");
	await expect(page.locator("#bar-ag")).toContainText("codex");
	await page.clock.runFor(7500);
	await expect(page.locator("#bar-br")).toHaveText("feat/retry");
	await expect(page.locator("#bar-ag")).toContainText("claude");
	await expect(page.locator("#term")).toHaveCount(1);
	await expect(page.locator(".term")).toHaveCount(1);
});

test("hero mock plays and returns to the payoff", async ({ page }) => {
	await openWithClock(page);
	const isPayoff = (s: { states: string[]; sel: number }) =>
		JSON.stringify(s.states) === JSON.stringify(PAYOFF) && s.sel === 1;

	expect(isPayoff(await sample(page))).toBe(true);
	let readyAt: number | null = null;
	let payoffAgainAt: number | null = null;
	for (let t = 100; t <= 15000; t += 100) {
		await page.clock.runFor(100);
		const s = await sample(page);
		if (readyAt === null && s.states[0] === "ready") readyAt = t;
		else if (readyAt !== null && payoffAgainAt === null && isPayoff(s))
			payoffAgainAt = t;
	}
	expect(readyAt).not.toBeNull();
	expect(readyAt!).toBeLessThanOrEqual(10000);
	expect(payoffAgainAt).not.toBeNull();
	expect(payoffAgainAt!).toBeLessThanOrEqual(15000);
});

test.describe("reduced motion", () => {
	test.use({ reducedMotion: "reduce" });

	test("reduced motion keeps the payoff for 10 seconds", async ({ page }) => {
		await openWithClock(page);
		const tree = page.locator("#tree");
		const term = page.locator("#term");
		const treeAt0 = await tree.innerHTML();
		const termAt0 = await term.innerHTML();
		expect((await sample(page)).states).toEqual(PAYOFF);
		for (let t = 100; t <= 10000; t += 100) {
			await page.clock.runFor(100);
			expect(await tree.innerHTML(), `#tree at ${t} ms`).toBe(treeAt0);
			expect(await term.innerHTML(), `#term at ${t} ms`).toBe(termAt0);
		}
		const animation = (selector: string) =>
			page
				.locator(selector)
				.first()
				.evaluate((el) => getComputedStyle(el).animationName);
		expect(await animation(".wt[data-s=working] .dot")).toBe("none");
		expect(await animation(".cur")).toBe("none");
	});
});

test.describe("narrow terminal", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("terminal shows its newest line", async ({ page }) => {
		await openWithClock(page);
		let elapsed = 0;
		for (const [at, text] of [
			[4000, "Using fetch. Writing docs/api.md"],
			[5000, "Editing docs/api.md"],
		] as const) {
			await page.clock.runFor(at - elapsed);
			elapsed = at;
			const result = await page.locator("#term").evaluate((term, wanted) => {
				const lines = (term as HTMLElement).innerText
					.split("\n")
					.map((l) => l.trim())
					.filter(Boolean);
				const walker = document.createTreeWalker(term, NodeFilter.SHOW_TEXT);
				let node: Node | null = null;
				for (let n = walker.nextNode(); n; n = walker.nextNode()) {
					if (n.textContent?.includes(wanted)) node = n;
				}
				const range = document.createRange();
				if (node) range.selectNodeContents(node);
				const line = range.getBoundingClientRect();
				const box = term.getBoundingClientRect();
				return {
					last: lines.at(-1),
					inside: !!node && line.top >= box.top && line.bottom <= box.bottom,
					atBottom: term.scrollTop + term.clientHeight >= term.scrollHeight - 1,
				};
			}, text);
			expect(result.last, `last line at ${at} ms`).toBe(text);
			expect(result.inside, `line visible at ${at} ms`).toBe(true);
			expect(result.atBottom, `scrolled to bottom at ${at} ms`).toBe(true);
		}
	});
});
