export type RouteDecision =
	| { kind: "redirect"; status: 301 | 302; location: string }
	| { kind: "origin" }
	| { kind: "assets" };

const HOME = "https://phingoo.app/";

// Exact paths only: the ai-creed.dev routes end in `*`, so they also catch
// unrelated paths such as /projects/phingoo-tools, which must reach the origin.
const AI_CREED_REDIRECTS = new Map<string, string>([
	["/projects/phingoo", HOME],
	["/projects/phingoo/", HOME],
	["/projects/ai-14all", HOME],
	["/projects/ai-14all/", HOME],
	["/projects/ai-xavier", `${HOME}#mobile`],
	["/projects/ai-xavier/", `${HOME}#mobile`],
]);

export function route(url: URL): RouteDecision {
	switch (url.hostname) {
		case "www.phingoo.app":
			return {
				kind: "redirect",
				status: 301,
				location: `https://phingoo.app${url.pathname}`,
			};
		// 302 because phingoo.dev is kept for docs later and a 301 would stay cached.
		case "phingoo.dev":
		case "www.phingoo.dev":
			return { kind: "redirect", status: 302, location: HOME };
		case "ai-creed.dev": {
			const location = AI_CREED_REDIRECTS.get(url.pathname);
			return location
				? { kind: "redirect", status: 301, location }
				: { kind: "origin" };
		}
		default:
			return { kind: "assets" };
	}
}
