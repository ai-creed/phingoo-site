export type WtStatus = "working" | "waiting" | "ready";

export interface Worktree {
	branch: string;
	task: string;
	agent: "claude" | "codex" | "cursor";
	status: WtStatus;
	lines: string[];
}

export interface MockState {
	worktrees: Worktree[];
	selected: number;
}

export type Action =
	| { type: "line"; wt: number; html: string }
	| { type: "status"; wt: number; status: WtStatus }
	| { type: "select"; wt: number }
	| { type: "reset" };

const WORKTREES: readonly Readonly<Worktree>[] = [
	{
		branch: "feat/retry",
		task: "Retry failed checkout calls",
		agent: "claude",
		status: "working",
		lines: [
			"<span class=p>feat/retry %</span> claude",
			"<span class=m>Reading src/checkout.ts</span>",
			"Adding retry with backoff to submitOrder()",
			"<span class=m>Editing src/checkout.ts</span>",
		],
	},
	{
		branch: "docs/api",
		task: "Write API usage examples",
		agent: "codex",
		status: "waiting",
		lines: [
			"<span class=p>docs/api %</span> codex",
			"<span class=m>Scanning routes in src/api/</span>",
			"Drafting examples for /cart and /checkout",
			"",
			"<span class=q>? Which client should the examples use?</span>",
			"<span class=q>  1) fetch   2) axios</span>",
		],
	},
	{
		branch: "fix/badge",
		task: "Cap the cart badge at 99",
		agent: "cursor",
		status: "ready",
		lines: [
			"<span class=p>fix/badge %</span> cursor-agent",
			"<span class=m>Editing src/cart-badge.ts</span>",
			"const BADGE_MAX = 99;",
			"<span class=ok>✓ 14 tests passed</span>",
		],
	},
];

export const statusText = (s: WtStatus) =>
	s === "waiting" ? "waiting on you" : s;

export const changedText = (s: WtStatus) =>
	s === "ready" ? "2 changed" : "1 changed";

export const termHtml = (lines: readonly string[]) =>
	`${lines.join("\n")}\n<span class="cur"></span>`;

export function initialState(): MockState {
	return {
		worktrees: WORKTREES.map((w) => ({ ...w, lines: [...w.lines] })),
		selected: 1,
	};
}

export const STEPS: readonly (readonly [delayMs: number, action: Action])[] = [
	[2800, { type: "line", wt: 1, html: "<span class=p>›</span> 1" }],
	[300, { type: "status", wt: 1, status: "working" }],
	[800, { type: "line", wt: 1, html: "Using fetch. Writing docs/api.md" }],
	[
		1000,
		{ type: "line", wt: 1, html: "<span class=m>Editing docs/api.md</span>" },
	],
	[
		900,
		{
			type: "line",
			wt: 0,
			html: "<span class=ok>✓ Retries capped at 3 with jitter</span>",
		},
	],
	[200, { type: "status", wt: 0, status: "ready" }],
	[1400, { type: "select", wt: 0 }],
	[2600, { type: "reset" }],
];

function updateWorktree(
	state: MockState,
	index: number,
	change: (w: Worktree) => Worktree,
): MockState {
	return {
		...state,
		worktrees: state.worktrees.map((w, i) => (i === index ? change(w) : w)),
	};
}

export function applyAction(state: MockState, action: Action): MockState {
	switch (action.type) {
		case "line":
			return updateWorktree(state, action.wt, (w) => ({
				...w,
				lines: [...w.lines, action.html],
			}));
		case "status":
			return updateWorktree(state, action.wt, (w) => ({
				...w,
				status: action.status,
			}));
		case "select":
			return { ...state, selected: action.wt };
		case "reset":
			return initialState();
	}
}
