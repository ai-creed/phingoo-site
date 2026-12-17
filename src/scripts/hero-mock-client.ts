import {
	applyAction,
	initialState,
	STEPS,
	type MockState,
} from "../lib/hero-mock";

const statusText = (s: string) => (s === "waiting" ? "waiting on you" : s);

function render(root: HTMLElement, state: MockState): void {
	const { worktrees, selected } = state;
	root.querySelector("#tree")!.innerHTML = worktrees
		.map(
			(w, i) =>
				`<div class="wt${i === selected ? " sel" : ""}" data-s="${w.status}">` +
				`<div class="b"><span class="dot"></span><span class="n">${w.branch}</span>` +
				`<span class="ag-in">${w.agent}</span><span class="badge need">NEEDS YOU</span>` +
				`<span class="badge rdy">READY</span></div>` +
				`<div class="task">${w.task}</div>` +
				`<div class="s">${w.agent} · ${statusText(w.status)}</div></div>`,
		)
		.join("");
	const current = worktrees[selected];
	root.querySelector("#bar-br")!.textContent = current.branch;
	root.querySelector("#bar-ag")!.innerHTML =
		`<svg class="mk" style="width:12px;height:12px;color:var(--provider-${current.agent})">` +
		`<use href="#i-${current.agent}"></use></svg>${current.agent}`;
	root.querySelector("#bar-ch")!.textContent =
		current.status === "ready" ? "2 changed" : "1 changed";
	const term = root.querySelector<HTMLElement>("#term")!;
	term.innerHTML = `${current.lines.join("\n")}\n<span class="cur"></span>`;
	term.scrollTop = term.scrollHeight;
}

// The server already rendered the payoff state, so nothing renders until the first step.
export function mountHeroMock(
	root: HTMLElement,
	opts: { animate: boolean },
): void {
	if (!opts.animate) return;
	let state = initialState();
	let step = 0;
	const schedule = () => {
		const [delay, action] = STEPS[step];
		setTimeout(() => {
			state = applyAction(state, action);
			render(root, state);
			step = (step + 1) % STEPS.length;
			schedule();
		}, delay);
	};
	schedule();
}

export function initHeroMock(): void {
	const root = document.querySelector<HTMLElement>(".win");
	if (!root) return;
	const still =
		import.meta.env.DEV &&
		new URLSearchParams(location.search).get("frame") === "still";
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	mountHeroMock(root, { animate: !reduced && !still });
}
