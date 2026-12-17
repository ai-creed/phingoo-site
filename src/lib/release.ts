import { readFile } from "node:fs/promises";

export type PlatformKey = "mac" | "windows-x64" | "windows-arm64";

export interface Download {
	key: PlatformKey;
	name: string;
	url: string;
	os: string;
	detail: string;
}

export interface Release {
	version: string;
	publishedAt: string;
	htmlUrl: string;
	downloads: Record<PlatformKey, Download>;
}

export { RELEASES_PAGE } from "./links";

const LATEST_URL =
	"https://api.github.com/repos/ai-creed/phingoo/releases/latest";
const ATTEMPTS = 3;
const TIMEOUT_MS = 10_000;
const BACKOFF_MS = [1_000, 2_000];

export class ReleaseError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ReleaseError";
	}
}

const PLATFORMS: {
	key: PlatformKey;
	assetName: (v: string) => string;
	os: string;
	detail: string;
}[] = [
	{
		key: "mac",
		assetName: (v) => `phingoo-${v}-universal.dmg`,
		os: "macOS",
		detail: "Universal · Apple Silicon and Intel · signed",
	},
	{
		key: "windows-x64",
		assetName: (v) => `phingoo-${v}-x64-Setup.exe`,
		os: "Windows x64",
		detail: "Installer · updates automatically",
	},
	{
		key: "windows-arm64",
		assetName: (v) => `phingoo-${v}-arm64-win.zip`,
		os: "Windows arm64",
		detail: "Zip · updates manually",
	},
];

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function requireString(json: Record<string, unknown>, field: string): string {
	const value = json[field];
	if (typeof value !== "string" || value === "") {
		throw new ReleaseError(`Latest release answer has no ${field}`);
	}
	return value;
}

export function parseRelease(json: unknown): Release {
	if (!isRecord(json))
		throw new ReleaseError("Latest release answer is not a JSON object");
	const tag = requireString(json, "tag_name");
	const version = tag.replace(/^v/, "");
	const assets = new Map<string, { url: string; state: string }>();
	for (const asset of Array.isArray(json.assets) ? json.assets : []) {
		if (
			isRecord(asset) &&
			typeof asset.name === "string" &&
			typeof asset.browser_download_url === "string"
		) {
			assets.set(asset.name, {
				url: asset.browser_download_url,
				state: typeof asset.state === "string" ? asset.state : "unknown",
			});
		}
	}

	const missing: string[] = [];
	const incomplete: string[] = [];
	const downloads = {} as Record<PlatformKey, Download>;
	for (const { key, assetName, os, detail } of PLATFORMS) {
		const name = assetName(version);
		const asset = assets.get(name);
		if (asset === undefined) {
			missing.push(`${name} (${key})`);
			continue;
		}
		// A failed upload still lists its name and URL, so only "uploaded" counts.
		if (asset.state !== "uploaded") {
			incomplete.push(`${name} (${key}, state ${asset.state})`);
			continue;
		}
		downloads[key] = { key, name, url: asset.url, os, detail };
	}
	const problems = [
		missing.length > 0 ? `missing: ${missing.join(", ")}` : "",
		incomplete.length > 0 ? `not fully uploaded: ${incomplete.join(", ")}` : "",
	].filter(Boolean);
	if (problems.length > 0) {
		throw new ReleaseError(`Latest release ${tag} is ${problems.join("; ")}`);
	}

	return {
		version,
		publishedAt: requireString(json, "published_at"),
		htmlUrl: requireString(json, "html_url"),
		downloads,
	};
}

class RetryableError extends ReleaseError {}

async function requestOnce(
	fetchFn: typeof fetch,
	headers: Record<string, string>,
): Promise<unknown> {
	let response: Response;
	try {
		response = await fetchFn(LATEST_URL, {
			headers,
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
	} catch (error) {
		throw new RetryableError(
			`Request for the latest release failed: ${(error as Error).message}`,
		);
	}
	if (response.status >= 500) {
		throw new RetryableError(
			`Latest release request answered ${response.status}`,
		);
	}
	if (response.status !== 200) {
		throw new ReleaseError(
			`Latest release request answered ${response.status}`,
		);
	}
	try {
		return await response.json();
	} catch {
		throw new ReleaseError("Latest release answer is not valid JSON");
	}
}

export async function fetchRelease(
	opts: {
		fetch?: typeof fetch;
		token?: string;
		sleep?: (ms: number) => Promise<void>;
	} = {},
): Promise<Release> {
	const fetchFn = opts.fetch ?? fetch;
	const sleep =
		opts.sleep ??
		((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
	const headers: Record<string, string> = {
		Accept: "application/vnd.github+json",
	};
	if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

	for (let attempt = 1; ; attempt++) {
		try {
			return parseRelease(await requestOnce(fetchFn, headers));
		} catch (error) {
			if (!(error instanceof RetryableError) || attempt === ATTEMPTS)
				throw error;
			await sleep(BACKOFF_MS[attempt - 1]);
		}
	}
}

let cached: Promise<Release> | undefined;

async function readFixture(path: string): Promise<Release> {
	return parseRelease(JSON.parse(await readFile(path, "utf8")));
}

export function getRelease(): Promise<Release> {
	const fixture = process.env.PHINGOO_RELEASE_FIXTURE;
	cached ??= fixture
		? readFixture(fixture)
		: fetchRelease({ token: process.env.GITHUB_TOKEN });
	return cached;
}
