import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createTempRoot } from "../support/temp-root";

test("temp root is created and removed", () => {
	const before = process.env.TMPDIR;
	const teardown = createTempRoot("pgs-t");
	const root = process.env.TMPDIR;

	expect(root).toBeDefined();
	expect(root).not.toBe(before);
	expect(existsSync(root!)).toBe(true);
	expect(root!.length).toBeLessThan(40);

	writeFileSync(join(root!, "probe.txt"), "x");
	teardown();

	expect(existsSync(root!)).toBe(false);
	expect(process.env.TMPDIR).toBe(before);
});
