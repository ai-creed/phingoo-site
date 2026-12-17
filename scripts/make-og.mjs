// Renders public/og.png (1200×630) from the dev server: the home hero's headline over the app mock.
// Usage: node scripts/make-og.mjs [path]   (default path: the home page with the hero mock held still)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { createTempRoot } from "../tests/support/temp-root.ts";
import { cleanupCreated } from "./run-e2e.mjs";

const PORT = 4329;
const ORIGIN = `http://localhost:${PORT}`;
const path = process.argv[2] ?? "/?frame=still&os=other";
const HIDE = `
	.nav, .cta, .works { visibility: hidden !important; }
	astro-dev-toolbar { display: none !important; }
`;

async function waitForServer(url, timeoutMs) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			await fetch(url);
			return;
		} catch {
			await new Promise((resolve) => setTimeout(resolve, 250));
		}
	}
	throw new Error(`Dev server did not answer at ${url} within ${timeoutMs}ms`);
}

const astroDir = dirname(
	createRequire(import.meta.url).resolve("astro/package.json"),
);
const existedBefore = new Set([".astro"].filter((p) => existsSync(p)));
const teardown = createTempRoot("pgs-og");
const server = spawn(
	process.execPath,
	[join(astroDir, "bin/astro.mjs"), "dev", "--port", String(PORT)],
	{ stdio: ["ignore", "ignore", "inherit"] },
);
let browser;
try {
	await waitForServer(ORIGIN, 60_000);
	browser = await chromium.launch();
	const page = await browser.newPage({
		viewport: { width: 1200, height: 630 },
	});
	await page.goto(`${ORIGIN}${path}`, { waitUntil: "networkidle" });
	await page.addStyleTag({ content: HIDE });
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({ path: "public/og.png" });
	console.log(`Wrote public/og.png from ${path}`);
} finally {
	await browser?.close();
	const exited = new Promise((resolve) => server.once("exit", resolve));
	server.kill();
	await exited;
	teardown();
	cleanupCreated([".astro"], existedBefore);
}
