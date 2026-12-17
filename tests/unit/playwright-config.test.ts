import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
});

function valueAfter(args: string[], flag: string): string | undefined {
	const index = args.indexOf(flag);
	return index === -1 ? undefined : args[index + 1];
}

test("e2e server builds into the run root with the fixture", async () => {
	vi.stubEnv("PGS_E2E_ROOT", "/tmp/pgs-x");
	const { default: config } = await import("../../playwright.config");
	const server = [config.webServer].flat()[0]!;
	const args = server.command.split(/\s+/);

	expect(valueAfter(args, "--outDir")).toBe("/tmp/pgs-x/dist");
	expect(valueAfter(args, "--assets")).toBe("/tmp/pgs-x/dist");
	expect(server.env?.PHINGOO_RELEASE_FIXTURE).toBe(
		"tests/fixtures/release-v2.1.0.json",
	);
	expect(config.outputDir).toBe("/tmp/pgs-x/out");
	expect(server.url).toBe("http://localhost:8788/");
	expect(new URL(server.url!).origin).toBe(
		new URL(config.use!.baseURL!).origin,
	);
});

test("e2e config refuses to load without a run root", async () => {
	vi.stubEnv("PGS_E2E_ROOT", undefined);
	await expect(import("../../playwright.config")).rejects.toThrow();
});
