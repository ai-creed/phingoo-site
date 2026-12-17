// Playwright starts its webServer before globalSetup runs, so this wrapper owns the run's files instead:
// everything goes under one temp root, and repo-level caches the run creates are removed afterwards.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createTempRoot } from "../tests/support/temp-root.ts";

const REPO_PATHS = [".wrangler", ".astro", "test-results", "playwright-report"];

/**
 * @param {(root: string) => Promise<number>} fn
 * @returns {Promise<number>}
 */
export async function withRunRoot(fn) {
	const savedRoot = process.env.PGS_E2E_ROOT;
	const savedLogPath = process.env.WRANGLER_LOG_PATH;
	const teardown = createTempRoot("pgs-e2e");
	const root = /** @type {string} */ (process.env.TMPDIR);
	process.env.PGS_E2E_ROOT = root;
	// Wrangler otherwise writes a debug log per command into the user's config folder.
	process.env.WRANGLER_LOG_PATH = join(root, "logs");
	try {
		return await fn(root);
	} finally {
		restore("PGS_E2E_ROOT", savedRoot);
		restore("WRANGLER_LOG_PATH", savedLogPath);
		teardown();
	}
}

/**
 * @param {string} name
 * @param {string | undefined} value
 */
function restore(name, value) {
	if (value === undefined) delete process.env[name];
	else process.env[name] = value;
}

/**
 * @param {string[]} paths
 * @param {Set<string>} existedBefore
 */
export function cleanupCreated(paths, existedBefore) {
	for (const path of paths) {
		if (!existedBefore.has(path))
			rmSync(path, { recursive: true, force: true });
	}
}

/** @param {string[]} args */
function runPlaywright(args) {
	const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
	const child = spawn(process.execPath, [cli, "test", ...args], {
		stdio: "inherit",
	});
	/** @param {NodeJS.Signals} signal */
	const forward = (signal) => child.kill(signal);
	process.on("SIGINT", forward);
	process.on("SIGTERM", forward);
	return new Promise((resolve) => {
		child.on("exit", (code) => {
			process.off("SIGINT", forward);
			process.off("SIGTERM", forward);
			resolve(code ?? 1);
		});
	});
}

async function main() {
	const existedBefore = new Set(REPO_PATHS.filter((path) => existsSync(path)));
	try {
		return await withRunRoot(() => runPlaywright(process.argv.slice(2)));
	} finally {
		cleanupCreated(REPO_PATHS, existedBefore);
	}
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	process.exitCode = await main();
}
