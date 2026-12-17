import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("toolchain pins match phingoo", async () => {
	const pkg = JSON.parse(readFileSync("package.json", "utf8"));
	expect(pkg.packageManager).toBe("pnpm@10.33.0");
	expect(readFileSync(".nvmrc", "utf8").trim()).toBe("24");

	const { default: config } = await import("../../astro.config.mjs");
	expect(config.output).toBe("static");
	expect(config.build?.format).toBe("file");
	expect(config.trailingSlash).toBe("never");
	expect(config.site).toBe("https://phingoo.app");
	// A cold import of astro/config can pass Vitest's 5s default on a fresh checkout.
}, 30_000);
