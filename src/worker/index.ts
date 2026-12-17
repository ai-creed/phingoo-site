import { route } from "./route";

export interface Env {
	ASSETS: { fetch(request: Request): Promise<Response> };
}

export function handle(
	request: Request,
	env: Env,
	origin: (r: Request) => Promise<Response> = (r) => fetch(r),
): Promise<Response> {
	const decision = route(new URL(request.url));
	switch (decision.kind) {
		case "redirect":
			return Promise.resolve(
				new Response(null, {
					status: decision.status,
					headers: { Location: decision.location },
				}),
			);
		case "origin":
			return origin(request);
		case "assets":
			return env.ASSETS.fetch(request);
	}
}

export default {
	fetch(request: Request, env: Env): Promise<Response> {
		return handle(request, env);
	},
};
