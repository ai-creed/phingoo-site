import { describe, expect, it } from "vitest";
import { FAQ, FAQ_GROUPS, homeFaq } from "../../src/content/faq";

const SUPPORT_QUESTIONS = [
	"Is Phingoo free?",
	"What do I need?",
	"Is Phingoo for me?",
	"Does it replace my editor?",
	"Can agents pick up where they left off after a restart?",
	"Which platforms are supported?",
	"Windows says “Windows protected your PC”",
	"How do I install the Windows arm64 build?",
	"How do updates work?",
	"How do I pair my phone?",
	"Can I reach my computer away from home?",
	"Can I stop the phone from typing into terminals?",
	"Where does Phingoo keep its data?",
	"How do I delete everything?",
	"Does my code leave my computer?",
];

describe("faq source", () => {
	it("has the support page groups", () => {
		expect(FAQ_GROUPS).toEqual([
			{ id: "start", title: "Getting started" },
			{ id: "install", title: "Install and updates" },
			{ id: "mobile", title: "Phingoo Mobile" },
			{ id: "data", title: "Your data" },
		]);
	});

	it("lists the support questions in order, with the data question replaced in place", () => {
		expect(FAQ.map((q) => q.question)).toEqual(SUPPORT_QUESTIONS);
		expect(FAQ.map((q) => q.group)).toEqual([
			...Array<string>(5).fill("start"),
			...Array<string>(4).fill("install"),
			...Array<string>(3).fill("mobile"),
			...Array<string>(3).fill("data"),
		]);
	});

	it("keeps the replaced question's answer, linking to the privacy page", () => {
		const item = FAQ.find(
			(q) => q.question === "Does my code leave my computer?",
		);
		expect(item?.answerHtml).toBe(
			'<p>Update checks to GitHub, and a phone notification if you\'ve paired Phingoo Mobile. No analytics, no crash reports. <a class="lnk" href="/privacy">Read the privacy page</a>.</p>',
		);
	});

	it("gives the SmartScreen answer the windows anchor", () => {
		expect(FAQ.find((q) => q.id === "windows")?.question).toBe(
			"Windows says “Windows protected your PC”",
		);
	});

	it("picks the five home questions in the spec's order", () => {
		expect(homeFaq().map((q) => q.question)).toEqual([
			"Is Phingoo free?",
			"What do I need?",
			"Does my code leave my computer?",
			"Which platforms are supported?",
			"Does it replace my editor?",
		]);
	});

	it("has unique questions and ids that don't clash with the group anchors", () => {
		expect(new Set(FAQ.map((q) => q.question)).size).toBe(FAQ.length);
		const ids = [...FAQ.map((q) => q.id), ...FAQ_GROUPS.map((g) => g.id)];
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("links answers to site paths, not mockup files", () => {
		for (const { answerHtml } of FAQ) {
			expect(answerHtml).not.toMatch(/\.html/);
		}
	});
});
