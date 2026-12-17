import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MobileConfig } from "../../src/site.config";
import Index from "../../src/pages/index.astro";

const IOS = "https://apps.apple.com/app/id0000000000";
const ANDROID = "https://play.google.com/store/apps/details?id=app.phingoo";

const mobile = vi.hoisted<MobileConfig>(() => ({ ios: null, android: null }));

vi.mock("../../src/site.config", () => ({
	siteConfig: { url: "https://phingoo.app", mobile },
}));

async function render(config: MobileConfig): Promise<string> {
	Object.assign(mobile, config);
	const container = await AstroContainer.create();
	return container.renderToString(Index);
}

function pills(html: string): string[] {
	return [
		...html.matchAll(/<span class="pill"[^>]*>([\s\S]*?)<\/span>\s*<h2/g),
	].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
}

function badgeLinks(html: string): { href: string; alt: string }[] {
	return [
		...html.matchAll(
			/<a[^>]*href="([^"]+)"[^>]*>\s*<img[^>]*alt="(Download on the App Store|Get it on Google Play)"/g,
		),
	].map((m) => ({ href: m[1].replaceAll("&amp;", "&"), alt: m[2] }));
}

function heroLink(html: string): { text: string; href: string } {
	const json = html.match(
		/<script type="application\/json" id="hero-data">([\s\S]*?)<\/script>/,
	)?.[1];
	expect(json).toBeDefined();
	return JSON.parse(json!).mobileLink;
}

describe("index renders mobile state from site config", () => {
	beforeEach(() => {
		Object.assign(mobile, { ios: null, android: null });
	});

	test("both null", async () => {
		const html = await render({ ios: null, android: null });
		expect(pills(html)).toEqual(["Coming soon to iOS and Android"]);
		expect(badgeLinks(html)).toEqual([]);
		expect(html).not.toMatch(/alt="Download on/);
		expect(heroLink(html)).toEqual({
			text: "Mobile coming soon",
			href: "#mobile",
		});
	});

	test("ios only", async () => {
		const html = await render({ ios: IOS, android: null });
		expect(badgeLinks(html)).toEqual([
			{ href: IOS, alt: "Download on the App Store" },
		]);
		expect(pills(html)).toEqual(["Coming soon to Android"]);
		expect(heroLink(html)).toEqual({
			text: "Get Phingoo Mobile",
			href: "#mobile",
		});
	});

	test("android only", async () => {
		const html = await render({ ios: null, android: ANDROID });
		expect(badgeLinks(html)).toEqual([
			{ href: ANDROID, alt: "Get it on Google Play" },
		]);
		expect(pills(html)).toEqual(["Coming soon to iOS"]);
		expect(heroLink(html)).toEqual({
			text: "Get Phingoo Mobile",
			href: "#mobile",
		});
	});

	test("both set", async () => {
		const html = await render({ ios: IOS, android: ANDROID });
		expect(badgeLinks(html)).toEqual([
			{ href: IOS, alt: "Download on the App Store" },
			{ href: ANDROID, alt: "Get it on Google Play" },
		]);
		expect(html).not.toMatch(/class="pill"/);
	});
});
