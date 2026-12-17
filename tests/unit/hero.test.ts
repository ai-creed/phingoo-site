import { describe, expect, it } from "vitest";
import { heroView, type HeroData } from "../../src/lib/hero";
import type { OsResult, WindowsArch } from "../../src/lib/platform";
import { RELEASES_PAGE } from "../../src/lib/release";

const URLS = {
	mac: "https://example.test/mac.dmg",
	"windows-x64": "https://example.test/x64.exe",
	"windows-arm64": "https://example.test/arm64.exe",
};

const V = ["v2.1.0", null];
const W = ["What's new", RELEASES_PAGE];
const SOON = ["Mobile coming soon", "#mobile"];
const GET = ["Get Phingoo Mobile", "#mobile"];

function data(mobileText: HeroData["mobileLink"]["text"]): HeroData {
	return {
		version: "v2.1.0",
		urls: URLS,
		mobileLink: { text: mobileText, href: "#mobile" },
	};
}

function view(os: OsResult, arch: WindowsArch, d: HeroData) {
	const v = heroView(os, arch, d);
	return { ...v, links: v.links.map((l) => [l.text, l.href]) };
}

describe("heroView", () => {
	const d = data("Mobile coming soon");

	it("mac", () => {
		expect(view("mac", null, d)).toEqual({
			label: "Download for macOS",
			href: URLS.mac,
			links: [V, W, ["Windows", "#download"], SOON],
			markedRow: "mac",
		});
	});

	it("windows, x64", () => {
		expect(view("windows", "windows-x64", d)).toEqual({
			label: "Download for Windows",
			href: URLS["windows-x64"],
			links: [V, W, ["macOS", "#download"], SOON],
			markedRow: "windows-x64",
		});
	});

	it("windows, arm64", () => {
		expect(view("windows", "windows-arm64", d)).toEqual({
			label: "Download for Windows",
			href: URLS["windows-arm64"],
			links: [V, W, ["macOS", "#download"], SOON],
			markedRow: "windows-arm64",
		});
	});

	it("windows, arch unknown", () => {
		expect(view("windows", null, d)).toEqual({
			label: "Download for Windows",
			href: "#download",
			links: [V, W, ["macOS", "#download"], SOON],
			markedRow: null,
		});
	});

	it("mobile", () => {
		expect(view("mobile", null, d)).toEqual({
			label: "Desktop downloads",
			href: "#download",
			links: [V, W, SOON],
			markedRow: null,
		});
	});

	it("other", () => {
		expect(view("other", null, d)).toEqual({
			label: "See downloads",
			href: "#download",
			links: [V, W],
			markedRow: null,
		});
	});
});

describe("heroView with a store set", () => {
	const d = data("Get Phingoo Mobile");
	const soon = data("Mobile coming soon");
	const cases: [OsResult, WindowsArch][] = [
		["mac", null],
		["windows", "windows-x64"],
		["windows", "windows-arm64"],
		["windows", null],
		["mobile", null],
	];

	for (const [os, arch] of cases) {
		it(`${os}, ${arch ?? "no arch"} ends with the store link`, () => {
			const before = view(os, arch, soon);
			expect(view(os, arch, d)).toEqual({
				...before,
				links: [...before.links.slice(0, -1), GET],
			});
		});
	}

	it("other shows no mobile link", () => {
		expect(view("other", null, d).links).toEqual([V, W]);
	});
});
