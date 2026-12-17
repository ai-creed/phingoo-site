import { readFileSync } from "node:fs";

const fixture: { assets: { name: string; browser_download_url: string }[] } =
	JSON.parse(readFileSync("tests/fixtures/release-v2.1.0.json", "utf8"));

export function assetUrl(name: string): string {
	const asset = fixture.assets.find((a) => a.name === name);
	if (!asset) throw new Error(`fixture has no ${name}`);
	return asset.browser_download_url;
}

export const squash = (s: string) => s.replace(/\s+/g, " ").trim();
