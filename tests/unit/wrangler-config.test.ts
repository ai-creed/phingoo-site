import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { expect, test } from "vitest";

type Config = Record<string, unknown> & { assets?: Record<string, unknown> };

function readConfig(): Config {
	return parse(readFileSync("wrangler.toml", "utf8")) as Config;
}

test("wrangler.toml declares assets and the worker entry", () => {
	const config = readConfig();
	expect(config.name).toBe("phingoo-site");
	expect(config.main).toBe("src/worker/index.ts");
	expect(config.compatibility_date).toBe("2026-12-01");
	expect(config.workers_dev).toBe(true);
	expect(config.assets?.directory).toBe("./dist");
	expect(config.assets?.binding).toBe("ASSETS");
});

test("wrangler.toml asset handling", () => {
	const { assets } = readConfig();
	expect(assets?.html_handling).toBe("drop-trailing-slash");
	expect(assets?.not_found_handling).toBe("404-page");
});

test("wrangler.toml runs the worker before assets", () => {
	const config = readConfig();
	expect(config.assets?.run_worker_first).toBe(true);
	expect(config).not.toHaveProperty("routes");
	expect(config).not.toHaveProperty("route");
});
