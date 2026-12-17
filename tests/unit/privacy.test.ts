import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { afterEach, describe, expect, test, vi } from "vitest";
import { formatUpdated } from "../../src/lib/dates";
import Privacy from "../../src/pages/privacy.astro";

const updated = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("../../src/content/privacy", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("../../src/content/privacy")>();
	return {
		get PRIVACY_UPDATED() {
			return updated.value ?? actual.PRIVACY_UPDATED;
		},
	};
});

const { PRIVACY_UPDATED } = await vi.importActual<
	typeof import("../../src/content/privacy")
>("../../src/content/privacy");

async function render(): Promise<string> {
	const container = await AstroContainer.create();
	return container.renderToString(Privacy);
}

function text(html: string): string {
	return html
		.replace(/<[^>]+>/g, "")
		.replaceAll("&amp;", "&")
		.replaceAll("&#39;", "'")
		.replaceAll("&quot;", '"')
		.replace(/\s+/g, " ")
		.trim();
}

function section(html: string, id: string): string {
	const body = html.match(
		new RegExp(`<section[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</section>`),
	)?.[1];
	expect(body, `section #${id}`).toBeDefined();
	return body!;
}

function items(html: string): string[] {
	return [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
}

function lede(html: string): string {
	const p = html.match(/<p[^>]*class="lede"[^>]*>([\s\S]*?)<\/p>/)?.[1];
	expect(p).toBeDefined();
	return text(p!);
}

afterEach(() => {
	updated.value = null;
});

describe("privacy page", () => {
	test("formats the updated date", () => {
		expect(formatUpdated("2026-12-18")).toBe("18 December 2026");
		expect(formatUpdated("2027-01-05")).toBe("5 January 2027");
	});

	test("privacy shows the updated date from source", async () => {
		expect(PRIVACY_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(lede(await render())).toBe(
			"For Phingoo, Phingoo Mobile and this website. Last updated " +
				formatUpdated(PRIVACY_UPDATED),
		);

		updated.value = "2027-03-02";
		expect(lede(await render())).toBe(
			"For Phingoo, Phingoo Mobile and this website. Last updated 2 March 2027",
		);
	});

	test("privacy lists are exact", async () => {
		const html = await render();

		expect(items(section(html, "summary")).map(text)).toEqual([
			"No accounts, no analytics, no crash reports.",
			"What Phingoo records stays on your computer.",
			"Your phone and computer talk over an end-to-end encrypted channel.",
		]);

		const choices = items(section(html, "choices"));
		expect(choices.map(text)).toEqual([
			"Turn off insights, phone notifications or typing from the phone in Phingoo's settings.",
			"Delete everything Phingoo stores by deleting its folders. See how.",
		]);
		expect(choices[1]).toMatch(
			/<a[^>]*href="\/support#data"[^>]*>See how<\/a>/,
		);

		const mobile = items(section(html, "mobile"));
		expect(mobile).toHaveLength(5);
		const notifications = mobile.find((li) =>
			text(li).startsWith("Notifications."),
		);
		expect(notifications).toBeDefined();
		expect(text(notifications!)).toBe(
			"Notifications. Your phone sends its notification token to your paired computer, inside the encrypted channel. Your computer passes it to Expo's push service only to wake your phone (see What leaves your computer).",
		);
		expect(notifications).toMatch(
			/<a[^>]*href="#sent"[^>]*>What leaves your computer<\/a>/,
		);
	});

	test("privacy applies the copy exceptions", async () => {
		const page = text(await render());
		for (const phrase of [
			"sell or share",
			"If you email us",
			"sent only to your computer",
			"microphone",
			"Mockup draft",
			"If that changes",
		]) {
			expect(page).not.toContain(phrase);
		}
	});

	// Prettier's Astro printer moves inline links onto their own lines, which renders a space before the punctuation.
	test("no space before punctuation after inline links", async () => {
		const html = await render();
		for (const id of ["sent", "mobile", "choices", "contact"]) {
			const body = section(html, id);
			expect(text(body)).not.toMatch(/ [.,)]/);
			expect(body).not.toMatch(/<a[^>]*>\s|\s<\/a>/);
		}
	});

	test("website paragraph is exact", async () => {
		const site = section(await render(), "site");
		const paragraphs = [...site.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) =>
			text(m[1]),
		);
		expect(paragraphs).toEqual([
			"phingoo.app is hosted on Cloudflare. The site sets no cookies and runs no analytics.",
		]);
	});

	test("privacy states the settled facts", async () => {
		const html = await render();
		const page = text(html);

		expect(page).toContain("No accounts, no analytics, no crash reports");

		const rows = [
			...section(html, "local").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g),
		].map((m) => text(m[1]));
		const row = (name: string) => rows.find((r) => r.startsWith(name));
		expect(row("Settings and workspaces")).toContain("review comments");
		expect(row("Usage")).toContain("token counts");
		expect(row("Insights")).toContain("365 days");
		expect(row("Insights")).toContain("turn insights off");
		expect(row("Phone pairing")).toContain("encrypted");
		expect(row("Logs")).toBeDefined();

		const sent = text(section(html, "sent"));
		expect(sent).toContain("GitHub Releases");
		expect(sent).toContain("Phingoo — something needs you");
		expect(sent).toContain("relay.phingoo.app");
		expect(sent).toContain("keeps nothing on disk");
		expect(sent).toContain("only in memory");
		expect(sent).toContain("doesn't route or read that traffic");

		const permissions = items(section(html, "mobile"))
			.map(text)
			.find((li) => li.startsWith("Permissions."));
		expect(permissions).toContain("Camera");
		expect(permissions).toContain("Notifications");

		const site = text(section(html, "site"));
		expect(site).toContain("hosted on Cloudflare");
		expect(site).toContain("no cookies");
		expect(site).toContain("no analytics");

		expect(page).toContain("AI-CREED COMPANY LIMITED");
		expect(page).toContain("Công ty TNHH AI-CREED");
		expect(page).toContain(
			"39/5/66 Xuan Dieu Street, Thuan Hoa Ward, Hue City, Vietnam",
		);
		expect(page).toContain("3301765054");

		expect(section(html, "contact")).toMatch(
			/href="mailto:vu\.phan@ai-creed\.dev"/,
		);
	});

	test("privacy toc", async () => {
		const html = await render();
		const toc = html.match(/<nav[^>]*class="toc"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
		expect(toc).toBeDefined();
		const links = [
			...toc!.matchAll(/<a[^>]*href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
		];
		expect(links.map((m) => [m[1], text(m[2])])).toEqual([
			["summary", "Summary"],
			["who", "Who we are"],
			["local", "On your computer"],
			["sent", "What leaves your computer"],
			["mobile", "Phingoo Mobile"],
			["site", "This website"],
			["choices", "Your choices"],
			["contact", "Contact"],
		]);
		for (const [, id] of links) {
			expect(html).toMatch(new RegExp(`<section[^>]*\\bid="${id}"`));
		}
	});
});
