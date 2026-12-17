import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";

type Step = {
	uses?: string;
	run?: string;
	with?: Record<string, unknown>;
	env?: Record<string, unknown>;
	if?: string;
	"continue-on-error"?: unknown;
};
type Job = { steps: Step[] };
type Workflow = {
	on: Record<string, Record<string, unknown> | null>;
	concurrency?: Record<string, unknown>;
	jobs: Record<string, Job>;
};

const CHECKS = "./.github/actions/checks";

function readYaml<T>(path: string): T {
	return parse(readFileSync(path, "utf8")) as T;
}

function deployJob(): Job {
	const jobs = Object.values(
		readYaml<Workflow>(".github/workflows/deploy.yml").jobs,
	);
	expect(jobs).toHaveLength(1);
	return jobs[0];
}

test("checks action runs the seven checks in order", () => {
	const action = readYaml<{ runs: { using: string; steps: Step[] } }>(
		".github/actions/checks/action.yml",
	);
	expect(action.runs.using).toBe("composite");
	const runs = action.runs.steps.flatMap((step) =>
		step.run ? [step.run.trim()] : [],
	);
	const expected = [
		"pnpm install --frozen-lockfile",
		"pnpm lint",
		"pnpm format:check",
		"pnpm typecheck",
		"pnpm test",
		"pnpm build",
		"pnpm test:e2e",
	];
	const indexes = expected.map((command) => runs.indexOf(command));
	expect(indexes).not.toContain(-1);
	expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
});

test("ci runs the shared checks on pull requests and pushes", () => {
	const ci = readYaml<Workflow>(".github/workflows/ci.yml");
	expect(Object.keys(ci.on)).toEqual(
		expect.arrayContaining(["pull_request", "push"]),
	);
	expect(ci.on.pull_request?.branches).toBeUndefined();
	expect(ci.on.push?.branches).toBeUndefined();
	const steps = Object.values(ci.jobs).flatMap((job) => job.steps);
	expect(steps.some((step) => step.uses === CHECKS)).toBe(true);
});

test("deploy triggers", () => {
	const deploy = readYaml<Workflow>(".github/workflows/deploy.yml");
	expect(Object.keys(deploy.on).sort()).toEqual([
		"push",
		"repository_dispatch",
		"workflow_dispatch",
	]);
	expect(deploy.on.push?.branches).toEqual(["master"]);
	expect(deploy.on.repository_dispatch?.types).toEqual(["phingoo-release"]);
});

test("deploy queues and never cancels", () => {
	const deploy = readYaml<Workflow>(".github/workflows/deploy.yml");
	expect(deploy.concurrency?.group).toEqual(expect.any(String));
	expect(String(deploy.concurrency?.group).length).toBeGreaterThan(0);
	expect(deploy.concurrency?.["cancel-in-progress"]).toBe(false);
});

test("deploy checks out master, not the trigger sha", () => {
	const [first] = deployJob().steps;
	expect(first.uses).toBe("actions/checkout@v4");
	expect(first.with?.ref).toBe("master");
	expect(readFileSync(".github/workflows/deploy.yml", "utf8")).not.toContain(
		"github.sha",
	);
});

test("deploy runs the checks before wrangler deploy", () => {
	const { steps } = deployJob();
	const checks = steps.findIndex((step) => step.uses === CHECKS);
	const wrangler = steps.findIndex((step) =>
		step.run?.includes("wrangler deploy"),
	);
	expect(checks).toBeGreaterThanOrEqual(0);
	expect(wrangler).toBeGreaterThan(checks);
	expect(wrangler).toBe(steps.length - 1);
	for (const step of steps) {
		expect(step["continue-on-error"]).toBeUndefined();
		expect(step.if ?? "").not.toContain("always()");
	}
});

test("deploy deploys dist built by the checks", () => {
	const { steps } = deployJob();
	const checks = steps.findIndex((step) => step.uses === CHECKS);
	for (const step of steps.slice(checks + 1)) {
		expect(step.env ?? {}).not.toHaveProperty("PHINGOO_RELEASE_FIXTURE");
		expect(step.run ?? "").not.toContain("PHINGOO_RELEASE_FIXTURE");
	}
	const wrangler = steps.find((step) => step.run?.includes("wrangler deploy"));
	expect(wrangler?.run).not.toContain("--assets");
});

test("deploy uses the two cloudflare secrets", () => {
	const wrangler = deployJob().steps.find((step) =>
		step.run?.includes("wrangler deploy"),
	);
	expect(wrangler?.env).toEqual({
		CLOUDFLARE_API_TOKEN: "${{ secrets.CLOUDFLARE_API_TOKEN }}",
		CLOUDFLARE_ACCOUNT_ID: "${{ secrets.CLOUDFLARE_ACCOUNT_ID }}",
	});
});
