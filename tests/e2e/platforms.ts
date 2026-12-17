import type { Page } from "@playwright/test";

export const USER_AGENTS = {
	mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	windows:
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	iphone:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	linux:
		"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
} as const;

export interface ArchHints {
	architecture: string;
	bitness: string;
}

/**
 * Replaces `navigator.userAgentData` before any page script runs. Without it, Chromium reports the
 * test host's real hints (arm on Apple Silicon), whatever user agent string the context sets.
 */
export async function stubClientHints(
	page: Page,
	hints: ArchHints | null,
): Promise<void> {
	await page.addInitScript((h) => {
		const data = h ? { getHighEntropyValues: async () => h } : undefined;
		Object.defineProperty(Navigator.prototype, "userAgentData", {
			configurable: true,
			get: () => data,
		});
	}, hints);
}
