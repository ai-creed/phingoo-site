import { readFileSync } from "node:fs";
import prettier from "prettier";
import { expect, test } from "vitest";

test("prettier and editorconfig follow the baseline", () => {
	const config = JSON.parse(readFileSync(".prettierrc.json", "utf8"));
	expect(config.useTabs).toBe(true);
	expect(config.singleQuote).toBe(false);
	expect(config.semi).toBe(true);
	expect(config.trailingComma).toBe("all");
	expect(config.plugins).toContain("prettier-plugin-astro");

	const markdown = config.overrides?.find((o: { files: string | string[] }) =>
		[o.files].flat().includes("*.md"),
	);
	expect(markdown?.options.printWidth).toBe(120);

	const editorconfig = readFileSync(".editorconfig", "utf8");
	expect(editorconfig).toMatch(/^indent_style = tab$/m);
});

const ignoredPaths = [
	"dist/index.html",
	".astro/x.ts",
	".wrangler/x.js",
	"test-results/x",
	"docs/design/mockups/index.html",
];
const formattedPaths = [
	"src/pages/index.astro",
	"docs/specs/2026-12-18-phingoo-app-site-design.md",
];

test("formatting ignores build output and mockups", async () => {
	for (const path of ignoredPaths) {
		const info = await prettier.getFileInfo(path, {
			ignorePath: ".prettierignore",
		});
		expect(info.ignored, path).toBe(true);
	}
	for (const path of formattedPaths) {
		const info = await prettier.getFileInfo(path, {
			ignorePath: ".prettierignore",
		});
		expect(info.ignored, path).toBe(false);
	}

	const { default: eslintConfig } = await import("../../eslint.config.mjs");
	const ignores = (eslintConfig as { ignores?: string[] }[]).flatMap(
		(entry) => entry.ignores ?? [],
	);
	for (const dir of [
		"dist",
		".astro",
		".wrangler",
		"test-results",
		"docs/design/mockups",
	]) {
		expect(ignores, dir).toContain(`${dir}/`);
	}
});
