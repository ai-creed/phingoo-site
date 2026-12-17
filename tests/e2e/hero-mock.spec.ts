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

// Where the terminal line containing `text` sits relative to #term's visible box.
async function termLine(page: Page, text: string) {
	return page.locator("#term").evaluate((term, wanted) => {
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
			overflows: term.scrollHeight > term.clientHeight,
		};
	}, text);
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
	// Mockup timings: feat/retry turns ready at 6000 ms, the payoff returns at 10000 ms, and the second
	// cycle turns feat/retry ready again at 16000 ms.
	const readyAt: number[] = [];
	const payoffAt: number[] = [];
	let prev = await sample(page);
	for (let t = 100; t <= 16100; t += 100) {
		await page.clock.runFor(100);
		const s = await sample(page);
		if (s.states[0] === "ready" && prev.states[0] !== "ready") readyAt.push(t);
		if (isPayoff(s) && !isPayoff(prev)) payoffAt.push(t);
		prev = s;
	}
	expect(readyAt).toEqual([6000, 16000]);
	expect(payoffAt).toEqual([10000]);
});

test.describe("narrowest terminal", () => {
	test.use({ viewport: { width: 320, height: 844 } });

	for (const reducedMotion of ["no-preference", "reduce"] as const) {
		test(`payoff's newest line is visible at load (${reducedMotion})`, async ({
			page,
		}) => {
			await page.emulateMedia({ reducedMotion });
			await openWithClock(page);
			const result = await termLine(page, "1) fetch   2) axios");
			// Guards the check itself: without overflow the line would be visible with no scrolling.
			expect(result.overflows).toBe(true);
			expect(result.last).toBe("1) fetch   2) axios");
			expect(result.inside).toBe(true);
			expect(result.atBottom).toBe(true);
		});
	}

	// On real networks the ~475 KB font lands after the module script, and its metrics rewrap the lines.
	test("newest line stays visible after a late font swap (reduce)", async ({
		page,
	}) => {
		let release!: () => void;
		const released = new Promise<void>((r) => (release = r));
		await page.route("**/_astro/meslo-*.ttf", async (route) => {
			await released;
			await route.continue();
		});
		// Menlo-like fallbacks share Meslo's metrics, so an enlarged Meslo makes the swap rewrap on every host.
		await page.route("**/_astro/*.css", async (route) => {
			const response = await route.fetch();
			const css = (await response.text()).replace(
				"font-display:swap}",
				"font-display:swap;size-adjust:200%}",
			);
			await route.fulfill({ response, body: css });
		});
		await page.emulateMedia({ reducedMotion: "reduce" });
		await stubClientHints(page, null);
		// The held font also holds the load event; module scripts have run by DOMContentLoaded.
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const height = () =>
			page.locator("#term").evaluate((term) => term.scrollHeight);
		const before = await height();
		release();
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		expect(
			await page.evaluate(() =>
				document.fonts.check('12px "Phingoo Terminal Powerline"'),
			),
		).toBe(true);
		// Guards the check itself: the swap must have grown the terminal's content.
		expect(await height()).toBeGreaterThan(before);
		const result = await termLine(page, "1) fetch   2) axios");
		expect(result.overflows).toBe(true);
		expect(result.last).toBe("1) fetch   2) axios");
		expect(result.inside).toBe(true);
		expect(result.atBottom).toBe(true);
	});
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
			const result = await termLine(page, text);
			expect(result.last, `last line at ${at} ms`).toBe(text);
			expect(result.inside, `line visible at ${at} ms`).toBe(true);
			expect(result.atBottom, `scrolled to bottom at ${at} ms`).toBe(true);
		}
	});
});
