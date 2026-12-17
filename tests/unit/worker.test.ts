import { describe, expect, it, vi } from "vitest";
import { handle } from "../../src/worker/index";

function setup() {
	const assetsResponse = new Response("asset");
	const originResponse = new Response("origin");
	const assets = vi.fn<(r: Request) => Promise<Response>>(
		async () => assetsResponse,
	);
	const origin = vi.fn<(r: Request) => Promise<Response>>(
		async () => originResponse,
	);
	return {
		env: { ASSETS: { fetch: assets } },
		assets,
		origin,
		assetsResponse,
		originResponse,
	};
}

type Case = { from: string; status: 301 | 302; to: string };

const WWW: Case[] = [
	{
		from: "https://www.phingoo.app/support",
		status: 301,
		to: "https://phingoo.app/support",
	},
	{ from: "https://www.phingoo.app/", status: 301, to: "https://phingoo.app/" },
];

const PHINGOO_DEV: Case[] = [
	{ from: "https://phingoo.dev/", status: 302, to: "https://phingoo.app/" },
	{
		from: "https://phingoo.dev/docs/x",
		status: 302,
		to: "https://phingoo.app/",
	},
	{
		from: "https://www.phingoo.dev/a",
		status: 302,
		to: "https://phingoo.app/",
	},
];

const AI_CREED: Case[] = [
	["/projects/phingoo", "https://phingoo.app/"],
	["/projects/phingoo/", "https://phingoo.app/"],
	["/projects/ai-14all", "https://phingoo.app/"],
	["/projects/ai-14all/", "https://phingoo.app/"],
	["/projects/ai-xavier", "https://phingoo.app/#mobile"],
	["/projects/ai-xavier/", "https://phingoo.app/#mobile"],
].map(([path, to]) => ({
	from: `https://ai-creed.dev${path}`,
	status: 301,
	to,
}));

const ALL_REDIRECTS = [...WWW, ...PHINGOO_DEV, ...AI_CREED];

async function runRedirect({ from, status, to }: Case) {
	const { env, assets, origin } = setup();
	const response = await handle(new Request(from), env, origin);
	expect(response.status).toBe(status);
	expect(response.headers.get("Location")).toBe(to);
	return { assets, origin };
}

async function expectRedirect(c: Case) {
	await runRedirect(c);
}

describe("handle", () => {
	describe("redirects www.phingoo.app keeping the path", () => {
		it.each(WWW)("$from", expectRedirect);
	});

	describe("redirects phingoo.dev to the home page with 302", () => {
		it.each(PHINGOO_DEV)("$from", expectRedirect);
	});

	describe("redirects ai-creed project pages", () => {
		it.each(AI_CREED)("$from", expectRedirect);
	});

	describe("drops the query from every redirect", () => {
		it.each(ALL_REDIRECTS)("$from?ref=old", async (c) => {
			await expectRedirect({ ...c, from: `${c.from}?ref=old` });
		});
		it("drops an arbitrary query on www", async () => {
			await expectRedirect({
				from: "https://www.phingoo.app/support?x=1",
				status: 301,
				to: "https://phingoo.app/support",
			});
		});
	});

	describe("redirects call neither assets nor origin", () => {
		it.each(ALL_REDIRECTS)("$from", async (c) => {
			const { assets, origin } = await runRedirect(c);
			expect(assets).not.toHaveBeenCalled();
			expect(origin).not.toHaveBeenCalled();
		});
	});

	describe("passes unlisted ai-creed paths to the origin", () => {
		it.each([
			"/projects/phingoo-tools",
			"/projects/phingoo/notes",
			"/projects/ai-14allx",
			"/projects/ai-xavier-2",
			"/",
		])("%s", async (path) => {
			const { env, assets, origin, originResponse } = setup();
			const request = new Request(`https://ai-creed.dev${path}`);
			const response = await handle(request, env, origin);
			expect(origin).toHaveBeenCalledTimes(1);
			expect(origin.mock.calls[0]?.[0]).toBe(request);
			expect(response).toBe(originResponse);
			expect(assets).not.toHaveBeenCalled();
		});
	});

	describe("phingoo.app goes to assets", () => {
		it.each([
			"https://phingoo.app/",
			"https://phingoo.app/support",
			"https://phingoo.app/projects/phingoo",
			"https://phingoo-site.x.workers.dev/",
		])("%s", async (url) => {
			const { env, assets, origin, assetsResponse } = setup();
			const request = new Request(url);
			const response = await handle(request, env, origin);
			expect(assets).toHaveBeenCalledTimes(1);
			expect(assets.mock.calls[0]?.[0]).toBe(request);
			expect(response).toBe(assetsResponse);
			expect(origin).not.toHaveBeenCalled();
		});
	});
});
