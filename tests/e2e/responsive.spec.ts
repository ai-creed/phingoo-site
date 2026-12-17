import { expect, test, type ConsoleMessage } from "@playwright/test";
import { stubClientHints, USER_AGENTS } from "./platforms";

const PAGES = [
	{ path: "/", status: 200 },
	{ path: "/support", status: 200 },
	{ path: "/privacy", status: 200 },
	{ path: "/no-such-page", status: 404 },
];
const WIDTHS = [320, 390, 901, 1080, 1440];
const AGENTS = {
	macOS: USER_AGENTS.mac,
	Windows: USER_AGENTS.windows,
	iPhone: USER_AGENTS.iphone,
};

for (const { path, status } of PAGES) {
	for (const width of WIDTHS) {
		for (const [name, userAgent] of Object.entries(AGENTS)) {
			test.describe(() => {
				test.use({
					userAgent,
					viewport: { width, height: 900 },
					reducedMotion: "reduce",
				});

				test(`preview: ${path} at ${width} as ${name}`, async ({
					page,
					baseURL,
				}) => {
					const pageUrl = new URL(path, baseURL).href;
					const expected404 = status === 404;
					const problems: string[] = [];

					// Chromium logs the 404 page's own navigation as a failed resource. That one event, and only
					// that one, is expected; the status is asserted on the goto response instead.
					const isOwn404Console = (msg: ConsoleMessage) =>
						expected404 &&
						msg.location().url === pageUrl &&
						/Failed to load resource.*404/.test(msg.text());

					page.on("console", (msg) => {
						if (msg.type() === "error" && !isOwn404Console(msg))
							problems.push(`console: ${msg.text()} (${msg.location().url})`);
					});
					page.on("pageerror", (err) =>
						problems.push(`pageerror: ${err.message}`),
					);
					page.on("requestfailed", (req) =>
						problems.push(
							`requestfailed: ${req.url()} ${req.failure()?.errorText}`,
						),
					);
					page.on("response", (res) => {
						if (res.status() < 400) return;
						const req = res.request();
						const isOwn404 =
							expected404 &&
							res.status() === 404 &&
							req.isNavigationRequest() &&
							req.frame() === page.mainFrame() &&
							res.url() === pageUrl;
						if (!isOwn404)
							problems.push(`response: ${res.status()} ${res.url()}`);
					});

					await stubClientHints(page, null);
					const response = await page.goto(path, { waitUntil: "load" });
					expect(response?.status()).toBe(status);

					await page.evaluate(() => {
						for (const details of document.querySelectorAll("details"))
							details.open = true;
					});
					const overflow = await page.evaluate(() => ({
						scrollWidth: document.documentElement.scrollWidth,
						innerWidth: window.innerWidth,
					}));
					expect(
						overflow.scrollWidth,
						"no horizontal scroll with every details open",
					).toBeLessThanOrEqual(overflow.innerWidth);

					expect(problems).toEqual([]);
				});
			});
		}
	}
}
