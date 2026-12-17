import type { MobileConfig } from "../site.config";

export interface MobileView {
	badges: { store: "ios" | "android"; href: string }[];
	pill: string | null;
	heroLink: {
		text: "Mobile coming soon" | "Get Phingoo Mobile";
		href: "#mobile";
	};
}

function pill(m: MobileConfig): string | null {
	if (!m.ios && !m.android) return "Coming soon to iOS and Android";
	if (!m.ios) return "Coming soon to iOS";
	if (!m.android) return "Coming soon to Android";
	return null;
}

export function mobileView(m: MobileConfig): MobileView {
	const badges: MobileView["badges"] = [];
	if (m.ios) badges.push({ store: "ios", href: m.ios });
	if (m.android) badges.push({ store: "android", href: m.android });
	return {
		badges,
		pill: pill(m),
		heroLink: {
			text: badges.length ? "Get Phingoo Mobile" : "Mobile coming soon",
			href: "#mobile",
		},
	};
}
