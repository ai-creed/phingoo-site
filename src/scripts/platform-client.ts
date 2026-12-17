import { heroView, type HeroData, type HeroView } from "../lib/hero";
import {
	detectOs,
	readWindowsHints,
	windowsArch,
	type OsResult,
	type WindowsArch,
} from "../lib/platform";

export function applyHeroView(doc: Document, view: HeroView): void {
	doc.getElementById("dl-label")!.textContent = view.label;
	doc.getElementById("dl")!.setAttribute("href", view.href);
	const parts: Node[] = [];
	view.links.forEach((link, i) => {
		if (i > 0) {
			const sep = doc.createElement("span");
			sep.className = "sep";
			sep.textContent = "·";
			parts.push(sep);
		}
		if (link.href) {
			const a = doc.createElement("a");
			a.className = "lnk";
			a.href = link.href;
			a.textContent = link.text;
			parts.push(a);
		} else {
			parts.push(doc.createTextNode(link.text));
		}
	});
	doc.getElementById("meta")!.replaceChildren(...parts);
	doc.querySelectorAll<HTMLElement>(".row[data-os]").forEach((row) => {
		row.classList.toggle("hl", row.dataset.os === view.markedRow);
	});
}

const OS_OVERRIDES: readonly OsResult[] = ["mac", "windows", "mobile", "other"];

function previewOs(q: URLSearchParams): OsResult | null {
	const os = q.get("os");
	return OS_OVERRIDES.find((o) => o === os) ?? null;
}

// undefined means "no override": null is a real answer (arch unknown).
function previewArch(q: URLSearchParams): WindowsArch | undefined {
	const arch = q.get("arch");
	if (arch === "x64") return "windows-x64";
	if (arch === "arm64") return "windows-arm64";
	return undefined;
}

export async function initPlatform(): Promise<void> {
	const data = JSON.parse(
		document.getElementById("hero-data")!.textContent!,
	) as HeroData;
	const q = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
	const os = (q && previewOs(q)) ?? detectOs(navigator.userAgent);
	applyHeroView(document, heroView(os, null, data));
	if (os !== "windows") return;
	const forced = q ? previewArch(q) : undefined;
	// TypeScript's DOM types don't declare userAgentData yet.
	const nav = navigator as Navigator & Parameters<typeof readWindowsHints>[0];
	const arch =
		forced !== undefined ? forced : windowsArch(await readWindowsHints(nav));
	applyHeroView(document, heroView(os, arch, data));
}
