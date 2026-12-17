import type { MobileView } from "./mobile";
import type { OsResult, WindowsArch } from "./platform";
import { RELEASES_PAGE } from "./links";
import type { PlatformKey } from "./release";

export interface HeroData {
	version: string;
	urls: Record<PlatformKey, string>;
	mobileLink: MobileView["heroLink"];
}

export interface HeroLink {
	text: string;
	href: string | null;
}

export interface HeroView {
	label: string;
	href: string;
	links: HeroLink[];
	markedRow: PlatformKey | null;
}

const DOWNLOAD = "#download";

export function heroView(
	os: OsResult,
	arch: WindowsArch,
	data: HeroData,
): HeroView {
	const base: HeroLink[] = [
		{ text: data.version, href: null },
		{ text: "What's new", href: RELEASES_PAGE },
	];
	const mobile: HeroLink = { ...data.mobileLink };
	switch (os) {
		case "mac":
			return {
				label: "Download for macOS",
				href: data.urls.mac,
				links: [...base, { text: "Windows", href: DOWNLOAD }, mobile],
				markedRow: "mac",
			};
		case "windows":
			return {
				label: "Download for Windows",
				href: arch ? data.urls[arch] : DOWNLOAD,
				links: [...base, { text: "macOS", href: DOWNLOAD }, mobile],
				markedRow: arch,
			};
		case "mobile":
			return {
				label: "Desktop downloads",
				href: DOWNLOAD,
				links: [...base, mobile],
				markedRow: null,
			};
		case "other":
			return {
				label: "See downloads",
				href: DOWNLOAD,
				links: base,
				markedRow: null,
			};
	}
}
