import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

function pngSize(path: string): { width: number; height: number } {
	const bytes = readFileSync(path);
	expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function filesUnder(dir: string): string[] {
	return readdirSync(dir, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name));
}

test("og image is 1200×630", () => {
	expect(pngSize("public/og.png")).toEqual({ width: 1200, height: 630 });
});

test("only meslo is self-hosted", () => {
	const fonts = [...filesUnder("src"), ...filesUnder("public")].filter((path) =>
		/\.(ttf|otf|woff2?)$/i.test(path),
	);
	expect(fonts).toEqual([
		"src/assets/fonts/meslo-lg-m-dz-powerline-regular.ttf",
	]);

	const tokens = readFileSync("src/styles/tokens.css", "utf8");
	const fontUi = tokens
		.match(/--font-ui:\s*([^;]+);/)?.[1]
		?.replace(/\s+/g, " ")
		.trim();
	expect(fontUi).toBe(
		'"SF Mono", "SFMono-Regular", ui-monospace, Menlo, Monaco, monospace',
	);
});
