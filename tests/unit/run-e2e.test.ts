import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cleanupCreated, withRunRoot } from "../../scripts/run-e2e.mjs";

test("run root is removed after success and failure", async () => {
	const before = process.env.TMPDIR;

	let okRoot = "";
	const code = await withRunRoot(async (root) => {
		okRoot = root;
		writeFileSync(join(root, "probe.txt"), "x");
		return 0;
	});
	expect(code).toBe(0);
	expect(okRoot).not.toBe("");
	expect(existsSync(okRoot)).toBe(false);
	expect(process.env.TMPDIR).toBe(before);

	let failRoot = "";
	await expect(
		withRunRoot(async (root) => {
			failRoot = root;
			throw new Error("boom");
		}),
	).rejects.toThrow("boom");
	expect(failRoot).not.toBe("");
	expect(existsSync(failRoot)).toBe(false);
	expect(process.env.TMPDIR).toBe(before);
});

test("cleans only paths the run created", () => {
	const dir = mkdtempSync(join(tmpdir(), "clean-"));
	const a = join(dir, "a");
	const b = join(dir, "b");
	mkdirSync(a);
	mkdirSync(b);
	writeFileSync(join(b, "x"), "x");

	cleanupCreated([a, b], new Set([a]));

	expect(existsSync(a)).toBe(true);
	expect(existsSync(b)).toBe(false);
});
