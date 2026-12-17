import { defineConfig, devices } from "@playwright/test";

const root = process.env.PGS_E2E_ROOT;
if (!root) {
	throw new Error(
		"PGS_E2E_ROOT is not set. Run the e2e tests with `pnpm test:e2e`, which creates and removes the run root.",
	);
}

const port = 8788;

export default defineConfig({
	testDir: "tests/e2e",
	outputDir: `${root}/out`,
	reporter: "list",
	forbidOnly: !!process.env.CI,
	use: {
		baseURL: `http://localhost:${port}`,
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: `astro build --outDir ${root}/dist && wrangler dev --assets ${root}/dist --port ${port} --persist-to ${root}/wr`,
		env: {
			PHINGOO_RELEASE_FIXTURE: "tests/fixtures/release-v2.1.0.json",
			TMPDIR: root,
		},
		url: `http://localhost:${port}/`,
		timeout: 180_000,
	},
});
