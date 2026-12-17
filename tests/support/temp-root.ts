import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Every temp folder a run makes lands under one root, removed when the run ends, so tests leave no files behind.
export function createTempRoot(prefix: string): () => void {
	const names =
		process.platform === "win32" ? ["TMPDIR", "TEMP", "TMP"] : ["TMPDIR"];
	const saved = names.map((name) => [name, process.env[name]] as const);
	// /tmp, not the long per-user folder macOS gives: Unix socket paths must stay under 104 characters.
	const base = process.platform === "win32" ? tmpdir() : "/tmp";
	const root = realpathSync(mkdtempSync(join(base, `${prefix}-`)));
	for (const name of names) process.env[name] = root;

	return () => {
		for (const [name, value] of saved) {
			if (value === undefined) delete process.env[name];
			else process.env[name] = value;
		}
		rmSync(root, { recursive: true, force: true });
	};
}
