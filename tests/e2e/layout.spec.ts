import { expect, test, type Page } from "@playwright/test";

const RELEASES = "https://github.com/ai-creed/phingoo/releases";
const GITHUB = "https://github.com/ai-creed/phingoo";
const LICENSE = "https://github.com/ai-creed/phingoo/blob/master/LICENSE";

const pages = [
	{
		url: "/",
		canonical: "https://phingoo.app/",
		title: "Phingoo · Run coding agents in parallel",
		description:
			"Run coding agents in parallel, each in its own Git worktree, with built-in terminals and diff review.",
	},
	{
		url: "/support",
		canonical: "https://phingoo.app/support",
		title: "Support · Phingoo",
		description: "Answers to common questions and how to reach us.",
	},
	{
		url: "/privacy",
		canonical: "https://phingoo.app/privacy",
		title: "Privacy · Phingoo",
		description: "What Phingoo, Phingoo Mobile and phingoo.app keep and send.",
	},
	{
		url: "/no-such-page",
		canonical: "https://phingoo.app/404",
		title: "Page not found · Phingoo",
		description: "This page doesn't exist.",
	},
];

// On the home page the section links stay in-page fragments; elsewhere they lead back to the home page.
function section(url: string, id: string): string {
	return url === "/" ? `#${id}` : `/#${id}`;
}

function navLinks(url: string): [string, string][] {
	return [
		["Phingoo", "/"],
		["How it works", section(url, "how")],
		["Mobile", section(url, "mobile")],
		["GitHub", GITHUB],
		["Download", section(url, "download")],
	];
}

function footerLinks(url: string): [string, string][] {
	return [
		["Phingoo", "/"],
		["Phu Nguyen", "https://github.com/PhuND97"],
		["Joey Nguyen", "https://linkedin.com/in/joeynguyen311"],
		["Source available · FSL-1.1-ALv2", LICENSE],
		["Download", section(url, "download")],
		["Mobile", section(url, "mobile")],
		["Releases", RELEASES],
		["GitHub", GITHUB],
		["Support", "/support"],
		["Privacy", "/privacy"],
		["ai-creed", "https://ai-creed.dev"],
	];
}

async function links(
	page: Page,
	selector: string,
): Promise<[string, string][]> {
	return page
		.locator(`${selector} a`)
		.evaluateAll((anchors) =>
			anchors.map((a) => [
				(a.textContent ?? "").trim(),
				a.getAttribute("href") ?? "",
			]),
		);
}

async function meta(
	page: Page,
	attr: string,
	name: string,
): Promise<string | null> {
	return page.locator(`meta[${attr}="${name}"]`).getAttribute("content");
}

test("every page has its metadata", async ({ page }) => {
	const titles = new Set<string>();
	for (const expected of pages) {
		await page.goto(expected.url);
		const title = await page.title();
		titles.add(title);
		expect(title, expected.url).toBe(expected.title);
		expect(await meta(page, "name", "description")).toBe(expected.description);
		expect(
			await page.locator('link[rel="canonical"]').getAttribute("href"),
		).toBe(expected.canonical);

		expect(await meta(page, "property", "og:title")).toBe(expected.title);
		expect(await meta(page, "property", "og:description")).toBe(
			expected.description,
		);
		expect(await meta(page, "property", "og:url")).toBe(expected.canonical);
		expect(await meta(page, "property", "og:type")).toBe("website");
		const image = await meta(page, "property", "og:image");
		expect(image).toBe("https://phingoo.app/og.png");
		expect(await meta(page, "property", "og:image:width")).toBe("1200");
		expect(await meta(page, "property", "og:image:height")).toBe("630");
		expect(await meta(page, "name", "twitter:card")).toBe(
			"summary_large_image",
		);
		expect(await meta(page, "name", "twitter:image")).toBe(image);
	}
	expect(titles.size).toBe(pages.length);
});

test("favicon and touch icon load", async ({ page, request }) => {
	await page.goto("/");
	const hrefs = await page
		.locator('link[rel="icon"], link[rel="apple-touch-icon"]')
		.evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
	expect(hrefs).toHaveLength(3);
	for (const href of hrefs) {
		const response = await request.get(href);
		expect(response.status(), href).toBe(200);
		expect(response.headers()["content-type"], href).toContain("image/png");
	}
});

test("nav and footer links on every page", async ({ page }) => {
	for (const { url } of pages) {
		await page.goto(url);
		expect(await links(page, "nav.nav"), url).toEqual(navLinks(url));
		expect(await links(page, "footer.foot"), url).toEqual(footerLinks(url));
		// A role query, because the privacy page's prose says "under those providers' terms".
		await expect(page.getByRole("link", { name: /terms/i })).toHaveCount(0);
	}
});

test("no mockup-only markers", async ({ page }) => {
	for (const { url } of pages) {
		await page.goto(url);
		await expect(page.locator(".confirm")).toHaveCount(0);
		await expect(page.getByText("Mockup draft")).toHaveCount(0);
		await expect(page.getByText("TO CONFIRM")).toHaveCount(0);
	}
});

test("unknown path shows the 404 page with status 404", async ({ page }) => {
	const response = await page.goto("/no-such-page");
	expect(response?.status()).toBe(404);
	await expect(page.locator("h1")).toHaveText("Page not found.");
});

test("404 page links home, download and support", async ({ page }) => {
	await page.goto("/no-such-page");
	const hrefs = await page
		.locator("main a")
		.evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")));
	expect(hrefs).toEqual(["/", "/#download", "/support"]);
});

test("trailing slash redirects to the bare path", async ({ request }) => {
	const response = await request.get("/support/", { maxRedirects: 0 });
	expect([307, 308]).toContain(response.status());
	expect(response.headers()["location"]).toBe("/support");
});

test("html revalidates, hashed assets are immutable", async ({
	page,
	request,
}) => {
	const home = await page.goto("/");
	expect(home?.headers()["cache-control"]).toContain("max-age=0");

	const css = await page
		.locator('link[rel="stylesheet"][href^="/_astro/"][href$=".css"]')
		.first()
		.getAttribute("href");
	expect(css).not.toBeNull();
	const cacheControl = (await request.get(css!)).headers()["cache-control"];
	expect(cacheControl).toContain("immutable");
	expect(cacheControl).not.toContain("max-age=0");
});
