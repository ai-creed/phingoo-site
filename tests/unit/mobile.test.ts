import { describe, expect, it } from "vitest";
import { mobileView } from "../../src/lib/mobile";
import { siteConfig } from "../../src/site.config";

const IOS = "https://apps.apple.com/app/id000";
const ANDROID = "https://play.google.com/store/apps/details?id=app.phingoo";

describe("mobileView", () => {
	it("shows no badges and the full pill while both stores are unset", () => {
		expect(mobileView({ ios: null, android: null })).toEqual({
			badges: [],
			pill: "Coming soon to iOS and Android",
			heroLink: { text: "Mobile coming soon", href: "#mobile" },
		});
	});

	it("shows only the App Store badge when iOS is set", () => {
		expect(mobileView({ ios: IOS, android: null })).toEqual({
			badges: [{ store: "ios", href: IOS }],
			pill: "Coming soon to Android",
			heroLink: { text: "Get Phingoo Mobile", href: "#mobile" },
		});
	});

	it("shows only the Google Play badge when Android is set", () => {
		expect(mobileView({ ios: null, android: ANDROID })).toEqual({
			badges: [{ store: "android", href: ANDROID }],
			pill: "Coming soon to iOS",
			heroLink: { text: "Get Phingoo Mobile", href: "#mobile" },
		});
	});

	it("shows both badges, App Store first, and no pill when both are set", () => {
		expect(mobileView({ ios: IOS, android: ANDROID })).toEqual({
			badges: [
				{ store: "ios", href: IOS },
				{ store: "android", href: ANDROID },
			],
			pill: null,
			heroLink: { text: "Get Phingoo Mobile", href: "#mobile" },
		});
	});
});

describe("site config", () => {
	it("has the mobile shape", () => {
		expect(siteConfig.url).toBe("https://phingoo.app");
		expect(Object.keys(siteConfig.mobile).sort()).toEqual(["android", "ios"]);
		for (const value of Object.values(siteConfig.mobile)) {
			if (value !== null) expect(new URL(value).protocol).toBe("https:");
		}
	});
});
