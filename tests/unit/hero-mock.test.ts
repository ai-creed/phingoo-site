import { describe, expect, it } from "vitest";
import {
	applyAction,
	changedText,
	initialState,
	statusText,
	STEPS,
	termHtml,
	type MockState,
} from "../../src/lib/hero-mock";

function timeline(): { at: number; state: MockState }[] {
	let at = 0;
	let state = initialState();
	return STEPS.map(([delay, action]) => {
		at += delay;
		state = applyAction(state, action);
		return { at, state };
	});
}

describe("hero mock", () => {
	it("initial state is the payoff", () => {
		const s = initialState();
		expect(s.worktrees.map((w) => w.branch)).toEqual([
			"feat/retry",
			"docs/api",
			"fix/badge",
		]);
		expect(s.worktrees.map((w) => w.agent)).toEqual([
			"claude",
			"codex",
			"cursor",
		]);
		expect(s.worktrees.map((w) => w.status)).toEqual([
			"working",
			"waiting",
			"ready",
		]);
		expect(s.selected).toBe(1);
		expect(s.worktrees[1].lines.at(-1)).toBe(
			"<span class=q>  1) fetch   2) axios</span>",
		);
	});

	it("returns a fresh copy each call", () => {
		const a = initialState();
		a.worktrees[0].lines.push("x");
		a.worktrees[0].status = "ready";
		expect(initialState().worktrees[0].lines).toHaveLength(4);
		expect(initialState().worktrees[0].status).toBe("working");
	});

	it("steps keep the mockup timings", () => {
		expect(STEPS.map((s) => s[0])).toEqual([
			2800, 300, 800, 1000, 900, 200, 1400, 2600,
		]);
		const t = timeline();
		const firstReady = t.find((e) => e.state.worktrees[0].status === "ready");
		expect(firstReady?.at).toBe(6000);
		const firstSelect0 = t.find((e) => e.state.selected === 0);
		expect(firstSelect0?.at).toBe(7400);
		const last = t.at(-1);
		expect(last?.at).toBe(10000);
		expect(last?.state).toEqual(initialState());
	});

	it("plays the answer and the finish", () => {
		const t = timeline();
		const beforeReset = t[t.length - 2].state;
		expect(beforeReset.worktrees[1].status).toBe("working");
		expect(beforeReset.worktrees[1].lines.slice(-3)).toEqual([
			"<span class=p>›</span> 1",
			"Using fetch. Writing docs/api.md",
			"<span class=m>Editing docs/api.md</span>",
		]);
		expect(beforeReset.worktrees[0].lines.at(-1)).toBe(
			"<span class=ok>✓ Retries capped at 3 with jitter</span>",
		);
	});

	it("applyAction does not mutate its input", () => {
		const s = initialState();
		const snapshot = structuredClone(s);
		let next = s;
		for (const [, action] of STEPS) next = applyAction(next, action);
		applyAction(s, { type: "line", wt: 0, html: "x" });
		applyAction(s, { type: "status", wt: 2, status: "working" });
		applyAction(s, { type: "select", wt: 2 });
		applyAction(s, { type: "reset" });
		expect(s).toEqual(snapshot);
	});

	it("labels a status as the app does", () => {
		expect(statusText("working")).toBe("working");
		expect(statusText("waiting")).toBe("waiting on you");
		expect(statusText("ready")).toBe("ready");
	});

	it("counts two changed files once ready", () => {
		expect(changedText("working")).toBe("1 changed");
		expect(changedText("waiting")).toBe("1 changed");
		expect(changedText("ready")).toBe("2 changed");
	});

	it("ends the terminal with the cursor on its own line", () => {
		expect(termHtml(["a", "<span class=m>b</span>"])).toBe(
			'a\n<span class=m>b</span>\n<span class="cur"></span>',
		);
	});
});
