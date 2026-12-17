export type OsResult = "mac" | "windows" | "mobile" | "other";
export type WindowsArch = "windows-x64" | "windows-arm64" | null;

export interface ArchHints {
	architecture?: string;
	bitness?: string;
}

export function detectOs(userAgent: string): OsResult {
	// Mobile first: iOS UAs contain "Mac OS X" and Android UAs contain "Linux".
	if (/iPhone|iPad|Android/.test(userAgent)) return "mobile";
	if (/Windows/.test(userAgent)) return "windows";
	if (/Macintosh|Mac OS X/.test(userAgent)) return "mac";
	return "other";
}

export function windowsArch(hints: ArchHints | null): WindowsArch {
	if (!hints) return null;
	const { architecture, bitness } = hints;
	// A 32-bit browser gets no direct download, whatever the CPU.
	if (bitness === "32") return null;
	if (architecture === "arm" && (bitness === "64" || !bitness))
		return "windows-arm64";
	if (architecture === "x86" && bitness === "64") return "windows-x64";
	return null;
}

export async function readWindowsHints(nav: {
	userAgentData?: { getHighEntropyValues(k: string[]): Promise<ArchHints> };
}): Promise<ArchHints | null> {
	if (!nav.userAgentData) return null;
	try {
		return await nav.userAgentData.getHighEntropyValues([
			"architecture",
			"bitness",
		]);
	} catch {
		return null;
	}
}
