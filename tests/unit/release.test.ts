import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	fetchRelease,
	getRelease,
	parseRelease,
	ReleaseError,
} from "../../src/lib/release";

interface FixtureAsset {
	name: string;
	state?: string;
	size?: number;
	browser_download_url: string;
}
interface Fixture {
	tag_name: string;
	published_at: string;
	html_url: string;
	assets: FixtureAsset[];
}

const fixture: Fixture = JSON.parse(
	readFileSync("tests/fixtures/release-v2.1.0.json", "utf8"),
);
const DOWNLOAD_BASE =
	"https://github.com/ai-creed/phingoo/releases/download/v2.1.0/";
const REQUIRED = {
	mac: "phingoo-2.1.0-universal.dmg",
	"windows-x64": "phingoo-2.1.0-x64-Setup.exe",
	"windows-arm64": "phingoo-2.1.0-arm64-win.zip",
} as const;

function without(...names: string[]): Fixture {
	return {
		...fixture,
		assets: fixture.assets.filter((asset) => !names.includes(asset.name)),
	};
}

// GitHub leaves a failed upload behind as an asset with its name and URL but
// state "starter" and size 0.
function withAsset(
	name: string,
	change: (asset: FixtureAsset) => FixtureAsset,
): Fixture {
	return {
		...fixture,
		assets: fixture.assets.map((asset) =>
			asset.name === name ? change(asset) : asset,
		),
	};
}

function parseError(json: unknown): Error {
	try {
		parseRelease(json);
	} catch (error) {
		return error as Error;
	}
	throw new Error("parseRelease did not throw");
}

function respondWith(status: number) {
	return vi.fn(async () => new Response(JSON.stringify(fixture), { status }));
}

const noSleep = () => Promise.resolve();

function headersOf(stub: ReturnType<typeof respondWith>): Headers {
	const init = (stub.mock.calls[0] as unknown[])[1] as RequestInit;
	return new Headers(init.headers);
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("parseRelease", () => {
	test("fixture holds the required files and the decoys", () => {
		const names = fixture.assets.map((asset) => asset.name);
		expect(names).toEqual(
			expect.arrayContaining([
				"phingoo-2.1.0-universal.dmg",
				"phingoo-2.1.0-x64-Setup.exe",
				"phingoo-2.1.0-arm64-win.zip",
				"phingoo-2.1.0-x64-Setup.exe.blockmap",
				"phingoo-2.1.0-arm64.dmg",
				"phingoo-2.1.0-universal-mac.zip",
				"phingoo-2.1.0-x64-win.zip",
			]),
		);
	});

	test("parses the v2.1.0 release", () => {
		const release = parseRelease(fixture);
		expect(release.version).toBe("2.1.0");
		expect(release.publishedAt).toBe("2026-12-14T16:52:11Z");
		expect(release.htmlUrl).toBe(
			"https://github.com/ai-creed/phingoo/releases/tag/v2.1.0",
		);
		expect(release.downloads.mac).toMatchObject({
			key: "mac",
			os: "macOS",
			detail: "Universal · Apple Silicon and Intel · signed",
		});
		expect(release.downloads["windows-x64"]).toMatchObject({
			key: "windows-x64",
			os: "Windows x64",
			detail: "Installer · updates automatically",
		});
		expect(release.downloads["windows-arm64"]).toMatchObject({
			key: "windows-arm64",
			os: "Windows arm64",
			detail: "Zip · updates manually",
		});
	});

	test("picks exact asset names among decoys", () => {
		const { downloads } = parseRelease(fixture);
		expect(downloads.mac.url).toBe(
			`${DOWNLOAD_BASE}phingoo-2.1.0-universal.dmg`,
		);
		expect(downloads["windows-x64"].url).toBe(
			`${DOWNLOAD_BASE}phingoo-2.1.0-x64-Setup.exe`,
		);
		expect(downloads["windows-arm64"].url).toBe(
			`${DOWNLOAD_BASE}phingoo-2.1.0-arm64-win.zip`,
		);
		for (const download of Object.values(downloads)) {
			for (const decoy of [
				".blockmap",
				"-arm64.dmg",
				"-universal-mac.zip",
				"-x64-win.zip",
			]) {
				expect(download.url.endsWith(decoy)).toBe(false);
			}
		}
	});

	for (const [key, name] of Object.entries(REQUIRED)) {
		test(`fails naming the missing ${key} asset`, () => {
			const error = parseError(without(name));
			expect(error).toBeInstanceOf(ReleaseError);
			expect(error.message).toContain(name);
			for (const other of Object.values(REQUIRED).filter((n) => n !== name)) {
				expect(error.message).not.toContain(other);
			}
		});
	}

	test("names every missing asset", () => {
		const error = parseError(without(...Object.values(REQUIRED)));
		expect(error).toBeInstanceOf(ReleaseError);
		for (const name of Object.values(REQUIRED)) {
			expect(error.message).toContain(name);
		}
	});

	test("fixture keeps each asset's upload state", () => {
		for (const asset of fixture.assets) {
			expect(asset.state).toBe("uploaded");
			expect(asset.size).toBeGreaterThan(0);
		}
	});

	for (const [key, name] of Object.entries(REQUIRED)) {
		test(`fails naming the incomplete ${key} upload`, () => {
			const error = parseError(
				withAsset(name, (asset) => ({ ...asset, state: "starter", size: 0 })),
			);
			expect(error).toBeInstanceOf(ReleaseError);
			expect(error.message).toContain(`${name} (${key}, state starter)`);
			for (const other of Object.values(REQUIRED).filter((n) => n !== name)) {
				expect(error.message).not.toContain(other);
			}
		});
	}

	test("treats an asset without an upload state as incomplete", () => {
		const name = REQUIRED["windows-arm64"];
		const error = parseError(
			withAsset(name, ({ name, browser_download_url }) => ({
				name,
				browser_download_url,
			})),
		);
		expect(error.message).toContain(`${name} (windows-arm64, state unknown)`);
	});

	test("names missing and incomplete assets together", () => {
		const mac = REQUIRED.mac;
		const arm = REQUIRED["windows-arm64"];
		const json = withAsset(arm, (asset) => ({
			...asset,
			state: "starter",
			size: 0,
		}));
		const error = parseError({
			...json,
			assets: json.assets.filter((asset) => asset.name !== mac),
		});
		expect(error.message).toContain(`missing: ${mac} (mac)`);
		expect(error.message).toContain(`${arm} (windows-arm64, state starter)`);
		expect(error.message).not.toContain(REQUIRED["windows-x64"]);
	});
});

describe("fetchRelease", () => {
	test("fails when the request rejects", async () => {
		const stub = vi.fn(async () => {
			throw new TypeError("fetch failed");
		});
		await expect(
			fetchRelease({ fetch: stub, sleep: noSleep }),
		).rejects.toBeInstanceOf(ReleaseError);
		expect(stub).toHaveBeenCalledTimes(3);
	});

	test("fails on a non-200 answer", async () => {
		const notFound = respondWith(404);
		const notFoundResult = fetchRelease({ fetch: notFound, sleep: noSleep });
		await expect(notFoundResult).rejects.toBeInstanceOf(ReleaseError);
		await expect(notFoundResult).rejects.toThrow("404");
		expect(notFound).toHaveBeenCalledTimes(1);

		const unavailable = respondWith(503);
		await expect(
			fetchRelease({ fetch: unavailable, sleep: noSleep }),
		).rejects.toBeInstanceOf(ReleaseError);
		expect(unavailable).toHaveBeenCalledTimes(3);
	});

	test("requests the latest release URL", async () => {
		const stub = respondWith(200);
		const release = await fetchRelease({ fetch: stub, sleep: noSleep });
		expect(release.version).toBe("2.1.0");
		expect(stub).toHaveBeenCalledTimes(1);
		expect((stub.mock.calls[0] as unknown[])[0]).toBe(
			"https://api.github.com/repos/ai-creed/phingoo/releases/latest",
		);
		expect(headersOf(stub).get("Accept")).toBe("application/vnd.github+json");
	});

	test("sends the token when set", async () => {
		const stub = respondWith(200);
		await fetchRelease({ fetch: stub, token: "t0k", sleep: noSleep });
		expect(headersOf(stub).get("Authorization")).toBe("Bearer t0k");
	});

	test("sends no auth header without a token", async () => {
		const stub = respondWith(200);
		await fetchRelease({ fetch: stub, sleep: noSleep });
		expect(headersOf(stub).has("Authorization")).toBe(false);
	});
});

describe("getRelease", () => {
	test("getRelease reads the fixture when PHINGOO_RELEASE_FIXTURE is set", async () => {
		const spy = vi.fn();
		vi.stubGlobal("fetch", spy);
		const release = await getRelease();
		expect(release.version).toBe("2.1.0");
		expect(spy).not.toHaveBeenCalled();
	});
});
